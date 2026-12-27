/* The box that the decorations are kept in for the rest of the year. They're put together with trim.js, and season.js is
   when each of them comes out, and where it goes. */
import { hash } from "./hall.js";
import { SANS, letter } from "./letters.js";
import { shade } from "./paint.js";
import { SHAPES, block, blow, cut, dangle, piece, pin, rgb, swags, turned } from "./trim.js";

export const TURN = 2 * Math.PI;
export const dark = (color, by = 0.62) =>
  `rgb(${rgb(color)
    .map((v) => Math.round(v * by))
    .join()})`;
export const both = (each) => [-1, 1].forEach(each);
/** Fill a shape: `path` moves the pen. */
export const fill = (g, color, path) => {
  g.fillStyle = shade(color) ?? color;
  g.beginPath();
  path(g);
  g.fill();
};
export const disc = (g, color, x, y, r) => fill(g, color, () => g.arc(x, y, r, 0, 7));

/* ---- along the front hallway */
export const wallEnds = (Z) => -Z.END + 4.5; // where it opens out into the elevator lobby
/** Cut-outs on a string, down both sides. */
export function strung(b, Z, mine, pictures, { size, every, tilt = 0.2, drop = 0.42, ...string }) {
  const cutouts = pictures.map((make) => make(b.hall));
  both((s) =>
    swags(b, Z, mine, s, wallEnds(Z), { every, ...string }, (x, y, z, n) => {
      const lean = (hash(n, s, 41) - 0.5) * 2 * tilt;
      pin(b, cutouts[n % cutouts.length], s, 1.47, y - size * drop, z, size, size, lean);
    }),
  );
}
/** Colored bulbs, which really are what's lighting the wall behind them. */
export const LIGHTS = ["red", "green", "amber", "blue", "rose"];
const GLASS = [
  [0.008, 0],
  [0.025, 0.034],
  [0.014, 0.072],
];
const CAP = [
  [0.014, 0.068],
  [0.013, 0.105],
];
export function lights(b, Z, mine) {
  both((s) =>
    swags(b, Z, mine, s, wallEnds(Z), { every: 0.25 }, (x, y, z, n) => {
      const color = LIGHTS[n % LIGHTS.length];
      const out = x - s * 0.014;
      turned(b, out, y - 0.1, z, CAP, "pine", { sides: 4 });
      turned(b, out, y - 0.1, z, GLASS, color, { sides: 5, lit: true });
      if (n % 16 === (s < 0 ? 4 : 12)) glow(b, x - s * 0.1, y - 0.06, z, color, 1.15);
    }),
  );
}
/** Next to a ceiling panel it's hardly anything, so it doesn't need as many walkers sent out. */
const glow = (b, x, y, z, color, power) =>
  b.lamps.push({ x, y, z, bulb: true, color: rgb(color).map((v) => (v / 255) ** 2.2 * power), ch: 0, share: 0.25 });
/** The first door on the left, over its nameplate, and beside the elevator. */
export function onDoors(b, Z, mine, picture, size) {
  if (mine(-1, -3)) pin(b, picture, -1, 1.56, 1.67 + size / 2, -3, size);
  if (mine(2, -Z.END + 1)) pin(b, picture, 1, 2.47, 1.6, -Z.END + 2, size * 1.6);
}
export function onPlants(b, Z, mine, pictures, size) {
  for (const at of Z.plants)
    if (mine(Math.round(at[0]), Math.round(at[1])))
      dangle(
        b,
        at,
        pictures.map((make) => make(b.hall)),
        size,
      );
}
/** Something lying on the floor: a picture, `size` across. */
export const lay = (b, picture, x, z, size) => flat(b, picture, x, 0.003, z, size, 0);
/** A banner across the hall, run off on the office printer: holes down both sides, and a fold every eleven inches.
    Anything between a ^ and the next ^ is an exponent. */
