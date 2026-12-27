/* Every surface in the building, drawn at load: 64 by 64 texels to the meter. Alpha 0 is a hole, half is ordinary, full glows. */
import { cube, hex, SIDE } from "./palette.js";
const S = 64;
export const layer = {},
  order = [];
const seed = (s) => () => (
  (s = Math.imul(s ^ (s >>> 15), 2246822519) ^ Math.imul(s ^ (s >>> 13), 3266489917)),
  ((s ^= s >>> 16) >>> 0) / 4294967296
);
const jobs = [];
const make = (name, fn) => {
  layer[name] = order.length;
  order.push(name);
  jobs.push(fn);
};
class Tile {
  constructor(n) {
    this.d = new Uint8ClampedArray(S * S * 4);
    this.r = seed(n * 7919 + 13);
    this.glow = 128;
  }
  dot(x, y, c, a = this.glow) {
    x = ((x | 0) + S) % S;
    if (y < 0 || y >= S) return;
    const i = ((y | 0) * S + x) * 4,
      [r, g, b] = typeof c === "string" ? hex(c) : c;
    this.d[i] = r;
    this.d[i + 1] = g;
    this.d[i + 2] = b;
    this.d[i + 3] = a;
  }
  box(x, y, w, h, c, a) {
    const k = typeof c === "string" ? hex(c) : c;
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.dot(i, j, k, a);
  }
  grain(amount, x = 0, y = 0, w = S, h = S) {
    for (let j = y; j < y + h; j++)
      for (let i = x; i < x + w; i++) {
        const k = (j * S + i) * 4,
          v = (this.r() - 0.5) * amount;
        this.d[k] += v;
        this.d[k + 1] += v;
        this.d[k + 2] += v;
      }
  }
  bevel(x, y, w, h, lite, dark, t = 1) {
    this.box(x, y, w, t, lite);
    this.box(x, y, t, h, lite);
    this.box(x, y + h - t, w, t, dark);
    this.box(x + w - t, y, t, h, dark);
  }
  flecks(n, cs, size = 1) {
    for (let i = 0; i < n; i++)
      this.box((this.r() * S) | 0, (this.r() * S) | 0, size, 1, cs[(this.r() * cs.length) | 0]);
  }
}
const OAK = ["#b98d68", "#a87b58", "#c79c76", "#8d6446"];
const wood = (t, x, y, w, h, across = false) => {
  for (let j = y; j < y + h; j++)
    for (let i = x; i < x + w; i++) {
      const u = across ? j : i,
        v = across ? i : j,
        g = Math.sin(u * 0.9 + Math.sin(v * 0.06 + u * 0.2) * 2.4) + Math.sin(u * 0.31 + v * 0.02) * 0.7;
      t.dot(i, j, g > 0.9 ? OAK[2] : g < -0.95 ? OAK[1] : OAK[0]);
    }
  t.grain(9, x, y, w, h);
};

