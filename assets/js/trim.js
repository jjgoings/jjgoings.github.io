/* How to make a decoration, out of string, paper, foil and light. What gets made, and where it goes, is in season.js.

   There are two kinds of thing. Pieces are flat-colored and put together in three dimensions, eight sides to a circle, the
   way it was done at the time. Cut-outs are painted once and hung up as often as they're needed, like the posters. */
import { layer as L } from "./hall.js";
import { shade, swatch, twigs } from "./paint.js";
import { hex } from "./palette.js";

/* ---- pieces */
/** Four corners, counterclockwise from the lower left as you look at it. If it's `lit` it shines for as long as there's
    power, or only "softly", or "always". */
export function piece(b, corners, color, lit = false) {
  const uv = swatch(color);
  const sheet = lit === "softly" ? L.lampshade : lit ? L.lantern : L.paper;
  b.quad(corners, [uv, uv, uv, uv], sheet, 0, 0, 1, lit === "always" ? 4 : 0);
}
/** A box, standing on x, y, z. */
export function block(b, x, y, z, w, h, d, color, lit) {
  const [x0, x1, y1, z0, z1] = [x - w / 2, x + w / 2, y + h, z - d / 2, z + d / 2];
  const around = [
    [x0, z1],
    [x1, z1],
    [x1, z0],
    [x0, z0],
  ];
  around.forEach(([p, q], k) => {
    const [r, s] = around[(k + 1) % 4];
    piece(
      b,
      [
        [p, y, q],
        [r, y, s],
        [r, y1, s],
        [p, y1, q],
      ],
      color,
      lit,
    );
  });
  piece(
    b,
    around.map(([p, q]) => [p, y1, q]),
    color,
    lit,
  );
  piece(b, around.map(([p, q]) => [p, y, q]).reverse(), color, lit);
}
/** Something round, turned on a lathe: `profile` is a list of [how wide, how high], going up. `color` can be a function of
    which side it is and how far up. */
export function turned(b, x, y, z, profile, color, { sides = 8, lit = false, turn = 0 } = {}) {
  const at = (k, [r, h]) => {
    const a = turn + (k / sides) * 2 * Math.PI;
    return [x + Math.sin(a) * r, y + h, z + Math.cos(a) * r];
  };
  for (let k = 0; k < sides; k++)
    for (let j = 1; j < profile.length; j++) {
      const [low, high] = [profile[j - 1], profile[j]];
      const c = typeof color === "function" ? color(k, j - 1) : color;
      if (c) piece(b, [at(k, low), at(k + 1, low), at(k + 1, high), at(k, high)], c, lit);
    }
}

/* ---- cut-outs */
/** Hang a cut-out by its middle, tilted a little if you like, on the wall on side `s` of a hallway (−1 left, 1 right). */
export function pin(b, picture, s, x, y, z, w, h = w, tilt = 0) {
  const [c, d] = [Math.cos(tilt), Math.sin(tilt)];
  const corner = (u, v) => [s * x, y + u * d + v * c, z + s * (u * c - v * d)]; // to the right is toward you on the right-hand wall, and away on the left
  const [u0, v0, u1, v1] = picture.uv;
  b.quad(
    [corner(-w / 2, -h / 2), corner(w / 2, -h / 2), corner(w / 2, h / 2), corner(-w / 2, h / 2)],
    [
      [u0, v1],
      [u1, v1],
      [u1, v0],
      [u0, v0],
    ],
    -1,
    -s,
    0,
    1,
  );
}
/** Is there a wall there, high up, on side `s` of a hallway? Some of the rooms are open right up to the ceiling. */
export function walled(Z, s, z) {
  const beyond = Z.cell(2 * s, Math.round(z));
  return !beyond || (beyond.h ?? Z.H) < 2.4;
}
/** Where to put the nails: every two meters, and at both sides of anywhere that's open. */
export function nails(Z, s, end) {
  const at = [3.5]; // they're all on the line between one meter of wall and the next
  for (let z = 3.5; z > end;) {
    const wall = walled(Z, s, z - 0.5);
    do z--;
    while (z > end && walled(Z, s, z - 0.5) === wall && !(wall && at.at(-1) - z === 2));
    if (wall || walled(Z, s, z - 0.5)) at.push(z);
  }
  return at;
}
/** Swags along the top of one side of the hallway, from nail to nail, as far as `end`. Every so often, `each(x, y, z, n)`
    hangs something from the string. */
