#!/usr/bin/env python3
"""Turn the X11 fonts into webfonts.

The interface is set in the bitmap Helvetica, Times and Courier that Adobe and Digital drew for the X Window System
in the 1980s. Each bitmap becomes a small WOFF2 whose outlines trace the original pixels, so one font pixel is exactly
one CSS pixel at the size in the file's name, on any screen.

The archived posts are in two outline faces from the same collection, which Bitstream drew: Charter, and Courier for the
code. They're for reading, so they stay smooth. They're written straight into assets/css/post.css.

    apt-get download xfonts-100dpi xfonts-75dpi xfonts-scalable     # Debian or Ubuntu
    for d in xfonts-*.deb; do dpkg-deb -x $d x11; done
    python3 scripts/make_type.py x11 assets/fonts

The sizes that every page needs straight away are also written out in assets/css/faces.css, so that they come with the
styles and no page is ever drawn without them.

You only need this to change the type; the finished files are in assets/fonts. Needs freetype-py, fonttools and brotli.
"""
import base64
import io
import pathlib
import re
import sys

import freetype
from fontTools import agl, t1Lib
from fontTools.feaLib.builder import addOpenTypeFeaturesFromString
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import newTable
from fontTools.ttLib.tables.ttProgram import Program

UNIT = 64  # font units in one pixel

# file name: (resolution, X11 name, pixels per em, matching Symbol font)
FONTS = {
    "sans-12": (75, "helvR12", 12, "symb12"),
    "sans-12-bold": (75, "helvB12", 12, "symb12"),
    "sans-14": (100, "helvR10", 14, "symb10"),
    "sans-14-bold": (100, "helvB10", 14, "symb10"),
    "sans-17": (100, "helvR12", 17, "symb12"),
    "sans-17-bold": (100, "helvB12", 17, "symb12"),
    "sans-25-bold": (100, "helvB18", 25, "symb18"),
    "sans-34-bold": (100, "helvB24", 34, "symb24"),
    "serif-14": (100, "timR10", 14, "symb10"),
    "serif-14-italic": (100, "timI10", 14, "symb10"),
    "serif-14-bold": (100, "timB10", 14, "symb10"),
    "serif-17": (100, "timR12", 17, "symb12"),
    "serif-17-italic": (100, "timI12", 17, "symb12"),
    "serif-17-bold": (100, "timB12", 17, "symb12"),
    "serif-17-bold-italic": (100, "timBI12", 17, "symb12"),
    "serif-20": (100, "timR14", 20, "symb14"),
    "serif-20-bold": (100, "timB14", 20, "symb14"),
    "serif-25": (100, "timR18", 25, "symb18"),
    "serif-25-bold": (100, "timB18", 25, "symb18"),
    "mono-14": (100, "courR10", 14, "symb10"),
    "mono-14-bold": (100, "courB10", 14, "symb10"),
    "mono-17": (100, "courR12", 17, "symb12"),
}

# needed before a page can draw a single button: file name, and what the styles call it
FIRST = {
    "sans-14": "S14", "sans-14-bold": "S14", "sans-17-bold": "S17", "serif-17": "T17", "serif-17-bold": "T17",
    "serif-25": "T25", "serif-25-bold": "T25",
}
FACES = """/* The type that a page needs before it can draw a single button, written out here so that it comes with the styles. A page
   that has to wait for its type is blank for a moment, and then everything on it is a different size.
   The rest are in type.css. Made by scripts/make_type.py. */
"""

# the posts': what the styles call it, weight, slant, and the outlines
SMOOTH = [
    ("Charter", 400, "normal", "c0648bt_"),
    ("Charter", 400, "italic", "c0649bt_"),
    ("Charter", 700, "normal", "c0632bt_"),
    ("Courier10", 400, "normal", "c0419bt_"),
]
FROM_HERE = "/* ---- the faces. From here on it's written by scripts/make_type.py */\n"

