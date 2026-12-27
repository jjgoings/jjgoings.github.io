/* The auxiliary field: a quantum-classical auxiliary-field quantum Monte Carlo calculation that you can walk around in.

   What stands for what:
     the lowest place out here   the molecule's lowest energy
     the walkers, and you        random walkers, whose average is the answer
     the wind                    the random fields that push each of them about
     a balloon                   that walker's weight. Lose too much and you're let go; do well and you're copied
     the signs                   the trial state, a guess at the answer that says which way to go
     the two houses              the two arrangements of the electrons that the real answer is made of, in equal parts
     the empty lot               their average, which is all that a single arrangement can point at
     the shed                    a quantum computer, which can hold both at once

   The numbers are real: four hydrogen atoms in a square, 1.25 Å on a side, in a minimal basis (STO-3G). */
import { layer as L, hash, clamp, mix, CH } from "./hall.js";
import { plate } from "./floors.js";
import { letter } from "./letters.js";
import { outside } from "./season.js";
import { play } from "./sound.js";

export const NUMBERS = {
  start: -1.77653, // Hartree-Fock itself, where every walker sets out from
  exact: -1.97025, // full configuration interaction, which for four electrons can be done outright
  // phaseless AFQMC with trial states of one, two and six determinants, in kcal/mol above the exact answer, from
  // scripts/four_hydrogens.py --careful (six runs each; the errors on them are 0.5, 0.3 and 0.1)
  one: 43.8,
  two: 7.7,
  six: 1.5,
};
const KCAL = 627.5095;
const energyOf = (kcal) => NUMBERS.exact + kcal / KCAL;
export const minus = (x, digits = 3) => x.toFixed(digits).replace("-", "−");

/* ---- the lay of the land. It repeats: walk far enough and you're back, which chemists call a periodic boundary */
const SIZE = 144;
const wrap = (d) => d - SIZE * Math.round(d / SIZE); // the short way round
const DOOR = { x: 0, z: 3 };
const LOT = { x: 0, z: -44 };
const SHED = { x: 0, z: -57 };
const HOUSES = [
  { x: -33, z: -46, number: "20", yaw: Math.PI / 2 },
  { x: 33, z: -46, number: "02", yaw: -Math.PI / 2 },
];
const apart = (a, b) => Math.hypot(wrap(a.x - b.x), wrap(a.z - b.z));

const LEVEL = [[DOOR, 6], [LOT, 6], [SHED, 5], ...HOUSES.map((h) => [h, 8])]; // nobody builds on a slope
const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export function height(x, z) {
  let flat = 1;
  for (const [place, r] of LEVEL) flat = Math.min(flat, smooth(r, r + 12, apart({ x, z }, place)));
  if (!flat) return 0;
  const wave = (a, b, p) => Math.sin(((a * x + b * z) * 2 * Math.PI) / SIZE + p);
  return flat * (0.75 * wave(3, 2, 0.4) + 0.55 * wave(-2, 5, 1.9) + 0.3 * wave(7, -4, 0.7));
}

/** Where the signs for a place really point: at its front door. */
const front = (o, out = 4) => ({ x: o.x + Math.sin(o.yaw ?? 0) * out, z: o.z + Math.cos(o.yaw ?? 0) * out });

/** The lower the better: Hartree-Fock out in the open, the first signs' answer at the lot, the right one at home. */
export function energy(at) {
  const { start, exact, one } = NUMBERS;
  const well = (place, bottom) =>
    (bottom - start) * Math.exp(-((Math.max(0, apart(at, front(place)) - 1.5) / 12) ** 2));
  return start + Math.min(well(LOT, energyOf(one)), ...HOUSES.map((h) => well(h, exact)));
}

/* ---- the light is whatever it is outside your window, and so is the time of year */
const GROUND = { winter: "snow", spring: "meadow", summer: "grass", autumn: "fallen" };
const TUFTS = { winter: "straw", spring: "tuft", summer: "tuft", autumn: "straw" };
/** An overcast sort of sky, and white hills. Snow's a blue that the usual colors haven't got, except in the sun. */
const wintry = (W) => {
  const pale = (color) => color.map((v) => 0.55 * v + 0.45 * Math.max(...color) + 0.03);
  const lamp = W.stars ? [0.6, 0.66, 0.86] : W.late ? W.lamp : [0.96, 0.99, 1.03];
  const land = W.land.map((v, i) => mix(v, lamp[i], W.stars ? 0.45 : 0.7));
  return {
    ...W,
    sky: W.sky.map(pale),
    lamp,
    land,
    clouds: 1,
    ramp: ["#1c2344", "#47527f", "#8693bb", "#c0cae0", "#eef2f8"],
  };
};
const OLIVE = ["#34331a", "#66642c", "#96914a", "#c2bb74", "#e8e2ac"]; // and so are fallen leaves and old grass
const weather = (hour, time) => {
  const W = daylight(hour);
  return time === "winter" ? wintry(W) : time === "autumn" ? { ...W, ramp: OLIVE } : W;
};
function daylight(hour) {
  if (hour > 20.5 || hour < 5.5)
    return {
      sky: [
        [0.05, 0.05, 0.17],
        [0.2, 0.15, 0.36],
        [0.45, 0.3, 0.5],
      ],
      lamp: [0.5, 0.54, 0.8],
      shade: [0.08, 0.09, 0.2],
      land: [0.09, 0.12, 0.2],
      clouds: 0.35,
      stars: 1,
      late: true,
    };
  if (hour > 16.5 || hour < 8)
    return {
      sky: [
        [0.32, 0.28, 0.56],
        [0.9, 0.56, 0.6],
        [1, 0.8, 0.62],
      ],
      lamp: [1, 0.82, 0.76],
      shade: [0.3, 0.2, 0.36],
      land: [0.34, 0.3, 0.36],
      clouds: 0.8,
      stars: 0,
      late: true,
    };
  return {
    sky: [
      [0.25, 0.5, 0.84],
      [0.62, 0.82, 0.95],
      [0.86, 0.94, 0.97],
    ],
    lamp: [1.03, 1.02, 0.92],
    shade: [0.3, 0.4, 0.46],
    land: [0.4, 0.58, 0.5],
    clouds: 1,
    stars: 0,
    late: false,
  };
}