// --- the office
make("carpet", (t) => {
  t.box(0, 0, S, S, "#235a5e");
  t.grain(16);
  t.flecks(260, ["#1b484d", "#2f716f", "#2a6668"], 2);
  for (let k = 0; k < 9; k++) {
    const x = (t.r() * S) | 0,
      y = (t.r() * S) | 0,
      c = ["#8a6a92", "#c08f97", "#7fb8a8"][k % 3];
    for (let i = 0; i < 6; i++) t.dot(x + i, y + (k % 2 ? i >> 1 : Math.round(Math.sin(i) * 1.4)), c);
  }
});
make("shadow", (t) => {
  // the same carpet with something standing on it: an oval, ragged at the edge
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const r = Math.hypot((x - 31.5) / 32, (y - 31.5) / 32);
      if (r + (t.r() - 0.5) * 0.16 > 0.97) continue;
      const v = 0.74 + r * 0.16;
      t.dot(x, y, [26 * v, 66 * v, 72 * v]);
    }
});
make("ceiling", (t) => {
  for (let a = 0; a < 2; a++)
    for (let b = 0; b < 2; b++) {
      t.box(a * 32, b * 32, 32, 32, "#d3d3c2");
      for (let k = 0; k < 46; k++)
        t.dot(a * 32 + 3 + t.r() * 26, b * 32 + 3 + t.r() * 26, t.r() < 0.4 ? "#a9a999" : "#c1c1b0");
      t.bevel(a * 32, b * 32, 32, 32, "#eceadc", "#a7a698");
    }
  t.grain(7);
});
make("lamp", (t) => {
  t.box(0, 0, S, S, "#d3d3c2");
  for (let k = 0; k < 40; k++) t.dot(k % 2 ? t.r() * 13 : 50 + t.r() * 13, t.r() * S, "#b3b3a2");
  t.box(14, 0, 36, S, "#f3f1e4");
  t.box(16, 2, 32, 60, "#fbffee", 255);
  for (let y = 2; y < 62; y += 3) for (let x = 16; x < 48; x += 3) t.dot(x + ((y / 3) & 1), y, "#e2efd6", 255);
  t.box(31, 2, 2, 60, "#d9e6cf", 255);
});
make("dead", (t) => {
  t.box(0, 0, S, S, "#d3d3c2");
  for (let k = 0; k < 40; k++) t.dot(k % 2 ? t.r() * 13 : 50 + t.r() * 13, t.r() * S, "#b3b3a2");
  t.box(14, 0, 36, S, "#e3e1d4");
  t.box(16, 2, 32, 60, "#b9bdb4");
  for (let y = 2; y < 62; y += 3) for (let x = 16; x < 48; x += 3) t.dot(x + ((y / 3) & 1), y, "#a4a99f");
  t.box(31, 2, 2, 60, "#9ea39a");
});
make("wains", (t) => {
  t.box(0, 0, S, S, "#c9b1a8");
  t.grain(8);
  t.box(0, 56, S, 8, "#49354f");
  t.box(0, 55, S, 1, "#6d5272");
  t.box(6, 9, 52, 38, "#bfa59d");
  t.bevel(6, 9, 52, 38, "#8f7578", "#e2cfc4");
  t.bevel(7, 10, 50, 36, "#a58c8b", "#d6c1b7");
});
for (let d = 0; d < 10; d++)
  for (const top of [0, 1])
    make((top ? "high" : "mid") + d, (t) => {
      t.box(0, 0, S, S, "#b18da4");
      for (let k = 0; k < d; k++) {
        const x = Math.round(((k + 0.5) * S) / d);
        t.box(x - 1, 0, 3, S, "#9a7590");
        t.box(x + 2, 0, 1, S, "#c9a7b8");
      }
      t.grain(7);
      if (top) {
        t.box(0, 0, S, 3, "#e9ddcb");
        t.box(0, 3, S, 1, "#8f7486");
      } else {
        t.box(0, 57, S, 7, "#e6d8c6");
        t.box(0, 57, S, 1, "#f6ecdc");
        t.box(0, 62, S, 2, "#a98f8d");
      }
    });