export function banner(b, mine, text, z = -6.2) {
  if (!mine(0, Math.round(z))) return;
  const [w, h] = [1000, 128];
  const { uv } = b.hall.paint("banner " + text, w, h, (g) => {
    g.fillStyle = "#f8f5ea";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#dcebd8"; // the green bars
    for (let y = 18; y < h - 18; y += 26) g.fillRect(0, y, w, 13);
    g.fillStyle = "#cfc9bb";
    for (const y of [15, h - 16]) g.fillRect(0, y, w, 1);
    for (let x = 125; x < w; x += 125) g.fillRect(x, 0, 2, h);
    g.fillStyle = shade("plum");
    for (let x = 8; x < w; x += 17)
      for (const y of [8, h - 8]) {
        g.beginPath();
        g.arc(x, y, 3.2, 0, 7);
        g.fill();
      }
    // big letters, and small ones raised up, one kind after the other
    const size = (k) => (g.font = `900 ${k % 2 ? 50 : 84}px ${SANS}`);
    const parts = text.split("^");
    const wide = parts.map((part, k) => (size(k), g.measureText(part).width));
    const all = wide.reduce((a, v) => a + v);
    g.save();
    g.translate(w / 2, h / 2 + 4);
    g.scale(Math.min(1, (w - 44) / all), 1);
    g.fillStyle = shade("ink");
    g.textBaseline = "middle";
    let x = -all / 2;
    parts.forEach((part, k) => {
      size(k);
      g.fillText(part, x, k % 2 ? -20 : 0);
      x += wide[k];
    });
    g.restore();
    g.fillStyle = "#f8f5ea88"; // the ribbon's nearly out
    for (let y = 20; y < h - 18; y += 6) g.fillRect(0, y, w, 1);
  });
  const [WIDE, TALL, N] = [2.72, 0.348, 12];
  const at = (t, up) => [(t - 0.5) * WIDE, 2.6 - 0.09 * 4 * t * (1 - t) - (up ? 0 : TALL), z];
  for (let k = 0; k < N; k++) {
    const [t, u] = [k / N, (k + 1) / N];
    const across = (v) => uv[0] + (uv[2] - uv[0]) * v;
    b.quad(
      [at(t, 0), at(u, 0), at(u, 1), at(t, 1)],
      [
        [across(t), uv[3]],
        [across(u), uv[3]],
        [across(u), uv[1]],
        [across(t), uv[1]],
      ],
      -1,
      0,
      1,
      1,
    );
    piece(b, [at(u, 0), at(t, 0), at(t, 1), at(u, 1)], "cream");
  }
  both((s) => block(b, s * 1.43, 2.59, z, 0.14, 0.006, 0.006, "ink"));
}

/* ---- things to cut out */
export const heart = (color, edge) => (hall) => cut(hall, "heart", color, { edge });
export const lace = (hall) =>
  hall.paint("lace", 160, 160, (g) => {
    const edge = (r, color) => {
      // little loops all the way round
      for (let k = 0; k < 40; k++) {
        const a = (k / 40) * TURN;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        const [x, y] = [16 * s ** 3, 13 * c - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)];
        disc(g, color, 80 + x * 3.9, 74 - y * 3.9, r);
      }
    };
    edge(9, "white");
    edge(3.4, "rose");
    g.save();
    g.translate(18, 16);
    g.scale(1.24, 1.24);
    fill(g, "white", () => SHAPES.heart(g));
    g.translate(9, 8);
    g.scale(0.82, 0.82);
    fill(g, "red", () => SHAPES.heart(g));
    g.restore();
  });
export const shamrock = (color) => (hall) => cut(hall, "shamrock", color);
export const threeLeaves = SHAPES.shamrock;
export const star = (color) => (hall) => cut(hall, "star", color);
export const leaf = (color, vein) => (hall) =>
  cut(hall, "leaf", color, {
    draw(g) {
      g.strokeStyle = shade(vein);
      g.lineWidth = 2.5;
      g.beginPath();
      for (const [x, y] of [
        [50, 12],
        [22, 34],
        [78, 34],
        [28, 62],
        [72, 62],
      ]) {
        g.moveTo(50, 74);
        g.lineTo(x, y);
      }
      g.stroke();
    },
  });
export const egg = (color, band, dot) => (hall) =>
  cut(hall, "egg", color, {
    draw(g) {
      g.clip();
      g.fillStyle = shade(band);
      g.fillRect(0, 30, 100, 9);
      g.fillRect(0, 66, 100, 9);
      g.fillStyle = shade(dot);
      for (let k = 0; k < 7; k++) {
        g.beginPath();
        g.moveTo(k * 17 - 2, 60);
        g.lineTo(k * 17 + 6.5, 44);
        g.lineTo(k * 17 + 15, 60);
        g.fill();
      }
    },
  });