/* ---- things painted on boards */
const boardArt = (hall, way) =>
  hall.paint("way" + way, 150, 40, (g, w, h) => {
    // a plank with a point at one end
    const x = (v) => (way > 0 ? v : w - v);
    const shape = (inset) => {
      g.beginPath();
      g.moveTo(x(inset), inset);
      g.lineTo(x(w - 22), inset);
      g.lineTo(x(w - inset * 1.4), h / 2);
      g.lineTo(x(w - 22), h - inset);
      g.lineTo(x(inset), h - inset);
      g.closePath();
      g.fill();
    };
    g.fillStyle = "#4a3553";
    shape(0);
    g.fillStyle = "#fbfaee";
    shape(3);
    g.fillStyle = "#1f585c";
    g.textAlign = "center";
    g.textBaseline = "middle";
    letter(g, "HOME", x(w / 2 - 8), h / 2 + 1, w - 48, 25, "bold");
  });
const walkerArt = (hall, step) =>
  hall.paint("pedestrian" + step, 64, 128, (g) => {
    // somebody off a crossing sign
    const limbs = step
      ? [
          [31, 66, 21, 92, 13, 121],
          [31, 66, 43, 89, 51, 118],
          [31, 36, 18, 50, 16, 65],
          [31, 36, 45, 50, 53, 59],
        ]
      : [
          [31, 66, 29, 94, 25, 122],
          [31, 66, 36, 92, 39, 122],
          [31, 36, 26, 52, 29, 66],
          [31, 36, 38, 51, 37, 65],
        ];
    for (const [width, color] of [
      [16, "#2a1d38"],
      [11, "#ffffff"],
    ]) {
      g.strokeStyle = g.fillStyle = color;
      g.lineWidth = width;
      g.lineCap = g.lineJoin = "round";
      for (const [a, b, c, d, e, f] of [...limbs, [31, 36, 31, 52, 31, 66]]) {
        g.beginPath();
        g.moveTo(a, b);
        g.lineTo(c, d);
        g.lineTo(e, f);
        g.stroke();
      }
      g.beginPath();
      g.arc(33, 14, width === 16 ? 12 : 9.5, 0, 7);
      g.fill();
    }
  });
// from the darkest leaves to the lightest. In the spring, some of them are in blossom
const LEAVES = {
  summer: ["#1d4422", "#28592a", "#35702f", "#4a8739", "#5f9a45"],
  spring: ["#8f5f7c", "#b67f9c", "#d59db5", "#ecc1ce", "#fbe4e8"],
  autumn: ["#5c2a1d", "#8a3b22", "#b4532a", "#d4822f", "#e8b84a"],
};
const treeArt = (hall, k, time) =>
  hall.paint(`tree ${time}${k}`, 128, 176, (g) => {
    if (time === "winter") return bare(g, k);
    const leaves = LEAVES[time === "spring" && k ? "summer" : time];
    g.fillStyle = "#4a3553";
    g.fillRect(59, 118, 11, 58);
    for (let i = 0; i < 260; i++) {
      const a = hash(i, k, 1) * 6.283;
      const r = Math.sqrt(hash(i, k, 2));
      const x = 64 + Math.cos(a) * r * (46 + 8 * hash(k, 3));
      const y = 66 + Math.sin(a) * r * 60;
      g.fillStyle = leaves[clamp(Math.floor(2.6 - (x - 64) / 38 - (y - 66) / 34 + hash(i, k, 4)), 0, 4)];
      g.beginPath();
      g.ellipse(x, y, 9, 7, 0, 0, 7);
      g.fill();
    }
  });
/** Nothing but branches, with snow along the tops of them. */
function bare(g, k) {
  let n = 0;
  g.lineCap = "round";
  const line = (color, width, x, y, X, Y) => {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(X, Y);
    g.stroke();
  };
  const branch = (x, y, a, long, wide) => {
    const [X, Y] = [x + Math.cos(a) * long, y + Math.sin(a) * long];
    line("#4a3a4c", wide, x, y, X, Y);
    if (Math.abs(Math.cos(a)) > 0.3) line("#f3f5fa", wide * 0.5, x, y - wide * 0.4, X, Y - wide * 0.4);
    if (long < 9) return;
    for (const s of [-1, 1])
      branch(
        X,
        Y,
        a + s * (0.28 + hash(++n, k, 8) * 0.4),
        long * (0.7 + hash(n, k, 9) * 0.14),
        Math.max(2.4, wide * 0.68),
      );
  };
  branch(64, 176, -Math.PI / 2, 44, 11);
}
const frontArt = (hall, number) =>
  hall.paint("house" + number, 336, 134, (g, w, h) => {
    g.fillStyle = "#efe5d6";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#c0ab9c";
    for (let y = 9; y < h; y += 10) g.fillRect(0, y, w, 2);
    g.fillStyle = "#8d6446";
    g.fillRect(0, h - 5, w, 5);
    for (const x of [42, 226]) {
      g.fillStyle = "#fdf8ee";
      g.fillRect(x - 6, 32, 80, 58);
      g.fillStyle = "#4a3553";
      g.fillRect(x, 38, 68, 46);
    }
    g.fillStyle = "#fdf8ee";
    g.fillRect(141, 26, 56, 108);
    g.fillStyle = "#1f585c";
    g.fillRect(147, 32, 44, 102);
    g.fillStyle = "#357a79";
    g.fillRect(153, 40, 32, 36);
    g.fillRect(153, 84, 32, 38);
    g.fillStyle = "#ecd27a";
    g.fillRect(183, 84, 4, 4);
  });