const frame = (t) => {
  t.box(0, 0, 5, S, "#dccbb6");
  t.box(59, 0, 5, S, "#cdbba7");
  t.box(4, 0, 1, S, "#8d7a74");
  t.box(59, 0, 1, S, "#f1e5d3");
};
make("door1", (t) => {
  wood(t, 0, 0, S, S);
  frame(t);
  t.box(8, 47, 48, 12, "#b49a5c");
  t.bevel(8, 47, 48, 12, "#d9c384", "#7d6838");
  t.box(0, 62, S, 2, "#3a2a40");
});
make("door2", (t) => {
  wood(t, 0, 0, S, S);
  frame(t);
  t.box(49, 38, 6, 13, "#b9a56a");
  t.bevel(49, 38, 6, 13, "#e5d394", "#75612f");
  t.box(43, 43, 10, 3, "#d3bf80");
  t.box(43, 46, 10, 1, "#6b5a2d");
});
make("door3", (t) => {
  t.box(0, 0, S, S, "#b18da4");
  t.grain(7);
  t.box(0, 0, S, 3, "#e9ddcb");
  wood(t, 0, 43, S, 21);
  frame(t);
  t.box(0, 0, 5, 38, "#b18da4");
  t.box(59, 0, 5, 38, "#b18da4");
  t.box(0, 38, S, 5, "#e0d0bb");
  t.box(0, 38, S, 1, "#f6ecdc");
  t.box(0, 43, S, 2, "#6b4d3a");
  t.box(0, 0, S, 3, "#e9ddcb");
});
make("jamb", (t) => {
  t.box(0, 0, S, S, "#d2c0ab");
  t.grain(6);
});
make("dark", (t) => {
  t.box(0, 0, S, S, "#1a1422");
  t.grain(5);
});
make("oak", (t) => wood(t, 0, 0, S, S, true));
make("plastic", (t) => {
  t.box(0, 0, S, S, "#c8c0ab");
  t.grain(5);
  for (let y = 6; y < 26; y += 4) t.box(8, y, 48, 1, "#a69e8a");
});
make("putty", (t) => {
  t.box(0, 0, S, S, "#cfc8b5");
  t.grain(5);
});
make("gray", (t) => {
  t.box(0, 0, S, S, "#8d8a92");
  t.grain(7);
});
make("black", (t) => {
  t.box(0, 0, S, S, "#2c2733");
  t.grain(6);
});
make("steel", (t) => {
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const v = 150 + ((Math.sin(x * 91.7) * 43758.5) % 1) * 16;
      t.dot(x, y, [v, v + 3, v + 10]);
    }
  t.grain(6);
});
make("steeldoor", (t) => {
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const v = 158 + ((Math.sin(x * 91.7) * 43758.5) % 1) * 14 + Math.sin(x * 0.09) * 14;
      t.dot(x, y, [v, v + 2, v + 8]);
    }
  t.box(0, 0, 1, S, "#4b4656");
  t.box(63, 0, 1, S, "#e7e6ee");
});
make("fabric", (t) => {
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) t.dot(x, y, (x + y) & 1 ? "#8b6f8c" : "#806382");
  t.grain(16);
  t.box(0, 0, S, 4, "#cfc4b4");
  t.box(0, 4, S, 1, "#5d4763");
});
make("fabric2", (t) => {
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) t.dot(x, y, (x + y) & 1 ? "#4f8c86" : "#478079");
  t.grain(16);
  t.box(0, 0, S, 4, "#cfc4b4");
  t.box(0, 4, S, 1, "#1f4d52");
});
make("card", (t) => {
  t.box(0, 0, S, S, "#b88f63");
  t.grain(9);
  t.box(0, 29, S, 6, "#c9a77c");
  t.bevel(0, 0, S, S, "#cfa97d", "#7d5b3a");
});
make("cork", (t) => {
  t.box(0, 0, S, S, "#b98a5c");
  t.grain(34);
  t.bevel(0, 0, S, S, "#7a583a", "#d6b084", 3);
});
make("drawer", (t) => {
  t.box(0, 0, S, S, "#a9a69a");
  t.grain(5);
  for (const y of [2, 33]) {
    t.bevel(3, y, 58, 29, "#cfccc0", "#6f6c64");
    t.box(24, y + 5, 16, 6, "#efe9d8");
    t.bevel(24, y + 5, 16, 6, "#7c7970", "#dedacc");
    t.box(26, y + 16, 12, 3, "#5f5c58");
  }
});
make("linoleum", (t) => {
  for (let a = 0; a < 2; a++)
    for (let b = 0; b < 2; b++) t.box(a * 32, b * 32, 32, 32, (a + b) & 1 ? "#cfc7b6" : "#7fa79f");
  t.grain(12);
  t.flecks(90, ["#b7ae9d", "#e4dccb", "#6b9189"], 2);
});
make("counter", (t) => {
  t.box(0, 0, S, S, "#d9c9b9");
  t.grain(10);
  t.flecks(140, ["#b79f97", "#f1e6d8", "#8aa9a2"]);
});
make("fridge", (t) => {
  t.box(0, 0, S, S, "#e4dfcf");
  t.grain(4);
  t.bevel(0, 0, S, S, "#f6f2e4", "#a29c8b");
});
make("plaster", (t) => {
  t.box(0, 0, S, S, "#c6b9ae");
  t.grain(9);
});
make("skirt", (t) => {
  t.box(0, 0, S, S, "#c6b9ae");
  t.grain(9);
  t.box(0, 56, S, 8, "#49354f");
});
/** Most of the way along each leaf of a plant, for hanging things on: across and down, from 0 to 1. */
export const twigs = [];
make("leaves", (t) => {
  twigs.length = 0;
  t.glow = 128;
  for (let k = 0; k < 13; k++) {
    const a = -Math.PI / 2 + (k - 6) * 0.24,
      L = 30 + t.r() * 24,
      bend = (k - 6) * 0.012;
    let x = 32,
      y = 63,
      h = a;
    for (let i = 0; i < L * 1.3; i++) {
      h += bend;
      x += Math.cos(h);
      y += Math.sin(h);
      const w = 2.6 * Math.sin((i / (L * 1.3)) * Math.PI);
      if (i === Math.floor(L)) twigs.push([x / S, y / S]);
      for (let q = -w; q <= w; q++) {
        const X = Math.round(x + q),
          Y = Math.round(y);
        if (X >= 0 && X < S) t.dot(X, Y, q < 0 ? "#2f6b52" : k % 2 ? "#4b8f68" : "#3c7d5c");
      }
    }
  }
});
make("pot", (t) => {
  t.box(0, 0, S, S, "#b07a66");
  t.grain(8);
  t.box(0, 0, S, 10, "#c48e78");
  t.box(0, 10, S, 2, "#7c4f43");
});
// --- the deep end
make("tile", (t) => {
  t.box(0, 0, S, S, "#7fc4bd");
  for (let a = 0; a < 8; a++)
    for (let b = 0; b < 8; b++) {
      const v = t.r();
      t.box(a * 8, b * 8, 7, 7, v < 0.2 ? "#8fd2c9" : v < 0.4 ? "#a5ddd2" : "#98d6cc");
      t.box(a * 8, b * 8, 7, 1, "#c4eee4");
    }
  t.grain(5);
});
make("tileline", (t) => {
  t.box(0, 0, S, S, "#7fc4bd");
  for (let a = 0; a < 8; a++)
    for (let b = 0; b < 8; b++) {
      t.box(a * 8, b * 8, 7, 7, b === 3 || b === 4 ? "#d58aa6" : t.r() < 0.3 ? "#8fd2c9" : "#98d6cc");
      t.box(a * 8, b * 8, 7, 1, b === 3 || b === 4 ? "#efb4c4" : "#c4eee4");
    }
  t.grain(5);
});
make("deep", (t) => {
  t.box(0, 0, S, S, "#2c7f8a");
  for (let a = 0; a < 8; a++)
    for (let b = 0; b < 8; b++) t.box(a * 8, b * 8, 7, 7, t.r() < 0.4 ? "#378f98" : "#328893");
});
// --- the unfinished floor
make("grid", (t) => {
  t.box(0, 0, S, S, "#1b1033");
  t.box(0, 0, S, 2, "#f06ac0", 255);
  t.box(0, 0, 2, S, "#f06ac0", 255);
  t.box(0, 2, S, 1, "#7a2f86", 200);
  t.box(2, 0, 1, S, "#7a2f86", 200);
});
make("marble", (t) => {
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const v = Math.sin(x * 0.16 + Math.sin(y * 0.13) * 3.1 + Math.sin((x + y) * 0.05) * 2);
      t.dot(x, y, v > 0.93 ? "#a893b8" : v > 0.75 ? "#d9cbe0" : "#efe6ee");
    }
  t.grain(6);
});
make("check", (t) => {
  for (let a = 0; a < 4; a++)
    for (let b = 0; b < 4; b++) t.box(a * 16, b * 16, 16, 16, (a + b) & 1 ? "#efe6ee" : "#2a1a45");
});
// --- the stacks
make("cement", (t) => {
  t.box(0, 0, S, S, "#7f7a80");
  t.grain(20);
  t.flecks(40, ["#6d686f", "#918c92"], 3);
});
make("brick", (t) => {
  t.box(0, 0, S, S, "#8f8a86");
  for (let y = 0; y < 8; y++)
    for (let x = -1; x < 4; x++) {
      t.box(x * 16 + (y & 1 ? 8 : 0) + 1, y * 8 + 1, 14, 6, t.r() < 0.3 ? "#b1a7a0" : "#a79e98");
    }
  t.grain(8);
});
make("rack", (t) => {
  t.box(0, 0, S, S, "#56697a");
  t.grain(6);
  for (let y = 4; y < 64; y += 8) t.box(30, y, 4, 4, "#26303a");
});
// --- home
make("bedpaper", (t) => {
  t.box(0, 0, S, S, "#dcb9a0");
  for (let k = 0; k < 8; k++) {
    const x = (k % 4) * 16 + (k > 3 ? 8 : 0),
      y = k > 3 ? 40 : 8;
    t.box(x + 4, y + 4, 6, 6, "#c98f86");
    t.box(x + 5, y + 3, 4, 8, "#c98f86");
    t.box(x + 6, y + 6, 2, 2, "#f3dcbf");
  }
  t.grain(7);
});
make("boards", (t) => {
  for (let k = 0; k < 4; k++) wood(t, 0, k * 16, S, 16, true);
  for (let k = 0; k < 4; k++) t.box(0, k * 16, S, 1, "#5d3f2c");
});
make("quilt", (t) => {
  for (let a = 0; a < 4; a++)
    for (let b = 0; b < 4; b++) {
      t.box(a * 16, b * 16, 16, 16, ["#6a8f9b", "#c98f86", "#e3cda8", "#7c6a92"][(a * 3 + b * 5) % 4]);
      t.bevel(a * 16, b * 16, 16, 16, "#f0e2c6", "#6b5560");
    }
  t.grain(9);
});
make("white", (t) => {
  t.box(0, 0, S, S, "#f3efe2");
  t.grain(3);
});
make("balloon", (t) => {
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const X = (x - 31.5) / 25,
        Y = (y - 28) / 29,
        sq = X * X * (1 + Y * 0.32) ** 2 + Y * Y;
      if (sq < 1) {
        const z = Math.sqrt(1 - sq),
          l = Math.max(0, -X * 0.42 - Y * 0.62 + z * 0.66),
          h = Math.max(0, 1 - Math.hypot(X + 0.34, Y + 0.42) * 3.4),
          rim = (1 - z) ** 2;
        t.dot(
          x,
          y,
          [
            226 * (0.42 + 0.62 * l) + 90 * h + 40 * rim,
            92 * (0.36 + 0.7 * l) + 190 * h + 34 * rim,
            118 * (0.42 + 0.66 * l) + 170 * h + 60 * rim,
          ],
          170,
        );
      }
    }
  t.box(29, 56, 5, 2, "#b04a63");
  t.box(30, 58, 3, 2, "#8e3a52");
  t.box(28, 60, 7, 2, "#c4586f");
});
make("balloonskin", (t) => {
  t.box(0, 0, S, S, "#e58a9c");
  t.grain(10);
  t.flecks(60, ["#fbbf9d", "#98cfc1", "#ecd27a", "#8f83d8"], 3);
});
make("paleballoon", (t) => {
  // the same shape in white, for tinting
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const X = (x - 31.5) / 25;
      const Y = (y - 28) / 29;
      const sq = X * X * (1 + Y * 0.32) ** 2 + Y * Y;
      if (sq >= 1) continue;
      const lit = Math.max(0, -X * 0.42 - Y * 0.62 + Math.sqrt(1 - sq) * 0.66);
      const shine = Math.max(0, 1 - Math.hypot(X + 0.34, Y + 0.42) * 3.4);
      const v = 255 * (0.56 + 0.5 * lit) + 60 * shine;
      t.dot(x, y, [v, v, v], 190);
    }
  t.box(29, 56, 5, 6, "#b9b4ae");
});
// --- outdoors
make("grass", (t) => {
  t.box(0, 0, S, S, "#5f9a45");
  t.grain(12);
  const greens = ["#4c8339", "#6faa50", "#3f7332", "#86bb60"];
  for (let k = 0; k < 460; k++) {
    const x = t.r() * S;
    const y = t.r() * S;
    const c = greens[(t.r() * greens.length) | 0];
    for (let i = 0; i < 3 + t.r() * 4; i++) t.dot(x + (i > 2 ? 1 : 0), (y - i + S) % S, c);
  }
  t.flecks(9, ["#e9e6c8", "#d9b6cf"], 2);
});
make("tuft", (t) => {
  for (let k = 0; k < 34; k++) {
    const x0 = 6 + t.r() * 52;
    const tall = 18 + t.r() * 40;
    const lean = (x0 - 32) * 0.012 + (t.r() - 0.5) * 0.3;
    const c = ["#4c8339", "#6faa50", "#93bf6a", "#3f7332"][k % 4];
    for (let i = 0; i < tall; i++) {
      const x = x0 + lean * i * (i / tall);
      t.dot(Math.min(S - 1, Math.max(0, x)), S - 1 - i, c);
      if (i < tall * 0.5) t.dot(Math.min(S - 1, Math.max(0, x + 1)), S - 1 - i, c);
    }
  }
});
make("concrete", (t) => {
  t.box(0, 0, S, S, "#b3aca4");
  t.grain(12);
  t.flecks(50, ["#a29b94", "#c4beb6", "#8f8983"], 2);
  t.box(0, 0, S, 1, "#8f8983");
  t.box(0, 0, 1, S, "#8f8983");
});
make("shingle", (t) => {
  t.box(0, 0, S, S, "#6d5a68");
  for (let y = 0; y < S; y += 8)
    for (let x = -8; x < S; x += 16) {
      const at = x + ((y / 8) % 2) * 8;
      t.box(at, y, 15, 7, ["#6d5a68", "#75616f", "#655361"][(t.r() * 3) | 0]);
      t.box(at, y + 7, 16, 1, "#4a3b48");
      t.box(at + 15, y, 1, 8, "#4a3b48");
    }
  t.grain(7);
});
make("ion", (t) => {
  // one atom, lit from the side
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const r = Math.hypot(x - 31.5, y - 31.5) / 30;
      if (r > 1) continue;
      const v = r < 0.38 ? 255 : 255 - (r - 0.38) * 190;
      t.dot(x, y, [v, v, v], 255);
    }
});
make("glow", (t) => t.box(0, 0, S, S, "#fff4dd", 255));
make("night", (t) => {
  t.box(0, 0, S, S, "#1c1a36", 255);
  t.flecks(16, ["#f3ead7", "#b9b3cf"]);
  for (let i = 3; i < S * S * 4; i += 4) t.d[i] = 255;
});
// --- outdoors, the rest of the year
make("meadow", (t) => {
  // grass, in the spring
  t.box(0, 0, S, S, "#63a345");
  t.grain(12);
  const greens = ["#4f8c39", "#74b453", "#8fc865", "#437c34"];
  for (let k = 0; k < 460; k++) {
    const [x, y, c] = [t.r() * S, t.r() * S, greens[(t.r() * greens.length) | 0]];
    for (let i = 0; i < 3 + t.r() * 4; i++) t.dot(x + (i > 2 ? 1 : 0), (y - i + S) % S, c);
  }
  t.flecks(64, ["#fffdf0", "#f4dd8a", "#e9a8c4", "#c9b6ee"], 2);
});
make("fallen", (t) => {
  // in the autumn
  t.box(0, 0, S, S, "#87914a");
  t.grain(12);
  const greens = ["#737f3f", "#9aa055", "#a89c50", "#66753a"];
  for (let k = 0; k < 420; k++) {
    const [x, y, c] = [t.r() * S, t.r() * S, greens[(t.r() * greens.length) | 0]];
    for (let i = 0; i < 3 + t.r() * 4; i++) t.dot(x + (i > 2 ? 1 : 0), (y - i + S) % S, c);
  }
  for (let k = 0; k < 58; k++) {
    const [x, y] = [(t.r() * S) | 0, (t.r() * (S - 2)) | 0];
    const c = ["#b4532a", "#d98b3a", "#8a3b22", "#e0b04a"][k % 4];
    t.box(x, y, 3, 2, c);
    t.dot(x + 1, y - 1, c);
  }
});
make("snow", (t) => {
  // and in the winter
  t.box(0, 0, S, S, "#e6ebf3");
  t.grain(8);
  for (let k = 0; k < 24; k++) {
    const [x, y] = [t.r() * S, t.r() * S];
    for (let i = 0; i < 8 + t.r() * 9; i++) t.dot(x + i, y + Math.sin(i * 0.4), "#d2dae8");
  }
  t.flecks(30, ["#ffffff"], 2);
  t.flecks(8, ["#a9a78e", "#8f9a80"]);
});
make("straw", (t) => {
  for (let k = 0; k < 22; k++) {
    const x0 = 8 + t.r() * 48;
    const tall = 16 + t.r() * 38;
    const lean = (x0 - 32) * 0.013 + (t.r() - 0.5) * 0.4;
    const c = ["#b99f62", "#9c8450", "#d0ba7c", "#8a7446"][k % 4];
    for (let i = 0; i < tall; i++) t.dot(Math.min(S - 1, Math.max(0, x0 + lean * i * (i / tall))), S - 1 - i, c);
  }
});
// --- decorations: a sheet of flat colors to cut them out of, and the same again lit from behind, softly and brightly
const SHEET = {
  ...{ ink: "#1d1726", gray: "#8a8690", silver: "#c9cfd8", white: "#fffdf5", cream: "#f6ecd2", tan: "#c99a66" },
  ...{ brown: "#7a4a32", bark: "#4a2c22", red: "#c8392f", berry: "#96293a", rose: "#d8637a", pink: "#f5aab6" },
  ...{ orange: "#e8742c", rust: "#b4532a", amber: "#f2b035", gold: "#d2a03c", yellow: "#f6dc55", lime: "#93bf4a" },
  ...{ leaf: "#4b8f58", green: "#2f6b46", pine: "#1d4634", mint: "#9ad6c8", teal: "#1f6c70", sky: "#7cc4e2" },
  ...{ blue: "#2f72b8", navy: "#1f3a78", violet: "#6a5cc0", lilac: "#b8a6e8", plum: "#4a2f66" },
};
const names = Object.keys(SHEET);
for (const [name, light] of [
  ["paper", 128],
  ["lampshade", 200],
  ["lantern", 255],
])
  make(name, (t) => names.forEach((c, k) => t.box((k % 8) * 8, (k >> 3) * 8, 8, 8, SHEET[c], light)));
