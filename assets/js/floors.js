/* The building, floor by floor. */
import { helium } from "./helium.js";
import { layer as L, hash, CH } from "./hall.js";
import { now, outside as yearly } from "./season.js";
import { SERIF, fit, letter, sized, wrap } from "./letters.js";
export const plate = (
  hall,
  text,
  { w = 128, h = 40, bg = "#2f2436", fg = "#f3ead7", size = 20, edge = "#c9b184", font, bold = true, gap = 1.15 } = {},
) =>
  hall.paint(["plate", text, w, h, bg, fg, size].join("|"), w, h, (g) => {
    g.fillStyle = edge;
    g.fillRect(0, 0, w, h);
    g.fillStyle = bg;
    g.fillRect(3, 3, w - 6, h - 6);
    g.fillStyle = fg;
    g.textAlign = "center";
    g.textBaseline = "middle";
    const lines = text.split("\n");
    const px = sized(g, lines, w - 12, size, bold ? "bold" : "", font);
    lines.forEach((t, i) => g.fillText(t, w / 2, h / 2 + (i - (lines.length - 1) / 2) * px * gap + 1));
  });
/** One half of the elevator's doors: -1 for the left. */
const leaf = (hall, s) =>
  hall.paint("elevator" + s, 64, 170, (g, w, h) => {
    for (let x = 0; x < w; x++) {
      const v = 166 + Math.sin(x * 12.9) * 7 + Math.sin(x * 0.1 + s) * 14;
      g.fillStyle = `rgb(${v},${v + 2},${v + 9})`;
      g.fillRect(x, 0, 1, h);
    }
    g.fillStyle = "#3b3546";
    g.fillRect(s < 0 ? w - 1 : 0, 0, 1, h);
  });
const paperArt = (hall, p, i) =>
  hall.paint("paper" + i, 132, 168, (g, w, h) => {
    g.fillStyle = "#3a2a40";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#c9b184";
    g.fillRect(4, 4, w - 8, h - 8);
    g.fillStyle = "#6b5648";
    g.fillRect(7, 7, w - 14, h - 14);
    g.fillStyle = "#f6f1e2";
    g.fillRect(9, 9, w - 18, h - 18);
    g.fillStyle = "#2a2230";
    g.textAlign = "center";
    // the whole title, as big as it'll go
    const { lines, size } = fit(g, p.title, w - 32, 79, 11, { style: "bold", face: SERIF, lead: 1.13 });
    letter(g, lines, w / 2, 17 + size, w - 32, size, "bold", SERIF, 1.13);
    let y = 19 + size * (1 + lines.length * 1.13);
    g.font = `italic 9px ${SERIF}`;
    g.fillStyle = "#5c4a5e";
    // two people who won't go on one line get one each
    const names = wrap(g, p.first.replace(/\. /g, ".\xa0"), w - 30);
    letter(g, names, w / 2, y, w - 30, 9, "italic", SERIF, 1.13);
    y += 9 + (names.length - 1) * 10;
    g.fillStyle = "#a79a9a";
    for (let c = 0; c < 2; c++)
      for (let r = y; r < h - 26; r += 4)
        g.fillRect(18 + c * 50, r, 46 - (hash(r, c, i) > 0.85 ? 18 : hash(r, c, i) * 4), 2);
    if (hash(i, 3) > 0.4 && y < h - 72) {
      const X = hash(i, 4) > 0.5 ? 18 : 68,
        Y = y + 14;
      g.fillStyle = "#f6f1e2";
      g.fillRect(X - 2, Y - 2, 50, 34);
      g.strokeStyle = ["#1f585c", "#9c3b5e", "#5b4fb0"][i % 3];
      g.lineWidth = 1.5;
      g.beginPath();
      for (let k = 0; k <= 44; k++) {
        const v = Math.sin(k * (0.1 + hash(i, 5) * 0.25) + i) * 9 * Math.exp(-k * 0.02);
        k ? g.lineTo(X + k, Y + 14 + v) : g.moveTo(X, Y + 14 + v);
      }
      g.stroke();
    }
    g.fillStyle = "#2a2230";
    letter(g, String(p.year), w / 2, h - 15, w - 32, 9, "", SERIF);
  });

/** One day a year, somebody goes round and turns all the pictures over. */
const hangable = (r) => (now()?.flipped ? { ...r, uv: [r.uv[2], r.uv[3], r.uv[0], r.uv[1]] } : r);

const missing = (hall) =>
  hall.paint("missing", 172, 240, (g, w, h) => {
    g.fillStyle = "#fbfaee";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#c8392f";
    g.fillRect(0, 0, w, 46);
    g.fillStyle = "#fbfaee";
    g.textAlign = "center";
    letter(g, "MISSING", w / 2, 35, w - 24, 33, "900");
    g.fillStyle = "#1d1726";
    letter(g, "↑", w / 2, 146, w - 24, 104, "900");
    letter(g, ["Last seen everywhere,", "faintly."], w / 2, 180, w - 24, 16, "bold");
  });

/** What you can see through the glass in one of the doors: whatever it's like out there now. */
const HILL = { winter: [226, 232, 242], spring: [104, 168, 74], summer: [95, 154, 69], autumn: [150, 142, 72] };
const outdoors = (hall, dark, time = yearly()) =>
  hall.paint(`outdoors ${time} ${dark.toFixed(1)}`, 66, 78, (g, w, h) => {
    const mix = (day, night) => `rgb(${day.map((v, i) => Math.round(v + (night[i] - v) * dark)).join()})`;
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, mix([79, 179, 217], [20, 18, 52]));
    sky.addColorStop(0.62, mix([213, 240, 228], [70, 52, 104]));
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);
    g.fillStyle = mix([251, 250, 238], [92, 72, 118]);
    for (const [x, y, r] of [
      [18, 22, 8],
      [28, 19, 10],
      [39, 23, 7],
    ]) {
      g.beginPath();
      g.ellipse(x, y, r, r * 0.62, 0, 0, 7);
      g.fill();
    }
    g.fillStyle = mix(HILL[time], time === "winter" ? [92, 96, 138] : [30, 52, 48]);
    g.beginPath();
    g.moveTo(0, 52);
    g.quadraticCurveTo(30, 40, w, 55);
    g.lineTo(w, h);
    g.lineTo(0, h);
    g.fill();
    g.fillStyle = time === "winter" ? mix([196, 206, 224], [70, 74, 112]) : mix([53, 112, 47], [20, 36, 38]);
    g.fillRect(0, 70, w, 8);
    g.strokeStyle = "#4a3553";
    g.lineWidth = 5;
    g.strokeRect(0, 0, w, h);
    g.lineWidth = 1;
    for (let k = 11; k < w; k += 11) g.strokeRect(k, 0, 0.01, h);
    for (let k = 11; k < h; k += 11) g.strokeRect(0, k, w, 0.01);
  });