export const pennant = (color) => (hall) => cut(hall, "pennant", color);
/** Pleated paper, with two ribbons. */
export const rosette = (hall) =>
  hall.paint("rosette", 128, 150, (g) => {
    for (const [s, color] of [
      [-1, "red"],
      [1, "navy"],
    ])
      fill(g, color, () => {
        g.moveTo(64 - s * 6, 80);
        g.lineTo(64 + s * 26, 142);
        g.lineTo(64 + s * 36, 130);
        g.lineTo(64 + s * 50, 134);
        g.lineTo(64 + s * 22, 74);
      });
    for (const [r, color] of [
      [60, "blue"],
      [43, "white"],
      [27, "red"],
      [11, "white"],
    ]) {
      disc(g, color, 64, 64, r);
      g.strokeStyle = dark(color, 0.8);
      g.lineWidth = 1.5;
      for (let k = 0; k < 36; k++) {
        const a = (k / 36) * TURN;
        g.beginPath();
        g.moveTo(64 + Math.cos(a) * Math.max(0, r - 16), 64 + Math.sin(a) * Math.max(0, r - 16));
        g.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r);
        g.stroke();
      }
    }
  });
export const bat = (hall) => cut(hall, "bat", "ink");
export const grin = (g, color) => {
  // the face of a pumpkin, on a square 100 across
  fill(g, color, () => {
    for (const s of [-1, 1]) {
      g.moveTo(50 + s * 12, 48);
      g.lineTo(50 + s * 34, 46);
      g.lineTo(50 + s * 22, 28);
    }
    g.moveTo(50, 46);
    g.lineTo(56, 57);
    g.lineTo(44, 57);
    const teeth = [
      [16, 60],
      [27, 66],
      [30, 73],
      [36, 69],
      [44, 71],
      [47, 79],
      [53, 71],
      [64, 69],
      [69, 74],
      [73, 66],
      [84, 60],
      [76, 78],
      [66, 84],
      [61, 80],
      [56, 88],
      [44, 88],
      [38, 82],
      [32, 84],
      [24, 78],
    ];
    teeth.forEach(([x, y], k) => g[k ? "lineTo" : "moveTo"](x, y));
  });
};
export const pumpkin = (hall) =>
  hall.paint("pumpkin", 64, 64, (g) => {
    g.scale(0.64, 0.64);
    g.fillStyle = shade("green");
    g.fillRect(45, 2, 11, 18);
    for (const [x, r] of [
      [26, 25],
      [74, 25],
      [38, 24],
      [62, 24],
      [50, 21],
    ]) {
      fill(g, x === 50 ? "#f08a3e" : x === 38 || x === 62 ? "orange" : "#d4631f", () =>
        g.ellipse(x, 56, r, 40, 0, 0, 7),
      );
    }
    grin(g, "ink");
  });
export const sheet = (hall) =>
  hall.paint("sheet", 48, 64, (g) => {
    fill(g, "white", () => {
      g.moveTo(3, 60);
      g.bezierCurveTo(6, 40, 4, 4, 24, 4);
      g.bezierCurveTo(44, 4, 42, 40, 45, 60);
      g.lineTo(38, 54);
      g.lineTo(31, 62);
      g.lineTo(24, 55);
      g.lineTo(17, 62);
      g.lineTo(10, 54);
    });
    for (const x of [17, 30]) fill(g, "ink", () => g.ellipse(x, 21, 3, 5, 0, 0, 7));
  });
export const envelope = (hall) =>
  hall.paint("envelope", 40, 60, (g) => {
    g.fillStyle = shade("red");
    g.fillRect(5, 6, 30, 50);
    g.fillStyle = shade("gold");
    g.fillRect(5, 6, 30, 2);
    g.fillRect(5, 54, 30, 2);
    g.fillRect(19, 0, 2, 8);
    disc(g, "amber", 20, 31, 9);
    disc(g, "red", 20, 31, 4);
  });
/** From ↓, with an arrow, since neither of them has a name. */
export const valentine = (hall) =>
  hall.paint("valentine", 100, 100, (g) => {
    fill(g, "red", () => SHAPES.heart(g));
    printed(g, "↓", "white", 50, 46, 50);
  });
/** A box of them, with half gone. */
export const chocolates = (hall) =>
  hall.paint("chocolates", 100, 100, (g) => {
    fill(g, "berry", () => SHAPES.heart(g));
    g.translate(6, 6);
    g.scale(0.88, 0.88);
    fill(g, "pink", () => SHAPES.heart(g));
    for (const [x, y] of [
      [24, 26],
      [40, 36],
      [24, 45],
      [41, 55],
      [47, 72],
    ]) {
      disc(g, "bark", x, y, 7);
      disc(g, "brown", x - 1, y - 1.5, 4.5);
    }
  });
