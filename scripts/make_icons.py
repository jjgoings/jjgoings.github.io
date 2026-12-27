#!/usr/bin/env python3
"""Draw the icons: 48 pixels square for the desktop, 16 for menus and title bars.

    python3 scripts/make_icons.py [assets/img/i]

Every pixel is placed on purpose, nothing is scaled, and the light always comes from the upper left. The patterns that
the styles are made of go into assets/css/type.css. Needs Pillow.
"""
import base64
import io
import pathlib
import re
import sys

from PIL import Image

INK = "#1d1726"
C = {
    "k": INK, "w": "#fffdf5", "W": "#ffffff", "l": "#e9e3d3", "p": "#cdc6b4", "d": "#8f8878", "D": "#5f5a66",
    "t": "#1f585c", "T": "#123c42", "u": "#3f8f8c", "U": "#9ad6c8",
    "m": "#775876", "M": "#4a3350", "n": "#a988a8", "N": "#dcc4dc",
    "r": "#d8637a", "R": "#9c3b5e", "s": "#f5aab6",
    "b": "#b5825a", "B": "#7a4a32", "c": "#dcae7c", "C": "#f2d3a4",
    "f": "#f3dcae", "F": "#d9b377", "g": "#a87c45",
    "i": "#392c78", "I": "#1e1650", "j": "#6a5cc0", "J": "#b8b0ee",
    "a": "#4f9fd0", "A": "#a9dcf0", "e": "#2a5f9c",
    "y": "#f4dd8a", "Y": "#cf9f3c", "z": "#8a6222",
    "v": "#5aa05a", "V": "#2c6a48", "x": "#a8d890",
    "o": "#ef8a4c", "O": "#b4532a", "h": "#f0c4a0", "H": "#c98a64",
    "q": "#d0392f", "Q": "#8e2230",
}


def rgba(c):
    c = C.get(c, c)
    return tuple(int(c[i : i + 2], 16) for i in (1, 3, 5)) + (255,)


class Art:
    def __init__(self, n=48):
        self.n = n
        self.im = Image.new("RGBA", (n, n), (0, 0, 0, 0))
        self.px = self.im.load()

    def dot(self, x, y, c):
        if 0 <= x < self.n and 0 <= y < self.n:
            self.px[x, y] = (0, 0, 0, 0) if c is None else rgba(c)

    def at(self, x, y):
        return self.px[x, y] if 0 <= x < self.n and 0 <= y < self.n else (0, 0, 0, 0)

    def rect(self, x, y, w, h, c, edge=None):
        for j in range(y, y + h):
            for i in range(x, x + w):
                self.dot(i, j, edge if edge and (i in (x, x + w - 1) or j in (y, y + h - 1)) else c)

    def row(self, y, spans, c):
        for a, b in spans:
            for x in range(a, b + 1):
                self.dot(x, y, c)

    def line(self, x0, y0, x1, y1, c):
        dx, dy = abs(x1 - x0), -abs(y1 - y0)
        sx, sy, e = 1 if x0 < x1 else -1, 1 if y0 < y1 else -1, dx + dy
        while True:
            self.dot(x0, y0, c)
            if (x0, y0) == (x1, y1):
                return
            q = 2 * e
            if q >= dy:
                e, x0 = e + dy, x0 + sx
            if q <= dx:
                e, y0 = e + dx, y0 + sy

    def poly(self, pts, c):
        """Fill a polygon by scan line; the points are pixel centers, edges included."""
        ys = [p[1] for p in pts]
        for y in range(min(ys), max(ys) + 1):
            xs = []
            for (x0, y0), (x1, y1) in zip(pts, pts[1:] + pts[:1]):
                if y0 == y1:
                    if y == y0:
                        xs += [x0, x1]
                elif min(y0, y1) <= y <= max(y0, y1):
                    xs.append(x0 + (x1 - x0) * (y - y0) / (y1 - y0))
            if xs:
                self.row(y, [(round(min(xs)), round(max(xs)))], c)

    def oval(self, cx, cy, rx, ry, c, shade=None):
        """cx, cy may be halves. shade(dx, dy, x, y) can pick a color by the place on the ball, from -1 to 1."""
        for y in range(self.n):
            for x in range(self.n):
                dx, dy = (x - cx) / rx, (y - cy) / ry
                if dx * dx + dy * dy <= 1:
                    self.dot(x, y, shade(dx, dy, x, y) if shade else c)

    def swap(self, box, old, new, when=lambda x, y: (x + y) % 2):
        """Dither: inside the box, change every other pixel of one color to another."""
        old = rgba(old)
        for y in range(box[1], box[3] + 1):
            for x in range(box[0], box[2] + 1):
                if self.at(x, y) == old and when(x, y):
                    self.dot(x, y, new)

    def outline(self, c=INK, only=None):
        edge = [
            (x, y)
            for y in range(self.n)
            for x in range(self.n)
            if not self.at(x, y)[3] and any(self.at(x + i, y + j)[3] for i, j in ((1, 0), (-1, 0), (0, 1), (0, -1)))
        ]
        for x, y in edge:
            if not only or only(x, y):
                self.dot(x, y, c)

    def shadow(self, dx=1, dy=1, c="#1d172655"):
        """The dithered shadow on the ground, down and to the right."""
        got = [(x, y) for y in range(self.n) for x in range(self.n) if self.at(x, y)[3]]
        for x, y in got:
            i, j = x + dx, y + dy
            if 0 <= i < self.n and 0 <= j < self.n and not self.at(i, j)[3]:
                self.px[i, j] = (29, 23, 38, 90)

    # a box seen from above at the pixel artist's two-to-one slant
    def top(self, x, y, a, b, c):
        for i in range(a):
            for j in range(b):
                for k in range(4):
                    self.dot(x + 2 * (i - j) - 2 + k, y + i + j, c(i, j) if callable(c) else c)

    def left(self, x, y, b, h, c):
        """The face under the lower left edge: x, y is the top vertex of the lid it hangs from."""
        for j in range(b):
            for k in (0, 1):
                for v in range(h):
                    u = 2 * (b - 1 - j) + 1 - k
                    self.dot(x - 2 * j - 1 - k + 0, y + j + 1 + v, c(u, v) if callable(c) else c)

    def box(self, x, y, a, b, h, lid, near, far, line=None):
        """x, y: the back corner of the lid. a runs down to the right, b down to the left."""
        self.top(x, y, a, b, lid)
        for j in range(a):  # the lower left edge of the lid runs from its left corner to its front corner
            for k in (0, 1):
                X, Y = x - 2 * b + 2 * j + k, y + b + j
                for v in range(h):
                    self.dot(X, Y + v, near(2 * j + k, v) if callable(near) else near)
        for j in range(b):
            for k in (0, 1):
                X, Y = x + 2 * a - 1 - 2 * j - k, y + a + j
                for v in range(h):
                    self.dot(X, Y + v, far(2 * b - 1 - 2 * j - k, v) if callable(far) else far)


def rows(text):
    """A 16-pixel icon, typed out."""
    a = Art(16)
    for y, r in enumerate(text.strip("\n").split("\n")):
        for x, k in enumerate(r):
            if k not in ". ":
                a.dot(x, y, k)
    return a


BIG, SMALL = {}, {}


def big(f):
    a = Art()
    f(a)
    BIG[f.__name__.rstrip("_")] = a.im
    return f


# ---------------------------------------------------------------- the desktop