/* ------------------------------------------------------------------ 2s: the front office */
export const DIGITS = "74942079928060"; // (look it up)
export function front(site) {
  const side = (s, k) => (s < 0 ? -(3 + 5 * k) : -(5 + 5 * k));
  let K = Math.ceil(site.papers.length / 4), // doors on each side
    END = 8 + K * 5; // where the elevator is
  const special = {
      "1,0": "office",
      "1,1": "field",
      "-1,1": "copy",
      "1,2": "active",
      "-1,3": "up",
      "-1,4": "down",
      "1,4": "137",
      "-1,6": "security",
      "1,6": "fire",
      "-1,8": "small",
      "1,8": "lost",
    },
    kind = (s, k) => special[s + "," + k];
  const rooms = [
      [3, 6, -7, -3, "office"],
      [-5, -2, -9, -7, "copy"],
      [3, 9, -18, -12, "active"],
      [-7, -3, -36, -31, "security"],
      [3, 6, -47, -43, "lost"],
    ],
    ways = [
      [2, -5],
      [2, -15],
      [-2, -33],
      [2, -45],
    ];
  const where = (x, z) =>
    Math.abs(x) <= 1 && z <= 3 && z > -END
      ? "hall"
      : Math.abs(x) <= 2 && z <= -END + 4 && z > -END
        ? "lobby"
        : ways.some(([a, b]) => a === x && b === z)
          ? "way"
          : rooms.find(([a, b, c, d]) => x >= a && x <= b && z >= c && z <= d)?.[4];
  const openings = ["office", "copy", "active", "security", "lost", "small"],
    shutAt = (s, z) => {
      for (let k = 0; k < K; k++) if (side(s, k) === z && !openings.includes(kind(s, k))) return k;
    };
  /** Where there's wall to hang a paper on: two in each stretch between one door and the next, or closer together, or only
      one, if some of it's open. */
  const hooks = (s) => {
    const at = [];
    let wall = 0; // meters of it, so far
    for (let z = side(s, 0) - 1; z > -END + 3; z--) {
      if ((side(s, 0) - z) % 5 && !where(2 * s, z)) {
        wall++;
        continue;
      }
      const start = z + wall;
      if (wall > 3) at.push(start - 1, start - 2.5);
      else if (wall > 2) at.push(start - 0.4, start - 1.6);
      else if (wall) at.push(start - (wall - 1) / 2);
      wall = 0;
    }
    return at;
  };
  // the hallway's as long as it has to be for all of them, odd ones on the right and even ones on the left
  const left = Math.ceil(site.papers.length / 2);
  while (hooks(-1).length < left || hooks(1).length < site.papers.length - left) END = 8 + ++K * 5;
  const rails = [hooks(-1), hooks(1)],
    hung = site.papers.map((paper, n) => ({ paper, n, s: n % 2 ? 1 : -1, z: rails[n % 2][n >> 1] }));
  const plants = [
    [-1.18, -11.1],
    [1.2, -29.4],
    [-1.9, -END + 1.1],
    [1.9, -END + 1.1],
    [1.2, 2.9],
  ];
  const Z = {
    id: "2s",
    H: 2.7,
    view: Math.ceil((END + 8) / CH), // from the desk you can see all the way to the elevator
    span: [2, Math.ceil((END + 16) / CH)],
    unsteady: (x, z) => (z > -30 ? 1 : z > -50 ? 2 : 3),
    END,
    hung,
    plants,
    signs: [
      [-15.4, "← CHANGING ROOMS", { w: 250, h: 40, size: 24 }],
      [-33.5, "EXIT", { w: 128, h: 52, size: 38, bg: "#3a0d14", fg: "#ff6a5a", edge: "#1b1218", e: 4 }],
      [-END + 5.5, "ELEVATOR", { w: 176, h: 44, size: 24 }],
    ],
    pace: 1.9,
    sound: "carpet",
    expose: 1.25,
    cell(x, z) {
      const w = where(x, z);
      if (!w) return null;
      const at = { f: L.carpet, c: L.ceiling };
      if (w === "hall") {
        if (x === 0 && ((z % 3) + 3) % 3 === 0) {
          // every other panel's been taken out to save money, except for the two that nobody's gotten around to
          const on = z % 6 === 0 || z === -21 || z === -39 || z < -END + 6;
          at.c = on && z !== -30 ? L.lamp : L.dead;
          at.lamp = at.c === L.lamp ? 1.7 : 0;
          if (z === -21) at.ch = 1;
          if (z === -39) at.ch = 2;
          if (z < -END + 6) at.ch = 3;
        }
      } else if (w === "lobby") {
        if (z === -END + 2) {
          at.c = L.lamp;
          at.lamp = 0.6;
          at.ch = 3;
        }
      } else if (w === "way") {
        at.h = 2.1;
        at.c = L.jamb;
        at.glow = 0.12;
      } else if (w === "office") {
        if (x === 5 && z === -5) {
          at.c = L.lamp;
          at.lamp = 1.3;
        }
      } else if (w === "copy") {
        at.f = L.linoleum;
        if (x === -3 && z === -8) {
          at.c = L.lamp;
          at.lamp = 0.8;
        }
      } else if (w === "active") {
        if ((x === 5 || x === 7) && z === -15) {
          at.c = L.lamp;
          at.lamp = 1.2;
        }
      } else if (w === "security") {
        at.glow = 0.05;
        if (x === -5 && z === -33) {
          at.lamp = 0.28;
        }
      } else if (w === "lost") {
        if (x === 5 && z === -45) {
          at.c = L.lamp;
          at.lamp = 0.75;
        }
      }
      return at;
    },
    wall(x, z, dx) {
      const w = where(x, z);
      if (w === "way") return [L.jamb, L.jamb, L.jamb];
      if (w === "hall" && dx && shutAt(dx, z) !== undefined) return null; // the door draws its own wall
      if (w === "copy" || w === "lost") return [L.skirt, L.plaster, L.plaster];
      const d = +DIGITS[((-z % 14) + 14) % 14] || 0;
      return [L.wains, L["mid" + d], L["high" + d]];
    },
    build(b, cx, cz, mine) {
      const hall = b.hall;
      for (const s of [-1, 1])
        for (let k = 0; k < K; k++) {
          // doors and frames
          const z = side(s, k),
            t = kind(s, k),
            yaw = s < 0 ? Math.PI / 2 : -Math.PI / 2;
          if (mine(s, z)) {
            if (!openings.includes(t)) {
              b.door(s, z);
              const id =
                t === "137"
                  ? "137"
                  : t === "up"
                    ? "↑"
                    : t === "down"
                      ? "↓"
                      : t === "fire"
                        ? ""
                        : t === "field"
                          ? "AUXILIARY\nFIELD"
                          : hash(k, s, 5) > 0.72
                            ? "OCCUPIED"
                            : "VIRTUAL";
              if (t === "up" || t === "down")
                b.pic(plate(hall, id, { w: 64, h: 64, size: 46, bg: "#1f585c" }), s * 1.565, 1.42, z, 0.3, 0.3, yaw);
              else if (t === "field") {
                b.pic(plate(hall, id, { w: 128, h: 52, size: 18, bg: "#2c6a4c" }), s * 1.565, 1.06, z, 0.44, 0.18, yaw);
                const { dark, light } = site.outdoors();
                b.pic(outdoors(hall, dark), s * 1.575, 1.3, z, 0.44, 0.52, yaw, 4);
                b.shine(
                  s * 1.56,
                  1.3,
                  z,
                  yaw,
                  0.44,
                  0.52,
                  light.map((v) => v * 0.55),
                );
              } else if (id)
                b.pic(
                  plate(hall, id, { w: id === "137" ? 72 : 128, h: 34, size: id === "137" ? 24 : 18 }),
                  s * 1.565,
                  1.52,
                  z,
                  id === "137" ? 0.26 : 0.4,
                  0.12,
                  yaw,
                );
            }
            if (t === "small") {
              b.box(s * 1.47, 0, z, 0.52, 1.12, 0.06, { front: L.oak, all: L.jamb }, yaw);
              b.box(s * 1.45, 0.02, z, 0.42, 1.04, 0.07, { front: L.door2, all: L.jamb }, yaw);
            }
            if (t === "office") {
              b.pic(plate(hall, "J. GOINGS", { size: 21 }), 1.49, 1.5, z - 0.82, 0.42, 0.13, yaw);
            }
            if (t === "active") {
              b.pic(plate(hall, "ACTIVE SPACE\n(2, 14)", { h: 56, size: 17 }), 1.49, 1.45, z - 0.86, 0.46, 0.2, yaw);
            }
            if (t === "security") b.pic(plate(hall, "SECURITY", { size: 20 }), -1.49, 1.5, z + 0.86, 0.42, 0.13, yaw);
            if (t === "lost")
              b.pic(plate(hall, "LOST & FOUND", { w: 160, size: 19 }), 1.49, 1.5, z - 0.9, 0.52, 0.13, yaw);
            if (t === "fire") {
              b.pic(
                plate(hall, "FIRE DOOR\nKEEP CLOSED", { h: 44, size: 14, bg: "#a3282c" }),
                1.565,
                1.42,
                z,
                0.34,
                0.12,
                yaw,
              );
            }
          }
        }
      for (const { paper, n, s, z } of hung)
        if (mine(s, Math.round(z)))
          b.pic(hangable(paperArt(hall, paper, n)), s * 1.47, 1.12, z, 0.66, 0.84, s < 0 ? Math.PI / 2 : -Math.PI / 2);
      // hanging signs
      for (const [z, text, o] of Z.signs)
        if (mine(0, Math.round(z))) {
          const r = plate(hall, text, o),
            w = r.w / 230,
            h = r.h / 230;
          b.pic(r, 0, 2.36 - h / 2, z, w, h, 0, o.e || 0);
          b.pic(r, 0, 2.36 - h / 2, z - 0.03, w, h, Math.PI, o.e || 0);
          if (o.e)
            for (const turn of [0, Math.PI])
              b.shine(0, 2.36 - h / 2, z - (turn ? 0.03 : 0), turn, w, h, [2.6, 0.2, 0.14]);
          for (const x of [-w / 2 + 0.06, w / 2 - 0.06])
            b.box(x, 2.36 + h / 2, z - 0.015, 0.012, 2.7 - 2.36 - h / 2, 0.012, L.black);
        }
      if (mine(1, -3)) b.pic(hangable(missing(hall)), 1.47, 0.86, -3.3, 0.86, 1.2, -Math.PI / 2);
      // things people left
      for (const [x, z] of plants) {
        if (!mine(Math.round(x), Math.round(z))) continue;
        b.shadow(x, z, 0.95, 0.85);
        b.box(x, 0, z, 0.3, 0.32, 0.3, L.pot, 0.4, { solid: true });
        b.cross(x, 0.26, z, 1.05, 1.15, L.leaves);
      }
      if (mine(0, 3)) {
        // your desk
        b.shadow(-0.25, 3.02, 2.1, 1.3);
        b.box(-0.25, 0.7, 3.05, 1.5, 0.05, 0.72, { top: L.oak, all: L.oak }, 0, { solid: true });
        for (const x of [-0.93, 0.43]) b.box(x, 0, 3.08, 0.06, 0.7, 0.6, L.oak);
        b.box(-0.25, 0.75, 3.18, 0.44, 0.06, 0.4, L.plastic);
        b.box(-0.25, 0.81, 3.2, 0.48, 0.4, 0.42, { back: null, all: L.plastic, top: L.putty, front: L.plastic });
        b.box(-0.25, 0.75, 2.84, 0.46, 0.025, 0.16, { top: L.gray, all: L.putty });
        b.pic(
          hall.paint(
            "desk",
            160,
            120,
            (g) => site.desk?.(g) ?? ((g.fillStyle = "#1f585c"), g.fillRect(0, 0, 160, 120)),
          ),
          -0.25,
          0.86,
          2.985,
          0.38,
          0.29,
          Math.PI,
          4,
        );
        b.shine(-0.25, 0.86, 2.98, Math.PI, 0.38, 0.29, [0.9, 1.5, 1.5]);
      }
      if (mine(-3, -8)) {
        b.box(-4.6, 0, -8, 0.7, 0.86, 1.1, { front: L.drawer, all: L.plastic, top: L.black }, Math.PI / 2, {
          solid: true,
        });
        b.box(-4.55, 0.86, -8, 0.72, 0.16, 1.06, { all: L.putty }, 0);
        b.pic(
          hall.paint("copier", 150, 96, (g, w, h) => {
            g.fillStyle = "#f6f1e2";
            g.fillRect(0, 0, w, h);
            g.fillStyle = "#c8392f";
            g.textAlign = "center";
            letter(g, "OUT OF ORDER", w / 2, 26, w - 16, 21, "bold");
            g.fillStyle = "#2a2230";
            letter(g, ["Cannot copy", "arbitrary originals.", "See theorem."], w / 2, 50, w - 16, 15);
          }),
          -4.18,
          1.03,
          -8,
          0.36,
          0.23,
          Math.PI / 2,
        );
        b.box(-3.2, 0, -9.2, 0.5, 1.25, 0.5, { front: L.drawer, all: L.plastic }, 0, { solid: true });
      }
      if (mine(6, -15)) {
        b.shadow(6, -15, 5.6, 2.9);
        b.box(6, 0.7, -15, 4.6, 0.06, 1.3, L.oak, 0, { solid: true });
        b.box(4.6, 0, -15, 0.3, 0.7, 0.7, L.black);
        b.box(7.4, 0, -15, 0.3, 0.7, 0.7, L.black);
        for (let i = 0; i < 14; i++) {
          const s = i < 7 ? 1 : -1,
            x = 3.9 + (i % 7) * 0.7;
          b.box(x, 0.4, -15 + s * 1.05, 0.44, 0.06, 0.44, L.fabric);
          b.box(x, 0.46, -15 + s * 1.27, 0.42, 0.52, 0.05, L.fabric);
          b.box(x, 0, -15 + s * 1.05, 0.06, 0.4, 0.06, L.black);
        }
        for (const [x, s] of [
          [4.6, 1],
          [6.7, -1],
        ])
          b.pic(
            plate(hall, s > 0 ? "↑" : "↓", { w: 64, h: 40, size: 30, bg: "#f6f1e2", fg: "#2a2230" }),
            x,
            0.77,
            -15 + s * 0.42,
            0.18,
            0.11,
            s > 0 ? 0 : Math.PI,
          );
      }
      if (mine(-5, -33)) {
        b.shadow(-6.7, -33.5, 1.7, 3.1);
        b.box(-6.9, 0.7, -33.5, 0.8, 0.05, 2.6, L.oak, 0, { solid: true });
        b.box(-7.0, 0.75, -33.5, 0.62, 0.52, 0.62, { all: L.plastic }, Math.PI / 2);
        b.pic(hall.camera, -6.67, 0.81, -33.5, 0.5, 0.38, Math.PI / 2, 4);
        b.shine(-6.66, 0.81, -33.5, Math.PI / 2, 0.5, 0.38, [2.2, 2.9, 3.6]);
        b.box(-6.2, 0.42, -33.5, 0.46, 0.06, 0.46, L.fabric);
        b.box(-6.0, 0.48, -33.5, 0.05, 0.5, 0.42, L.fabric);
        b.box(-6.2, 0, -33.5, 0.07, 0.42, 0.07, L.black, 0, { solid: true });
        b.box(-6.75, 0.75, -32.6, 0.09, 0.1, 0.09, L.white);
      }
      if (mine(5, -45)) {
        b.box(3.6, 0, -45, 0.5, 1.02, 5, { top: L.counter, all: L.plaster }, 0, { solid: true });
        for (let i = 0; i < 4; i++)
          for (let y = 0; y < 3; y++)
            if (hash(i, y, 9) > 0.25) b.box(6.2, 0.25 + y * 0.7, -46.6 + i * 1.05, 0.55, 0.38, 0.62, L.card, 0);
        for (let y = 0; y < 3; y++) b.box(6.2, 0.2 + y * 0.7, -45, 0.66, 0.04, 4.6, L.rack);
        b.box(3.62, 1.02, -44.3, 0.13, 0.05, 0.13, L.steel);
        b.box(3.62, 1.07, -44.3, 0.1, 0.05, 0.1, L.steel);
      }
      if (mine(4, -5)) {
        b.shadow(5.4, -5.2, 1.5, 2.4);
        b.box(5.4, 0.7, -5.2, 0.8, 0.05, 1.7, L.oak, 0, { solid: true });
        b.box(5.4, 0, -5.9, 0.7, 0.7, 0.06, L.oak);
        b.box(5.4, 0, -4.5, 0.7, 0.7, 0.06, L.oak);
        b.box(5.5, 0.75, -5.3, 0.42, 0.4, 0.46, { all: L.plastic }, Math.PI / 2);
        b.box(6.3, 0, -6.6, 0.45, 1.3, 0.6, { all: L.drawer }, 0, { solid: true });
        b.pic(
          hall.paint("board", 200, 120, (g, w, h) => {
            g.fillStyle = "#23403c";
            g.fillRect(0, 0, w, h);
            g.strokeStyle = "#d6e6da";
            g.fillStyle = "#d6e6da";
            letter(g, "H|ψ⟩ = E|ψ⟩", 16, 34, w - 32, 21, "italic", SERIF);
            g.beginPath();
            for (let x = 0; x < 170; x++) {
              const y = 84 - 34 * Math.exp(-((x - 40) ** 2) / 260) - 24 * Math.exp(-((x - 118) ** 2) / 500);
              x ? g.lineTo(16 + x, y) : g.moveTo(16, y);
            }
            g.stroke();
            letter(g, "why?", 128, 108, w - 144, 21, "italic", SERIF);
          }),
          6.46,
          1.1,
          -4.6,
          1.5,
          0.9,
          -Math.PI / 2,
        );
      }
      if (mine(0, -END + 1)) {
        const z = -END + 0.5;
        elevatorDoor(b, z, "2s");
        lobby(b, z, "2s");
        b.pic(
          plate(hall, "Floors are in order\nof energy.", {
            w: 150,
            h: 48,
            size: 14,
            bg: "#f6f1e2",
            fg: "#2a2230",
            bold: false,
          }),
          1.72,
          1.5,
          z + 0.01,
          0.44,
          0.14,
          0,
        );
      }
    },
  };
  return Z;
}