# Latin, plus the punctuation that this site's text uses
WANTED = [*range(0x20, 0x7F), *range(0xA0, 0x180), *map(ord, "‐‑‒–—―‘’‚“”„†‡•…‰‹›€™−")]
# what the text fonts lack, from the Symbol font of the same size (its own encoding)
SYMBOL = {
    "←": 0xAC, "↑": 0xAD, "→": 0xAE, "↓": 0xAF, "↔": 0xAB, "∞": 0xA5, "√": 0xD6, "≈": 0xBB, "≠": 0xB9, "≤": 0xA3,
    "≥": 0xB3, "∑": 0xE5, "∂": 0xB6, "∫": 0xF2, "⟨": 0xE1, "⟩": 0xF1, "Ψ": 0x59, "Φ": 0x46, "Ω": 0x57, "Δ": 0x44,
    "Γ": 0x47, "Σ": 0x53, "α": 0x61, "β": 0x62, "γ": 0x67, "δ": 0x64, "ε": 0x65, "ζ": 0x7A, "η": 0x68, "θ": 0x71,
    "λ": 0x6C, "μ": 0x6D, "ν": 0x6E, "π": 0x70, "ρ": 0x72, "σ": 0x73, "τ": 0x74, "φ": 0x66, "χ": 0x63, "ψ": 0x79,
    "ω": 0x77, "ħ": None,
}
# and four that neither has, drawn here: rows from the top, sitting on the baseline
DRAWN = {
    "♪": ["...#...", "...##..", "...#.#.", "...#..#", "...#..#", "...#.#.", "...#...", ".###...", "####...", "###...."],
    "☑": ["##########", "#........#", "#......#.#", "#.....##.#", "#.#..##..#", "#.####...#", "#..##....#", "#........#", "##########"],
    "▲": [".....#.....", "....###....", "...#####...", "..#######..", ".#########."],
    "▼": [".#########.", "..#######..", "...#####...", "....###....", ".....#....."],
}
# the marks on window buttons and scroll bars, as characters of the font, centered on the line. The buttons are an even
# number of pixels wide, so these are too, or they'd land halfway between two; the tick's box is odd, and so is the tick
MARKS = {
    0xE000: ["........", "........", "........", "........", "........", "........", "######..", "######.."],  # minimize
    0xE001: ["#########.", "#########.", "#.......#.", "#.......#.", "#.......#.", "#.......#.", "#.......#.", "#########."],  # maximize
    0xE002: ["..######", "..######", "..#....#", "######.#", "######.#", "#....###", "#....#..", "######.."],  # restore
    0xE003: ["##....##", ".##..##.", "..####..", "...##...", "..####..", ".##..##.", "##....##"],  # close
    0xE004: ["...#....", "..###...", ".#####..", "#######."],  # up
    0xE005: ["#######.", ".#####..", "..###...", "...#...."],  # down
    0xE006: ["...#", "..##", ".###", "####", ".###", "..##", "...#"],  # left
    0xE007: ["#...", "##..", "###.", "####", "###.", "##..", "#..."],  # right
    0xE008: ["......#", ".....##", "#...###", "##.###.", "#####..", ".###...", "..#...."],  # tick
}


def find(root, dpi, name):
    hits = [*pathlib.Path(root).rglob(f"{dpi}dpi/{name}.pcf.gz")]
    if not hits:
        sys.exit(f"{name} at {dpi} dpi isn't under {root}")
    face = freetype.Face(str(hits[0]))
    face.select_size(0)
    return face