export const stocking = (whose, color) => (hall) =>
  hall.paint("stocking " + whose, 72, 116, (g) => {
    fill(g, color, () => {
      g.moveTo(14, 20);
      g.lineTo(50, 20);
      g.lineTo(50, 74);
      g.bezierCurveTo(66, 80, 74, 92, 66, 106);
      g.bezierCurveTo(56, 118, 34, 112, 20, 98);
      g.bezierCurveTo(12, 88, 14, 76, 14, 66);
    });
    fill(g, "white", () => g.rect(9, 6, 46, 18));
    fill(g, "#d8d0c0", () => g.rect(9, 20, 46, 4));
    printed(g, whose, "white", 34, 50, 32);
  });
/** The word for good fortune, hung upside down, because “upside down” sounds like “has arrived”. */
const FORTUNE = [
  "...#....########",
  "....#...........",
  "########.######.",
  "......#..#....#.",
  ".....#...#....#.",
  "....##...######.",
  "...#.#..........",
  "..##.##.########",
  ".#.#.#.##..#...#",
  "#..#...##..#...#",
  "...#....########",
  "...#....#..#...#",
  "...#....#..#...#",
  "...#....########",
];
export const fortune = (hall) =>
  hall.paint("fortune", 128, 128, (g) => {
    const diamond = (r) => (g.moveTo(64, 64 - r), g.lineTo(64 + r, 64), g.lineTo(64, 64 + r), g.lineTo(64 - r, 64));
    fill(g, "red", () => diamond(63));
    fill(g, "gold", () => diamond(57));
    fill(g, "red", () => diamond(54));
    g.fillStyle = shade("ink");
    FORTUNE.forEach((row, y) =>
      [...row].forEach(
        (dot, x) => dot === "#" && g.fillRect(64 + 28 - x * 3.5 - 3.8, 64 + 24 - y * 3.5 - 3.8, 3.8, 3.8),
      ),
    );
  });
export const bauble = (color) => (hall) =>
  hall.paint("bauble " + color, 40, 48, (g) => {
    g.fillStyle = shade("gold");
    g.fillRect(16, 2, 8, 9);
    const ball = g.createRadialGradient(14, 21, 1, 20, 28, 20);
    ball.addColorStop(0, "#fff");
    ball.addColorStop(0.25, shade(color));
    ball.addColorStop(1, dark(color, 0.42));
    disc(g, ball, 20, 28, 18);
  });
export const wreath = (hall) =>
  hall.paint("wreath", 128, 128, (g) => {
    g.lineWidth = 2.4;
    g.lineCap = "round";
    for (let k = 0; k < 900; k++) {
      const a = hash(k, 1, 7) * TURN;
      const r = 40 + (hash(k, 2, 7) - 0.5) * 24;
      const [x, y] = [64 + Math.cos(a) * r, 62 + Math.sin(a) * r];
      const way = a + (hash(k, 3, 7) < 0.5 ? 1 : -1) * (0.5 + hash(k, 4, 7) * 0.7);
      const lit = -Math.cos(a + 0.8) * 0.5 + (r - 40) / 40 + hash(k, 5, 7) * 0.8;
      g.strokeStyle = lit < -0.1 ? "#12301f" : shade(lit < 0.35 ? "pine" : lit < 0.8 ? "green" : "leaf");
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(way) * 9, y + Math.sin(way) * 9);
      g.stroke();
    }
    for (let k = 0; k < 7; k++) {
      const [x, y] = [64 + Math.cos(k * 0.93 - 2.2) * 40, 60 + Math.sin(k * 0.93 - 2.2) * 40];
      for (const [dx, dy] of [
        [0, 0],
        [6, 2],
        [2, 6],
      ]) {
        disc(g, "red", x + dx, y + dy, 3.6);
        g.fillStyle = "#ffd9d0";
        g.fillRect(x + dx - 1, y + dy - 2, 2, 2);
      }
    }
    for (const s of [-1, 1]) {
      fill(g, "berry", () => {
        g.moveTo(64, 98);
        g.lineTo(64 + s * 17, 126);
        g.lineTo(64 + s * 8, 122);
        g.lineTo(64 + s * 2, 126);
      });
      fill(g, "red", () => {
        g.moveTo(64, 98);
        g.bezierCurveTo(64 + s * 12, 82, 64 + s * 32, 84, 64 + s * 28, 98);
        g.bezierCurveTo(64 + s * 32, 110, 64 + s * 12, 112, 64, 98);
      });
    }
    disc(g, "berry", 64, 98, 6);
  });