export function swags(
  b,
  Z,
  mine,
  s,
  end,
  { every = Infinity, sag = 0.16, top = 2.56, color = "pine", thick = 0.01, x = 1.488 },
  each,
) {
  let n = 0;
  const at = nails(Z, s, end);
  for (let k = 1; k < at.length; k++) {
    const from = at[k - 1];
    const wide = from - at[k];
    const height = (t) => top - sag * (wide / 2) ** 1.5 * 4 * t * (1 - t);
    const parts = 4 * wide;
    for (let i = 0; i < parts; i++) {
      const [t, u] = [i / parts, (i + 1) / parts];
      if (!mine(s, Math.round(from - ((t + u) / 2) * wide))) continue;
      const [l, r] = s < 0 ? [t, u] : [u, t];
      const point = (t, up) => [s * x, height(t) + up, from - t * wide];
      piece(b, [point(l, 0), point(r, 0), point(r, thick), point(l, thick)], color);
    }
    const count = Math.round(wide / every);
    for (let i = 0; i < count; i++, n++) {
      const t = (i + 0.5) / count;
      const z = from - t * wide;
      if (mine(s, Math.round(z))) each(s * x, height(t), z, n);
    }
  }
}
/** Hang something from the leaves of a plant. It's two crossed pictures, each with two sides, and it's done to all four,
    so that they're on the leaves from wherever you look. `size` is in meters. */
export function dangle(b, [x, z], pictures, size) {
  for (const a of [0.4, 0.4 + Math.PI / 2])
    for (const f of [1, -1]) {
      const [rx, rz] = [Math.cos(a) * f, Math.sin(a) * f];
      twigs.forEach(([u, v], k) => {
        if (v > 0.93) return;
        const across = (u - 0.5) * 1.05;
        const y = 0.26 + (1 - v) * 1.15 - size * 0.8;
        const at = (p, q) => [x + rx * (across + p) - rz * 0.02, y + q, z + rz * (across + p) + rx * 0.02];
        const [u0, v0, u1, v1] = pictures[k % pictures.length].uv;
        b.quad(
          [at(-size / 2, 0), at(size / 2, 0), at(size / 2, size), at(-size / 2, size)],
          [
            [u0, v1],
            [u1, v1],
            [u1, v0],
            [u0, v0],
          ],
          -1,
          0,
          0,
          1,
        );
      });
    }
}

/* ---- the scissors: each of these cuts a shape in a square 100 across, and `cut` keeps it */
export const SHAPES = {
  heart(g) {
    g.moveTo(50, 92);
    g.bezierCurveTo(10, 62, 2, 42, 5, 28);
    g.bezierCurveTo(9, 6, 40, 4, 50, 28);
    g.bezierCurveTo(60, 4, 91, 6, 95, 28);
    g.bezierCurveTo(98, 42, 90, 62, 50, 92);
  },
  shamrock(g) {
    for (const a of [-Math.PI / 2, -Math.PI / 2 + 2.15, -Math.PI / 2 - 2.15]) {
      const at = (r, t) => [50 + Math.cos(a + t) * r, 46 + Math.sin(a + t) * r];
      g.moveTo(...at(2, 0));
      g.bezierCurveTo(...at(30, 0.95), ...at(56, 0.62), ...at(37, 0));
      g.bezierCurveTo(...at(56, -0.62), ...at(30, -0.95), ...at(2, 0));
    }
    g.moveTo(47, 48);
    g.quadraticCurveTo(52, 76, 42, 95);
    g.lineTo(50, 97);
    g.quadraticCurveTo(59, 74, 53, 48);
  },
  star(g) {
    for (let k = 0; k < 10; k++) {
      const a = -Math.PI / 2 + (k * Math.PI) / 5;
      const r = k % 2 ? 19 : 48;
      g[k ? "lineTo" : "moveTo"](50 + Math.cos(a) * r, 52 + Math.sin(a) * r);
    }
  },
  egg(g) {
    g.moveTo(50, 5);
    g.bezierCurveTo(78, 5, 88, 48, 86, 62);
    g.bezierCurveTo(83, 86, 68, 95, 50, 95);
    g.bezierCurveTo(32, 95, 17, 86, 14, 62);
    g.bezierCurveTo(12, 48, 22, 5, 50, 5);
  },
  bat(g) {
    const half = [
      [50, 34],
      [54, 24],
      [57, 35],
      [66, 40],
      [74, 26],
      [99, 38],
      [88, 48],
      [86, 62],
      [76, 56],
      [68, 66],
      [60, 60],
      [50, 78],
    ];
    half.forEach(([x, y], k) => g[k ? "lineTo" : "moveTo"](x, y));
    for (const [x, y] of half.toReversed()) g.lineTo(100 - x, y);
  },
  leaf(g) {
    const half = [
      [50, 3],
      [58, 18],
      [68, 13],
      [66, 34],
      [82, 24],
      [84, 34],
      [97, 36],
      [86, 50],
      [90, 58],
      [66, 68],
      [68, 76],
      [52, 72],
      [53, 97],
    ];
    half.forEach(([x, y], k) => g[k ? "lineTo" : "moveTo"](x, y));
    for (const [x, y] of half.toReversed()) g.lineTo(100 - x, y);
  },
  pennant(g) {
    g.moveTo(3, 2);
    g.lineTo(97, 2);
    g.lineTo(50, 98);
  },
  round(g) {
    g.arc(50, 50, 47, 0, 7);
  },
};
/** Cut a shape out of colored paper, and perhaps draw on it. */
export const cut = (hall, shape, color, { size = 64, edge, draw } = {}) =>
  hall.paint(["cut", shape, color, edge].join(), size, size, (g) => {
    g.scale(size / 100, size / 100);
    g.beginPath();
    SHAPES[shape](g);
    g.fillStyle = shade(color) ?? color;
    g.fill();
    if (edge) {
      g.save();
      g.clip();
      g.strokeStyle = shade(edge) ?? edge;
      g.lineWidth = 14;
      g.stroke();
      g.restore();
    }
    draw?.(g);
  });