const paneArt = (hall) =>
  hall.paint("pane", 68, 46, (g) => {
    g.fillStyle = "#fbbf9d";
    g.fillRect(0, 0, 68, 46);
    g.fillStyle = "#fde3c0";
    g.fillRect(6, 4, 56, 30);
    g.fillStyle = "#d8637a";
    g.fillRect(0, 0, 11, 46);
    g.fillRect(57, 0, 11, 46);
    g.fillStyle = "#4a3553";
    g.fillRect(33, 0, 3, 46);
    g.fillRect(0, 22, 68, 3);
  });

/** Work in a building's own directions: u to its right, v out of its front. */
const local = (o) => {
  const c = Math.cos(o.yaw);
  const s = Math.sin(o.yaw);
  return (u, y, v) => [o.x + u * c + v * s, y, o.z - u * s + v * c];
};
const UV = [
  [0, 1],
  [1, 1],
  [1, 0],
  [0, 0],
];

function house(b, o, time) {
  const roof = time === "winter" ? L.snow : L.shingle;
  const at = local(o);
  const [W, D, H, TOP] = [3.5, 2.5, 2.75, 4.7];
  const put = (u, y, v, w, h, d, skin, more) => {
    const [x, , z] = at(u, 0, v);
    b.box(x, y, z, w, h, d, skin, o.yaw, more);
  };
  put(0, 0, 0, W * 2, H, D * 2, L.plaster, { fit: false, solid: true });
  const [fx, , fz] = at(0, 0, D + 0.02);
  b.pic(frontArt(b.hall, o.number), fx, 0, fz, W * 2, H, o.yaw);
  for (const u of [-1.92, 1.92]) {
    const [x, , z] = at(u, 0, D + 0.04);
    b.pic(paneArt(b.hall), x, 1.02, z, 1.4, 0.95, o.yaw, 4);
  }
  // the roof: two slopes, and the triangles under them
  const slope = (v) => {
    const corners = [
      at(-W - 0.4, H - 0.2, v * (D + 0.45)),
      at(W + 0.4, H - 0.2, v * (D + 0.45)),
      at(W + 0.4, TOP, 0),
      at(-W - 0.4, TOP, 0),
    ];
    const wide = [
      [0, 3],
      [7, 3],
      [7, 0],
      [0, 0],
    ];
    if (v < 0) corners.splice(0, 4, corners[1], corners[0], corners[3], corners[2]);
    b.quad(corners, wide, roof, 0, 0, v > 0 ? 0.95 : 0.7);
    b.quad(
      [corners[3], corners[2], corners[1], corners[0]],
      [wide[3], wide[2], wide[1], wide[0]],
      L.shingle,
      0,
      0,
      0.4,
    );
  };
  slope(1);
  slope(-1);
  for (const u of [-1, 1])
    b.quad(
      [at(u * W, H, u * D), at(u * W, H, -u * D), at(u * W, TOP - 0.1, 0), at(u * W, TOP - 0.1, 0)],
      [
        [0, 1],
        [1, 1],
        [0.5, 0],
        [0.5, 0],
      ],
      L.plaster,
      0,
      0,
      0.74,
    );
  put(-2, TOP - 1.1, -0.9, 0.6, 1.8, 0.6, L.brick);
  put(0, 0, D + 0.5, 1.5, 0.14, 0.9, L.concrete);
  put(1.05, 1.75, D + 0.1, 0.16, 0.22, 0.14, L.glow);
  const [nx, , nz] = at(-0.95, 0, D + 0.05);
  b.pic(plate(b.hall, o.number, { w: 60, h: 40, size: 28, bg: "#1f585c" }), nx, 1.55, nz, 0.34, 0.22, o.yaw);
  put(2.6, 0, D + 3.4, 0.09, 1, 0.09, L.oak);
  put(2.6, 1, D + 3.4, 0.24, 0.24, 0.42, L.steel);
}