/** Where on the sheet a color is. */
export const swatch = (color) => {
  const k = names.indexOf(color);
  return [((k % 8) + 0.5) / 8, ((k >> 3) + 0.5) / 8];
};
export const shade = (color) => SHEET[color];

/** The color of each surface seen from a long way off, as light sees it (not as a screen does), and then close up. */
export const colors = [];
export const specks = [];
export function tiles(gl) {
  const all = new Uint8Array(S * S * 4 * order.length);
  jobs.forEach((fn, i) => {
    const t = new Tile(i + 1);
    fn(t);
    all.set(t.d, i * S * S * 4);
    const sum = [0, 0, 0, 0];
    for (let k = 0; k < t.d.length; k += 4)
      if (t.d[k + 3] > 76) {
        for (let c = 0; c < 3; c++) sum[c] += (t.d[k + c] / 255) ** 2.2;
        sum[3]++;
      }
    colors[i] = sum.slice(0, 3).map((v) => v / (sum[3] || 1));
    specks[i] = Array.from({ length: 24 }, () => (t.r() * S * S) | 0)
      .filter((k) => t.d[k * 4 + 3] > 76)
      .map((k) => [0, 1, 2].map((c) => (t.d[k * 4 + c] / 255) ** 2.2));
  });
  const x = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, x);
  gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA8, S, S, order.length, 0, gl.RGBA, gl.UNSIGNED_BYTE, all);
  gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  return x;
}