/* ---- balloons, which can be blown up into more shapes than one. Each of these is how far out a point is, by some measure
   that's nothing in the middle and 1 at the edge; x and y go from −1 to 1, and y is down */
const heartAt = (a) => {
  // how far it is to the edge of a heart in some direction, which there's no formula for
  let [near, far] = [0, 1.6];
  const [c, s] = [Math.cos(a) ** 2, Math.sin(a) ** 3];
  for (let k = 0; k < 18; k++) {
    const r = (near + far) / 2;
    if ((r * r - 1) ** 3 < c * s * r ** 5) near = r;
    else far = r;
  }
  return near;
};
export const BLOWN = {
  round(x, y) {
    const [X, Y] = [x * 1.28, y * 1.1 + 0.12];
    return Math.hypot(X * (1 + Y * 0.32), Y);
  },
  heart(x, y) {
    const [X, Y] = [x * 1.24, 0.12 - y * 1.26];
    return Math.hypot(X, Y) / heartAt(Math.atan2(Y, X));
  },
  star(x, y) {
    const turn = (Math.atan2(x, -y) / (2 * Math.PI)) * 5;
    const off = Math.abs(turn - Math.round(turn)) * 2; // 0 along an arm, and 1 between two
    return Math.hypot(x, y) / (0.96 - 0.52 * off ** 0.8 + 0.06 * off ** 3);
  },
  egg: (x, y) => Math.hypot(x * 1.3 * (1 - y * 0.2), y * 1.05),
};
/** Paint a balloon, lit from the upper left, on a square of `size`. `skin(x, y)` is its color there, as [r, g, b]. */
export function blow(g, size, shape, skin) {
  const out = BLOWN[shape];
  const deep = (x, y) => Math.sqrt(Math.max(0, 1 - out(x, y) ** 2));
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const pen = canvas.getContext("2d");
  const image = pen.createImageData(size, size);
  const e = 0.02;
  for (let j = 0, k = 0; j < size; j++)
    for (let i = 0; i < size; i++, k += 4) {
      const [x, y] = [((i + 0.5) / size) * 2 - 1, ((j + 0.5) / size) * 2 - 1];
      if (out(x, y) >= 1) continue;
      // which way it faces there, from how its depth changes
      const n = [deep(x - e, y) - deep(x + e, y), deep(x, y - e) - deep(x, y + e), 2 * e];
      const long = Math.hypot(...n);
      const [nx, ny, nz] = n.map((v) => v / long);
      const lit = Math.max(0, -0.42 * nx - 0.62 * ny + 0.66 * nz);
      const shine = Math.max(0, 1 - Math.hypot(nx + 0.34, ny + 0.42) * 3.4);
      const color = skin(x, y);
      for (let c = 0; c < 3; c++) image.data[k + c] = color[c] * (0.42 + 0.64 * lit) + 170 * shine + 36 * (1 - nz) ** 2;
      image.data[k + 3] = 255;
    }
  pen.putImageData(image, 0, 0);
  g.drawImage(canvas, 0, 0);
}
export const rgb = (color) => hex(shade(color) ?? color);