function lot(b, o) {
  // everything but the house
  b.box(o.x, 0, o.z, 7, 0.1, 5, L.concrete, 0, { fit: false });
  b.box(o.x, 0.1, o.z + 2.2, 1.14, 2.16, 0.12, { front: L.jamb, back: L.jamb, all: L.jamb });
  b.box(o.x, 0.1, o.z + 2.27, 0.94, 0.9, 0.05, { front: L.door1, all: L.jamb });
  b.box(o.x, 1, o.z + 2.27, 0.94, 0.9, 0.05, { front: L.door2, all: L.jamb });
  b.box(o.x, 0.1, o.z + 2.13, 0.94, 0.9, 0.05, { back: L.door1, all: L.jamb });
  b.box(o.x, 1, o.z + 2.13, 0.94, 0.9, 0.05, { back: L.door2, all: L.jamb });
  b.solids.push([o.x, o.z + 2.2, 0.6, 0.1]);
  for (const [x, z] of [
    [-3.2, -2.2],
    [3.2, -2.2],
    [-3.2, 2.2],
    [3.2, 2.2],
  ]) {
    b.box(o.x + x, 0, o.z + z, 0.07, 0.8, 0.07, L.oak);
    b.box(o.x + x, 0.62, o.z + z, 0.09, 0.14, 0.09, L.balloonskin);
  }
  b.box(o.x + 1.6, 0.1, o.z - 0.8, 0.12, 0.7, 0.12, L.steel);
  b.box(o.x + 1.9, 0.1, o.z - 0.8, 0.12, 0.45, 0.12, L.steel);
  post(b, o.x + 2.1, o.z + 3.6, "ON AVERAGE,\nYOU LIVE HERE");
}
function post(b, x, z, text, size = 22) {
  const y = height(x, z);
  b.box(x, y, z, 0.09, 1.2, 0.09, L.oak, 0, { solid: true });
  b.pic(plate(b.hall, text, { w: 190, h: 84, size, bg: "#1f585c" }), x, y + 1.1, z + 0.06, 1.3, 0.58);
  b.box(x, y + 1.1, z, 1.3, 0.58, 0.08, L.oak);
}

function shed(b, o, time) {
  const [W, D, H] = [2.7, 1.8, 2.4];
  b.box(o.x, 0, o.z, W * 2, 0.06, D * 2, L.concrete, 0, { fit: false });
  b.box(o.x, 0, o.z - D, W * 2, H, 0.1, { front: L.steel, back: L.steel, all: L.steel }, 0, { solid: true });
  for (const s of [-1, 1]) b.box(o.x + s * W, 0, o.z, 0.1, H, D * 2, L.steel, 0, { solid: true });
  const top = time === "winter" ? L.snow : L.shingle;
  b.box(o.x, H, o.z + 0.1, W * 2 + 0.5, 0.12, D * 2 + 0.6, { top, under: L.steel, all: L.jamb }, 0, { fit: false });
  b.box(o.x, H - 0.36, o.z + D + 0.02, W * 2, 0.36, 0.08, L.steel);
  b.pic(plate(b.hall, "STATE PREPARATION", { w: 250, h: 40, size: 22 }), o.x, H - 0.34, o.z + D + 0.08, 2.3, 0.33);
  b.box(o.x, 0, o.z - 0.7, 3.1, 0.86, 0.9, { top: L.black, all: L.drawer }, 0, { solid: true });
  b.box(o.x, 0.86, o.z - 0.7, 2.1, 0.05, 0.5, L.steel); // the chamber's floor, and its lid
  b.box(o.x, 1.42, o.z - 0.7, 2.1, 0.05, 0.5, L.steel);
  for (const s of [-1, 1]) b.box(o.x + s * 1.03, 0.9, o.z - 0.7, 0.05, 0.55, 0.5, L.steel);
  b.box(o.x + 2.2, 0, o.z - 1.3, 0.7, 1.7, 0.6, { front: L.rack, all: L.black }, 0, { solid: true });
  b.box(o.x - 2.2, 0, o.z - 1.3, 0.7, 1.7, 0.6, { front: L.rack, all: L.black }, 0, { solid: true });
}

function office(b, o) {
  // the door you came by. There isn't a building around it
  b.box(o.x, 0, o.z + 0.2, 1.5, 2.35, 0.3, L.jamb, 0, { solid: true });
  for (const [y, l] of [
    [0, L.door1],
    [0.9, L.door2],
  ])
    b.box(o.x, y, o.z + 0.03, 1, 0.9, 0.05, { back: l, all: L.jamb });
  b.pic(plate(b.hall, "OFFICE", { size: 22 }), o.x, 1.94, o.z + 0.02, 0.5, 0.16, Math.PI);
}

/* ---- */
const place = (chunk) => {
  // which part of the repeating field a chunk is, and how far it's been carried
  const n = SIZE / CH;
  const home = ((((chunk + 4) % n) + n) % n) - 4;
  return [home, (chunk - home) * CH];
};