/** Draw round your left hand, and it's a turkey. */
export const turkey = (paper) => (hall) =>
  hall.paint("turkey " + paper, 110, 100, (g) => {
    g.fillStyle = shade(paper);
    g.fillRect(0, 0, 110, 100);
    g.fillStyle = "#ffffff70";
    for (const x of [6, 88]) g.fillRect(x, -2, 16, 9); // tape
    g.lineCap = "round";
    const finger = (color, width, x, y) => {
      g.strokeStyle = shade(color) ?? color;
      g.lineWidth = width;
      g.beginPath();
      g.moveTo(56, 58);
      g.lineTo(x, y);
      g.stroke();
    };
    const FEATHERS = [
      ["berry", 40, 20],
      ["orange", 57, 14],
      ["amber", 74, 20],
      ["leaf", 88, 34],
    ];
    for (const [color, x, y] of FEATHERS) finger(color, 14, x, y);
    finger("brown", 15, 25, 43); // the thumb is its head
    fill(g, "brown", () => g.ellipse(57, 62, 21, 18, 0, 0, 7));
    fill(g, "amber", () => (g.moveTo(17, 39), g.lineTo(7, 44), g.lineTo(18, 47)));
    fill(g, "red", () => g.ellipse(19, 52, 3, 5.5, 0, 0, 7));
    disc(g, "white", 24, 40, 3.4);
    disc(g, "ink", 23.4, 40.4, 1.8);
    g.strokeStyle = shade("orange");
    g.lineWidth = 2.5;
    for (const x of [51, 64]) {
      g.beginPath();
      g.moveTo(x, 78);
      g.lineTo(x, 90);
      g.lineTo(x - 6, 93);
      g.moveTo(x, 90);
      g.lineTo(x + 6, 93);
      g.stroke();
    }
  });
export const marigold = (color) => (hall) =>
  hall.paint("marigold " + color, 32, 32, (g) => {
    for (const [r, by] of [
      [15, 0.72],
      [11, 0.9],
      [7, 1.08],
    ])
      for (let k = 0; k < 11; k++) {
        const a = ((k + r) / 11) * TURN;
        disc(g, dark(color, by), 16 + Math.cos(a) * r * 0.66, 16 + Math.sin(a) * r * 0.66, r * 0.34);
      }
    disc(g, dark(color, 0.8), 16, 16, 3);
  });
export const mango = (hall) =>
  hall.paint("mango", 20, 44, (g) => {
    fill(g, "leaf", () => {
      g.moveTo(10, 0);
      g.bezierCurveTo(22, 14, 18, 32, 10, 44);
      g.bezierCurveTo(2, 32, -2, 14, 10, 0);
    });
    g.fillStyle = shade("green");
    g.fillRect(9.5, 2, 1.5, 38);
  });
/** Colored powder on the floor, in a pattern that's the same eight ways round. */
export const rangoli = (hall) =>
  hall.paint("rangoli", 256, 256, (g) => {
    g.translate(128, 128);
    const ring = (n, r, color, w, l, off = 0) => {
      for (let k = 0; k < n; k++) {
        g.save();
        g.rotate(((k + off) / n) * TURN);
        fill(g, color, () => {
          g.moveTo(0, -r);
          g.bezierCurveTo(w, -r - l * 0.3, w * 0.7, -r - l * 0.8, 0, -r - l);
          g.bezierCurveTo(-w * 0.7, -r - l * 0.8, -w, -r - l * 0.3, 0, -r);
        });
        g.restore();
      }
    };
    const dots = (n, r, color, size, off = 0) => {
      for (let k = 0; k < n; k++) {
        const a = ((k + off) / n) * TURN;
        disc(g, color, Math.sin(a) * r, -Math.cos(a) * r, size);
      }
    };
    ring(16, 62, "white", 25, 62);
    ring(16, 66, "violet", 20, 50);
    ring(16, 70, "lilac", 9, 32);
    disc(g, "white", 0, 0, 80);
    disc(g, "rose", 0, 0, 76);
    ring(8, 30, "white", 30, 50);
    ring(8, 34, "amber", 24, 40);
    ring(8, 38, "orange", 12, 26);
    dots(8, 64, "white", 5, 0.5);
    disc(g, "white", 0, 0, 34);
    disc(g, "teal", 0, 0, 30);
    ring(8, 6, "yellow", 9, 21);
    disc(g, "red", 0, 0, 8);
    dots(16, 118, "white", 4, 0.5);
    // it's powder, after all
    g.globalCompositeOperation = "destination-out";
    for (let k = 0; k < 2600; k++) g.fillRect(hash(k, 1, 3) * 256 - 128, hash(k, 2, 3) * 256 - 128, 1, 1);
  });