/* The colors the building is allowed to use. */
const ramps = [
  ["#0f0a16", "#2a1d38", "#4a3553", "#775876", "#a17d97", "#c7a1b2", "#e6c9cd", "#f8ebe0"],
  ["#08191f", "#123840", "#1f585c", "#357a79", "#5fa39b", "#98cfc1", "#d5f0e4"],
  ["#2b2730", "#55505a", "#807a80", "#a8a29c", "#ccc6b6", "#e6e1d0", "#fbfaee"],
  ["#3a2418", "#6b4630", "#946b4b", "#bb9069", "#dcb48c", "#f3d9b4"],
  ["#5a1f3d", "#9c3b5e", "#d8637a", "#f1908a", "#fbbf9d", "#fde3c0"],
  ["#1b1240", "#392c78", "#5b4fb0", "#8f83d8", "#c5b9f0"],
  ["#5b1c7a", "#a63bb0", "#ee66c4", "#f9a6dc"],
  ["#143a2c", "#2c6a4c", "#4d9a6b", "#8acb95"],
  ["#7a1a1a", "#c8392f", "#ef6b45"],
  ["#0c3b66", "#1c6fa8", "#4fb3d9", "#a6e2ef"],
  ["#8a6a1e", "#c79f3a", "#ecd27a"],
  ["#5e4c46", "#957f74", "#c0ab9c", "#dccbb8", "#efe5d6", "#fdf8ee"],
  ["#1d4422", "#35702f", "#5f9a45", "#93bf6a", "#c9e0a2"],
];
const between = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t);
/** Each ramp cut into `steps` between one named color and the next. */
const cut = (steps, list = ramps) =>
  list.flatMap((ramp) => {
    const c = ramp.map(hex);
    return c.flatMap((to, i) =>
      i ? Array.from({ length: steps }, (_, k) => between(c[i - 1], to, (k + 1) / steps)) : [to],
    );
  });