export function field(hour, time = outside()) {
  const W = weather(hour, time);
  const zone = {
    time,
    id: "field",
    H: 60,
    view: 4,
    base: 1,
    sound: "grass",
    pace: 2.5,
    fogd: 0.0009,
    fog: W.sky[1].map((v, i) => mix(v, W.sky[2][i], 0.6)),
    ...W,
    cell: () => ({ f: null, c: null }),
    wall: () => null,
    floor: height,
    build(b, cx, cz) {
      const [hx, mx] = place(cx);
      const [hz, mz] = place(cz);
      const mine = (o) =>
        Math.floor((o.x + 0.5) / CH) === hx &&
        Math.floor((o.z + 0.5) / CH) === hz && { ...o, x: o.x + mx, z: o.z + mz };
      ground(b, cx, cz, time);
      const o = [DOOR, LOT, SHED].map(mine);
      if (o[0]) {
        office(b, o[0]);
        post(b, o[0].x + 1.05, o[0].z - 6.2, "AUXILIARY\nFIELD", 28);
      }
      if (o[1]) lot(b, o[1]);
      if (o[2]) shed(b, o[2], time);
      for (const h of HOUSES) if (mine(h)) house(b, mine(h), time);
      for (let k = 0; k < 40; k++) {
        const t = { x: hash(k, 1, 31) * SIZE - 72, z: hash(k, 2, 31) * SIZE - 100 };
        const m = mine({ x: t.x, z: wrap(t.z) });
        if (m && LEVEL.every(([p, r]) => apart(m, p) > r + 9) && Math.abs(wrap(m.x)) > 8) tree(b, m.x, m.z, k, time);
      }
      for (let k = 0; k < SIZE / 24; k++) if (mine(pole(k))) wires(b, pole(k), mx, mz);
    },
  };
  return zone;
}
const SUN = [-0.5, 0.72, 0.48];
function ground(b, cx, cz, time) {
  const STEP = 2;
  const x0 = cx * CH - 0.5;
  const z0 = cz * CH - 0.5;
  const lit = (x, z) => {
    const dx = (height(x + 0.5, z) - height(x - 0.5, z)) * 1.6;
    const dz = (height(x, z + 0.5) - height(x, z - 0.5)) * 1.6;
    const facing = (-dx * SUN[0] + SUN[1] - dz * SUN[2]) / Math.hypot(dx, 1, dz);
    const patch = hash(wrap(Math.round(x)) * 3 + 1, wrap(Math.round(z)) * 5, 12);
    return clamp(0.5 + 0.55 * facing, 0.35, 1) * (0.88 + 0.14 * patch);
  };
  for (let i = 0; i < CH; i += STEP)
    for (let j = 0; j < CH; j += STEP) {
      const [a, c, e, f] = [x0 + i, x0 + i + STEP, z0 + j, z0 + j + STEP];
      const corners = [
        [a, f],
        [c, f],
        [c, e],
        [a, e],
      ];
      b.quad(
        corners.map(([x, z]) => [x, height(x, z), z]),
        corners.map(([x, z]) => [x / 2.6, z / 2.6]),
        L[GROUND[time]],
        0,
        0,
        corners.map(([x, z]) => lit(x, z)),
      );
    }
  for (let k = 0; k < 30; k++) {
    const x = x0 + hash(wrap(cx * CH), wrap(cz * CH), k) * CH;
    const z = z0 + hash(wrap(cx * CH), wrap(cz * CH), k + 50) * CH;
    if (LEVEL.some(([p, r]) => apart({ x, z }, p) < r)) continue;
    const s = 0.5 + hash(k, cx, 3) * 0.6;
    b.cross(x, height(x, z) - 0.03, z, s, s * 0.7, L[TUFTS[time]], 0.95);
  }
}
function tree(b, x, z, k, time) {
  const r = treeArt(b.hall, k % 3, time);
  const size = 4.4 + hash(k, 5) * 2.4;
  const y = height(x, z) - 0.1;
  for (const yaw of [0.5, 0.5 + Math.PI / 2])
    for (const side of [0, Math.PI]) b.pic(r, x, y, z, size * 0.73, size, yaw + side);
  b.solids.push([x, z, 0.25, 0.25]);
}
const pole = (k) => ({ x: k * 24 - 60, z: -24 + Math.sin((k / 3) * Math.PI) * 4 });
function wires(b, p, mx, mz) {
  // telephone poles, going across
  const next = pole((Math.round((p.x + 60) / 24) + 1) % (SIZE / 24));
  const from = { x: p.x + mx, y: height(p.x, p.z), z: p.z + mz };
  const to = { x: from.x + 24, y: height(next.x, next.z), z: next.z + mz };
  b.box(from.x, from.y, from.z, 0.2, 7.2, 0.2, L.oak, 0, { solid: true, dim: 0.7 });
  b.box(from.x, from.y + 6.5, from.z, 0.12, 0.12, 1.8, L.oak, 0, { dim: 0.7 });
  for (const s of [-0.8, 0.8])
    for (let i = 0; i < 8; i++) {
      const dip = (t) => [
        mix(from.x, to.x, t),
        mix(from.y, to.y, t) + 6.62 - 4 * t * (1 - t) * 0.9,
        mix(from.z, to.z, t) + s,
      ];
      const [a, c] = [dip(i / 8), dip((i + 1) / 8)];
      for (const [p0, p1] of [
        [a, c],
        [c, a],
      ])
        b.quad([p0, p1, [p1[0], p1[1] + 0.05, p1[2]], [p0[0], p0[1] + 0.05, p0[2]]], UV, L.black, 0, 0, 0.9);
    }
}

/* ---- everything that moves */
const COLORS = [
  [1, 0.98, 0.93],
  [0.6, 0.84, 0.78],
  [0.86, 0.76, 0.88],
  [0.95, 0.82, 0.64],
  [0.66, 0.86, 0.94],
  [0.96, 0.67, 0.71],
];
let hall, zone;
let good = false; // which signs are up
let signs, walkers, leaves, flakes, ions, gust, busyWith, clock;
let spoken = {};

/** Which way the signs say, from here. The first ones only know one place. */
export function guess(x, z, better = good) {
  const to = better ? HOUSES.reduce((a, h) => (apart({ x, z }, h) < apart({ x, z }, a) ? h : a)) : LOT;
  const aim = front(to);
  return { dx: wrap(aim.x - x), dz: wrap(aim.z - z), far: Math.hypot(wrap(aim.x - x), wrap(aim.z - z)) };
}
const bearing = (x, z, better, wobble) => {
  const { dx, dz } = guess(x, z, better);
  return Math.atan2(-dz, dx) + (wobble - 0.5) * (better ? 0.12 : 0.55);
};