def pixels(face, code):
    """The set of lit pixels as (x, y) with y up from the baseline, and the advance; or None."""
    index = face.get_char_index(code)
    if not index:
        return None
    face.load_glyph(index, freetype.FT_LOAD_RENDER | freetype.FT_LOAD_TARGET_MONO)
    g, b = face.glyph, face.glyph.bitmap
    lit = {
        (g.bitmap_left + x, g.bitmap_top - 1 - y)
        for y in range(b.rows)
        for x in range(b.width)
        if b.buffer[y * b.pitch + x // 8] >> (7 - x % 8) & 1
    }
    return lit, g.advance.x >> 6


def up_down(face):
    return face.size.ascender >> 6, -(face.size.descender >> 6)


def outline(lit):
    """Trace the edge of the lit area into closed loops, so that no seams show between pixels."""
    step = {}
    for x, y in lit:
        for (dx, dy), a, b in (
            ((0, 1), (x, y + 1), (x + 1, y + 1)),
            ((1, 0), (x + 1, y + 1), (x + 1, y)),
            ((0, -1), (x + 1, y), (x, y)),
            ((-1, 0), (x, y), (x, y + 1)),
        ):
            if (x + dx, y + dy) not in lit:
                step.setdefault(a, []).append(b)
    loops = []
    while step:
        start = at = next(iter(step))
        loop, came = [], None
        while True:
            options = step[at]
            # where two pixels meet at a corner, turn right: each keeps its own outline
            if len(options) > 1 and came:
                options.sort(key=lambda b: (came[0] * (b[1] - at[1]) - came[1] * (b[0] - at[0])))
            to = options.pop(0)
            if not options:
                del step[at]
            way = (to[0] - at[0], to[1] - at[1])
            if way != came:
                loop.append(at)
            came, at = way, to
            if at == start:
                break
        if (loop[1][0] - loop[0][0], loop[1][1] - loop[0][1]) != (0, 0):
            loops.append(loop)
    return loops


def glyph(lit):
    pen = TTGlyphPen(None)
    for loop in outline(lit):
        pen.moveTo((loop[0][0] * UNIT, loop[0][1] * UNIT))
        for x, y in loop[1:]:
            pen.lineTo((x * UNIT, y * UNIT))
        pen.closePath()
    return pen.glyph()


def build(root, out, file, dpi, name, em, symbol):
    face, sym = find(root, dpi, name), find(root, dpi, symbol)
    sym.select_charmap(sym.charmaps[0].encoding)
    got = {}
    for code in WANTED:
        p = pixels(face, code)
        if p:
            got[code] = p
    for char, code in SYMBOL.items():
        if code and ord(char) not in got:
            p = pixels(sym, code)
            if p and p[0]:
                got[ord(char)] = p
    for char, rows in DRAWN.items():
        w = max(map(len, rows))
        got[ord(char)] = ({(x + 1, len(rows) - 1 - y) for y, r in enumerate(rows) for x, k in enumerate(r) if k == "#"}, w + 2)
    for code, rows in MARKS.items():
        low = (up_down(face)[0] - up_down(face)[1] - len(rows)) // 2
        got[code] = ({(x, len(rows) - 1 - y + low) for y, r in enumerate(rows) for x, k in enumerate(r) if k == "#"}, len(rows[0]))
    small = find(root, 75, "timR08" if file.startswith("serif") else "helvR08")
    for n in range(10):  # subscripts, for formulas
        p = pixels(small, 0x30 + n)
        got[0x2080 + n] = ({(x, y - em // 6) for x, y in p[0]}, p[1])
    for code, char in ((0x207A, "+"), (0x207B, "–")):  # and the charges on ions
        p = pixels(small, ord(char))
        got[code] = ({(x, y + em // 3) for x, y in p[0]}, p[1])
    if 0x2212 not in got and 0x2013 in got:
        got[0x2212] = got[0x2013]
    got[0x202F] = got[0x20]  # some browsers write 9:41 AM with a narrow space in it, which these never had
    up, down = up_down(face)
    names = {code: f"u{code:04X}" for code in sorted(got)}
    order = [".notdef", *names.values()]
    box = {(x, y) for x in range(1, em // 2) for y in range(0, em * 2 // 3) if x in (1, em // 2 - 1) or y in (0, em * 2 // 3 - 1)}
    glyphs = {".notdef": glyph(box), **{names[c]: glyph(p[0]) for c, p in got.items()}}
    widths = {".notdef": (em // 2 + 1) * UNIT, **{names[c]: p[1] * UNIT for c, p in got.items()}}
    family = "Fieldwork " + file.split("-")[0].title() + " " + file.split("-")[1]
    fb = FontBuilder(em * UNIT, isTTF=True)
    fb.setupGlyphOrder(order)
    fb.setupCharacterMap({c: n for c, n in names.items()})
    fb.setupGlyf(glyphs)
    fb.setupHorizontalMetrics({n: (widths[n], glyphs[n].xMin if glyphs[n].numberOfContours else 0) for n in order})
    fb.setupHorizontalHeader(ascent=up * UNIT, descent=-down * UNIT)
    fb.setupNameTable(
        {
            "copyright": "Bitmaps: Copyright 1984-1989, 1994 Adobe Systems Incorporated. Copyright 1988, 1994 Digital Equipment Corporation.",
            "familyName": family,
            "styleName": "Bold" if "bold" in file else "Regular",
            "licenseDescription": "See X11-SCREEN-FONTS.txt.",
        }
    )
    fb.setupOS2(version=4, sTypoAscender=up * UNIT, sTypoDescender=-down * UNIT, sTypoLineGap=0, usWinAscent=up * UNIT, usWinDescent=down * UNIT, fsSelection=0xC0)
    fb.setupPost(keepGlyphNames=False)
    fb.font.flavor = "woff2"
    path = pathlib.Path(out, file + ".woff2")
    fb.save(path)
    return path.stat().st_size, len(got), (up, down)


def faces(fonts):
    css = FACES
    for file, family in FIRST.items():
        data = base64.b64encode((fonts / f"{file}.woff2").read_bytes()).decode()
        weight = "  font-weight: 700;\n" if file.endswith("bold") else ""
        css += f'@font-face {{\n  font-family: {family};\n{weight}  src: url(data:font/woff2;base64,{data}) format("woff2");\n}}\n'
    (fonts.parent / "css" / "faces.css").write_text(css)


def smooth(root, family, weight, style, name):
    """An outline font as WOFF2, with the kerning from the file of measurements that comes with it."""
    hits = [*pathlib.Path(root).rglob(f"{name}.pfb")]
    if not hits:
        sys.exit(f"{name}.pfb isn't under {root}")
    source = t1Lib.T1Font(str(hits[0]))
    source.parse()
    shapes = source.getGlyphSet()
    measured = hits[0].with_suffix(".afm").read_text("latin-1")
    order = [".notdef", *sorted(n for n in shapes.keys() if n != ".notdef")]
    codes = {ord(u): n for n in order[1:] if len(u := agl.toUnicode(n)) == 1} | {0xA0: "space", 0xAD: "hyphen", 0x3BC: "mu"}
    glyphs, widths = {}, {}
    for n in order:
        drawn, pen = DecomposingRecordingPen(shapes), TTGlyphPen(None)
        shapes[n].draw(drawn)
        drawn.replay(Cu2QuPen(pen, 0.5, reverse_direction=True))
        glyphs[n], widths[n] = pen.glyph(), round(shapes[n].width)
    fb = FontBuilder(1000, isTTF=True)
    fb.setupGlyphOrder(order)
    fb.setupCharacterMap(codes)
    fb.setupGlyf(glyphs)
    fb.setupHorizontalMetrics({n: (widths[n], glyphs[n].xMin if glyphs[n].numberOfContours else 0) for n in order})
    fb.setupHorizontalHeader(ascent=980, descent=-240)
    fb.setupNameTable(
        {
            "copyright": "(c) Copyright 1989-1992, Bitstream Inc., Cambridge, MA.",
            "familyName": f"Fieldwork {family}",
            "styleName": {(400, "normal"): "Regular", (400, "italic"): "Italic", (700, "normal"): "Bold"}[weight, style],
            "licenseDescription": "See BITSTREAM-FONTS.txt.",
        }
    )
    kind, mac = (0x20, 1) if weight > 400 else (0x01, 2) if style == "italic" else (0x40, 0)
    head = fb.font["head"]
    head.macStyle = mac
    head.created = head.modified = 2_777_068_800  # 1992, so that it comes out the same every time
    fb.font.recalcTimestamp = False
    fb.setupOS2(version=4, usWeightClass=weight, sTypoAscender=980, sTypoDescender=-240, sTypoLineGap=0, usWinAscent=980, usWinDescent=240, fsSelection=0x80 | kind)
    fb.setupPost(keepGlyphNames=False)
    pairs = [(a, b, round(float(by))) for a, b, by in re.findall(r"^KPX (\S+) (\S+) (\S+)", measured, re.M) if {a, b} <= set(order)]
    kern = "".join(f"pos {a} {b} {by};" for a, b, by in pairs if abs(by) > 4)
    if kern:
        addOpenTypeFeaturesFromString(fb.font, f"feature liga {{sub f i by fi; sub f l by fl;}} liga; feature kern {{{kern}}} kern;")
    # Windows smooths a font up and down as well as across only if the font says it may
    fb.font["gasp"] = gasp = newTable("gasp")
    gasp.version, gasp.gaspRange = 1, {0xFFFF: 0x0F}
    fb.font["prep"] = prep = newTable("prep")
    prep.program = Program()
    prep.program.fromBytecode(b"\xb8\x01\xff\x85\xb0\x04\x8d")
    fb.font.flavor = "woff2"
    fb.save(file := io.BytesIO())
    return file.getvalue()


def posts(root, css):
    text, mark, _ = css.read_text().partition(FROM_HERE)
    if not mark:
        sys.exit(f"{css} doesn't say where the faces go")
    for family, weight, style, name in SMOOTH:
        file = smooth(root, family, weight, style, name)
        print(f"{family:12}{weight} {style:8} {len(file):6} bytes")
        slant = "  font-style: italic;\n" if style == "italic" else ""
        heavy = "  font-weight: 700;\n" if weight > 400 else ""
        data = base64.b64encode(file).decode()
        mark += f'@font-face {{\n  font-family: {family};\n{heavy}{slant}  src: url(data:font/woff2;base64,{data})\n    format("woff2");\n}}\n'
    css.write_text(text + mark)


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    posts(sys.argv[1], pathlib.Path(sys.argv[2]).parent / "css" / "post.css")
    for file, spec in FONTS.items():
        size, n, (up, down) = build(*sys.argv[1:], file, *spec)
        print(f"{file:22} {size:6} bytes  {n} glyphs  {up}/{down}")
    faces(pathlib.Path(sys.argv[2]))