/* ---- things to stand about */
const PUMPKIN = [
  [0.07, 0],
  [0.17, 0.05],
  [0.2, 0.14],
  [0.16, 0.24],
  [0.05, 0.27],
];
/** One that's been carved, with a candle in it. It faces the desk. */
export function lantern(b, x, y, z, scale) {
  const shape = PUMPKIN.map(([r, h]) => [r * scale, h * scale]);
  turned(b, x, y, z, shape, (k) => (k % 2 ? "orange" : "rust"), { sides: 12, turn: TURN / 24 });
  block(b, x, y + 0.26 * scale, z, 0.03 * scale, 0.06 * scale, 0.03 * scale, "green");
  const face = b.hall.paint("grin", 100, 100, (g) => grin(g, "#ffd75a"));
  b.pic(face, x, y + 0.02 * scale, z + 0.205 * scale, 0.25 * scale, 0.25 * scale, 0, 4);
  glow(b, x, y + 0.16, z + 0.3 * scale, "amber", 5);
}
/** A clay lamp. These aren't on the switch in 137. */
export function lamp(b, x, z, bright) {
  const bowl = [
    [0.025, 0],
    [0.055, 0.03],
    [0.06, 0.036],
    [0.03, 0.03],
  ];
  turned(b, x, 0, z, bowl, "rust", { sides: 7 });
  const flame = [
    [0, 0.03],
    [0.016, 0.046],
    [0.011, 0.07],
    [0, 0.1],
  ];
  turned(b, x, 0, z, flame, "yellow", { sides: 5, lit: "always" });
  if (bright) glow(b, x, 0.16, z, "amber", 2.6);
}
const LANTERN = [
  [0.07, 0],
  [0.08, 0.03],
  [0.15, 0.07],
  [0.18, 0.14],
  [0.15, 0.21],
  [0.08, 0.25],
  [0.07, 0.28],
];
/** A red paper one, on a cord from the ceiling. */
export function hang(b, s, z) {
  const x = s;
  const ends = (k, j) => (j === 0 || j === 5 ? "gold" : "red");
  turned(b, x, 2.26, z, LANTERN, ends, { sides: 10, lit: "softly" });
  block(b, x, 2.54, z, 0.008, 0.16, 0.008, "ink");
  block(b, x, 2.12, z, 0.02, 0.14, 0.02, "amber");
  glow(b, x, 2.2, z, "red", 2);
}
/** A pie, with a slice gone if there's a slice gone. */
export function pie(b, x, y, z, crust, inside) {
  const side = [
    [0.12, 0],
    [0.155, 0.045],
    [0.13, 0.05],
  ];
  turned(b, x, y, z, side, crust, { sides: 14 });
  turned(
    b,
    x,
    y,
    z,
    [
      [0.13, 0.044],
      [0, 0.044],
    ],
    (k) => (k < 2 ? "cream" : inside),
    { sides: 14 },
  );
}
export const cone = (b, x, y, z, r, h, color, sides = 8) =>
  turned(
    b,
    x,
    y,
    z,
    [
      [r, 0],
      [0, h],
    ],
    color,
    { sides },
  );
const EGG = [
  [0, 0],
  [0.026, 0.008],
  [0.036, 0.032],
  [0.03, 0.06],
  [0.015, 0.082],
  [0, 0.09],
];
export const EGGS = ["rose", "mint", "yellow", "lilac", "sky", "lime"];
export const oneEgg = (b, x, y, z, k) =>
  turned(b, x, y, z, EGG, (side, ring) => (ring === 2 ? "white" : EGGS[k % EGGS.length]), { sides: 7 });
/** What's come up through the carpet. */
export function molehill(b, x, z, home) {
  const heap = [
    [0.24, 0],
    [0.19, 0.05],
    [0.1, 0.12],
    [0.05, 0.13],
  ];
  turned(b, x, 0.002, z, heap, (k, j) => ((k + j) % 3 ? "brown" : "bark"), { sides: 9 });
  for (let k = 0; k < 9; k++) {
    const a = hash(k, Math.round(z * 10), 3) * TURN;
    const r = 0.27 + hash(k, Math.round(z * 10), 4) * 0.16;
    block(b, x + Math.sin(a) * r, 0, z + Math.cos(a) * r, 0.03, 0.02, 0.03, "bark");
  }
  if (!home) return;
  const body = [
    [0.075, 0],
    [0.085, 0.07],
    [0.06, 0.14],
    [0, 0.165],
  ];
  turned(b, x, 0.1, z, body, "ink", { sides: 9 });
  block(b, x, 0.18, z + 0.09, 0.03, 0.025, 0.05, "pink");
  for (const s of [-1, 1]) {
    block(b, x + s * 0.08, 0.13, z + 0.07, 0.05, 0.02, 0.05, "pink");
    block(b, x + s * 0.03, 0.215, z + 0.062, 0.012, 0.012, 0.01, "white");
  }
}