/** Where the signposts are: some placed so that there's always another in sight, and the rest wherever. */
const SIGNS = [
  [-1.8, -8],
  [1.9, -17],
  [-1.9, -26],
  [2.2, -35], // from the door to the lot
  [-4.5, -53],
  [4.5, -53],
  [-11, -49],
  [11, -49],
  [-20, -43],
  [20, -43],
  [-26, -49],
  [26, -49], // from the shed to the houses
];
for (let i = -4; i <= 4; i++)
  for (let j = -5; j <= 1; j++) {
    const at = { x: i * 13 + (hash(i, j, 61) - 0.5) * 7, z: j * 13 - 3 + (hash(i, j, 62) - 0.5) * 6 };
    if (LEVEL.every(([p, r]) => apart(at, p) > r + 0.5) && SIGNS.every(([x, z]) => apart(at, { x, z }) > 5))
      SIGNS.push([at.x, at.z]);
  }

export function furnish(h, z) {
  hall = h;
  zone = z;
  good = false;
  gust = null;
  busyWith = null;
  spoken = {};
  clock = { gust: 7, step: 0 };
  signs = SIGNS.map(([x, z], k) => {
    const o = hall.object((b) => {
      b.box(0, 0, 0, 0.08, 1.95, 0.08, L.oak);
      b.pic(boardArt(hall, 1), 0.12, 1.5, 0.055, 1.25, 0.33);
      b.pic(boardArt(hall, -1), 0.12, 1.5, -0.055, 1.25, 0.33, Math.PI);
    });
    const wobble = hash(k, 63);
    return Object.assign(o, { hx: x, hz: z, wobble, yaw: bearing(x, z, false, wobble), spin: 0 });
  });
  walkers = Array.from({ length: 13 }, (_, k) => {
    const steps = [0, 1].map((s) =>
      Object.assign(
        hall.object((b) => b.pic(walkerArt(hall, s), 0, 0, 0, 0.84, 1.68)),
        { face: true, thin: true, tint: COLORS[k % 6] },
      ),
    );
    const balloon = Object.assign(
      hall.object((b) => {
        const s = 0.32;
        b.quad(
          [
            [-s, -s, 0],
            [s, -s, 0],
            [s, s, 0],
            [-s, s, 0],
          ],
          UV,
          L.paleballoon,
          0,
          0,
          1,
        );
        b.quad(
          [
            [-0.012, -1.3, 0],
            [0.012, -1.3, 0],
            [0.012, -s, 0],
            [-0.012, -s, 0],
          ],
          UV,
          L.white,
          0,
          0,
          0.9,
        );
      }),
      { face: true, thin: true, tint: COLORS[(k * 5 + 5) % 6] },
    );
    return {
      steps,
      balloon,
      weight: 1,
      phase: hash(k, 7) * 6,
      hx: (hash(k, 71) - 0.5) * 26,
      hz: -3 - hash(k, 72) * 24,
      vx: 0,
      vz: 0,
      push: null,
      wait: hash(k, 73) * 6,
    };
  });
  leaves = Array.from({ length: 14 }, (_, k) =>
    Object.assign(
      hall.object((b) =>
        b.quad(
          [
            [-0.05, 0, 0],
            [0.05, 0, 0],
            [0.05, 0.06, 0],
            [-0.05, 0.06, 0],
          ],
          UV,
          zone.time === "winter" ? L.snow : zone.time === "autumn" ? L.fallen : k % 3 ? L.white : L.balloonskin,
          0,
          0,
          1,
        ),
      ),
      { face: true, thin: true, on: false, k },
    ),
  );
  ions = Array.from({ length: 7 }, (_, k) =>
    Object.assign(
      hall.object((b) =>
        b.quad(
          [
            [-0.04, -0.04, 0],
            [0.04, -0.04, 0],
            [0.04, 0.04, 0],
            [-0.04, 0.04, 0],
          ],
          UV,
          L.ion,
          0,
          0,
          1,
          4,
        ),
      ),
      { face: true, thin: true, k, hx: SHED.x + (k - 3) * 0.24, hz: SHED.z - 0.6 },
    ),
  );
  flakes = zone.time === "winter" && !hall.still ? snowfall() : [];
  hall.loose.push(...signs, ...walkers.flatMap((w) => [...w.steps, w.balloon]), ...leaves, ...ions, ...flakes);
  settle(0);
}

