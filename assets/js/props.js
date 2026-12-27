/* Things painted by hand for the rooms: what's on the fridge, the cereal, the bulletin board, the window, the cake, the boxes. */
import { layer as L, hash } from "./hall.js";
import { plate } from "./floors.js";
import { notices, outside, up } from "./season.js";
import { fit, letter } from "./letters.js";
import * as W from "./words.js";

const HAND = "Hand, 'Bradley Hand', 'Segoe Print', cursive";
export const hour = () => new Date().getHours() + new Date().getMinutes() / 60;

/** What's outside: how dark it is, and how much of it comes in through a window. */
const outdoors = () => {
  const t = hour();
  const dark = t < 6.5 || t > 18.5 ? 1 : t > 16.5 ? (t - 16.5) / 2 : t < 8 ? (8 - t) / 1.5 : 0;
  const mix = (a, b) => a.map((v, i) => v + (b[i] - v) * dark);
  return { dark, light: mix([11, 13, 14], [0.7, 0.75, 1.5]) };
};

export const site = {
  outdoors,
  papers: [],
  posts: [], // the archive, box by box
  desk(g) {
    const p = (c, x, y, w, h) => {
      g.fillStyle = c;
      g.fillRect(x, y, w, h);
    };
    p("#a17d97", 0, 0, 160, 120);
    p("#ccc6b6", 0, 0, 160, 34);
    p("#1f585c", 0, 74, 160, 46);
    g.fillStyle = "#c7a1b2";
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(66, 40);
    g.lineTo(66, 58);
    g.lineTo(0, 100);
    g.fill();
    g.beginPath();
    g.moveTo(160, 0);
    g.lineTo(94, 40);
    g.lineTo(94, 58);
    g.lineTo(160, 100);
    g.fill();
    p("#fbbf9d", 66, 40, 28, 18);
    p("#d8637a", 84, 33, 6, 7);
    p("#cdc6b4", 14, 60, 132, 46);
    p("#1f585c", 16, 62, 128, 8);
    p("#775876", 21, 75, 18, 24);
    for (let k = 0; k < 3; k++) p("#1d1726", 46, 77 + k * 6, 80 - k * 18, 2);
    p("#cdc6b4", 0, 110, 160, 10);
    p("#1d1726", 3, 112, 24, 6);
  },
  fridge: (h) =>
    h.paint("fridge", 110, 134, (g) => {
      g.fillStyle = "#e4dfcf";
      g.fillRect(0, 0, 110, 134);
      g.fillStyle = "#f3d9b4";
      g.fillRect(8, 10, 66, 76);
      g.fillStyle = "#d8637a";
      g.fillRect(36, 5, 9, 9);
      g.fillStyle = "#3a2a40";
      letter(g, "↑,", 14, 30, 54, 17, "bold");
      letter(g, ["There's cake.", "I had my half."], 14, 46, 54, 11, "", HAND);
      letter(g, "↓", 40, 80, 18, 17, "bold");
      g.fillStyle = "#98cfc1";
      g.fillRect(62, 70, 42, 50);
      g.fillStyle = "#5b4fb0";
      g.fillRect(78, 66, 8, 8);
      g.fillStyle = "#1d1726";
      letter(g, ["milk", "(yours)", "milk", "(mine)"], 67, 84, 34, 9, "", HAND);
    }),
  last: (h) =>
    h.paint("last", 110, 130, (g) => {
      g.fillStyle = "#e4dfcf";
      g.fillRect(0, 0, 110, 130);
      g.fillStyle = "#fbfaee";
      g.fillRect(12, 12, 86, 110);
      g.fillStyle = "#d8637a";
      g.fillRect(50, 6, 10, 10);
      g.fillStyle = "#3a2a40";
      letter(g, "↑,", 20, 36, 70, 20, "bold");
      g.fillStyle = "#775876";
      for (let y = 48; y < 106; y += 8) g.fillRect(20, y, 50 + hash(y, 2) * 20, 2);
    }),
  cereal: (h) =>
    h.paint("cereal", 110, 154, (g) => {
      g.fillStyle = "#1c6fa8";
      g.fillRect(0, 0, 110, 154);
      g.fillStyle = "#ecd27a";
      g.fillRect(0, 0, 110, 44);
      g.fillStyle = "#c8392f";
      g.textAlign = "center";
      letter(g, "SLATER-TYPE", 55, 18, 98, 17, "900");
      letter(g, "O's", 55, 40, 98, 23, "900");
      g.strokeStyle = "#dcb48c";
      g.lineWidth = 4;
      for (let k = 0; k < 13; k++) {
        g.beginPath();
        g.ellipse(18 + ((k * 37) % 78), 64 + ((k * 23) % 48), 6.5, 5, k, 0, 7);
        g.stroke();
      }
      g.fillStyle = "#fbfaee";
      g.fillRect(0, 122, 110, 32);
      g.fillStyle = "#1d1726";
      letter(g, ["Part of this", "complete basis"], 55, 135, 98, 11, "bold");
    }),
  cork: (h) =>
    h.paint(`cork ${new Date().getDate()} ${up()}`, 320, 200, (g) => {
      g.fillStyle = "#7a583a";
      g.fillRect(0, 0, 320, 200);
      for (let k = 0; k < 2600; k++) {
        g.fillStyle = ["#b98a5c", "#c79c6c", "#a87a4e"][k % 3];
        g.fillRect(6 + hash(k, 1) * 304, 6 + hash(k, 2) * 184, 6, 4);
      }
      const slip = (x, y, w, H, bg, words, a) => {
        g.save();
        g.translate(x + w / 2, y + H / 2);
        g.rotate(a);
        g.fillStyle = "#00000030";
        g.fillRect(-w / 2 + 2, -H / 2 + 3, w, H);
        g.fillStyle = bg;
        g.fillRect(-w / 2, -H / 2, w, H);
        g.fillStyle = "#c8392f";
        g.fillRect(-3, -H / 2 + 2, 6, 6);
        g.fillStyle = "#1d1726";
        g.textAlign = "center";
        words(-H / 2 + 14);
        g.restore();
      };
      slip(
        18,
        16,
        86,
        112,
        "#fbfaee",
        (top) => {
          letter(g, "MISSING", 0, top + 10, 76, 11);
          letter(g, "↑", 0, top + 51, 76, 42, "bold");
          letter(g, ["Last seen", "everywhere,", "faintly."], 0, top + 66, 76, 10);
        },
        -0.03,
      );
      const n = notices().map((t) => t.replace("<br>", " "));
      n.slice(0, 5).forEach((t, i) => {
        const w = [90, 84, 92, 80, 88][i],
          H = [78, 82, 84, 76, 54][i];
        const paper = ["#f3d9b4", "#d5f0e4", "#fbfaee", "#f9a6dc", "#ecd27a"][i];
        slip(
          [118, 218, 122, 224, 22][i],
          [14, 20, 104, 112, 138][i],
          w,
          H,
          paper,
          (top) => {
            const { lines, size } = fit(g, t, w - 10, H - 18, 9, { least: 6 });
            letter(g, lines, 0, top + size, w - 10, size);
          },
          (hash(i, 4) - 0.5) * 0.12,
        );
      });
    }),
  /** `wide` is how much wider than it's painted it'll be hung, or the moon wouldn't be round. */
  window: (h, wide = 1) =>
    h.paint(`window ${Math.floor(hour())} ${outside()} ${wide}`, 180, 126, (g) => {
      const winter = outside() === "winter";
      const { dark } = outdoors(),
        lerp = (a, b, k) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * k)).join()})`;
      // by day these are darker than they'll look, since the whole window shines
      const [high, low] = winter
        ? [
            [88, 103, 130],
            [144, 154, 170],
          ]
        : [
            [80, 126, 173],
            [151, 173, 188],
          ];
      for (let y = 0; y < 126; y++) {
        const k = y / 126;
        const day = high.map((v, i) => v + (low[i] - v) * k);
        g.fillStyle = lerp(day, [18 + 40 * k, 16 + 22 * k, 44 + 50 * k], dark);
        g.fillRect(0, y, 180, 1);
      }
      if (dark > 0.5)
        for (let k = 0; k < 46; k++) {
          g.fillStyle = "#e6e1d0";
          g.fillRect(hash(k, 1) * 180, hash(k, 2) * 80, 1, 1);
        }
      const m = W.moon(),
        a = Math.cos(m * 2 * Math.PI);
      if (dark > 0.2) {
        g.fillStyle = "#3b3546";
        g.beginPath();
        g.ellipse(136, 30, 13 / wide, 13, 0, 0, 7);
        g.fill();
        g.fillStyle = "#fbfaee";
        for (let y = -13; y <= 13; y++) {
          const w = Math.sqrt(169 - y * y),
            x0 = m < 0.5 ? a * w : -w,
            x1 = m < 0.5 ? w : -a * w;
          g.fillRect(136 + x0 / wide, 30 + y, Math.max(0, x1 - x0) / wide, 1);
        }
      } // a mountain he'd know
      const M = (c, pts) => {
        g.fillStyle = c;
        g.beginPath();
        g.moveTo(-5, 126);
        pts.forEach(([x, y]) => g.lineTo(x, y));
        g.lineTo(185, 126);
        g.fill();
      };
      M(lerp([205, 208, 214], [84, 78, 112], dark), [
        [-5, 98],
        [18, 88],
        [40, 70],
        [56, 52],
        [66, 45],
        [74, 43],
        [84, 47],
        [92, 49],
        [104, 62],
        [128, 80],
        [150, 92],
        [185, 100],
      ]);
      M(lerp([81, 100, 126], [52, 48, 78], dark), [
        [-5, 104],
        [30, 92],
        [44, 84],
        [52, 88],
        [62, 74],
        [70, 82],
        [80, 72],
        [90, 84],
        [102, 80],
        [120, 92],
        [150, 98],
        [185, 104],
      ]);
      const tree = lerp([31, 57, 45], [16, 18, 26], dark);
      const snow = lerp([198, 203, 210], [112, 112, 150], dark);
      for (let x = -4; x < 184; x += 7) {
        const H = 16 + hash(x, 9) * 22;
        g.fillStyle = tree;
        g.beginPath();
        g.moveTo(x - 6, 126);
        g.lineTo(x, 126 - H);
        g.lineTo(x + 6, 126);
        g.fill();
        g.fillRect(x - 5, 116, 12, 12);
        if (!winter) continue;
        g.fillStyle = snow;
        g.beginPath();
        g.moveTo(x - 3, 126 - H * 0.55);
        g.lineTo(x, 126 - H);
        g.lineTo(x + 2, 126 - H * 0.66);
        g.lineTo(x, 126 - H * 0.6);
        g.fill();
      }
      if (winter) {
        g.fillStyle = snow;
        g.fillRect(5, 117, 170, 5);
        for (let k = 0; k < 70; k++) g.fillRect(6 + hash(k, 3) * 168, 6 + hash(k, 4) * 112, 1.4, 1.4);
      }
      g.fillStyle = "#e6e1d0";
      g.fillRect(0, 0, 180, 5);
      g.fillRect(0, 121, 180, 5);
      g.fillRect(0, 0, 5, 126);
      g.fillRect(175, 0, 5, 126);
      g.fillRect(87, 0, 5, 126);
      g.fillRect(0, 60, 180, 4);
    }),
  cake(b) {
    const c = W.cake(),
      h = b.hall;
    b.box(0.02, 0.75, 0.3, 0.66, 0.02, 0.5, L.white);
    b.box(-0.09, 0.77, 0.3, 0.26, 0.13, 0.4, { all: L.white, side: L.jamb });
    b.box(-0.09, 0.9, 0.3, 0.27, 0.025, 0.41, L.balloonskin);
    if (!c.ago) {
      b.box(-0.09, 0.925, 0.3, 0.018, 0.08, 0.018, L.white);
      b.box(-0.09, 1.005, 0.3, 0.016, 0.03, 0.016, L.glow);
    }
    b.pic(
      plate(h, "HAPPY BIRTHDAY\n" + c.name.toUpperCase(), {
        w: 190,
        h: 60,
        size: 18,
        bg: "#fde3c0",
        fg: "#9c3b5e",
        edge: "#d8637a",
      }),
      0.02,
      0.77,
      0.56,
      0.5,
      0.15,
      0,
    );
  },
  boxes(b, mine) {
    site.posts.forEach((p, i) => {
      const [x, y, z, s] = shelf(i);
      if (!mine(Math.round(x), Math.round(z))) return;
      b.pic(
        b.hall.paint("post" + i, 128, 56, (g) => {
          g.fillStyle = "#f6f1e2";
          g.fillRect(0, 0, 128, 56);
          g.fillStyle = "#9c3b5e";
          g.fillRect(0, 0, 128, 15);
          g.fillStyle = "#fbfaee";
          letter(g, String(p.year), 5, 12, 118, 12, "bold");
          g.fillStyle = "#1d1726";
          const { lines, size } = fit(g, p.title, 118, 37, 11, { least: 9, lead: 1.1 });
          const title = lines.slice(0, 3);
          if (lines.length > 3) title[2] += "…";
          letter(g, title, 5, 15 + size, 118, size, "", undefined, 1.1);
        }),
        x - s * 0.372,
        y + 0.06,
        z,
        0.4,
        0.19,
        s > 0 ? -Math.PI / 2 : Math.PI / 2,
      );
      b.box(x, y, z, 0.735, 0.34, 0.45, L.card);
    });
  },
};
/** Where a box of old notes goes: x, height, z, and which side of the aisle. */
export const shelf = (i) => {
  const s = i & 1 ? 1 : -1,
    n = i >> 1,
    row = Math.floor(n / 8),
    k = n % 8;
  return [s * 4 * (row + 1), 0.16 + 0.56 * (1 + (k & 1)), -1 - (k >> 1) + (k & 1 ? 0.24 : -0.24), s];
};
