/* Somebody's missing. What happened in each place really did; only the visitor is made up. */
import { $, $$, crisp, square, el, app, state, save, noticed, number, still, links, close } from "./os.js";
import { play } from "./sound.js";
import { DEPTHS } from "./paint.js";
const W = 220,
  H = 96;

const stops = {
  start: {
    when: "TONIGHT",
    where: "FRONT OFFICE",
    text: [
      "Missing: <b>↑</b>. Charge −1, mass 1. No distinguishing marks. Last seen everywhere, faintly.",
      "The night clerk says they signed out at one and asked about the weather in Guntur, in August.",
    ],
    go: ["guntur", "london", "corpuscle"],
  },
  guntur: {
    when: "1868",
    where: "GUNTUR",
    text: [
      "It goes dark in the middle of the morning. An astronomer is watching the edge of the sun, where there’s a yellow line that doesn’t match anything on Earth.",
      "Nobody here has seen ↑, but there’s half a ticket in the grass. On the back it says: <i>ask the man with the calculating machine how far apart we are.</i>",
    ],
    go: ["zurich", "oslo", "manchester"],
  },
  london: {
    when: "1895",
    where: "LONDON",
    back: "start",
    text: ["A chemist has just found the same yellow line in a lump of rock.", "↑ left twenty-seven years ago."],
  },
  corpuscle: {
    when: "1897",
    where: "CAMBRIDGE",
    back: "start",
    text: ["They’ve only just discovered people like you. They’re calling you <i>corpuscles</i>.", "↑ isn’t here."],
  },
  oslo: {
    when: "1929",
    where: "OSLO",
    text: [
      "He’s been turning the handle for months. This time he put the distance between the two of you into the formula, and it came out right.",
      "↑ was here, and wanted to know what happens when the distance is nothing. He didn’t know. There’s a line in the margin in somebody else’s handwriting: <i>ask a mathematician, New York.</i>",
    ],
    go: ["rehovot", "gaussian", "newyork"],
  },
  zurich: {
    when: "1926",
    where: "ZÜRICH",
    back: "guntur",
    text: [
      "Somebody here has just written down the right equation.",
      "He can do one of you exactly. Nobody can do two.",
    ],
  },
  manchester: {
    when: "1934",
    where: "MANCHESTER",
    back: "guntur",
    text: [
      "A man has built a calculating machine out of Meccano. He uses it to figure out where everybody is, on average.",
      "On average, ↑ is in the same place as you.",
    ],
  },
  newyork: {
    when: "1955",
    where: "NEW YORK",
    text: [
      "A visiting mathematician is working out what happens at the exact place where two of you meet. It comes to a point. There was a word for it on the board, but somebody erased it.",
      "↑ stood in front of that for a long time, and then asked how to get to Seattle.",
    ],
    go: ["seattle"],
  },
  rehovot: {
    when: "1958",
    where: "REHOVOT",
    back: "oslo",
    text: ["A computer the size of a room got you lower than anybody ever had.", "↑ hasn’t been by."],
  },
  gaussian: {
    when: "1950",
    where: "CAMBRIDGE",
    back: "oslo",
    text: [
      "Somebody has decided to draw you with bell curves. They’re too soft in the middle, but they multiply nicely.",
      "↑ isn’t here.",
    ],
  },
  seattle: {
    when: "2013",
    where: "SEATTLE",
    text: [
      "It’s raining. A graduate student is teaching himself to do two electrons, out of a paperback. He has −2.86. He doesn’t look up.",
      "↑ read it over his shoulder and left a visitor’s badge by the mug. It has tonight’s date on it.",
    ],
    go: ["office"],
  },
  office: {
    when: "TONIGHT",
    where: "FRONT OFFICE",
    text: ["There’s nobody here but you. Fill out the warrant."],
    form: true,
  },
};
const name = (id) => {
  const s = stops[id],
    t = s.where[0] + s.where.slice(1).toLowerCase();
  return id === "office"
    ? "Front office, tonight"
    : id === "start"
      ? "Start again"
      : `${t.replace("york", "York")}, ${s.when}`;
};