/* It's snowing, in the winter. That's one box of air with ninety flakes in it, falling, and copies of it on every side */
const AIR = { wide: 9, tall: 5.5 };
function snowfall() {
  const box = hall.object((b) => {
    for (let k = 0; k < 90; k++) {
      const [x, y, z] = [0, 1, 2].map((n) => (hash(k, n, 91) - (n === 1 ? 0 : 0.5)) * (n === 1 ? AIR.tall : AIR.wide));
      const r = 0.011 + hash(k, 3, 91) * 0.012;
      for (const [c, s] of [
        [r, 0],
        [0, r],
      ])
        b.quad(
          [
            [x - c, y - r, z - s],
            [x + c, y - r, z + s],
            [x + c, y + r, z + s],
            [x - c, y + r, z - s],
          ],
          UV,
          L.white,
          0,
          0,
          1.1,
        );
    }
  });
  const around = [-1, 0, 1];
  return around.flatMap((i) => around.flatMap((j) => [0, 1].map((k) => ({ ...box, thin: true, i, j, k }))));
}
function snow(t) {
  const { wide, tall } = AIR;
  const [x, z] = [Math.round(hall.x / wide), Math.round(hall.z / wide)].map((v) => v * wide);
  const low = height(hall.x, hall.z) - 0.8;
  for (const o of flakes) {
    o.x = x + o.i * wide + Math.sin(t * 0.5 + o.k * 3) * 0.25;
    o.z = z + o.j * wide + Math.cos(t * 0.37) * 0.2;
    o.y = low + (o.k - (((t * 0.75) / tall) % 1)) * tall;
  }
}
/** Put everything where the nearest copy of it is. */
function settle(t) {
  snow(t);
  const near = (o, x, z) => {
    o.x = hall.x + wrap(x - hall.x);
    o.z = hall.z + wrap(z - hall.z);
  };
  for (const s of signs) {
    near(s, s.hx, s.hz);
    s.y = height(s.hx, s.hz) - 0.05;
  }
  for (const w of walkers) {
    const ground = height(w.hx, w.hz);
    const stride = Math.floor((clock.step + w.phase) * 2.6) & 1;
    w.steps.forEach((o, k) => {
      near(o, w.hx, w.hz);
      o.y = ground;
      o.on = (Math.hypot(w.vx, w.vz) > 0.25 ? stride : 0) === k;
    });
    near(w.balloon, w.hx + 0.3, w.hz);
    w.balloon.size = 0.35 + 0.85 * Math.sqrt(w.weight);
    w.balloon.y = ground + 1.05 + 1.3 * w.balloon.size + Math.sin(t * 1.3 + w.phase) * 0.03;
  }
  for (const o of ions) {
    near(o, o.hx, o.hz);
    const wave = busyWith ? 0.5 + 0.5 * Math.sin(t * 14 - o.k * 1.1) : 0.5 + 0.5 * Math.sin(t * 1.6 + o.k);
    o.size = 1 + wave * (busyWith ? 1.1 : 0.25);
    o.y = 1.17 + Math.sin(t * 2 + o.k * 2) * 0.004;
    o.tint = [mix(0.45, 0.95, wave), mix(0.4, 0.75, wave), 1.25];
  }
}

/** One gust: a push in one direction that rises and falls. Everybody's are different. */
const blow = (power) => {
  const a = Math.random() * 2 * Math.PI;
  return { t: 0, dx: Math.cos(a) * power, dz: Math.sin(a) * power };
};
const LASTS = 1.3;
const force = (g) => (Math.PI / 2 / LASTS) * Math.sin((g.t / LASTS) * Math.PI);

export function tick(dt, { still, caption, noticed, busy }) {
  const t = (clock.step += dt);
  // yours
  const indoors = apart(hall, SHED) < 3.4 || HOUSES.some((h) => apart(hall, front(h, 3)) < 2.4);
  if ((clock.gust -= dt) < 0 && !busy && !indoors) {
    clock.gust = 5.5 + Math.random() * 5;
    gust = blow(1.5 + Math.random() * 1.2);
    play.gust();
    if (!spoken.gust) {
      spoken.gust = true;
      caption("[a gust]");
    }
  }
  if (gust) {
    gust.t += dt;
    const f = force(gust) * dt;
    if (gust.t > LASTS) gust = null;
    else {
      if (hall.free(hall.x + gust.dx * f, hall.z)) hall.x += gust.dx * f;
      if (hall.free(hall.x, hall.z + gust.dz * f)) hall.z += gust.dz * f;
    }
  }
  for (const o of leaves) {
    o.on = !!gust && !still;
    if (!gust) continue;
    const go = gust.t / LASTS;
    const speed = 7 / Math.hypot(gust.dx, gust.dz);
    o.x = hall.x + (hash(o.k, 1) - 0.5) * 7 + gust.dx * speed * (go - 0.5) * (0.8 + hash(o.k, 4));
    o.z = hall.z + (hash(o.k, 2) - 0.5) * 7 + gust.dz * speed * (go - 0.5) * (0.8 + hash(o.k, 4));
    o.y = height(o.x, o.z) + 0.3 + hash(o.k, 3) * 1.7 + Math.sin(go * 9 + o.k) * 0.18;
  }
  // everybody else's
  for (const w of walkers) stroll(w, dt, noticed);
  for (const s of signs) {
    const want = bearing(s.hx, s.hz, good, s.wobble);
    const off = Math.atan2(Math.sin(want - s.yaw), Math.cos(want - s.yaw));
    s.spin = (s.spin + off * 26 * dt) * Math.exp(-4.2 * dt); // they swing past, and settle
    s.yaw += s.spin * dt;
  }
  settle(t);
  for (const s of zone.spots || []) {
    s.x = hall.x + wrap(s.hx - hall.x);
    s.z = hall.z + wrap(s.hz - hall.z);
  }
}
function stroll(w, dt, noticed) {
  const { dx, dz, far } = guess(w.hx, w.hz);
  if ((w.wait -= dt) < 0) {
    w.wait = 3 + Math.random() * 5;
    w.push = blow(1 + Math.random() * 1.6);
  }
  const pace = far > 3.5 ? 1.25 : 0;
  w.vx = mix(w.vx, (dx / (far || 1)) * pace, 0.05);
  w.vz = mix(w.vz, (dz / (far || 1)) * pace, 0.05);
  let mx = w.vx * dt;
  let mz = w.vz * dt;
  if (w.push) {
    w.push.t += dt;
    if (w.push.t > LASTS) w.push = null;
    else {
      mx += w.push.dx * force(w.push) * dt;
      mz += w.push.dz * force(w.push) * dt;
    }
  }
  w.hx = wrap(w.hx + mx);
  w.hz = wrap(w.hz + mz);
  // a poor guess makes everybody's weight noisy; a good one leaves it alone
  w.weight *= Math.exp((Math.random() - 0.5) * (good ? 0.35 : 1.5) * Math.sqrt(dt));
  if (good) w.weight = mix(w.weight, 1, 0.4 * dt);
  if (w.weight < 0.25) {
    // let go, and somebody who's doing well is copied into their place
    const best = walkers.reduce((a, b) => (b.weight > a.weight ? b : a));
    best.weight = w.weight = best.weight / 2;
    w.hx = best.hx + 0.9;
    w.hz = best.hz + 0.5;
    noticed("somebody let go");
  }
}