/* ------------------------------------------------------------------ the elevator */
/** Floor, energy and what's there. The floors are helium's orbitals, so their energies are too. The one at the bottom is
    2mc² down, which is how far it is to the next electron. */
export const FLOORS = () => {
  const { levels } = helium();
  return [
    ["3p", levels["3p"], "Archive"],
    ["3d", levels["3d"], "Under construction"],
    ["3s", levels["3s"], "Break room"],
    ["2p", levels["2p"], "Open plan"],
    ["2s", levels["2s"], "Front office"],
    ["1s", levels["1s"], "Residents only"],
    ["−37,558", -2 * 137.035999 ** 2, ""],
  ];
};
export const elevator = () => ({
  id: "elevator",
  H: 2.5,
  view: 1,
  span: [2, 2],
  base: 0.34,
  fog: [0.2, 0.17, 0.24],
  fogd: 0.001,
  sound: "steel",
  cell: (x, z) =>
    Math.abs(x) <= 1 && Math.abs(z) <= 1
      ? { f: L.linoleum, c: x === 0 && z === 0 ? L.lamp : L.putty, lamp: x === 0 && z === 0 ? 1.3 : 0 }
      : null,
  wall: (x, z, dx, dz) => (dz === -1 && x === 0 ? [L.black, L.black, L.black] : [L.steel, L.steel, L.steel]),
  build(b, cx, cz, mine) {
    if (!mine(0, 0)) return;
    const h = b.hall;
    for (const s of [-1, 1]) {
      b.pic(leaf(h, s), s * 0.375, 0, -1.47, 0.75, 2.05);
    }
    b.box(0, 2.05, -1.46, 1.6, 0.08, 0.06, L.steel);
    b.box(-0.79, 0, -1.46, 0.08, 2.05, 0.06, L.steel);
    b.box(0.79, 0, -1.46, 0.08, 2.05, 0.06, L.steel);
    b.box(1.44, 0.85, -0.5, 0.05, 0.6, 0.32, L.steel);
    for (let i = 0; i < 7; i++)
      b.box(1.41, 0.92 + i * 0.07, -0.5, 0.03, 0.045, 0.06, { all: i === 5 ? L.glow : L.putty });
    for (const s of [-1, 1]) b.box(s * 1.43, 0.95, 0.5, 0.05, 0.05, 1.8, L.oak);
    b.pic(h.led, 0, 2.13, -1.47, 1, 0.37, 0, 4);
    b.shine(0, 2.13, -1.46, 0, 1, 0.37, [1.6, 0.7, 0.35]);
    b.pic(
      plate(h, "MAXIMUM OCCUPANCY 2\n(opposite spins)", { w: 190, h: 46, size: 15 }),
      -1.47,
      1.5,
      -0.4,
      0.5,
      0.13,
      Math.PI / 2,
    );
  },
});
export const elevatorDoor = (b, z, floor, x0 = 0) => {
  const h = b.hall;
  b.box(x0, 0, z + 0.02, 1.76, 2.2, 0.05, L.steel);
  for (const s of [-1, 1]) b.pic(leaf(h, s), x0 + s * 0.375, 0, z + 0.052, 0.75, 2.05);
  b.pic(
    plate(h, floor, { w: 90, h: 44, size: 30, bg: "#140f1a", fg: "#ff8a5c", edge: "#4a3553" }),
    x0,
    2.25,
    z + 0.03,
    0.36,
    0.18,
    0,
    4,
  );
  b.box(x0 + 1.1, 1.05, z + 0.02, 0.13, 0.26, 0.04, L.steel);
  b.box(x0 + 1.1, 1.17, z + 0.045, 0.05, 0.05, 0.03, L.glow);
};