/* ---- little pictures, drawn smoothly and then brought down to the building's 256 colors, dot by dot */
const BAYER = [
  0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54,
  22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29,
  53, 21,
];
const colors = DEPTHS[256].colors();
const nearest = new Map();
function settle(g) {
  const { width, height } = g.canvas;
  const image = g.getImageData(0, 0, width, height);
  const d = image.data;
  for (let i = 0; i < d.length; i += 4) {
    const x = (i / 4) % width;
    const y = Math.floor(i / 4 / width);
    const nudge = ((BAYER[(y % 8) * 8 + (x % 8)] + 0.5) / 64 - 0.5) * 20;
    const [r, gr, b] = [0, 1, 2].map((k) => Math.max(0, Math.min(63, Math.round((d[i + k] + nudge) / 4))));
    const key = r * 4096 + gr * 64 + b;
    let c = nearest.get(key);
    if (!c) {
      const far = (p) => 2 * (p[0] - r * 4) ** 2 + 4 * (p[1] - gr * 4) ** 2 + 3 * (p[2] - b * 4) ** 2;
      c = colors.reduce((a, p) => (far(p) < far(a) ? p : a));
      nearest.set(key, c);
    }
    d.set(c, i);
  }
  g.putImageData(image, 0, 0);
}
const tools = (g) => {
  const r = (c, x, y, w, h) => {
      g.fillStyle = c;
      g.fillRect(x, y, w, h);
    },
    poly = (c, ...p) => {
      g.fillStyle = c;
      g.beginPath();
      p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.fill();
    },
    disc = (c, x, y, R) => {
      g.fillStyle = c;
      g.beginPath();
      g.arc(x, y, R, 0, 7);
      g.fill();
    },
    fade = (stopsAt, y0 = 0, y1 = H, x0 = 0, x1 = 0) => {
      const f = g.createLinearGradient(x0, y0, x1, y1);
      stopsAt.forEach(([t, c]) => f.addColorStop(t, c));
      return f;
    },
    glow = (c, x, y, R) => {
      const f = g.createRadialGradient(x, y, 0, x, y, R);
      f.addColorStop(0, c);
      f.addColorStop(1, c.slice(0, 7) + "00");
      g.fillStyle = f;
      g.fillRect(x - R, y - R, 2 * R, 2 * R);
    },
    line = (c, w, ...p) => {
      g.strokeStyle = c;
      g.lineWidth = w;
      g.beginPath();
      p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.stroke();
    },
    plot = (c, w, f, a, b) => line(c, w, ...Array.from({ length: b - a + 1 }, (_, i) => [a + i, f(a + i)])),
    rnd = (i, k = 0) => {
      const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5;
      return v - Math.floor(v);
    };
  return { r, poly, disc, fade, glow, line, plot, rnd };
};
const art = {
  office(g, { r, poly, glow }) {
    poly("#6d5470", [0, 0], [220, 0], [220, 96], [0, 96]);
    poly("#8f8b93", [0, 0], [220, 0], [140, 34], [80, 34]);
    poly("#174a4e", [0, 96], [80, 60], [140, 60], [220, 96]);
    r("#c9a27e", 80, 34, 60, 26);
    poly("#4a3553", [0, 70], [80, 52], [80, 60], [0, 96]);
    poly("#4a3553", [220, 70], [140, 52], [140, 60], [220, 96]);
    for (const [a, b, c, d] of [
      [92, 6, 128, 14],
      [98, 20, 122, 25],
    ])
      poly("#fbfaee", [a - 6, b], [c + 6, b], [c, d], [a, d]);
    poly("#8a5f42", [26, 24], [46, 28], [46, 68], [26, 79]);
    poly("#8a5f42", [194, 24], [174, 28], [174, 68], [194, 79]);
    r("#1d1726", 101, 56, 18, 3);
    r("#1d1726", 101, 40, 3, 17);
    r("#775876", 103, 41, 14, 14);
    r("#1d1726", 109, 59, 3, 16);
    r("#1d1726", 101, 75, 19, 3);
    glow("#fff3d055", 110, 30, 40);
  },
  guntur(g, { r, poly, disc, fade, glow, line, rnd }) {
    r(
      fade([
        [0, "#120d2a"],
        [0.55, "#3a3066"],
        [0.78, "#ef8a5b"],
        [0.8, "#f6d6a0"],
      ]),
      0,
      0,
      W,
      H,
    );
    for (let i = 0; i < 40; i++) r("#fbfaee", rnd(i) * W, rnd(i, 1) * 44, 1, 1);
    glow("#fffbe8ee", 146, 30, 36);
    for (let k = 0; k < 9; k++) {
      const a = k * 0.7 + 0.2;
      line("#fff6dc88", 2, [146, 30], [146 + Math.cos(a) * (24 + rnd(k) * 12), 30 + Math.sin(a) * (24 + rnd(k) * 12)]);
    }
    disc("#07050f", 146, 30, 12);
    disc("#ecd27a", 137.5, 23.5, 1.7);
    r("#17101f", 0, 76, W, 20);
    const palm = (x, h) => {
      line("#17101f", 3, [x, 80], [x + 3, 80 - h * 0.5], [x + 1, 80 - h]);
      for (let k = 0; k < 7; k++) {
        const a = -2.9 + k * 0.45;
        line(
          "#17101f",
          2,
          [x + 1, 80 - h],
          [x + 1 + Math.cos(a) * 11, 80 - h + Math.sin(a) * 6],
          [x + 1 + Math.cos(a) * 19, 82 - h + Math.sin(a) * 2 + 6],
        );
      }
    };
    palm(20, 48);
    palm(38, 34);
    palm(206, 42);
    line("#2a1d38", 2, [88, 80], [96, 62], [104, 80]);
    line("#2a1d38", 2, [96, 62], [96, 80]);
    poly("#8a5f42", [84, 66], [87, 61], [116, 47], [118, 52]);
    r("#2a1d38", 71, 62, 8, 18);
    disc("#2a1d38", 75, 58, 4.4);
  },
  london(g, { r, poly, disc, fade, glow, line, rnd }) {
    r("#3a2a2c", 0, 0, W, H);
    r("#4a3632", 0, 0, W, 60);
    r("#0b0814", 14, 10, 192, 22);
    r(
      fade(
        [
          [0, "#7a2038"],
          [0.2, "#c8392f"],
          [0.36, "#ef8a3b"],
          [0.44, "#ecd27a"],
          [0.58, "#4d9a6b"],
          [0.76, "#1c6fa8"],
          [1, "#392c78"],
        ],
        0,
        0,
        16,
        204,
      ),
      16,
      12,
      188,
      18,
    );
    g.globalAlpha = 0.42;
    r("#0b0814", 16, 12, 188, 18);
    g.globalAlpha = 1;
    r("#fff2a0", 99, 10, 4, 22);
    glow("#ffe98a99", 101, 21, 26);
    r("#6b4630", 0, 74, W, 22);
    r("#8a5f42", 0, 74, W, 2);
    poly("#98cfc1", [50, 46], [58, 46], [58, 56], [72, 74], [36, 74], [50, 56]);
    poly("#5fa39b", [43, 66], [65, 66], [72, 74], [36, 74]);
    disc("#55505a", 54, 71, 3);
    disc("#55505a", 60, 72, 2.5);
    line("#a8a29c", 2, [54, 46], [54, 40], [92, 40], [92, 56]);
    r("#c5b9f0", 88, 56, 9, 18);
    r("#fbfaee", 90, 58, 2, 14);
    r("#1d1726", 150, 56, 26, 18);
    disc("#c79f3a", 163, 54, 7);
    line("#c79f3a", 3, [163, 54], [182, 44]);
  },
  corpuscle(g, { r, disc, fade, glow, line }) {
    r(
      fade([
        [0, "#1d1726"],
        [1, "#2a1d38"],
      ]),
      0,
      0,
      W,
      H,
    );
    r("#4a3632", 0, 74, W, 22);
    g.fillStyle = "#3f5f70";
    g.beginPath();
    g.ellipse(166, 42, 26, 24, 0, 0, 7);
    g.fill();
    r("#3f5f70", 48, 34, 110, 16);
    g.fillStyle = "#17242c";
    g.beginPath();
    g.ellipse(166, 42, 23, 21, 0, 0, 7);
    g.fill();
    r("#17242c", 50, 36, 110, 12);
    glow("#9dffc0dd", 186, 47, 20);
    line("#8fe0c0", 1.4, [58, 42], [112, 42], [186, 47]);
    r("#c79f3a", 56, 38, 3, 8);
    r("#c79f3a", 80, 37, 3, 3);
    r("#c79f3a", 80, 44, 3, 3);
    r("#a8a29c", 104, 37, 22, 2);
    r("#a8a29c", 104, 46, 22, 2);
    r("#6b4630", 60, 50, 5, 24);
    r("#6b4630", 140, 50, 5, 24);
    line("#d8637a", 1.5, [57, 46], [44, 66], [24, 74]);
    line("#5fa39b", 1.5, [115, 48], [112, 74]);
    r("#6b4630", 10, 58, 28, 16);
    disc("#c79f3a", 18, 57, 3);
    disc("#c79f3a", 30, 57, 3);
  },
  oslo(g, { r, poly, disc, fade, glow, line, rnd }) {
    r("#5a4a5c", 0, 0, W, H);
    r("#d9d2c0", 16, 6, 84, 62);
    r(
      fade(
        [
          [0, "#1b1a40"],
          [0.8, "#4a5a90"],
        ],
        8,
        66,
      ),
      19,
      9,
      78,
      56,
    );
    poly("#c8cfe6", [19, 50], [36, 40], [50, 48], [70, 36], [97, 50], [97, 65], [19, 65]);
    for (const [x, y, w] of [
      [24, 48, 13],
      [44, 50, 15],
      [66, 46, 12],
      [82, 50, 13],
    ]) {
      r("#5a2a38", x, y + 5, w, 16);
      poly("#f6f1f4", [x - 2, y + 6], [x + w / 2, y - 3], [x + w + 2, y + 6]);
      r("#ecd27a", x + 4, y + 9, 3, 3);
    }
    for (let i = 0; i < 46; i++) r("#fbfaee", 19 + rnd(i) * 77, 9 + rnd(i, 1) * 56, 1, 1);
    r("#d9d2c0", 57, 6, 3, 62);
    r("#d9d2c0", 16, 34, 84, 3);
    r("#6b4630", 0, 76, W, 20);
    r("#8a5f42", 0, 76, W, 2);
    glow("#ffe0a0cc", 184, 52, 44);
    poly("#1f585c", [172, 34], [196, 34], [203, 48], [165, 48]);
    r("#c79f3a", 183, 48, 3, 24);
    r("#c79f3a", 176, 72, 17, 4);
    r("#1d1726", 112, 54, 46, 22);
    poly("#33283f", [112, 54], [158, 54], [152, 46], [118, 46]);
    for (let i = 0; i < 6; i++)
      for (let j = 0; j < 3; j++) r(["#fbfaee", "#d8637a", "#98cfc1"][(i + j) % 3], 117 + i * 6, 58 + j * 5, 3, 3);
    r("#fbfaee", 120, 48, 28, 3);
    line("#a8a29c", 2.4, [158, 63], [165, 63], [165, 55]);
    disc("#c8392f", 165, 53, 2.6);
    poly("#fbfaee", [62, 74], [100, 74], [104, 80], [58, 80]);
  },
  zurich(g, { r, poly, disc, fade, rnd }) {
    r(
      fade([
        [0, "#6fa8d8"],
        [0.7, "#d6e6ee"],
      ]),
      0,
      0,
      W,
      H,
    );
    disc("#fff6dc", 176, 20, 9);
    poly(
      "#8fa3c4",
      [0, 62],
      [26, 34],
      [48, 50],
      [78, 14],
      [104, 44],
      [128, 24],
      [160, 54],
      [190, 36],
      [220, 58],
      [220, 80],
      [0, 80],
    );
    poly("#fbfaee", [78, 14], [92, 30], [84, 34], [77, 28], [70, 36], [62, 34]);
    poly("#fbfaee", [128, 24], [140, 36], [131, 38], [126, 34], [119, 38], [114, 37]);
    poly("#fbfaee", [26, 34], [34, 42], [24, 44], [17, 44]);
    poly("#3d6b5a", [0, 66], [60, 56], [130, 64], [220, 56], [220, 80], [0, 80]);
    r(
      fade(
        [
          [0, "#5f9fc0"],
          [1, "#2c5a9a"],
        ],
        72,
        96,
      ),
      0,
      72,
      W,
      24,
    );
    for (let i = 0; i < 22; i++) r("#d6e6ee", rnd(i) * W, 74 + rnd(i, 1) * 20, 7, 1);
    r("#1d1726", 150, 63, 3, 12);
    disc("#1d1726", 151.5, 60, 2.6);
    r("#1d1726", 149, 66, 6, 6);
  },
  manchester(g, { r, disc, fade, line, rnd }) {
    r("#3a2a35", 0, 0, W, H);
    for (let y = 0; y < 76; y += 6)
      for (let x = (y / 6) % 2 ? -6 : 0; x < W; x += 12)
        r(["#5a3338", "#643a3a", "#523036"][Math.floor(rnd(x, y) * 3)], x, y, 11, 5);
    r("#4a3632", 0, 78, W, 18);
    const bar = (c, x, y, n, up) => {
      for (let k = 0; k < n; k++) {
        r(c, x + (up ? 0 : k * 6), y + (up ? k * 6 : 0), 6, 6);
        r("#1d1726", x + 2 + (up ? 0 : k * 6), y + 2 + (up ? k * 6 : 0), 2, 2);
      }
    };
    bar("#c8392f", 20, 70, 30, 0);
    bar("#c8392f", 20, 26, 30, 0);
    bar("#2f7a50", 32, 32, 7, 1);
    bar("#2f7a50", 182, 32, 7, 1);
    bar("#2f7a50", 108, 32, 7, 1);
    const gear = (x, y, R) => {
      for (let k = 0; k < R * 1.5; k++) {
        const a = (k / (R * 1.5)) * 6.283;
        disc("#c79f3a", x + Math.cos(a) * R, y + Math.sin(a) * R, 1.8);
      }
      disc("#c79f3a", x, y, R - 0.5);
      disc("#8a5f1f", x, y, R * 0.55);
      disc("#1d1726", x, y, 2);
    };
    gear(62, 50, 15);
    gear(84, 41, 8);
    gear(148, 50, 16);
    gear(170, 60, 7);
    line("#d9d7e0", 1.6, [84, 41], [148, 50]);
    r("#fbfaee", 90, 58, 34, 10);
  },
  newyork(g, { r, fade, line, plot, rnd }) {
    r("#54434f", 0, 0, W, H);
    r("#d9d2c0", 8, 10, 48, 60);
    r(
      fade(
        [
          [0, "#1b1a40"],
          [1, "#8a4a78"],
        ],
        12,
        68,
      ),
      11,
      13,
      42,
      54,
    );
    for (let i = 0; i < 8; i++) {
      const h = 14 + rnd(i) * 30,
        x = 11 + i * 5.3;
      r("#120d2a", x, 67 - h, 5, h);
      for (let k = 0; k < 7; k++) if (rnd(i, k) > 0.45) r("#ecd27a", x + 1 + (k % 2) * 2, 69 - h + k * 4, 1, 1);
    }
    r("#d9d2c0", 31, 10, 2, 60);
    r("#8a5f42", 68, 6, 144, 72);
    r("#20403c", 71, 9, 138, 66);
    plot("#e4efe6", 2, (x) => 66 - 44 * Math.exp(-Math.abs(x - 130) / 21), 76, 192);
    line("#e4efe6", 1, [76, 67], [194, 67]);
    line("#e4efe6", 1, [130, 13], [130, 67]);
    g.globalAlpha = 0.5;
    for (let i = 0; i < 26; i++) r("#8fb0a6", 150 + rnd(i) * 38, 16 + rnd(i, 1) * 11, 12, 2);
    g.globalAlpha = 1;
    line("#e4efe6", 1.4, [152, 34], [137, 25]);
    r("#8a5f42", 71, 75, 138, 4);
    r("#fbfaee", 96, 73, 9, 2);
    r("#d8637a", 168, 72, 14, 4);
    r("#3a2a35", 0, 84, W, 12);
  },
  rehovot(g, { r, disc, fade, line, rnd }) {
    r("#8d8a92", 0, 0, W, H);
    r("#d9d2c0", 172, 8, 40, 46);
    r("#8fc4e0", 175, 11, 34, 40);
    r("#3d6b3a", 175, 38, 34, 13);
    disc("#3d6b3a", 188, 34, 10);
    for (const [x, y] of [
      [184, 30],
      [191, 36],
      [187, 38],
      [194, 30],
    ])
      disc("#ef8a3b", x, y, 2);
    r("#4a4650", 0, 80, W, 16);
    for (let k = 0; k < 4; k++) {
      const x = 8 + k * 40;
      r("#33283f", x, 10, 37, 72);
      r("#55505a", x + 1, 11, 35, 2);
      if (k === 3) {
        for (const y of [28, 54]) {
          disc("#d9d7e0", x + 18, y, 12);
          disc("#33283f", x + 18, y, 4);
          for (let q = 0; q < 3; q++) disc("#33283f", x + 18 + Math.cos(q * 2.1) * 8, y + Math.sin(q * 2.1) * 8, 2);
        }
      } else
        for (let i = 0; i < 7; i++)
          for (let j = 0; j < 12; j++)
            r(rnd(i + k * 9, j) > 0.6 ? "#ff9a5c" : "#5a3a48", x + 4 + i * 4.4, 17 + j * 5, 2, 2);
    }
  },
  gaussian(g, { r, poly, plot, fade }) {
    r(
      fade([
        [0, "#c9d3d8"],
        [1, "#e8dfd0"],
      ]),
      0,
      0,
      W,
      H,
    );
    for (const [x, h] of [
      [18, 62],
      [40, 44],
      [178, 50],
      [200, 68],
    ]) {
      r("#9aa0ae", x - 5, 96 - h, 10, h);
      poly("#9aa0ae", [x - 6, 96 - h], [x, 78 - h], [x + 6, 96 - h]);
    }
    r("#fbfaee", 52, 6, 116, 86);
    r("#1d1726", 52, 91, 116, 1);
    for (let x = 60; x < 168; x += 8) r("#dcd4c4", x, 6, 1, 85);
    for (let y = 12; y < 90; y += 8) r("#dcd4c4", 52, y, 116, 1);
    for (const [c, w, h] of [
      ["#5b4fb0", 34, 20],
      ["#1f7a7a", 17, 34],
      ["#d8637a", 7, 26],
    ])
      plot(c, 2, (x) => 86 - h * Math.exp(-(((x - 110) / w) ** 2)), 55, 165);
    plot("#1d1726", 1.6, (x) => 86 - 74 * Math.exp(-Math.abs(x - 110) / 17), 55, 165);
  },
  seattle(g, { r, poly, disc, fade, glow, line, rnd }) {
    r("#2a2436", 0, 0, W, H);
    r("#8a8290", 10, 4, 130, 58);
    r(
      fade(
        [
          [0, "#2c3350"],
          [1, "#59638a"],
        ],
        6,
        60,
      ),
      13,
      7,
      124,
      52,
    );
    poly("#454e74", [13, 46], [44, 30], [60, 18], [70, 16], [84, 28], [110, 40], [137, 46], [137, 59], [13, 59]);
    poly("#c4cae0", [60, 18], [70, 16], [78, 24], [71, 23], [66, 28], [60, 25], [54, 28]);
    for (let x = 12; x < 140; x += 7) {
      const h = 10 + rnd(x) * 14;
      poly("#16202c", [x - 4, 59], [x, 59 - h], [x + 4, 59]);
    }
    for (let i = 0; i < 44; i++) {
      const x = 14 + rnd(i) * 120,
        y = 7 + rnd(i, 1) * 44;
      line("#aab4d6", 0.8, [x, y], [x - 2, y + 7]);
    }
    r("#8a8290", 74, 4, 3, 58);
    r("#54392c", 0, 74, W, 22);
    r("#7a5440", 0, 74, W, 2);
    glow("#a6e2efaa", 176, 56, 44);
    r("#1d1726", 150, 38, 50, 34);
    r("#d6f0ee", 153, 41, 44, 28);
    g.fillStyle = "#1d1726";
    g.font = "bold 13px Arial";
    g.fillText("−2.86", 157, 60);
    r("#33283f", 144, 72, 62, 4);
    poly("#f6efdc", [66, 78], [92, 74], [118, 78], [118, 82], [92, 79], [66, 82]);
    line("#a8a29c", 1, [92, 74], [92, 79]);
    r("#d8637a", 128, 64, 10, 12);
    line("#d8637a", 2, [138, 67], [142, 67], [142, 72], [138, 72]);
    r("#fbfaee", 34, 76, 18, 12);
    r("#1f585c", 34, 76, 18, 4);
  },
};
art.start = art.office;
const shown = (c, id) => {
  const g = c.getContext("2d", { willReadFrequently: true });
  g.save();
  g.scale(c.width / W, c.height / H); // they're all laid out on a card 220 by 96
  g.clearRect(0, 0, W, H);
  (art[id] || art.office)(g, tools(g));
  g.restore();
  settle(g);
};