/** Something under the window, for whoever's name is on it. */
export function present(b, x, z, whose) {
  block(b, x, 0, z, 0.34, 0.24, 0.28, "sky");
  block(b, x, 0, z, 0.05, 0.246, 0.286, "red");
  block(b, x, 0, z, 0.346, 0.246, 0.05, "red");
  for (const s of [-1, 1]) block(b, x + s * 0.05, 0.246, z, 0.08, 0.045, 0.035, "red");
  const tag = b.hall.paint(
    "to " + whose,
    40,
    40,
    (g) => (fill(g, "cream", () => g.rect(0, 0, 40, 40)), printed(g, whose, "ink", 32, 21, 20)),
  );
  b.pic(tag, x + 0.09, 0.07, z + 0.146, 0.09, 0.09, 0);
}
/** Nine candles on the windowsill, and as many of them lit as it's the night for: the tall one in the middle, and the rest
    from the right. */
export function menorah(b, x, z, lit) {
  const sill = 0.955;
  block(b, 4.4, sill - 0.03, z, 0.2, 0.03, 1.5, "white");
  block(b, x, sill, z, 0.07, 0.02, 0.14, "gold");
  block(b, x, sill + 0.02, z, 0.016, 0.16, 0.016, "gold");
  for (const [k, out] of [1, 2, 3, 4].entries()) {
    const low = sill + 0.1 - k * 0.02; // each pair of arms comes off lower down, and goes further
    block(b, x, low, z, 0.012, 0.012, out * 0.1 + 0.012, "gold");
    for (const s of [-1, 1]) block(b, x, low, z + s * out * 0.05, 0.012, sill + 0.15 - low, 0.012, "gold");
  }
  for (let k = -4; k <= 4; k++) {
    const top = sill + (k ? 0.15 : 0.18);
    block(b, x, top, z + k * 0.05, 0.014, 0.075, 0.014, "white");
    if (lit && (!k || lit > (k > 0 ? 4 - k : 3 - k))) {
      const flame = [
        [0, 0],
        [0.008, 0.012],
        [0, 0.035],
      ];
      turned(b, x, top + 0.078, z + k * 0.05, flame, "yellow", { sides: 5, lit: "always" });
    }
  }
  if (lit) glow(b, x - 0.08, sill + 0.26, z, "amber", 1 + lit * 0.4);
}

/* ---- the balloon, which joins in */
export const SIZE = 128; // half a meter
export const knot = (g, color) => {
  g.fillStyle = dark(color);
  g.fillRect(58, 112, 11, 5);
  g.fillRect(60, 116, 7, 4);
  g.fillRect(56, 119, 15, 5);
};
export const round = (color) => (g) => {
  knot(g, color);
  blow(g, SIZE, "round", typeof color === "function" ? color : () => rgb(color));
};
/** Words, or a sign, printed on the front. */
export const printed = (g, text, color, size, y, x = 63, room = 80, face = SANS) => {
  g.fillStyle = shade(color);
  g.textAlign = "center";
  g.textBaseline = "middle";
  letter(g, text, x, y, room, size, "900", face);
};
/** How far a number is from a whole one, up to a half. It makes good stripes. */
export const stray = (v) => Math.abs(v - Math.round(v));
/** Where a point on the balloon would be on a globe, in turns: around from the middle, and down from the top. */
export const globe = (x, y) => {
  const [X, Y] = [x * 1.28 * (1 + (y * 1.1 + 0.12) * 0.32), y * 1.1 + 0.12];
  const flat = Math.sqrt(Math.max(1e-6, 1 - Y * Y));
  return [
    Math.asin(Math.max(-1, Math.min(1, X / flat))) / TURN,
    0.5 + Math.asin(Math.max(-1, Math.min(1, Y))) / Math.PI,
  ];
};
// land, a bit for each three and three-quarter degrees, from Natural Earth
const LAND =
  "000000000000000000000000000000000380000000000000000001fdfff00a000040000000006567ffe00800807c04000001e6f07fc0000207ffc7000fffb9fc3f8007c1ffffffffcfffffde3e301fffffffffff0ffffe0c18007fffffffffff061fff1e00003bfffffffc300007ffdf80033ffffffff8600003ffff8001fffffffffc000001fffec001fffffffff8000001fff80003df1bfffff2000001fff000070ffbffff64000000fff00003e0ffffff580000007fe00007f6ffffff800000003c200007fffbffff000000003c00000fffbeffff000000000c00001fffdf1e7c000000000780001ffffe1c788000000000c0001ffff80c3880000000005f000ffffc080000000000001fc007fff8000100000000001fe0003ff0003700000000003ff8003fe0001718000000003ffc001fe0000806000000001ffe001fe0000000000000001ffc001fe0000010000000000ffc001fc800007e0000000007f8001fc80001ff0000000007f0000f880003ff8000000007e0000f800003ff8000000007c00007000001ff800000000f8000000000000f000000000f00000000000002020000000e00000000000000040000000c00000000000000000000000c00000000000000000000000400000000000000000000000000000000000000000000000000000000000000000000000200000002001010000000000200000cffcfffffe0000007ff000ffffffffffff803fffffc01fffffffffffff001fffffc17ffffffffffffe0fbffffffffffffffffffffffffffffffffffffffffffffff";