/** The usual colors and one more ramp, for somewhere outdoors that needs it. */
export const withRamp = (ramp) => (cubes[ramp] ??= cube([...cut(4), ...cut(4, [ramp])]));

// what an ordinary graphics card could show at once, set in the Display window
const VGA =
  "000000 800000 008000 808000 000080 800080 008080 c0c0c0 808080 ff0000 00ff00 ffff00 0000ff ff00ff 00ffff ffffff"
    .split(" ")
    .map((c) => hex("#" + c));
export const DEPTHS = {
  16: { colors: () => VGA, dots: 0.3 },
  256: { colors: () => cut(4), dots: 0.044 },
  65536: { colors: null, dots: 0.034 },
};

const cubes = {};
/** Put a table of allowed colors where the graphics card can find it: a usual one, or one made for the room. */
export function lookup(gl, depth = 256, into = null, own = null) {
  const table = (depth === 256 && own) || (cubes[depth] ??= cube(DEPTHS[depth].colors?.()));
  const texture = into ?? gl.createTexture();
  gl.bindTexture(gl.TEXTURE_3D, texture);
  gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, SIDE, SIDE, SIDE, 0, gl.RGBA, gl.UNSIGNED_BYTE, table);
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_3D, k, gl.NEAREST);
  for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R])
    gl.texParameteri(gl.TEXTURE_3D, k, gl.CLAMP_TO_EDGE);
  return texture;
}