/* every floor has a map by the elevator; the map is the shape of the floor */
export const shape = {
  "1s": (x, y) => Math.exp(-Math.hypot(x, y) * 1.1),
  "2s": (x, y) => {
    const r = Math.hypot(x, y);
    return (1 - r * 0.9) * Math.exp(-r * 0.62);
  },
  "2p": (x, y) => x * Math.exp(-Math.hypot(x, y) * 0.8) * 1.1,
  "3s": (x, y) => {
    const r = Math.hypot(x, y) * 1.5;
    return (1 - 0.72 * r + 0.085 * r * r) * Math.exp(-r * 0.34);
  },
  "3p": (x, y) => {
    const r = Math.hypot(x, y);
    return x * (1 - r * 0.42) * Math.exp(-r * 0.62) * 1.3;
  },
  "3d": (x, y) => x * y * Math.exp(-Math.hypot(x, y) * 0.95) * 1.2,
};
const plan = (hall, id) =>
  hall.paint("plan" + id, 132, 156, (g, w, h) => {
    g.fillStyle = "#f6f1e2";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#c8392f";
    g.lineWidth = 3;
    g.strokeRect(2, 2, w - 4, h - 4);
    g.fillStyle = "#c8392f";
    g.textAlign = "center";
    letter(g, "IN CASE OF FIRE", w / 2, 18, w - 20, 11, "bold");
    const f = shape[id];
    for (let y = 0; y < 108; y++)
      for (let x = 0; x < 116; x++) {
        const v = f((x - 58) / 14, (y - 54) / 14),
          a = Math.abs(v);
        if (a < 0.028) continue;
        const k = Math.floor(Math.log2(a) * 1.6),
          e =
            Math.floor(Math.log2(Math.abs(f((x - 57) / 14, (y - 54) / 14)) || 1e-9) * 1.6) !== k ||
            Math.floor(Math.log2(Math.abs(f((x - 58) / 14, (y - 53) / 14)) || 1e-9) * 1.6) !== k;
        if (e) {
          g.fillStyle = v > 0 ? "#9c3b5e" : "#1c6fa8";
          g.fillRect(8 + x, 26 + y, 1.4, 1.4);
        }
      }
    g.fillStyle = "#2a2230";
    letter(g, "YOU ARE HERE", w / 2, h - 10, w - 20, 9);
  });
const lobby = (b, z, id, x = -1.35) => b.pic(plan(b.hall, id), x, 1.08, z + 0.01, 0.52, 0.62);