export const isLand = (east, down) => {
  const at = Math.min(47, Math.floor(down * 48)) * 96 + (((Math.floor(east * 96) % 96) + 96) % 96);
  return (parseInt(LAND[at >> 2], 16) >> (3 - (at & 3))) & 1;
};
export const hats = {
  santa(g) {
    g.translate(64, 22);
    g.rotate(-0.12);
    fill(g, "red", () => {
      g.moveTo(-38, 0);
      g.bezierCurveTo(-32, -36, -10, -60, 16, -60);
      g.bezierCurveTo(38, -60, 50, -44, 55, -22);
      g.bezierCurveTo(44, -34, 34, -36, 26, -32);
      g.bezierCurveTo(32, -20, 38, -10, 38, 0);
    });
    fill(g, "berry", () => {
      g.moveTo(38, 0);
      g.bezierCurveTo(38, -12, 30, -24, 22, -34);
      g.bezierCurveTo(36, -42, 48, -34, 55, -22);
      g.bezierCurveTo(44, -34, 34, -36, 27, -31);
      g.bezierCurveTo(33, -20, 39, -10, 38, 0);
    });
    for (let k = -4; k <= 4; k++) disc(g, "#cfc8ba", k * 9.8, 6 - (16 - k * k) * 0.3, 9.4);
    for (let k = -4; k <= 4; k++) disc(g, "white", k * 9.8, 3 - (16 - k * k) * 0.3, 9.4);
    disc(g, "#cfc8ba", 56, -13, 11);
    disc(g, "white", 55, -15, 10.5);
  },
  party(g) {
    g.translate(66, 18);
    g.rotate(0.14);
    fill(g, "sky", () => (g.moveTo(-25, 0), g.quadraticCurveTo(0, 9, 25, 0), g.lineTo(0, -58)));
    g.save();
    g.clip();
    for (let k = 0; k < 5; k++) {
      g.strokeStyle = shade(k % 2 ? "gold" : "violet");
      g.lineWidth = 7;
      g.beginPath();
      g.moveTo(-34, 12 - k * 15);
      g.lineTo(34, -4 - k * 15);
      g.stroke();
    }
    g.restore();
    for (let k = 0; k < 9; k++)
      disc(g, k % 2 ? "yellow" : "white", Math.cos(k * 0.7) * 6, -60 + Math.sin(k * 0.7) * 6, 4);
  },
};

/** Digits of pi, for as long as anybody wants them, by Gibbons's method. Whole numbers do all of it. */
function* digits() {
  let [q, r, t, k, n, l] = [1n, 0n, 1n, 1n, 3n, 3n];
  for (;;)
    if (4n * q + r - t < n * t) {
      yield Number(n);
      [q, r, n] = [10n * q, 10n * (r - n * t), (10n * (3n * q + r)) / t - 10n * n];
    } else [q, r, t, k, n, l] = [q * k, (2n * q + r) * l, t * l, k + 1n, (q * (7n * k + 2n) + r * l) / (t * l), l + 2n];
}
const pi = digits();
const known = [];
/** The first `n` of them. */
export function firstDigits(n) {
  while (known.length < n) known.push(pi.next().value);
  return known;
}

export const BALL = [
  [0, 0],
  [0.032, 0.01],
  [0.042, 0.038],
  [0.032, 0.066],
  [0, 0.074],
];
/** A picture lying on a table. */
export function flat(b, picture, x, y, z, size, turn) {
  const [c, s] = [(Math.cos(turn) * size) / 2, (Math.sin(turn) * size) / 2];
  const at = (u, v) => [x + u * c - v * s, y + 0.004, z + u * s + v * c];
  const [u0, v0, u1, v1] = picture.uv;
  b.quad(
    [at(-1, 1), at(1, 1), at(1, -1), at(-1, -1)],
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
}