@big
def papers(a):
    # a wooden letter tray, seen from above, with what has come in
    a.box(25, 20, 10, 11, 7, "B", "b", "B")
    a.top(25, 22, 8, 9, "#5a3424")
    for k, dx in enumerate((0, 1, -1, 0, 1, 0)):
        a.box(25 + dx, 18 - 2 * k, 8, 9, 2, "w", lambda u, v: "l" if v else "d", lambda u, v: "p" if v else "d")
    lines = {1: ("e", 1, 7), 3: ("d", 1, 7), 5: ("d", 1, 7), 6: ("d", 3, 7)}
    a.top(25, 8, 8, 9, lambda i, j: lines[i][0] if i in lines and lines[i][1] <= j <= lines[i][2] else "w")
    for j in range(20):  # the lip of the tray, and its brass label
        a.dot(3 + j, 31 + j // 2, "c")
    a.rect(11, 38, 4, 2, "y")
    a.dot(14, 40, "Y"); a.dot(13, 40, "Y")
    a.outline()


@big
def cv(a):
    # a manila folder with a page that has his photograph on it
    a.poly([(6, 12), (9, 8), (20, 8), (23, 12), (41, 12), (41, 41), (6, 41)], "g")
    a.poly([(7, 13), (10, 9), (19, 9), (22, 13), (40, 13), (40, 40), (7, 40)], "F")
    a.poly([(16, 6), (40, 8), (37, 36), (13, 34)], "p")
    a.poly([(12, 3), (37, 3), (37, 32), (12, 32)], "d")
    a.rect(12, 3, 25, 29, "w")
    a.rect(14, 5, 9, 11, "k"); a.rect(15, 6, 7, 9, "N")
    a.rect(17, 7, 3, 3, "h"); a.row(7, [(17, 19)], "B"); a.row(10, [(17, 19)], "B"); a.row(11, [(16, 20)], "M"); a.row(12, [(15, 21)], "M"); a.rect(15, 13, 7, 2, "M"); a.dot(18, 11, "w"); a.dot(18, 12, "w")
    a.row(6, [(25, 34)], "k"); a.row(7, [(25, 34)], "k")
    for y, w in ((10, 34), (12, 32), (14, 34), (18, 34), (20, 34)):
        a.row(y, [(25 if y < 16 else 14, w)], "d")
    a.poly([(10, 21), (47, 21), (41, 42), (4, 42)], "f")
    a.line(10, 21, 46, 21, "#fff4d6"); a.line(10, 22, 4, 41, "#fff4d6")
    a.line(40, 42, 5, 42, "g")
    a.swap((4, 24, 47, 41), "f", "F", lambda x, y: (x + 2 * y > 104 and (x + y) % 2) or x + 2 * y > 118 or (x + 2 * y > 92 and x % 2 == 0 and (x // 2 + y) % 2))
    a.outline()


@big
def about(a):
    # his badge, on its strap
    a.poly([(17, 0), (20, 0), (25, 9), (23, 9)], "t"); a.poly([(30, 0), (27, 0), (22, 9), (24, 9)], "u")
    a.rect(21, 7, 6, 5, "d"); a.rect(22, 7, 4, 4, "l"); a.dot(23, 9, "D"); a.dot(24, 9, "D")
    for y in range(12, 46):
        x0, x1 = (10, 37) if 13 <= y <= 44 else (11, 36)
        a.row(y, [(x0, x1)], "w")
    a.rect(20, 13, 8, 2, "D"); a.row(14, [(20, 27)], "p")
    a.rect(10, 17, 28, 6, "t"); a.row(17, [(10, 37)], "u")
    for x in (13, 15, 16, 18, 20, 21, 23): a.rect(x, 19, 1, 2, "U")
    a.rect(13, 25, 13, 16, "k"); a.rect(14, 26, 11, 14, "n")
    a.swap((14, 26, 24, 39), "n", "N", lambda x, y: (x + y) % 2 and x < 21)
    face = ["...BBBBB...", "..BBBBBBB..", "..BhhhhhB..", "..hhhhhhh..", "..kkhhkkh..", "..hhhhhhh..", "..BhhhhhB..", "..BBBBBBB..", "...BBBBB...", "..MwhhhwM..", ".MMMwhwMMM.", "MMMMkwkMMMM", "MMMMMwMMMMM", "MMMMMkMMMMM"]
    for y, r in enumerate(face):
        for x, k in enumerate(r):
            if k != ".": a.dot(14 + x, 26 + y, k)
    a.row(26, [(28, 35)], "k"); a.row(27, [(28, 35)], "k")
    for y, w in ((30, 34), (32, 35), (34, 32)): a.row(y, [(28, w)], "d")
    for x in (28, 30, 31, 33, 35): a.rect(x, 37, 1, 4, "k")
    a.line(37, 13, 37, 44, "p"); a.row(45, [(11, 36)], "p"); a.row(44, [(11, 37)], "l")
    a.outline()


@big
def archive(a):
    # a file box with its lid on
    a.box(24, 12, 10, 10, 15, "F", "f", "g")
    a.box(24, 6, 11, 11, 6, lambda i, j: "#fff2d4" if 0 in (i, j) else "f", lambda u, v: "F", lambda u, v: "F" if v == 0 else "g")
    for u in range(5, 16):  # its label
        for v in range(8):
            a.dot(4 + u, 25 + u // 2 + v, "k" if v in (0, 7) or u in (5, 15) else "w")
    for u in range(7, 14):
        a.dot(4 + u, 27 + u // 2, "e")
        if u < 12: a.dot(4 + u, 29 + u // 2, "d")
    for u in range(6, 15):  # and the hole for your hand
        for v in range(4):
            if not (v in (0, 3) and u in (6, 14)):
                a.dot(24 + u, 32 - u // 2 + v, "k" if v < 3 else "B")
    a.outline()


@big
def talks(a):
    # a screen on a tripod
    a.line(24, 34, 12, 46, "D"); a.line(25, 34, 13, 46, "D"); a.line(24, 34, 36, 46, "D"); a.line(23, 34, 35, 46, "D")
    a.rect(23, 33, 3, 12, "d"); a.line(23, 33, 23, 44, "l")
    a.rect(4, 5, 40, 29, "k"); a.rect(6, 6, 36, 26, "w")
    a.rect(3, 2, 42, 4, "D"); a.row(2, [(4, 43)], "d"); a.rect(22, 0, 4, 2, "d")
    a.rect(4, 33, 40, 2, "d"); a.row(33, [(4, 43)], "l")
    a.row(9, [(9, 24)], "k"); a.row(10, [(9, 24)], "k")
    a.line(10, 14, 10, 28, "D"); a.line(10, 28, 38, 28, "D")
    curve = [(12, 14), (13, 18), (14, 21), (15, 23), (16, 25), (17, 26), (18, 26), (19, 26), (20, 25), (22, 23), (24, 21), (26, 20), (29, 19), (33, 18), (37, 18)]
    for p, q in zip(curve, curve[1:]): a.line(*p, *q, "R")
    for p, q in zip(curve, curve[1:]): a.line(p[0], p[1] - 1, q[0], q[1] - 1, "r")
    for x in range(12, 38, 3): a.dot(x, 26, "u"); a.dot(x + 1, 26, "u")
    a.row(6, [(6, 41)], "p")
    a.outline()


@big
def ask(a):
    # the bell on the desk
    def brass(dx, dy, x, y):
        lit = -0.62 * dx - 0.62 * dy + 0.5 * (1 - dx * dx - dy * dy) ** 0.5
        k = lit * 5 + ((x + y) % 2) * 0.8
        return "W" if (dx + 0.45) ** 2 + (dy + 0.42) ** 2 < 0.02 else "y" if k > 3 else "#e8c56a" if k > 1.6 else "Y" if k > -0.6 else "#a97a2c" if k > -2 else "z"
    a.oval(23.5, 39, 21, 6.4, "B"); a.oval(23.5, 37, 21, 6.4, "b"); a.oval(23.5, 36.4, 19, 5, "c"); a.oval(23.5, 36.6, 17.6, 4.4, "B")
    a.oval(23.5, 34, 16.5, 5, "z"); a.oval(23.5, 33, 16.5, 5, "Y")
    keep = a.im.copy()
    a.oval(23.5, 30, 15.5, 19, "Y", brass)
    a.im.paste(keep.crop((0, 33, 48, 48)), (0, 33)); a.px = a.im.load()
    def rim(dx, dy, x, y):
        k = 2 - dx * 2.6 + ((x + y) % 2) * 0.8
        return "y" if k > 3.4 else "#e8c56a" if k > 2.6 else "Y" if k > 1.2 else "#a97a2c" if k > 0.2 else "z"
    a.oval(23.5, 33, 15.5, 4, "Y", rim)
    for x in range(9, 39):  # the bright edge where the dome turns out to the rim
        if a.at(x, 31)[3]: a.dot(x, 31, "y" if x < 20 else "#e8c56a" if x < 28 else "Y")
    a.rect(21, 7, 6, 4, "#a97a2c"); a.rect(21, 7, 2, 4, "y"); a.rect(23, 7, 2, 4, "Y")
    a.rect(19, 4, 10, 3, "Y"); a.row(4, [(20, 26)], "y"); a.row(6, [(20, 28)], "z")
    a.outline()


@big
def lost(a):
    # an umbrella and a mitten: still here
    a.line(33, 3, 33, 24, "R"); a.line(34, 3, 34, 24, "r"); a.line(35, 4, 35, 24, "s")
    for x, y in ((32, 2), (31, 1), (30, 1), (29, 1), (28, 2), (27, 3), (27, 4), (27, 5)):
        a.dot(x, y, "r"); a.dot(x, y + 1, "R")
    a.dot(33, 2, "r"); a.dot(34, 2, "s"); a.dot(27, 7, "R")
    for y, s in enumerate(((14, 18), (13, 19), (12, 19), (12, 20), (12, 20), (12, 23), (12, 24), (13, 24), (13, 23), (13, 21), (13, 21), (12, 22), (12, 22), (12, 22))):
        a.row(5 + y, [s], "t" if y < 11 else "U")
    for y in range(6, 15): a.dot(13, y, "u")
    a.row(7, [(15, 17)], "U"); a.row(8, [(14, 18)], "U"); a.row(9, [(15, 17)], "U"); a.row(10, [(16, 16)], "U")
    a.box(24, 14, 10, 10, 13, "#4c2c1e", "c", "b")
    a.swap((4, 30, 24, 47), "c", "b", lambda x, y: (x + y) % 2 and y - (x - 4) // 2 > 32)
    a.swap((24, 24, 44, 47), "b", "B", lambda x, y: (x + y) % 2 and y + (x - 24) // 2 > 40)
    a.poly([(4, 24), (23, 34), (17, 39), (0, 29)], "C"); a.line(4, 24, 23, 34, "k"); a.line(1, 30, 17, 38, "F")
    a.poly([(24, 34), (43, 24), (47, 28), (30, 38)], "c"); a.line(24, 34, 43, 24, "k"); a.line(30, 37, 46, 29, "b")
    a.outline()
    mark = [".kkkk.", "kk..kk", "....kk", "...kk.", "..kk..", "..kk..", "......", "..kk.."]
    for v, r in enumerate(mark):  # stencilled on the side
        for x, k in enumerate(r):
            if k != ".": a.dot(8 + x, 32 + v + x // 2 - 1, "z")


@big
def hall(a):
    # a door, open, and what's behind it
    a.rect(8, 2, 32, 43, "l"); a.rect(9, 3, 30, 42, "p"); a.row(2, [(8, 39)], "W"); a.line(8, 2, 8, 44, "W")
    a.rect(12, 6, 24, 39, "k")
    a.rect(13, 7, 22, 38, "m")
    a.poly([(13, 7), (34, 7), (28, 16), (20, 16)], "l"); a.poly([(17, 9), (30, 9), (27, 13), (21, 13)], "W")
    a.poly([(13, 7), (20, 16), (20, 27), (13, 44)], "n"); a.poly([(34, 7), (28, 16), (28, 27), (34, 44)], "M")
    a.poly([(20, 27), (28, 27), (34, 44), (13, 44)], "t"); a.rect(20, 16, 9, 11, "m"); a.rect(22, 18, 5, 9, "k"); a.rect(23, 19, 3, 8, "C")
    a.swap((13, 27, 34, 44), "t", "u", lambda x, y: (x + y) % 2 and abs(x - 24) < (y - 24) * 0.4)
    a.oval(30.5, 17.5, 2.4, 2.9, "r"); a.dot(30, 16, "s"); a.line(30, 21, 30, 28, "N")
    a.poly([(13, 7), (3, 1), (3, 46), (13, 44)], "b")  # the door itself
    a.poly([(12, 7), (4, 2), (4, 45), (12, 43)], "c"); a.line(4, 2, 4, 45, "C")
    a.poly([(10, 11), (6, 9), (6, 22), (10, 23)], "b"); a.poly([(10, 27), (6, 27), (6, 40), (10, 39)], "b")
    a.rect(10, 24, 2, 2, "y")
    a.rect(8, 45, 32, 1, "D")
    a.outline()


# ---------------------------------------------------------------- the menu

@big
def board(a):
    # who's in: a board with a peg for everybody
    a.rect(4, 6, 40, 36, "B"); a.rect(4, 6, 39, 35, "b"); a.row(6, [(4, 42)], "C"); a.line(4, 6, 4, 40, "C")
    a.rect(7, 9, 33, 29, "k"); a.rect(8, 10, 32, 28, "T"); a.row(37, [(8, 39)], "t"); a.line(39, 10, 39, 37, "t")
    a.rect(10, 12, 13, 2, "U"); a.rect(26, 12, 4, 2, "U"); a.rect(33, 12, 5, 2, "U"); a.row(15, [(8, 39)], "u")
    for k, inn in enumerate((1, 0, 0, 1, 0)):
        y = 18 + 4 * k
        a.rect(10, y, (12, 9, 13, 10, 8)[k], 2, "w")
        x = 27 if inn else 34
        a.rect(x, y - 1, 3, 3, "r" if inn else "d"); a.dot(x, y - 1, "s" if inn else "l")
        a.dot(34 if inn else 27, y, "k"); a.dot(35 if inn else 28, y, "k")
        if k < 4: a.swap((8, y + 2, 39, y + 2), "T", "t", lambda x, y: x % 2)
    a.outline()


def machine(a, glass):
    a.box(26, 21, 10, 10, 6, lambda i, j: "#fffdf5" if j == 9 or i == 0 else "l", lambda u, v: "l" if v == 0 else "k" if v == 3 and u > 8 else "x" if (u, v) == (3, 3) else "p", "d")
    a.box(31, 5, 6, 5, 17, "p", "p", "D")  # the back of the tube

    def front(u, v):
        if v == 0 or u == 0: return "w"
        if u < 2 or u > 19 or v < 3 or v > 18: return "l"
        if u in (2, 19) or v in (3, 18): return "k"
        return glass(u - 3, v - 4)

    a.box(20, 1, 11, 6, 21, lambda i, j: "w" if i == 0 or j == 5 else "l", front, lambda u, v: "D" if v > 4 and v % 3 == 0 and 2 < u < 10 else "d")
    a.outline()


@big
def night(a):
    # the machine that runs all night
    path = (2, 4, 3, 6, 5, 8, 7, 9, 8, 10, 9, 9, 10, 9, 10, 10)
    machine(a, lambda x, y: "U" if y == path[x] else "u" if y == path[x] + 1 else "t" if y == 10 and x % 2 else "T")


@big
def display(a):
    # the same machine, showing what it can do
    machine(a, lambda x, y: "WyUvnrii"[x // 2] if y < 10 else "irkUkWkk"[x // 2] if y > 10 else "k")


@big
def system(a):
    # the same machine again, showing what it's made of: something heavy in the middle and two going round it
    ring = {(4, 3), (3, 4), (2, 5), (2, 6), (3, 7), (4, 8), (5, 9), (6, 9), (7, 9), (8, 9), (9, 9), (10, 9), (11, 8), (12, 7), (13, 6), (13, 5), (12, 4), (11, 3), (10, 2), (9, 2), (8, 2), (7, 2), (6, 2), (5, 2)}
    def glass(x, y):
        if (x, y) in ((3, 3), (4, 3), (3, 4), (4, 4)): return "W" if (x, y) == (3, 3) else "A"
        if (x, y) in ((11, 7), (12, 7), (11, 8), (12, 8)): return "W" if (x, y) == (11, 7) else "s"
        if (x, y) in ((7, 5), (8, 5), (7, 6), (8, 6)): return "y" if (x, y) == (7, 5) else "o"
        return "j" if (x, y) in ring else "I"
    machine(a, glass)


@big
def web(a):
    # a globe on a stand, as it was
    import math
    a.oval(24, 43.5, 11, 3.2, "z"); a.oval(24, 42.5, 11, 3.2, "Y"); a.oval(22.5, 42, 7, 1.6, "y"); a.rect(22, 37, 5, 6, "z"); a.rect(22, 37, 2, 6, "y")
    land = ["................................", ".....#####.......####...........", "...########....#########..###...", "..#########...############.###..", "...#######...###############....", "....####......##############....", ".....###.....######..######.....", "......##.....#######..###.......", ".......###...########...#.......", "........####..######.......##...", "........#####..####......#####..", ".........####...###......#####..", ".........###....##.........#....", "..........#.....................", "................................", "...######...#########..######..."]
    def ball(dx, dy, x, y):
        z = max(0, 1 - dx * dx - dy * dy) ** 0.5
        lit = (-0.55 * dx - 0.6 * dy + 0.6 * z) * 4 + ((x + y) % 2) * 0.7
        c, s = math.cos(0.38), math.sin(0.38)
        X, Y = dx * c - dy * s, dx * s + dy * c
        lat, lon = math.asin(max(-1, min(1, Y))), math.atan2(X, max(z, 1e-6))
        g = land[min(15, int((lat / math.pi + 0.5) * 16))][int((lon / (2 * math.pi) + 0.36) * 32) % 32] == "#"
        tones = ("V", "V", "v", "x") if g else ("I", "e", "a", "A")
        return tones[0] if lit < -0.2 else tones[1] if lit < 0.9 else tones[2] if lit < 2.6 else tones[3]
    a.oval(24, 20, 16.4, 16.4, "a", ball)
    a.outline()
    for k in range(-56, 83):
        t = math.radians(k * 1.42 + 8)
        for r, c in ((18.6, "Y"), (19.5, "z"), (17.8, "k"), (20.4, "k")):
            x, y = round(24 + r * math.cos(t)), round(20 + r * math.sin(t))
            if a.at(x, y)[3] == 0 or c != "k": a.dot(x, y, c)
    a.rect(35, 5, 3, 3, "y"); a.rect(14, 35, 3, 3, "Y")


@big
def card(a):
    # the time clock
    a.poly([(7, 6), (12, 2), (43, 2), (38, 6)], "l"); a.poly([(38, 6), (43, 2), (43, 39), (38, 45)], "D")
    a.rect(7, 6, 31, 40, "p"); a.row(6, [(7, 37)], "w"); a.line(7, 6, 7, 45, "w"); a.row(45, [(8, 37)], "d")
    a.oval(22, 19, 11, 11, "k"); a.oval(22, 19, 10, 10, "w"); a.oval(22.5, 19.5, 9, 9, "#fffdf5")
    for x, y in ((22, 11), (22, 27), (14, 19), (30, 19), (18, 12), (26, 12), (15, 15), (29, 15), (15, 23), (29, 23), (18, 26), (26, 26)): a.dot(x, y, "D")
    a.line(22, 19, 26, 21, "k"); a.line(22, 20, 26, 22, "k"); a.line(22, 19, 28, 15, "k"); a.dot(22, 19, "r"); a.dot(23, 19, "r")
    a.rect(12, 33, 21, 4, "k"); a.row(33, [(12, 32)], "D")
    a.rect(15, 34, 15, 12, "C"); a.rect(15, 34, 15, 2, "R"); a.line(15, 36, 15, 45, "#fff4d6"); a.line(29, 36, 29, 45, "H")
    for y in (38, 40, 42, 44): a.row(y, [(17, 21), (23, 27)], "H")
    a.row(38, [(17, 21)], "R"); a.row(40, [(17, 20)], "R")
    a.outline()


@big
def heat(a):
    # the thermostat
    def ring(dx, dy, x, y):
        lit = -dx - dy + ((x + y) % 2) * 0.35
        return "w" if lit > 1.05 else "l" if lit > 0.4 else "p" if lit > -0.5 else "d" if lit > -1.05 else "D"
    a.oval(23.5, 23.5, 21, 21, "p", ring); a.oval(23.5, 23.5, 16.5, 16.5, "D"); a.oval(23.5, 23.5, 15.6, 15.6, "w")
    import math
    for k in range(11):
        t = math.radians(150 + 24 * k)
        c = "r" if k > 7 else "k" if k % 2 == 0 else "d"
        a.line(round(23.5 + 13.5 * math.cos(t)), round(23.5 + 13.5 * math.sin(t)), round(23.5 + 11 * math.cos(t)), round(23.5 + 11 * math.sin(t)), c)
    a.line(23, 24, 31, 14, "R"); a.line(24, 24, 32, 14, "r"); a.line(23, 23, 31, 13, "r")
    a.oval(23.5, 23.5, 3.2, 3.2, "D"); a.rect(22, 22, 2, 2, "p")
    a.rect(17, 30, 14, 7, "k"); a.rect(18, 31, 12, 5, "T")
    for x, r in ((19, ("UU", ".U", "UU", "U.", "UU")), (23, ("U.", "UU", ".U", ".U", ".U")), (27, ("UU", "UU", "..", "..", ".."))):
        for y, s in enumerate(r):
            for i, k in enumerate(s):
                if k == "U": a.dot(x + i, 31 + y, "U")
    a.outline()


@big
def field(a):
    # two signs in a field, not quite agreeing
    a.oval(23.5, 45, 22, 9, "v", lambda dx, dy, x, y: "x" if dx * 0.7 + dy < -0.72 + ((x + y) % 2) * 0.16 else "v" if dx + dy < 0.35 + ((x + y) % 2) * 0.3 else "V")
    for y in range(47, 48): a.row(y, [(0, 47)], None)
    a.rect(22, 5, 4, 37, "b"); a.rect(22, 5, 1, 37, "c"); a.rect(25, 5, 1, 37, "B"); a.row(5, [(22, 25)], "C")
    a.outline()
    def board(x0, x1, y, way, fill, lite, dark):
        w = 10
        for k in range(w):
            tip = min(k, w - 1 - k) + 1
            a.row(y + k, [(x0, x1 + tip) if way > 0 else (x0 - tip, x1)], lite if k == 0 else dark if k == w - 1 else fill)
    board(9, 36, 9, 1, "w", "W", "p"); board(13, 38, 23, -1, "w", "W", "p")
    a.outline()
    word = ("k.k.kkk.kkkkk.kkk", "k.k.k.k.k.k.k.k..", "kkk.k.k.k.k.k.kk.", "k.k.k.k.k.k.k.k..", "k.k.kkk.k.k.k.kkk")
    for x0, y0 in ((13, 12), (17, 26)):
        for y, r in enumerate(word):
            for x, k in enumerate(r):
                if k == "k": a.dot(x0 + x, y0 + y, "t")
    for x, y in ((8, 40), (15, 42), (34, 41), (40, 43)): a.line(x, y, x, y - 3, "V"); a.dot(x + 1, y - 2, "x")


@big
def plain(a):
    # one page, nothing on it but text
    a.poly([(9, 3), (30, 3), (39, 12), (39, 45), (9, 45)], "w"); a.poly([(30, 3), (39, 12), (30, 12)], "l")
    a.line(30, 3, 30, 12, "k"); a.line(30, 12, 39, 12, "k"); a.line(30, 3, 39, 12, "k"); a.line(31, 11, 37, 11, "d")
    a.line(38, 13, 38, 44, "p"); a.row(44, [(10, 38)], "p"); a.row(45, [(9, 39)], "d"); a.line(39, 13, 39, 45, "d")
    a.rect(13, 9, 13, 2, "k")
    for y, w in ((16, 34), (18, 32), (20, 34), (22, 33), (24, 26), (28, 34), (30, 31), (32, 34), (34, 33), (36, 22)): a.row(y, [(13, w)], "D")
    a.outline()


@big
def out(a):
    # the moon over the car park
    for y in range(48):
        for x in range(48):
            if (x - 21) ** 2 + (y - 22) ** 2 <= 18.4 ** 2 and (x - 30) ** 2 + (y - 16) ** 2 > 15.2 ** 2:
                e = (x - 21) ** 2 + (y - 22) ** 2
                lit = -(x - 12) * 0.05 - (y - 28) * 0.05 + ((x + y) % 2) * 0.35
                a.dot(x, y, "W" if lit > 0.55 else "#f7ecc8" if lit > 0 else "C" if lit > -0.55 else "F")
    for x, y in ((9, 21), (10, 21), (9, 22), (10, 22), (14, 33), (15, 33), (16, 34), (14, 34), (15, 34), (15, 35), (23, 36), (24, 36), (23, 37), (8, 28)): a.dot(x, y, "F")
    a.outline()
    for cx, cy, n in ((34, 14, 4), (41, 25, 2), (29, 23, 2)):
        for k in range(-n, n + 1):
            a.dot(cx + k, cy, "J" if abs(k) == n else "W"); a.dot(cx, cy + k, "J" if abs(k) == n else "W")


@big
def im(a):
    # two people talking, or about to
    def balloon(x, y, w, h, c, lite, dark, tail):
        a.rect(x + 2, y, w - 4, h, c); a.rect(x, y + 2, w, h - 4, c); a.rect(x + 1, y + 1, w - 2, h - 2, c)
        a.row(y, [(x + 2, x + w - 3)], lite); a.line(x, y + 2, x, y + h - 3, lite); a.dot(x + 1, y + 1, lite)
        a.row(y + h - 1, [(x + 2, x + w - 3)], dark); a.line(x + w - 1, y + 2, x + w - 1, y + h - 3, dark); a.dot(x + w - 2, y + h - 2, dark)
        for k in range(7): a.row(y + h + k, [(tail - (k if tail < 24 else 0), tail + 6 - (k if tail < 24 else 0) - k) if tail < 24 else (tail + k, tail + 6)], c if k < 6 else dark)
    balloon(17, 4, 28, 20, "r", "s", "R", 33); a.outline()
    balloon(3, 17, 28, 20, "u", "U", "t", 11); a.outline()
    def arrow(x, y, up):
        for k in range(12): a.rect(x + 3, y + k, 3, 1, "w")
        for k in range(5): a.row(y + (k if up else 11 - k), [(x + 4 - k, x + 4 + k)], "w")
    arrow(12, 21, False); arrow(34, 8, True)


@big
def missing(a):
    # nobody has seen this person
    a.poly([(5, 7), (33, 3), (37, 34), (9, 38)], "w"); a.poly([(8, 10), (31, 7), (33, 25), (10, 28)], "D"); a.poly([(9, 11), (30, 8), (32, 24), (11, 27)], "J")
    a.poly([(12, 27), (14, 21), (20, 19), (27, 19), (31, 24)], "i"); a.oval(20.5, 15, 4, 4.8, "i"); a.line(12, 32, 32, 29, "d"); a.line(12, 35, 26, 33, "d")
    a.rect(17, 1, 4, 7, "d"); a.rect(18, 2, 2, 5, "l")
    a.outline()
    a.poly([(33, 36), (36, 33), (46, 43), (43, 46)], "b"); a.line(35, 34, 45, 44, "c"); a.poly([(32, 34), (34, 32), (37, 35), (35, 37)], "p")
    a.outline()
    a.oval(28, 28, 10.5, 10.5, "k"); a.oval(28, 28, 9.6, 9.6, "p"); a.oval(28.5, 28.5, 8.4, 8.4, "d"); a.oval(28, 28, 8, 8, "k")
    a.oval(28, 28, 7.4, 7.4, "A", lambda dx, dy, x, y: "W" if dx + dy < -0.9 else "A" if dx + dy < 0.35 or (x + y) % 2 else "a")
    q = ["..iiii..", ".ii..ii.", ".....ii.", "....ii..", "...ii...", "...ii...", "........", "...ii...", "...ii..."]
    for y, r in enumerate(q):
        for x, k in enumerate(r):
            if k == "i": a.dot(24 + x, 24 + y, "i")


@big
def disc(a):
    # eighty free hours
    import math
    def sheen(dx, dy, x, y):
        r = (dx * dx + dy * dy) ** 0.5
        if r < 0.13: return None
        if r < 0.32: return "l" if dx + dy < 0 else "p"
        if r < 0.36: return "d"
        t = (math.degrees(math.atan2(dy, dx)) + 360 + 45) % 180
        k = t / 180 * 9 + ((x + y) % 2) * 0.6
        ring = ("W", "l", "J", "A", "U", "x", "y", "s", "N", "l")
        return ring[min(9, int(k))] if r < 0.95 else "w" if dx + dy < 0 else "d"
    a.oval(23.5, 23.5, 22, 22, "l", sheen); a.outline()


# ---------------------------------------------------------------- messages, 32 square

MID = {}


def mid(f):
    a = Art(32)
    f(a)
    MID[f.__name__.rstrip("_")] = a.im
    return f


@mid
def note(a):
    # something to know
    a.oval(15.5, 13, 14, 12, "w"); a.poly([(12, 23), (19, 24), (10, 30)], "w")
    for y in range(32):
        for x in range(32):
            if a.at(x, y)[3] and not a.at(x + 2, y + 1)[3]: a.dot(x, y, "J")
    a.outline("k")
    a.rect(14, 5, 4, 3, "i"); a.rect(13, 10, 5, 2, "i"); a.rect(14, 10, 4, 9, "i"); a.rect(12, 18, 8, 2, "i")


@mid
def warn(a):
    # something to notice
    for y in range(26): a.row(3 + y, [(round(15.5 - y * 0.56), round(15.5 + y * 0.56))], "o")
    for y in range(3, 25): a.dot(round(15.5 - y * 0.56) + 1, 3 + y, "C")
    a.row(27, [(3, 29)], "O"); a.row(28, [(2, 29)], "O")
    for y in range(4, 24): a.dot(round(15.5 + y * 0.56) - 0, 3 + y, "O")
    a.outline()
    a.rect(14, 11, 4, 8, "k"); a.rect(15, 19, 2, 2, "k"); a.rect(14, 23, 4, 3, "k")


@mid
def stop(a):
    # something that didn't work
    a.oval(15.5, 15.5, 14.2, 14.2, "R", lambda dx, dy, x, y: "s" if dx + dy < -1.15 else "r" if dx + dy < 0.35 + ((x + y) % 2) * 0.3 else "R")
    a.outline()
    for k in range(12):
        for j in range(4): a.dot(10 + k + (j % 2), 10 + k + (0 if j < 2 else 1) - 0, "w"); a.dot(21 - k + (j % 2), 10 + k + (0 if j < 2 else 1), "w")


@mid
def what(a):
    # something to decide
    a.oval(15.5, 13, 14, 12, "w"); a.poly([(12, 23), (19, 24), (10, 30)], "w")
    for y in range(32):
        for x in range(32):
            if a.at(x, y)[3] and not a.at(x + 2, y + 1)[3]: a.dot(x, y, "U")
    a.outline()
    for y, r in enumerate(["..ttttt..", ".tttttttt", ".ttt..ttt", "......ttt", ".....ttt.", "....ttt..", "....tt...", "....tt...", ".........", "....tt...", "....tt..."]):
        for x, k in enumerate(r):
            if k == "t": a.dot(11 + x, 6 + y + (y > 7), "t")


# ---------------------------------------------------------------- 16 square, for menus and title bars

for name, text in {
    "papers": """
....kkkkkk......
...kwwwwwwk.....
...kweeewwk.....
..kkwwwwwwkk....
..kwkddddwkwk...
..kwkwwwwwkwk...
..kwkdddwwkwk...
.kkwkwwwwwkwkk..
.kckkkkkkkkkbk..
.kccccccccccbk..
.kcbbbbbbbbbbk..
.kcbbbyyybbbbk..
.kcbbbbbbbbbbk..
.kbBBBBBBBBBBk..
..kkkkkkkkkkk...
................""",
    "cv": """
................
....kkkkkkk.....
...kwwwwwwwk....
.kkkwnnwkkwk....
kFFkwhhwwwwk....
kFFkwMMwddwkk...
kFFkwwwwwwwkFk..
kFkkkkkkkkkkkkkk
kFkffffffffffffk
kkfffffffffffFk.
kkffffffffffFFk.
kfffffffffffFk..
kffffffffffFFk..
kFFFFFFFFFFFk...
kkkkkkkkkkkkk...
................""",
    "about": """
.....tt..uu.....
......tuut......
.....kkkkkk.....
...kkkkddkkkkk..
...kwwwwwwwwwk..
...ktttttttttk..
...ktuUuUuuttk..
...kwwwwwwwwwk..
...kwkkkkwkkwk..
...kwkBBkwwwwk..
...kwkhhkwddwk..
...kwkBBkwwwwk..
...kwkMMkwddwk..
...kwwwwwwwwpk..
....kkkkkkkkk...
................""",
    "archive": """
................
...kkkkkkkkkk...
..kCCCCCCCCCgk..
.kCffffffffFFgk.
.kFFFFFFFFFFggk.
.kkkkkkkkkkkkkk.
..kfffffffffFk..
..kfkkkkkkkfFk..
..kfkwwwwwkfFk..
..kfkweeewkfFk..
..kfkwwwwwkfFk..
..kfkkkkkkkfFk..
..kffffffffFFk..
..kFFFFFFFFFgk..
..kkkkkkkkkkkk..
................""",
    "talks": """
......kkkk......
.kkkkkkkkkkkkkk.
.kDDDDDDDDDDDDk.
.kwwwwwwwwwwwwk.
.kwrwwwwwwwwwwk.
.kwrwwwwwwwwwwk.
.kwwrwwwwrrrrwk.
.kwwrwwwrwwwwwk.
.kwwwrrrwwwwwwk.
.kwuwuwuwuwuwwk.
.kppppppppppppk.
.kkkkkkkkkkkkkk.
.....kDddDk.....
....kDkddkDk....
...kDk.kk.kDk...
...kk......kk...""",
    "ask": """
......kkkk......
.....kyYYzk.....
......kYzk......
....kkkkkkkk....
...kyyyYYYYzk...
..kyWyyYYYYYzk..
..kyWyYYYYYYzk..
.kyyyyYYYYYYYzk.
.kyyyYYYYYYYYzk.
.kyyyYYYYYYYYzk.
.kYYYYYYYYYYzzk.
kkkkkkkkkkkkkkkk
kcbbbbbbbbbbbbBk
kBBBBBBBBBBBBBBk
.kkkkkkkkkkkkkk.
................""",
    "lost": """
..........kkk...
...kkk...krrsk..
..ktuuk..krkksk.
..kuUukkkkk.ksk.
..kuuuttk...ksk.
..ktuuukk...ksk.
kkkkkkkkkkkkkkkk
kCCCCCCCccccccck
.kkkkkkkkkkkkkk.
.kcccckkkcccbbk.
.kccckccckccbbk.
.kccccccckccbbk.
.kcccccckcccbbk.
.kcccccccccbbbk.
.kbbbbbkbbbbBBk.
.kkkkkkkkkkkkkk.""",
    "hall": """
.kkkkkkkkkkkkkk.
.kCkpppppppppdk.
.kckkkkkkkkkkdk.
.kcckllWWWlMkdk.
.kcccknllMMMkdk.
.kcccknkkkMMkdk.
.kcccknkCkrrkdk.
.kcccknkCkrrkdk.
.kccyknkCkMMkdk.
.kcccknkCkMMkdk.
.kcccknuttMMkdk.
.kccckuttttMkdk.
.kccckuuttttkdk.
.kcckkttttttkdk.
.kckkkkkkkkkkdk.
.kk..........k..""",
    "board": """
kkkkkkkkkkkkkkkk
kCCCCCCCCCCCCCbk
kCkkkkkkkkkkkkBk
kCkUUUUTUUTUUkBk
kCkuuuuuuuuuukBk
kCkwwwwTrrTTTkBk
kCkTTTTTTTTTTkBk
kCkwwwTTTTTddkBk
kCkTTTTTTTTTTkBk
kCkwwwwTTTTddkBk
kCkTTTTTTTTTTkBk
kCkwwTTTrrTTTkBk
kCkkkkkkkkkkkkBk
kbBBBBBBBBBBBBBk
kkkkkkkkkkkkkkkk
................""",
    "night": """
................
.kkkkkkkkkkkkk..
.kwwwwwwwwwwldk.
.kwkkkkkkkkkldk.
.kwkUTTTTTTkldk.
.kwkTUTTTTTkldk.
.kwkTTUUTTTkldk.
.kwkTTTTUUUkldk.
.kwkTTTTTTTkldk.
.kwkkkkkkkkkldk.
.klllllllllxldk.
.kkkkkkkkkkkkk..
.kwwwwwwwwwwwwk.
.klllllllkkkkdk.
.kddddddddddddk.
.kkkkkkkkkkkkkk.""",
    "display": """
................
.kkkkkkkkkkkkk..
.kwwwwwwwwwwldk.
.kwkkkkkkkkkldk.
.kwkWyUvnriikdk.
.kwkWyUvnriikdk.
.kwkWyUvnriikdk.
.kwkWyUvnriikdk.
.kwkWyUvnriikdk.
.kwkirkUkWkkkdk.
.klllllllllxldk.
.kkkkkkkkkkkkk..
.kwwwwwwwwwwwwk.
.klllllllkkkkdk.
.kddddddddddddk.
.kkkkkkkkkkkkkk.""",
    "system": """
................
.kkkkkkkkkkkkk..
.kwwwwwwwwwwldk.
.kwkkkkkkkkkldk.
.kwkIIjjjIIkldk.
.kwkAjIIIjIkldk.
.kwkjIIoIIjkldk.
.kwkIjIIIjskldk.
.kwkIIjjjIIkldk.
.kwkkkkkkkkkldk.
.klllllllllxldk.
.kkkkkkkkkkkkk..
.kwwwwwwwwwwwwk.
.klllllllkkkkdk.
.kddddddddddddk.
.kkkkkkkkkkkkkk.""",
    "web": """
.....kkkkk..kk..
...kkAAxxvkkYYk.
..kxxAAAvvVkkYk.
.kxxxAAavvvVkYk.
.kxxAAaavvvVkkYk
kaxxAaaaavVVVkYk
kaavaaaaaavVVkYk
kaaavvaaaeeeekYk
kaaavvvaaeeeIkYk
.kaaavvVeeeIkkYk
.keaavVVeeeIkYk.
..keevVeeIIkYYk.
...kkeeIIkkYYk..
.....kkkkkYYk...
...kkkYYYkkk....
...kYYYYYYzk....""",
    "card": """
..kkkkkkkkkkkk..
.kwwwwwwwwwwkDk.
.kwllkkkkllpkDk.
.kwlkwwwwklpkDk.
.kwkwwkwwwkpkDk.
.kwkwwkwwwkpkDk.
.kwkwwkkkwkpkDk.
.kwkwwwwwwkpkDk.
.kwlkwwwwklpkDk.
.kwllkkkkllpkDk.
.kwkkkkkkkkpkDk.
.kwkRRRRRRkpkDk.
.kwlkCrrCkppkkk.
.kwlkCCCCkppkk..
.kkkkCrrCkkkk...
....kkkkkk......""",
    "heat": """
....kkkkkkkk....
..kkwwwwwwpdkk..
.kwwwkkkkkkpddk.
.kwkkwwkwwwkkdk.
kwwkwwwwwwrwkpdk
kwkwkwwwwrwwrkdk
kwkwwwwwrwwwwkdk
kwkkwwwkkwwwrkdk
kwkwwwwkkwwwwkdk
kwkwwwwwwwwwrkdk
kppkkkkkkkkkkddk
kppkkUUTUTTkkddk
.kpkkTUTUUTkkdk.
.kpdkkkkkkkkddk.
..kkddddddddkk..
....kkkkkkkk....""",
    "field": """
.......kk.......
......kcbk......
.kkkkkkkkkkkkk..
.kwwwwwwwwwwwwk.
.kwtttttttttwwwk
.kwwwwwwwwwwwwk.
.kkkkkkkkkkkkk..
..kkkkkkkkkkkkk.
.kwwwwwwwwwwwwk.
kwwwtttttttttwk.
.kwwwwwwwwwwwwk.
..kkkkkkkkkkkkk.
......kcbk......
..xxxxkcbkvvvv..
.xvvvvkcbkvvVVV.
xvvvvvkkkkVVVVVV""",
    "plain": """
..kkkkkkkkk.....
..kwwwwwwwkk....
..kwkkkkwwkwk...
..kwwwwwwwkkkk..
..kwDDDDwwwwwk..
..kwwwwwwwwwpk..
..kwDDDDDDDwpk..
..kwwwwwwwwwpk..
..kwDDDDDDwwpk..
..kwwwwwwwwwpk..
..kwDDDDDDDwpk..
..kwwwwwwwwwpk..
..kwDDDDwwwwpk..
..kwppppppppdk..
..kkkkkkkkkkkk..
................""",
    "out": """
................
.....kkkk.......
...kkWWk....W...
..kWWWk....WWW..
..kWWk......W...
.kWWWk..........
.kWWWk....J.....
.kWWWWk.........
.kWWCCk......J..
.kWCCCCk........
..kCCCCCkk..kk..
..kFCCCCCCkkCk..
...kFFCCCCCCk...
....kkFFFFkk....
......kkkk......
................""",
    "im": """
.....kkkkkkkkkk.
....ksssssssssRk
....ksrrrrrwrrRk
....ksrrrrwwwrRk
.kkkkkkkkkrwrrRk
kUUUUUUUUUkwrrRk
kUuuuwuuutkwrrRk
kUuuuwuuutkrrrRk
kUuuuwuuutkRRRRk
kUuwwwwwutkkkRk.
kUuuwwwuutk.kRk.
kUuuuwuuutk..kk.
ktttttttttk.....
.kkktukkkk......
..ktukk.........
..kkk...........""",
    "missing": """
..kkkkkkkkkk....
..kwwwwwwwwk....
..kwkkkkkkwk....
..kwkJiiJkwk....
..kwkJiiJkwk....
..kwkJJJkkkk....
..kwkiikAAAAk...
..kwkkkAWAAAAk..
..kwwwkWAiiAak..
..kwddkAAAiAak..
..kwwwkAAiAaak..
..kwdddkAaaak...
..kwwwwwkkkkkk..
..kkkkkkkkkkbck.
............kbck
.............kk.""",
    "disc": """
.....kkkkkk.....
...kkWWJJAAkk...
..kNWWJJAAUUxk..
.kNNlWJJAUUxxyk.
.ksNNlWJAUxxyyk.
kssNNlkkkkxyyssk
kssNNkwwppkysssk
kyssNkwkkpksssNk
kyysskwkkpksNNNk
kyyyskppddkNNllk
.kxyyxkkkkWlNNk.
.kxxyxxUAJJWlNk.
..kxxUUAAJJWWk..
...kkUAAJJWkk...
.....kkkkkk.....
................""",
    "note": """
................
....kkkkkkkk....
..kkwwwwwwwwkk..
.kwwwwwiiwwwwwk.
.kwwwwwiiwwwwJk.
kwwwwwwwwwwwwJJk
kwwwwwiiiwwwwJJk
kwwwwwwiiwwwwJJk
kwwwwwwiiwwwwJJk
.kwwwwwiiwwwJJk.
.kwwwwiiiiwwJJk.
..kkwwJJJJJJkk..
....kwwJkkkk....
....kwwk........
...kwkk.........
...kk...........""",
}.items():
    im = rows(text)
    assert max(map(len, text.strip().split("\n"))) == 16, name
    SMALL[name] = im.im


# ---------------------------------------------------------------- the rest of the furniture: title bars, patterns, pointers

UI = {}
BAYER = [[0, 32, 8, 40, 2, 34, 10, 42], [48, 16, 56, 24, 50, 18, 58, 26], [12, 44, 4, 36, 14, 46, 6, 38], [60, 28, 52, 20, 62, 30, 54, 22],
         [3, 35, 11, 43, 1, 33, 9, 41], [51, 19, 59, 27, 49, 17, 57, 25], [15, 47, 7, 39, 13, 45, 5, 37], [63, 31, 55, 23, 61, 29, 53, 21]]


def blend(w, h, a, b, along, name):
    """From one color to another in one-pixel dots, the way 256 colors had to do it."""
    im = Image.new("RGB", (w, h))
    for y in range(h):
        for x in range(w):
            t = (x if along == "x" else y) / ((w if along == "x" else h) - 1)
            im.putpixel((x, y), rgba(b if t * 1.02 - 0.01 > (BAYER[y % 8][x % 8] + 0.5) / 64 else a)[:3])
    UI[name] = im.quantize(4)


blend(320, 32, "#1f585c", "#8a6289", "x", "lit-dots")
blend(320, 32, "#5b5660", "#948d86", "x", "unlit")
blend(32, 320, "#1f585c", "#8a6289", "y", "spine-dots")


def tile(name, text, **k):
    r = text.strip().split()
    im = Image.new("RGBA", (len(r[0]), len(r)), (0, 0, 0, 0))
    for y, row in enumerate(r):
        for x, c in enumerate(row):
            if c != ".":
                im.putpixel((x, y), rgba(k.get(c, c)))
    UI[name] = im


tile("hatch", "Wp pW")  # a button that's been left down, and the trough of a scroll bar
tile("veil", "t. .t")  # laid over an icon that's been picked
tile("check", "W. .W")  # the frame that follows the pointer when a window's being moved
tile("shadow", "k. .k")  # what a window drops on whatever's behind it
tile("grip", "...........W ..........Wd .........Wdd ........Wdd. .......Wdd.W ......Wdd.Wd .....Wdd.Wdd ....Wdd.Wdd. ...Wdd.Wdd.W ..Wdd.Wdd.Wd .Wdd.Wdd.Wdd Wdd.Wdd.Wdd.")
tile("weave", "mmmmmmmm mnmmmmmm mmmmmmmm mmmmmnmm", m="#6f5270", n="#7c5d7d")  # the wallpaper behind the ordinary pages
stars = Image.new("RGB", (96, 96), rgba("#140e34")[:3])
for x, y, c in ((7, 11, "W"), (31, 5, "J"), (58, 17, "W"), (83, 8, "s"), (19, 37, "J"), (44, 41, "W"), (71, 33, "y"), (90, 51, "W"), (12, 63, "s"), (37, 70, "W"), (62, 60, "J"), (80, 77, "W"), (25, 88, "y"), (52, 85, "J"), (4, 82, "W")):
    stars.putpixel((x, y), rgba(c)[:3])
for x, y in ((44, 41), (83, 8), (37, 70)):
    for i, j in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        stars.putpixel((x + i, y + j), rgba("#6a5cc0")[:3])
UI["stars"] = stars
hazard = Image.new("RGB", (16, 16))
for y in range(16):
    for x in range(16):
        hazard.putpixel((x, y), rgba("y" if (x + y) % 16 < 8 else "k")[:3])
UI["hazard"] = hazard

# the free disc, turning: twelve frames side by side
reel = Image.new("RGBA", (960, 80), (0, 0, 0, 0))
for frame in range(12):
    import math

    a = Art(80)

    def sheen(dx, dy, x, y, turn=frame * 15):
        r = (dx * dx + dy * dy) ** 0.5
        if r < 0.12: return None
        if r < 0.15: return "d"
        if r < 0.32: return "l" if dx + dy < 0 else "p"
        if r < 0.35: return "d"
        t = (math.degrees(math.atan2(dy, dx)) + 720 + 45 - turn) % 180
        k = t / 180 * 9 + ((x + y) % 2) * 0.6
        return ("W", "l", "J", "A", "U", "x", "y", "s", "N", "l")[min(9, int(k))] if r < 0.96 else "w" if dx + dy < 0 else "d"

    a.oval(39.5, 39.5, 38, 38, "l", sheen)
    a.outline()
    reel.paste(a.im, (frame * 80, 0))
UI["disc"] = reel.quantize(32)

POINTERS = {
    "arrow": """
k...........
kk..........
kWk.........
kWWk........
kWWWk.......
kWWWWk......
kWWWWWk.....
kWWWWWWk....
kWWWWWWWk...
kWWWWWWWWk..
kWWWWWWWWWk.
kWWWWWWkkkkk
kWWWkWWk....
kWWkkWWk....
kWk..kWWk...
kk...kWWk...
k.....kWWk..
......kWWk..
.......kk...""",
    "hand": """
.....kk..........
....kWWk.........
....kWWk.........
....kWWk.........
....kWWk.........
....kWWkkk.......
....kWWkWWkkk....
....kWWkWWkWWkk..
....kWWkWWkWWkWk.
kkk.kWWkWWkWWkWWk
kWWkkWWWWWWWWkWWk
kWWWkWWWWWWWWWWWk
.kWWkWWWWWWWWWWWk
..kWkWWWWWWWWWWWk
..kWWWWWWWWWWWWWk
...kWWWWWWWWWWWk.
...kWWWWWWWWWWWk.
....kWWWWWWWWWk..
....kWWWWWWWWWk..
.....kWWWWWWWk...
.....kWWWWWWWk...
.....kkkkkkkkk...""",
    "wait": """
kkkkkkkkkkkkk
kWbbbbbbbbbbk
kkkkkkkkkkkkk
.kWWWWWWWWWk.
.kWWWWWWWWWk.
.kWrWrWrWrWk.
.kWWrWrWrWWk.
..kWWrWrWWk..
...kWWrWWk...
....kWrWk....
....kWWWk....
...kWWrWWk...
..kWWWWWWWk..
.kWWWWrWWWWk.
.kWWWWWWWWWk.
.kWWrWrWrWWk.
.kWrrrrrrrWk.
.kWrrrrrrrWk.
kkkkkkkkkkkkk
kWbbbbbbbbbbk
kkkkkkkkkkkkk""",
    "text": """
kkk.kkk
...k...
...k...
...k...
...k...
...k...
...k...
...k...
...k...
...k...
...k...
...k...
...k...
...k...
...k...
kkk.kkk""",
    "walk": """
.......k.......
......kWk......
.....kWWWk.....
....kWWWWWk....
...kWWWWWWWk...
..kWWWWWWWWWk..
.kkkkkWWWkkkkk.
.....kWWWk.....
.....kWWWk.....
..k..kWWWk..k..
.kWk.kWWWk.kWk.
kWWkkkWWWkkkWWk
.kWkkkkkkkkkWk.
..k.........k..""",
}
for name, text in POINTERS.items():
    r = text.strip("\n").split("\n")
    im = Image.new("RGBA", (max(map(len, r)), len(r)), (0, 0, 0, 0))
    for y, row in enumerate(r):
        for x, c in enumerate(row):
            if c != ".":
                im.putpixel((x, y), rgba(c))
    for k in (1, 2, 3):
        UI[f"at-{name}{'' if k == 1 else '-' + str(k)}"] = im.resize((im.width * k, im.height * k), Image.NEAREST)


def sheet(im, zoom=7, cols=6):
    n = max(i.width for i in im.values())
    w = n + 6
    s = Image.new("RGB", (cols * w, -(-len(im) // cols) * w), "#cdc6b4")
    for k, i in enumerate(im.values()):
        s.paste(i, ((k % cols) * w + 3, (k // cols) * w + 3), i)
    return s.resize((s.width * zoom, s.height * zoom), Image.NEAREST)


# a few dots each, so they're written into the styles themselves, and nothing ever waits for one
PATTERNS = {name: UI.pop(name) for name in ("hatch", "veil", "shadow", "check", "grip", "weave", "stars", "hazard", "lit-dots", "unlit", "spine-dots")}

# ---------------------------------------------------------------- the holidays
# Each has its own title bars, something in the box on the Lost & Found icon, the balloon in the hallway one, and perhaps
# something on that door. (When they're up is in _includes/almanac.js, and the hallway itself is in assets/js/season.js.)
HOLIDAYS = {
    "newyear": ("#2c2350", "#94722c", "jJ", """
......W......
.....WWW.....
......W......
......a......
.....aaa.....
.....jja.....
....ajjja....
....aaajj....
...jaaaaaj...
...jjjaaaa...
..aajjjjaaa..
..aaaajjjja..
.yyyyyyyyyyy.
.YYYYYYYYYYY.""", ""),
    "lunar": ("#8c1d23", "#b8862e", "qs", """
.qqqqqqqqq.
.qyqqqqqyq.
.qqyqqqyqq.
.qqqyyyqqq.
.qqqqyqqqq.
.qqqqqqqqq.
.qqqyyyqqq.
.qqqyqyqqq.
.qqqyyyqqq.
.qqqqqqqqq.
.QQQQQQQQQ.""", """
...q...
..qqq..
.qqyqq.
qqyyyqq
.qqyqq.
..qqq..
...q..."""),
    "valentine": ("#8a2846", "#cf6a80", "qs", """
..qqq...qqq..
.qqqqq.qqqqq.
qqWWqqqqqqqqq
qWWqqqqqqqqqQ
qWqqqqqqqqqqQ
qqqqqqqqqqqqQ
.qqqqqqqqqqQ.
..qqqqqqqqQ..
...qqqqqqQ...
....qqqqQ....
.....qqQ.....
......Q......""", """
.qq.qq.
qWqqqqq
qqqqqqQ
.qqqqQ.
..qqQ..
...Q..."""),
    "pi": ("#1f3a78", "#3f8f9c", "aA", """
.....CCCC.....
...CCCCCCCC...
..CCRRRRRRCC..
.CCCCRCCRCCCC.
.CCCCRCCRCCCC.
CCCCRRCCRRCCCC
cCCCCCCCCCCCCc
.cccccccccccc.
.lplplplplplp.
..dddddddddd..""", ""),
    "patrick": ("#1d4a30", "#5a8f46", "vx", """
.....vvv.....
....vxvvv....
....vvvvv....
.vv..vvv..vv.
vxvvvvVvvxvvv
vvvvvvVvvvvvv
.vvvv.V.vvvv.
..vv..V..vv..
......VV.....
.......V.....
.......VV....""", ""),
    "fools": ("#8a6289", "#1f585c", "", "", ""),
    "easter": ("#57468f", "#c07aa6", "As", """
....AAAA....
...AAAAAA...
..AAWAAAAA..
..AWAAAAAA..
.ssssssssss.
.sWssWssWss.
.ssssssssss.
yyyyyyyyyyyy
yryyryyryyry
yyyyyyyyyyyy
AAAAAAAAAAAa
.AAAAAAAAAa.
.AAAAAAAAaa.
...aaaaaa...""", ""),
    "quantum": ("#34286e", "#7a5fc0", "jJ", """
.jjj...jjj.
jWjjj.jWjjj
jjjjj.jjjjj
jjjji.jjjji
.jji...jji.
..i.....i..
..l.....l..
...l.....l.
..l.....l..
...l.....l.""", ""),
    "earth": ("#1c4f80", "#3f8a58", "av", """
....aaaaa....
..aaavvvaaa..
.aavvvvvaaaa.
.avvvvvaaavv.
aavvvvaaavvvv
aaavvaaaavvvv
aaaavaaaaavve
aaavvvaaaaave
aaavvvvaaaaae
.aaavvvaaaae.
.aaavvaaaaee.
..aaavaaaee..
....aeeee....""", ""),
    "fourth": ("#1f3a78", "#a3303a", "eW", """
beeeeeeqqqqqq
beWeWeeWWWWWW
beeWeWeqqqqqq
beWeWeeWWWWWW
beeeeeeqqqqqq
bWWWWWWWWWWWW
bqqqqqqqqqqqq
b............
b............
b............
b............
b............""", """
..eee..
.eWWWe.
eWqqqWe
eWqqqWe
eWqqqWe
.eWWWe.
..qee..
.qq.ee."""),
    "helium": ("#5a4718", "#c49a2c", "yW", """
...yyyyy...
..yyyyyyy..
.yyWWyyyyY.
.yWWyyyyyY.
.yWyyyyyyY.
.yyyyyyyyY.
.yyyyyyyYY.
..yyyyyYY..
...yyyYY...
....yYY....
.....Y.....
....YzY....
.....l.....
....l......""", ""),
    "mole": ("#4a3350", "#8a5a34", "jJ", """
....ddddd....
..ddDDDDDDD..
.dDDDDDDDDDD.
.DDWkDDDWkDD.
.DDkkDDDkkDD.
.DDDDsssDDDD.
DDDDDsssDDDDD
ss.DDDsDDD.ss
sss.DDDDD.sss""", ""),
    "halloween": ("#1d1726", "#b4532a", "oy", """
......V......
.....VV......
..oooVooooo..
.oooooooooooO
ooookooookooO
oookkoookkooO
ooooooooooooO
ookooooookooO
ookkokokkkooO
oookkkkkkoooO
.oooooooooOO.
..OOOOOOOOO..""", """
...V...
.ooooo.
okoookO
oooooOO
okkkkoO
.OOOOO."""),
    "diwali": ("#7a2350", "#c9842a", "Ry", """
......y......
.....yy......
.....yWy.....
....yyWy.....
.....yyy.....
OO....k....OO
ObbbbbbbbbbbO
.ObyObyObyOO.
..OObbbbbOO..
....OOOOO....""", ""),
    "thanksgiving": ("#5c2f1e", "#b5702c", "by", """
......o......
.....ooo.....
.o..ooooo..o.
.oo.ooOoo.oo.
..oooOOooooo.
oooooOOooooo.
.oooooOoooo..
..ooooOooo...
...oooOoo....
....oOoo.....
......O......
......O......""", ""),
    "christmas": ("#1d4634", "#96293a", "rs", """
......qqqq...
....qqqqqqq..
...qqqqqqQqq.
..qqqqqqQ.qqW
..qqqqqqQ.WWW
.qqqqqqqqQ.W.
.qqqqqqqqQ...
WWWWWWWWWWW..
WWWWWWWWWWl..
.lllllllll...""", """
..vVv..
.VqvvV.
vv...vV
Vv...vq
vq...Vv
.VvvqV.
..qqq.."""),
}


def typed(a, text, x, y, middle=False):
    r = text.strip("\n").split("\n")
    if middle:
        x, y = x - max(map(len, r)) // 2, y - len(r) + 1
    for j, row in enumerate(r):
        for i, k in enumerate(row):
            if k != ".":
                a.dot(x + i, y + j, k)


def holiday(name):
    """The colors of the title bars, and what's laid over the two icons."""
    near, far, balloon, thing, door = HOLIDAYS[name]
    blend(320, 32, near, far, "x", "lit")
    blend(32, 320, near, far, "y", "spine")
    over = {}
    if thing:
        a = Art()
        typed(a, thing, 24, 29, middle=True)
        a.outline()
        if name == "christmas":  # and the umbrella's a candy cane
            handle = BIG["lost"].load()
            for y in range(24):
                for x in range(26, 37):
                    if handle[x, y] in [rgba(c) for c in "rRs"]:
                        a.dot(x, y, "q" if (y - (x if y > 4 else 2 * x)) % 6 < 3 else "W")
        over["lost"] = a.im
    if balloon:
        a = Art()
        a.oval(30.5, 17.5, 2.4, 2.9, balloon[0])
        a.dot(30, 16, balloon[1])
        typed(a, door, 5, 13)
        over["hallway"] = a.im
    return near, far, UI.pop("lit"), UI.pop("spine"), over


def written(im):
    png = io.BytesIO()
    im.save(png, "PNG", optimize=True)
    return "data:image/png;base64," + base64.b64encode(png.getvalue()).decode()


def write_out(css):
    text = css.read_text()
    for name, im in PATTERNS.items():
        text, n = re.subn(rf"(--{name}: url\()[^)]*", rf"\g<1>{written(im)}", text, count=1)
        assert n, f"--{name} isn't in {css}"
    css.write_text(text)


MARK = "/* ---- the holidays. From here on it's written by scripts/make_icons.py */\n"


def write_holidays(css):
    rules = []
    for name in HOLIDAYS:
        near, far, lit, spine, over = holiday(name)
        at = f'[data-season="{name}"]'
        rules.append(
            f"{at} {{\n  --near: {near};\n  --far: {far};\n"
            f"  --lit-dots: url({written(lit)});\n  --spine-dots: url({written(spine)});\n}}"
        )
        for icon, im in over.items():
            x, y, right, low = im.getbbox()
            im = im.crop((x, y, right, low))
            im = im.quantize(len(im.getcolors()))
            rules.append(f'{at} .icon[data-open="{icon}"] {{\n  --extra: url({written(im)})\n    {x}px {y}px no-repeat;\n}}')
    text = css.read_text()
    assert MARK in text, f"there's nowhere to put them in {css}"
    css.write_text(text[: text.index(MARK)] + MARK + "\n".join(rules) + "\n")


if __name__ == "__main__":
    out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else "assets/img/i")
    out.mkdir(parents=True, exist_ok=True)
    for name, im in BIG.items():
        im.save(out / f"{name}.png")
    for name, im in MID.items():
        im.save(out / f"{name}.png")
    for name, im in SMALL.items():
        im.save(out / f"{name}-16.png")
    ui = out.parent / "ui"
    ui.mkdir(exist_ok=True)
    for name, im in UI.items():
        im.save(ui / f"{name}.png")
    write_out(out.parent.parent / "css" / "type.css")
    write_holidays(out.parent.parent / "css" / "office.css")
    print(len(BIG), "at 48 and", len(SMALL), "at 16 in", out)
    if len(sys.argv) > 2:
        sheet(BIG).save(sys.argv[2] + "-48.png")
        sheet(MID, 7, 4).save(sys.argv[2] + "-32.png")
        if SMALL:
            sheet(SMALL, 10, 8).save(sys.argv[2] + "-16.png")