/* ------------------------------------------------------------------ 137: how much light and matter have to do with each other */
export const coupling = () => ({
  id: "137",
  H: 2.7,
  view: 1,
  span: [2, 2],
  base: 0.13,
  fog: [0.2, 0.16, 0.22],
  fogd: 0.002,
  shade: [0.15, 0.11, 0.2],
  lamp: [1.12, 0.98, 0.76],
  sound: "cement",
  cell: (x, z) =>
    Math.abs(x) > 1 || z > 1 || z < -4
      ? null
      : { f: L.cement, c: L.cement, lamp: x === 0 && z === -3 ? 0.85 : 0, ch: 3 },
  wall: () => [L.brick, L.brick, L.brick],
  build(b, cx, cz, mine) {
    if (!mine(0, 0)) return;
    const h = b.hall;
    b.box(0, 2.2, -3, 0.09, 0.13, 0.09, L.glow, 0, { e: 3 });
    b.box(0, 2.33, -3, 0.014, 0.37, 0.014, L.black);
    b.box(0, 0.98, -4.48, 0.52, 0.72, 0.05, L.steel);
    b.pic(
      h.paint("coupling", 120, 166, (g, w, H) => {
        g.fillStyle = "#cdc6b4";
        g.fillRect(0, 0, w, H);
        g.fillStyle = "#1d1726";
        g.fillRect(44, 44, 32, 78);
        g.textAlign = "center";
        letter(g, "LIGHT", w / 2, 28, w - 16, 19, "bold");
        letter(g, "1/137", w / 2, 148, w - 16, 17, "bold");
        letter(g, "ON", 24, 62, 32, 11);
        letter(g, "OFF", 24, 112, 32, 11);
      }),
      0,
      1.0,
      -4.45,
      0.48,
      0.67,
    );
    for (let i = 0; i < 5; i++) {
      const x = -0.16 + i * 0.08;
      b.box(x, 1.7, -4.47, 0.035, 1.0, 0.035, i === 2 ? L.steel : L.black);
      b.box(x, 2.64, -2.2, 0.035, 0.035, 4.5, i === 2 ? L.steel : L.black);
    }
    b.pic(
      plate(h, "PLEASE LEAVE THE LIGHT\nAS YOU FOUND IT", { w: 200, h: 50, size: 14, bg: "#f6f1e2", fg: "#2a2230" }),
      -1.48,
      1.45,
      -3.2,
      0.62,
      0.16,
      Math.PI / 2,
    );
    b.box(1.42, 1.22, -2.2, 0.12, 0.34, 0.24, L.black);
    b.box(1.32, 1.3, -2.2, 0.07, 0.24, 0.07, L.black);
    b.box(1.355, 1.24, -2.2, 0.01, 0.05, 0.12, L.steel);
    b.pic(plate(h, "EXT. 137", { w: 90, h: 30, size: 15 }), 1.48, 1.66, -2.2, 0.26, 0.09, -Math.PI / 2);
    b.box(-0.85, 0.42, -3.4, 0.42, 0.05, 0.42, L.fabric, 0.5);
    b.box(-1.02, 0.47, -3.62, 0.4, 0.46, 0.04, L.fabric, 0.5);
    b.box(-0.85, 0, -3.4, 0.05, 0.42, 0.05, L.black, 0, { solid: true });
    b.box(0, 0, 1.47, 1, 2.06, 0.06, L.oak);
    b.box(-0.36, 1.0, 1.42, 0.1, 0.04, 0.05, L.steel);
  },
});

/* ------------------------------------------------------------------ 2p: open plan. Two lobes and nothing in between. */
export const openplan = () => {
  const dense = (x, z) => {
    const X = x / 13,
      r = Math.hypot(X, z / 13);
    return Math.abs(X) * Math.exp(-r * 0.62) * 1.9;
  };
  const Z = {
    id: "2p",
    H: 2.7,
    view: 2,
    grain: 2,
    base: 0.34,
    fog: [0.46, 0.34, 0.5],
    fogd: 0.0017,
    shade: [0.17, 0.13, 0.25],
    lamp: [1, 1, 0.95],
    expose: 2.1,
    haze: 0.1,
    sound: "carpet",
    cell(x, z) {
      if (z > 4) return null;
      if (z >= 3 && Math.abs(x) > 2) return null;
      if (((x % 24) + 24) % 24 === 12 && ((z % 24) + 24) % 24 === 12) return null;
      const on = ((x % 6) + 6) % 6 === 3 && ((z % 6) + 6) % 6 === 3,
        lit = on && hash(x, z, 1) < 0.8;
      return {
        f: L.carpet,
        c: lit ? L.lamp : L.ceiling,
        lamp: lit ? 1.15 : 0,
        ch: lit && hash(x, z, 2) > 0.93 ? 1 : 0,
      };
    },
    wall: (x, z, dx, dz) =>
      z > 2 && !(dz === 1 && z === 2) ? [L.wains, L.mid2, L.high2] : [L.skirt, L.plaster, L.plaster],
    build(b, cx, cz, mine) {
      const X0 = cx * CH,
        Z0 = cz * CH;
      if (mine(0, 4)) {
        const h = b.hall;
        b.pic(plan(h, "2p"), 1.6, 1.08, 4.48, 0.52, 0.62, Math.PI);
        b.box(0, 0, 4.47, 1.76, 2.2, 0.05, L.steel);
        for (const s of [-1, 1]) b.pic(leaf(h, s), -s * 0.375, 0, 4.44, 0.75, 2.05, Math.PI);
        b.pic(
          plate(h, "2p", { w: 90, h: 44, size: 30, bg: "#140f1a", fg: "#ff8a5c", edge: "#4a3553" }),
          0,
          2.25,
          4.46,
          0.36,
          0.18,
          Math.PI,
          4,
        );
        const s = plate(h, "Wings x, y and z\nare identical.", {
          w: 220,
          h: 78,
          size: 14,
          bg: "#f6f1e2",
          fg: "#2a2230",
          bold: false,
        });
        b.pic(s, -1.62, 1.2, 4.48, 0.66, 0.24, Math.PI);
      }
      if (cz <= 0 && (cx === 0 || cx === -1))
        for (let i = 0; i < CH; i++) {
          const z = Z0 + i;
          if (z > 2 || cx !== 0) continue;
          b.quad(
            [
              [-0.08, 0.004, z + 0.5],
              [0.08, 0.004, z + 0.5],
              [0.08, 0.004, z - 0.5],
              [-0.08, 0.004, z - 0.5],
            ],
            [
              [0, 1],
              [0.16, 1],
              [0.16, 0],
              [0, 0],
            ],
            z & 1 ? L.black : L.white,
            0,
            0,
            1,
          );
          if (((z % 9) + 9) % 9 === 1) {
            b.pic(
              plate(b.hall, "NODE\nNO STANDING", {
                w: 120,
                h: 56,
                size: 17,
                bg: "#c79f3a",
                fg: "#1d1726",
                edge: "#1d1726",
              }),
              0.02,
              0.62,
              z,
              0.42,
              0.2,
              0,
            );
            b.box(0.02, 0, z - 0.02, 0.03, 0.62, 0.03, L.black);
          }
        }
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 4; j++) {
          const gx = X0 / 4 + i,
            gz = Z0 / 4 + j,
            x = gx * 4 + 2,
            z = gz * 4 + 2;
          const pair = Math.abs(x) === 6 && z === -10; // two desks that belong together, one on each side of the line
          if (z > 0 || ((gx % 3) + 3) % 3 === 2 || (hash(gx, gz, 7) > dense(x, z) && !pair) || Math.abs(x) < 3)
            continue;
          const F = x > 0 ? L.fabric : L.fabric2,
            dim = 1;
          for (const s of [-1, 1]) b.box(x + s * 1.55, 0, z, 0.07, 1.38, 3.1, F, 0, { solid: true, dim });
          b.box(x, 0, z - 1.55, 3.1, 1.38, 0.07, F, 0, { solid: true });
          b.shadow(x, z - 0.6, 3, 2);
          if (hash(gx, gz, 8) > 0.2 || pair) {
            b.box(x - 0.2, 0.7, z - 1.15, 2.5, 0.05, 0.7, L.oak, 0, { solid: true });
            const on = hash(gx, gz, 9) > 0.82 || pair,
              k = pair ? 0.9 : hash(gx, gz, 10);
            if (k > 0.25) {
              b.box(x - 0.3, 0.75, z - 1.22, 0.46, 0.44, 0.44, { all: L.plastic, front: L.plastic });
              b.pic(
                on
                  ? b.hall.paint("work", 120, 90, (g) => {
                      g.fillStyle = "#08191f";
                      g.fillRect(0, 0, 120, 90);
                      g.fillStyle = "#98cfc1";
                      g.font = "9px monospace";
                      for (let r = 0; r < 9; r++)
                        g.fillText(Array.from({ length: 19 }, (_, c) => (hash(r, c) * 10) | 0).join(""), 6, 12 + r * 9);
                    })
                  : b.hall.paint("off", 16, 12, (g) => {
                      g.fillStyle = "#1b2426";
                      g.fillRect(0, 0, 16, 12);
                      g.fillStyle = "#2d3a3c";
                      g.fillRect(2, 2, 5, 3);
                    }),
                x - 0.3,
                0.81,
                z - 0.995,
                0.37,
                0.29,
                0,
                on ? 4 : 0,
              );
              if (on) b.shine(x - 0.3, 0.81, z - 0.98, 0, 0.37, 0.29, [0.8, 1.8, 1.7]);
            }
            if (k > 0.55) b.box(x + 0.65, 0.75, z - 1.1, 0.2, 0.05, 0.22, L.black);
            if (k < 0.4) b.box(x + 0.3, 0.75, z - 1.0, 0.09, 0.1, 0.09, L.white);
            const a = hash(gx, gz, 11) * 6.28;
            b.box(x - 0.1, 0.42, z - 0.35, 0.46, 0.06, 0.46, F, a);
            b.box(x - 0.1 + Math.sin(a) * 0.23, 0.48, z - 0.35 + Math.cos(a) * 0.23, 0.44, 0.52, 0.05, F, a);
            b.box(x - 0.1, 0, z - 0.35, 0.06, 0.42, 0.06, L.black);
          } else b.box(x, 0, z - 1.2, 0.4, 0.38, 0.5, L.card);
        }
    },
  };
  return Z;
};