/* ---- the warrant */
const form = `<form class="warrant"><label class="pick-label">Charge <span class="pick"><select name="q"><option>?<option>−1<option>0<option>+1</select></span></label><label class="pick-label">Mass <span class="pick"><select name="m"><option>?<option>1<option>1836<option>0</select></span></label><label class="pick-label">Spin <span class="pick"><select name="s"><option>?<option>↑<option>↓</select></span></label><label class="pick-label">Marks <span class="pick"><select name="k"><option>?<option>none<option>a small scar<option>a hat</select></span></label><button class="btn" type="submit">Run it</button></form><p class="found" aria-live="polite"></p>`;
function check(f) {
  const v = (n) => f.elements[n].value;
  if ([..."qmsk"].some((n) => v(n) === "?")) return [0, "INCOMPLETE. All four are needed."];
  if (v("k") !== "none") return [0, "NO MATCH. Nobody here has any marks."];
  if (v("m") === "0") return [0, "NO MATCH. That’s the light. It’s kept in Room 137."];
  if (v("m") === "1836") return [0, v("q") === "+1" ? "NO MATCH. That one never goes out." : "NO MATCH."];
  if (v("q") === "0") return [0, "NO MATCH."];
  if (v("q") === "+1") return [0, "NO MATCH. That’s the same person, going the other way."];
  if (v("s") === "↓") return [0, "NOT MISSING. Stepped out."];
  return [
    1,
    `2 MATCHES. They’re identical.</p><p class="found">The nearest is walker ${number}, at this computer${state.spin === "↑" ? "" : ", currently ↓. The changing rooms are halfway down the hall, on the left"}.`,
  ];
}