/** The shed: a few seconds of something, and then every sign in the field turns around. */
export async function prepare({ caption, noticed, wait }) {
  if (busyWith || good) return false;
  busyWith = true;
  play.chain();
  caption("[seven ions, agreeing]");
  if (!(await wait(3400))) return false;
  busyWith = null;
  good = true;
  play.creak();
  caption("[every sign in the field turns around]", 5000);
  noticed("a better guess");
  return true;
}
export const improved = () => good;
/** Where you'd have to stand to use something here. */
export const PLACES = {
  door: { x: DOOR.x, z: DOOR.z - 0.6 },
  sign: { x: DOOR.x + 1.05, z: DOOR.z - 6.1 },
  frontDoor: { x: LOT.x, z: LOT.z + 2.9 },
  lot: { x: LOT.x + 2.1, z: LOT.z + 4.2 },
  shed: { x: SHED.x, z: SHED.z + 0.2 },
  houses: HOUSES.map((h) => front(h, 3.6)),
};

/* ---- what there is to do. `read` opens a window, `away` leaves, `tools` is what prepare() wants */
const off = (kcal) => (kcal < 10 ? kcal.toFixed(1) : String(Math.round(kcal)));
const row = (name, kcal) => `<tr><td>${name}<td>${off(kcal)}</tr>`;
export function things(add, { read, away, tools, paper }) {
  const N = NUMBERS;
  const lowest = minus(N.exact);
  const spot = (at, label, run, r) => Object.assign(add(at.x, at.z, label, run, { r }), { hx: at.x, hz: at.z });
  zone.spots = [
    spot(PLACES.door, "Go back inside", away, 1.5),
    spot(
      PLACES.sign,
      "Read the sign",
      () =>
        read(
          "Auxiliary field",
          `<p>You’re at <b>${minus(N.start)}</b>. Home is at <b>${lowest}</b>. (Those are energies, for four hydrogen atoms in a square.)</p>
          <ul><li>The signs are a guess. Please follow them.</li><li>The wind is random, and everybody gets their own.</li><li>A balloon shows what a walker’s worth. Anybody who strays is let go, and somebody better placed is copied.</li></ul>`,
        ),
      1.8,
    ),
    spot(
      PLACES.frontDoor,
      "Open the door",
      () => {
        play.door();
        tools.caption("[the other side of the door]");
      },
      1.1,
    ),
    spot(
      PLACES.lot,
      "Read the sign",
      () => {
        tools.noticed("the average home");
        read(
          "On average, you live here",
          `<p>These signs are the quick kind (Hartree-Fock), made as if everybody only ever met the average of everybody else. They got you to <b>${minus(energyOf(N.one))}</b>.</p>
          <p>Home is two houses, half and half. The average of two houses is an empty lot.</p>
          <p>There’s a shed out back where they make better signs.</p>`,
        );
      },
      1.8,
    ),
    spot(
      PLACES.shed,
      "Ask for a better guess",
      async () => {
        if (await prepare(tools))
          read(
            "State preparation",
            `<p>Seven ions, made to agree with one another. They can be at both houses at once, which a signpost can’t. Measure them enough times and you can paint better signs.</p><p>Follow them to either house.</p>`,
          );
        else if (good) tools.caption("[the signs are as good as they get]", 4600);
      },
      1.9,
    ),
    ...PLACES.houses.map((p) =>
      spot(
        p,
        "Go home",
        () => {
          tools.noticed("home, by the signs");
          play.hello();
          read(
            "You’re home",
            `<p><b>${lowest}</b>. Half of everybody is at the other house.</p>
            <p>That was quantum-classical auxiliary-field quantum Monte Carlo (QC-AFQMC). A quantum computer paints the signs, and an ordinary one does the walking.</p>
            <table class="sums"><caption>Four hydrogen atoms in a square, done properly</caption><tr><th>Arrangements on the signs<th>Error, kcal/mol</tr>${row("One (the first signs)", N.one)}${row("Two", N.two)}${row("Six", N.six)}</table>
            <p>Within 1 is good enough to do chemistry with. In a real molecule there are thousands of walkers and hundreds of directions to get lost in, so a lot depends on the signs. Josh has a paper about that.</p>
            <div class="row">${paper ? `<a class="btn" href="${paper}">Read the paper</a>` : ""}<button type="button" class="btn" data-open="papers">All the papers</button></div>`,
          );
        },
        2.6,
      ),
    ),
  ];
}