/* ------------------------------------------------------------------ 3s: break room, and the shells around it */
export const breakroom = (site) => {
  const ring = (x, z) => Math.max(Math.abs(x), Math.abs(z));
  return {
    id: "3s",
    H: 2.7,
    view: 1,
    span: [2, 2],
    base: 0.2,
    fog: [0.86, 0.7, 0.66],
    fogd: 0.0012,
    sound: "lino",
    cell(x, z) {
      const r = ring(x, z);
      if (r <= 4)
        return {
          f: L.linoleum,
          c: Math.abs(x) === 2 && Math.abs(z) === 2 ? L.lamp : L.ceiling,
          lamp: Math.abs(x) === 2 && Math.abs(z) === 2 ? 0.78 : 0,
          ch: x === 2 && z === -2 ? 1 : 0,
        };
      if (r === 5) return x === 0 && z === 5 ? { f: L.linoleum, c: L.jamb, h: 2.1, glow: 0.2 } : null;
      if (r <= 7)
        return {
          f: L.carpet,
          c: (x === 0 || z === 0 || Math.abs(x) === Math.abs(z)) && r === 6 ? L.lamp : L.ceiling,
          lamp: (x === 0 || z === 0 || Math.abs(x) === Math.abs(z)) && r === 6 ? 0.7 : 0,
        };
      return null;
    },
    wall: (x, z) =>
      ring(x, z) <= 4
        ? [L.skirt, L.plaster, L.plaster]
        : ring(x, z) === 5
          ? [L.jamb, L.jamb, L.jamb]
          : [L.wains, L.mid4, L.high4],
    build(b, cx, cz, mine) {
      const h = b.hall;
      if (mine(0, 7)) {
        b.box(0, 0, 7.47, 1.76, 2.2, 0.05, L.steel);
        for (const s of [-1, 1]) b.pic(leaf(h, s), -s * 0.375, 0, 7.44, 0.75, 2.05, Math.PI);
        b.pic(
          plate(h, "3s", { w: 90, h: 44, size: 30, bg: "#140f1a", fg: "#ff8a5c", edge: "#4a3553" }),
          0,
          2.25,
          7.46,
          0.36,
          0.18,
          Math.PI,
          4,
        );
        b.pic(plan(h, "3s"), 1.6, 1.08, 7.48, 0.52, 0.62, Math.PI);
        b.pic(plate(h, "BREAK ROOM", { w: 150, h: 36, size: 18 }), 1.1, 1.5, 5.52, 0.44, 0.12, 0);
      }
      if (mine(-1, -4)) {
        b.box(-1.6, 0, -4.14, 3.6, 0.88, 0.68, { front: L.drawer, top: L.counter, all: L.plaster }, 0, {
          solid: true,
          fit: true,
        });
        b.box(-0.7, 0.88, -4.2, 0.3, 0.36, 0.34, L.black);
        b.box(-0.7, 0.9, -4.02, 0.16, 0.16, 0.14, L.glow);
        b.box(-1.6, 0.88, -4.22, 0.52, 0.3, 0.38, { all: L.putty });
        b.pic(h.led2, -1.44, 1.05, -4.025, 0.16, 0.07, 0, 4);
        b.box(0.9, 0, -4.1, 0.8, 1.75, 0.75, { all: L.fridge }, 0, { solid: true });
        b.box(0.62, 1.0, -3.7, 0.04, 0.4, 0.04, L.steel);
        b.pic(site.fridge(h), 1.0, 0.98, -3.722, 0.46, 0.56, 0);
      }
      if (mine(-3, -4))
        (b.pic(site.cereal(h), -2.773, 0.88, -4.0, 0.28, 0.41, 0.25),
          b.box(-2.79, 0.88, -4.06, 0.28, 0.41, 0.09, L.card, 0.25));
      if (mine(3, -4)) {
        b.box(3.3, 0, -4.05, 1.0, 1.95, 0.85, { all: L.black }, 0, { solid: true });
        b.pic(
          h.paint("vend", 150, 280, (g, w, H) => {
            g.fillStyle = "#1f585c";
            g.fillRect(0, 0, w, H);
            g.fillStyle = "#d5f0e4";
            g.fillRect(10, 44, 96, 178);
            g.fillStyle = "#f8ebe0";
            g.textAlign = "center";
            letter(g, "SELECTION RULES", w / 2, 20, w - 14, 15, "bold");
            letter(g, "Δl = ±1", w / 2, 37, w - 14, 14, "italic", SERIF);
            const c = ["#d8637a", "#5b4fb0", "#4d9a6b", "#ef6b45", "#1c6fa8", "#c79f3a"];
            for (let r = 0; r < 5; r++)
              for (let k = 0; k < 4; k++) {
                if ((r * 7 + k * 3) % 5 === 1) continue;
                g.fillStyle = c[(r * 4 + k * 5) % 6];
                g.fillRect(16 + k * 23, 54 + r * 34, 15, 23);
                g.fillStyle = "#ffffff80";
                g.fillRect(17 + k * 23, 56 + r * 34, 13, 5);
              }
            for (let r = 1; r < 6; r++) {
              g.fillStyle = "#807a80";
              g.fillRect(10, 44 + r * 34, 96, 3);
            }
            g.fillStyle = "#123840";
            g.fillRect(14, 236, 88, 30);
            g.fillStyle = "#e6e1d0";
            for (let r = 0; r < 4; r++) for (let k = 0; k < 2; k++) g.fillRect(116 + k * 13, 90 + r * 14, 10, 10);
          }),
          3.3,
          0.04,
          -3.615,
          0.94,
          1.86,
          0,
          4,
        );
        b.shine(3.3, 0.3, -3.6, 0, 0.7, 1.4, [2.2, 4.4, 4.2]);
      }
      if (mine(-4, 1)) b.pic(site.cork(h), -4.48, 0.95, 0.6, 2.0, 1.25, Math.PI / 2);
      if (mine(4, 0)) {
        b.box(4.2, 0, 1.2, 0.34, 0.95, 0.34, L.putty, 0, { solid: true });
        b.box(4.2, 0.95, 1.2, 0.26, 0.42, 0.26, L.tile);
        b.box(4.2, 1.37, 1.2, 0.2, 0.02, 0.2, L.putty);
        b.pic(plate(h, "WINDOW (EXTERIOR)", { w: 190, h: 30, size: 14 }), 4.48, 0.86, -1.4, 0.56, 0.09, -Math.PI / 2);
        b.pic(site.window(h), 4.48, 1.0, -1.4, 1.5, 1.05, -Math.PI / 2, 4);
        b.shine(4.47, 1.0, -1.4, -Math.PI / 2, 1.5, 1.05, site.outdoors().light);
      }
      if (mine(0, 0)) {
        b.box(0, 0.7, 0.3, 1.5, 0.05, 1.5, L.counter, 0, { solid: true });
        b.box(0, 0, 0.3, 0.12, 0.7, 0.12, L.steel);
        for (const [x, z, a] of [
          [0, 1.45, 0],
          [1.2, 0.3, 1.57],
          [-1.25, 0.1, -1.3],
          [0.1, -0.85, 3.3],
        ]) {
          b.box(x, 0.42, z, 0.42, 0.05, 0.42, L.fabric, a);
          b.box(x + Math.sin(a) * 0.2, 0.47, z + Math.cos(a) * 0.2, 0.4, 0.42, 0.04, L.fabric, a);
          b.box(x, 0, z, 0.05, 0.42, 0.05, L.black);
        }
        site.cake(b);
      }
    },
  };
};