app("missing", {
  title: "Missing persons",
  pic: "missing",
  w: 480,
  h: 580,
  cls: "doc trail",
  make: () => ({
    body: `<div class="case"><canvas width="${W}" height="${H}" aria-hidden="true"></canvas><p class="leds"><span></span><span></span></p><div class="tale" aria-live="polite"></div><div class="row"></div></div>`,
  }),
  ready(w) {
    noticed("a missing person");
    const c = $("canvas", w),
      [when, where] = $$(".leds span", w),
      tale = $(".tale", w),
      row = $(".row", w);
    let id = stops[state.trail] ? state.trail : "start",
      busy = false;
    const set = () => {
      const s = stops[id];
      when.textContent = s.when;
      where.textContent = s.where;
      shown(c, id);
      tale.innerHTML = s.text.map((t) => `<p>${t}</p>`).join("") + (s.form ? form : "");
      row.replaceChildren(
        ...(s.go || (s.back ? [s.back] : [])).map((t) =>
          el("button", {
            type: "button",
            className: "btn",
            textContent: s.back ? `Go back to ${name(t) === "Start again" ? "the front office" : name(t)}` : name(t),
            onclick: () => go(t),
          }),
        ),
      );
      square(...$$(".btn", w));
      $(".body", w).scrollTop = 0;
      if (s.form)
        $("form", tale).addEventListener("submit", (e) => {
          e.preventDefault();
          const [ok, t] = check(e.target);
          for (const p of $$(".found", tale).slice(1)) p.remove();
          $(".found", tale).outerHTML = `<p class="found">${t}</p>`;
          ok
            ? (play.hello(),
              noticed("the missing person"),
              (state.trail = "start"),
              save(),
              row.replaceChildren(
                el("button", {
                  type: "button",
                  className: "btn",
                  textContent: "Close the case",
                  onclick: () => close(w),
                }),
              ))
            : play.oops();
        });
      links(w);
    };
    const go = async (to) => {
      if (busy) return;
      busy = true;
      for (const b of $$("button", row)) b.disabled = true;
      play.rewind();
      const y0 = +stops[id].when || new Date().getFullYear(),
        y1 = +stops[to].when || new Date().getFullYear(),
        g = c.getContext("2d");
      where.textContent = "…";
      if (!still)
        for (let k = 0; k < 15 && w.isConnected; k++) {
          when.textContent = Math.round(y0 + ((y1 - y0) * (k + 1)) / 15);
          g.drawImage(c, k & 1 ? -9 : 9, 0);
          for (let q = 0; q < 9; q++) {
            g.fillStyle = ["#fbfaee", "#d8637a", "#98cfc1", "#ecd27a", "#5b4fb0"][(q + k) % 5];
            g.fillRect((q * 83 + k * 31) % c.width, (q * 37 + k * 17) % c.height, 70, 1);
          }
          await new Promise((n) => setTimeout(n, 62));
        }
      id = state.trail = to;
      save();
      busy = false;
      if (w.isConnected) set();
    };
    set();
    crisp(c, H / W, () => shown(c, id));
  },
});