/* ------------------------------------------------------------------ 3p: the stacks */
export const stacks = (site) => ({
  id: "3p",
  H: 2.7,
  view: 2,
  grain: 2,
  base: 0.32,
  follow: 11,
  fog: [0.15, 0.12, 0.2],
  fogd: 0.0026,
  shade: [0.15, 0.13, 0.22],
  lamp: [1, 0.96, 0.86],
  expose: 1.7,
  sound: "cement",
  cell(x, z) {
    if (z > 4) return null;
    if (z >= 3 && Math.abs(x) > 2) return null;
    const on = ((x % 4) + 4) % 4 === 2 && ((z % 8) + 8) % 8 === 4;
    return { f: L.cement, c: on ? L.lamp : L.cement, lamp: on ? 1.25 : 0, ch: on ? 2 : 0 };
  },
  wall: () => [L.brick, L.brick, L.brick],
  build(b, cx, cz, mine) {
    const h = b.hall;
    if (mine(0, 4)) {
      b.box(0, 0, 4.47, 1.76, 2.2, 0.05, L.steel);
      for (const s of [-1, 1]) b.pic(leaf(h, s), -s * 0.375, 0, 4.44, 0.75, 2.05, Math.PI);
      b.pic(
        plate(h, "3p", { w: 90, h: 44, size: 30, bg: "#140f1a", fg: "#ff8a5c", edge: "#4a3553" }),
        0,
        2.25,
        4.46,
        0.36,
        0.18,
        Math.PI,
        4,
      );
      b.pic(plan(h, "3p"), 1.6, 1.08, 4.48, 0.52, 0.62, Math.PI);
    }
    for (let i = 0; i < CH; i++)
      for (let j = 0; j < CH; j++) {
        const x = cx * CH + i,
          z = cz * CH + j;
        if (((x % 4) + 4) % 4 !== 0 || x === 0 || z > 0 || ((z % 11) + 11) % 11 < 2) continue;
        const r = Math.hypot(x, z);
        if (r > 24 && r < 30) continue;
        for (const s of [-0.42, 0.42]) b.box(x + s, 0, z - 0.49, 0.05, 2.3, 0.05, L.rack);
        for (let y = 0; y < 4; y++) {
          b.box(x, 0.12 + y * 0.56, z, 0.9, 0.04, 1, L.rack, 0, { solid: y === 0 });
          for (const k of [-0.24, 0.24])
            if (hash(x * 9 + y, z * 2 + (k > 0), 3) > 0.2) {
              b.box(x, 0.16 + y * 0.56, z + k, 0.72, 0.34, 0.42, L.card, 0);
            }
        }
      }
    site.boxes(b, mine);
  },
});

/* ------------------------------------------------------------------ 3d: not finished */
export const unfinished = () => ({
  id: "3d",
  H: 40,
  view: 4,
  base: 0.75,
  fog: [0.62, 0.22, 0.55],
  fogd: 0.00042,
  shade: [0.24, 0.1, 0.36],
  lamp: [1, 0.9, 1],
  sky: [
    [0.11, 0.06, 0.26],
    [0.36, 0.13, 0.5],
    [1, 0.45, 0.6],
  ],
  sun: true,
  sound: "steel",
  pace: 2.4,
  cell: () => ({ f: L.grid, c: null }),
  wall: () => null,
  build(b, cx, cz, mine) {
    const h = b.hall;
    if (mine(0, 2)) {
      b.box(0, 0, 3.6, 1.9, 2.5, 1.5, { all: L.steel }, 0, { solid: true });
      for (const s of [-1, 1]) b.pic(leaf(h, s), -s * 0.375, 0, 2.84, 0.75, 2.05, Math.PI);
      b.pic(
        plate(h, "3d", { w: 90, h: 44, size: 30, bg: "#140f1a", fg: "#ff8a5c", edge: "#4a3553" }),
        0,
        2.2,
        2.84,
        0.36,
        0.18,
        Math.PI,
        4,
      );
    }
    if (mine(1, -4)) {
      for (const s of [-0.7, 0.7]) b.box(1.9 + s, 0, -4, 0.06, 1, 0.3, L.oak);
      b.pic(
        h.paint("works", 260, 70, (g, w, H) => {
          for (let i = -2; i < 14; i++) {
            g.fillStyle = i & 1 ? "#1d1726" : "#ecd27a";
            g.beginPath();
            g.moveTo(i * 24, H);
            g.lineTo(i * 24 + 24, H);
            g.lineTo(i * 24 + 52, 0);
            g.lineTo(i * 24 + 28, 0);
            g.fill();
          }
          g.fillStyle = "#f6f1e2";
          g.fillRect(24, 14, w - 48, H - 28);
          g.fillStyle = "#1d1726";
          g.textAlign = "center";
          letter(g, "UNDER CONSTRUCTION", w / 2, 33, w - 60, 17, "bold");
          letter(g, "SINCE 1996", w / 2, 49, w - 60, 12);
        }),
        1.9,
        0.62,
        -3.83,
        1.7,
        0.46,
      );
      b.box(1.9, 0.6, -3.88, 1.72, 0.5, 0.05, L.oak);
    }
    for (let i = 0; i < CH; i++)
      for (let j = 0; j < CH; j++) {
        const x = cx * CH + i,
          z = cz * CH + j;
        if (((x % 6) + 6) % 6 !== 3 || ((z % 6) + 6) % 6 !== 3) continue;
        const X = x / 17,
          Y = (z + 26) / 17,
          d = Math.abs(X * Y) * Math.exp(-Math.hypot(X, Y) * 0.55) * 1.6;
        if (hash(x, z, 1) > d) continue;
        const k = hash(x, z, 2);
        if (k < 0.55) {
          const H = 2.2 + hash(x, z, 3) * 4.5;
          b.box(x, 0, z, 1.1, 0.3, 1.1, L.check, 0, { solid: true, fit: true });
          for (const a of [0, Math.PI / 4]) b.box(x, 0.3, z, 0.62, H, 0.62, L.marble, a, { fit: false });
          if (k < 0.4) {
            b.box(x, 0.3 + H, z, 1.0, 0.24, 1.0, L.marble);
          }
        } else if (k < 0.75) {
          const n = 7;
          for (let s = 0; s < n; s++)
            b.box(x + s * 0.3, s * 0.3, z, 0.3, 0.3, 1.3, { all: L.check }, 0, { solid: true });
        } else {
          b.box(x, 1.2 + hash(x, z, 4) * 2.5, z, 0.9, 0.9, 0.9, L.check, hash(x, z, 5) * 3);
        }
      }
  },
});

/* ------------------------------------------------------------------ 1s: home */
export const home = (site) => ({
  id: "1s",
  H: 2.5,
  view: 1,
  span: [2, 2],
  base: 0.2,
  fog: [0.36, 0.2, 0.2],
  fogd: 0.001,
  shade: [0.2, 0.1, 0.16],
  lamp: [1.08, 0.94, 0.76],
  sound: "wood",
  cell(x, z) {
    if (z === 4 && x === 0) return { f: L.boards, c: L.jamb, h: 2.1, glow: 0.1 };
    if (z === 5 && Math.abs(x) <= 1) return { f: L.carpet, c: x === 0 ? L.lamp : L.ceiling, lamp: x === 0 ? 0.5 : 0 };
    if (Math.abs(x) <= 3 && Math.abs(z) <= 3 && !(Math.abs(x) === 3 && Math.abs(z) === 3))
      return { f: L.boards, c: L.plaster, lamp: x === 2 && z === -2 ? 0.75 : x === -1 && z === 1 ? 0.4 : 0 };
    if (x === -4 && z === 0) return { f: L.boards, c: L.jamb, h: 2.1, glow: 0.05 };
    if (x <= -5 && x >= -6 && Math.abs(z) <= 1)
      return { f: L.boards, c: L.plaster, lamp: x === -6 && z === 0 ? 0.7 : 0, ch: 3 };
    return null;
  },
  wall: (x, z) =>
    z === 5
      ? [L.wains, L.mid1, L.high1]
      : z === 4 || x === -4
        ? [L.jamb, L.jamb, L.jamb]
        : [L.wains, L.bedpaper, L.bedpaper],
  build(b, cx, cz, mine) {
    if (!mine(0, 0)) return;
    const h = b.hall;
    b.pic(plate(h, "1s", { w: 80, h: 44, size: 30 }), 0.86, 1.45, 4.52, 0.26, 0.14, 0);
    b.pic(plate(h, "MAXIMUM OCCUPANCY 2", { w: 190, h: 30, size: 14 }), -0.95, 1.5, 4.52, 0.5, 0.08, 0);
    for (const [x, s] of [
      [-2.2, 1],
      [1.2, -1],
    ]) {
      b.box(x + 0.5, 0, -2.75, 1.0, 0.34, 1.9, L.oak, 0, { solid: true });
      b.box(x + 0.5, 0.34, -2.7, 0.96, 0.16, 1.8, L.quilt);
      b.box(x + 0.5, 0.5, -3.35, 0.7, 0.12, 0.38, L.white);
      b.pic(
        plate(h, s > 0 ? "↑" : "↓", { w: 60, h: 60, size: 42, bg: "#f3dcbf", fg: "#5a1f3d", edge: "#8d6446" }),
        x + 0.5,
        1.15,
        -3.48,
        0.28,
        0.28,
      );
    }
    b.box(0, 0.7, 0.6, 1.1, 0.05, 0.8, L.oak, 0, { solid: true });
    for (const [x, z] of [
      [-0.48, 0.28],
      [0.48, 0.28],
      [-0.48, 0.92],
      [0.48, 0.92],
    ])
      b.box(x, 0, z, 0.06, 0.7, 0.06, L.oak);
    for (const [x, t] of [
      [-0.24, "↑"],
      [0.26, "↓"],
    ]) {
      b.box(x, 0.75, 0.6, 0.1, 0.11, 0.1, L.white);
      b.pic(
        plate(h, t, { w: 40, h: 40, size: 30, bg: "#f3efe2", fg: t === "↑" ? "#9c3b5e" : "#1c6fa8", edge: "#f3efe2" }),
        x,
        0.765,
        0.655,
        0.075,
        0.08,
      );
    }
    b.box(-0.82, 0.42, 0.6, 0.4, 0.05, 0.4, L.oak);
    b.box(-1.0, 0.47, 0.6, 0.04, 0.5, 0.4, L.oak);
    b.box(0.82, 0.42, 0.62, 0.4, 0.05, 0.4, L.oak, 0.3);
    b.box(1.0, 0.47, 0.66, 0.04, 0.5, 0.4, L.oak, 0.3);
    b.box(3.1, 0, 0.8, 0.75, 1.7, 0.72, { all: L.fridge }, 0, { solid: true });
    b.pic(site.last(h), 2.722, 1.0, 0.8, 0.44, 0.52, -Math.PI / 2);
    b.box(2.55, 0, -2.6, 0.4, 0.5, 0.4, L.oak, 0, { solid: true });
    b.box(2.55, 0.5, -2.6, 0.12, 0.2, 0.12, L.steel);
    b.box(2.55, 0.7, -2.6, 0.3, 0.22, 0.3, L.glow);
    b.pic(site.window(h, 1 / 0.9 / (180 / 126)), 0, 1.05, -3.48, 1.0, 0.9, 0, 4);
    b.shine(
      0,
      1.05,
      -3.47,
      0,
      1.0,
      0.9,
      site.outdoors().light.map((v) => v * 0.6),
    );
    b.box(0, 0.98, -3.42, 1.16, 0.06, 0.1, L.white);
  },
});

/* ------------------------------------------------------------------ a long way down */
export const sea = () => ({
  id: "−37,558",
  H: 3.6,
  view: 3,
  grain: 2,
  water: -0.14,
  base: 0.44,
  fog: [0.86, 0.58, 0.72],
  fogd: 0.0013,
  shade: [0.24, 0.19, 0.4],
  lamp: [1.05, 0.94, 1],
  expose: 1.5,
  haze: 0.5,
  sound: "tile",
  pace: 1.5,
  cell(x, z) {
    if (z > 5 || (z >= 4 && Math.abs(x) > 2)) return null;
    const mx = ((x % 9) + 9) % 9,
      mz = ((z % 9) + 9) % 9;
    if (mx === 4 && mz === 4 && hash(x, z, 4) < 0.8) return null;
    const deck =
        z >= 2 ||
        (Math.abs(x) <= 1 && z > -12) ||
        ((mx <= 1 || mz <= 1) && hash(Math.floor(x / 9), Math.floor(z / 9), mx <= 1 ? 1 : 2) < 0.62),
      on = (mx === 0 && mz === 5) || (mx === 5 && mz === 0);
    const under = !deck && mx % 4 === 2 && mz % 4 === 2; // there are lights in the water, too
    return { f: deck ? L.tile : null, wet: !deck, c: on ? L.lamp : L.tile, lamp: on ? 0.95 : 0, under };
  },
  wall: () => [L.tile, L.tile, L.tileline, L.tile],
  build(b, cx, cz, mine) {
    const h = b.hall;
    if (mine(0, 5)) {
      b.box(0, 0, 5.47, 1.76, 2.2, 0.05, L.steel);
      for (const s of [-1, 1]) b.pic(leaf(h, s), -s * 0.375, 0, 5.44, 0.75, 2.05, Math.PI);
      b.pic(
        plate(h, "−37,558", { w: 130, h: 44, size: 26, bg: "#140f1a", fg: "#ff8a5c", edge: "#4a3553" }),
        0,
        2.25,
        5.46,
        0.5,
        0.18,
        Math.PI,
        4,
      );
    }
    if (mine(2, 2)) {
      b.box(1.9, 0, 1.6, 0.05, 1.5, 0.05, L.steel);
      const rules = h.paint("rules", 170, 132, (g, w, H) => {
        g.fillStyle = "#1c6fa8";
        g.fillRect(0, 0, w, H);
        g.fillStyle = "#f6f1e2";
        g.fillRect(5, 5, w - 10, H - 10);
        g.fillStyle = "#1c6fa8";
        g.textAlign = "center";
        letter(g, ["NO LIFEGUARD", "ON DUTY"], w / 2, 28, w - 24, 19, "bold");
        letter(g, ["All states below", "this line are occupied.", "", "NO DIVING"], w / 2, 71, w - 24, 13);
      });
      b.pic(rules, 1.9, 1.0, 1.64, 0.78, 0.6, 0);
      b.pic(rules, 1.9, 1.0, 1.56, 0.78, 0.6, Math.PI);
    }
    for (let i = 0; i < CH; i++)
      for (let j = 0; j < CH; j++) {
        const x = cx * CH + i,
          z = cz * CH + j;
        if (hash(x, z, 21) > 0.996 && z < 0) {
          b.box(x, 0, z, 0.5, 0.4, 1.4, L.white, hash(x, z, 5) * 3);
        }
      }
  },
});

/* ------------------------------------------------------------------ zero */
export const outside = () => ({
  id: "0",
  H: 60,
  view: 2,
  base: 1,
  fog: [0.98, 0.96, 0.95],
  fogd: 0.0022,
  sky: [
    [0.9, 0.93, 0.97],
    [0.98, 0.95, 0.96],
    [1, 0.97, 0.94],
  ],
  sound: "none",
  pace: 2.2,
  cell: () => ({ f: L.white, c: null }),
  wall: () => null,
  build(b, cx, cz, mine) {
    if (mine(0, 2)) {
      const h = b.hall;
      b.box(0, 0, 3.4, 1.9, 2.5, 1.5, { all: L.steel }, 0, { solid: true });
      for (const s of [-1, 1]) b.pic(leaf(h, s), -s * 0.375, 0, 2.64, 0.75, 2.05, Math.PI);
      b.pic(
        plate(h, "0.000", { w: 130, h: 44, size: 28, bg: "#140f1a", fg: "#ff8a5c", edge: "#4a3553" }),
        0,
        2.2,
        2.64,
        0.46,
        0.18,
        Math.PI,
        4,
      );
    }
  },
});
