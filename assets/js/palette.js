/* Two hundred and fifty-six colors, chosen by looking at the room. Every floor has its own, the way games used to. */
export const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));

/** Oklab: a space where distances are closer to what eyes see. */
export function lab([r, g, b]) {
  const f = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const [R, G, B] = [f(r), f(g), f(b)];
  const l = Math.cbrt(0.4122 * R + 0.5363 * G + 0.0815 * B);
  const m = Math.cbrt(0.2119 * R + 0.6807 * G + 0.1074 * B);
  const s = Math.cbrt(0.0883 * R + 0.2817 * G + 0.63 * B);
  return [
    0.2105 * l + 0.7936 * m - 0.0041 * s,
    1.978 * l - 2.4286 * m + 0.4506 * s,
    0.0259 * l + 0.7828 * m - 0.8087 * s,
  ];
}
const HUE = 4; // a dot of the wrong color shows more than one of the wrong brightness
/** Which of these (as one long list: L, a, b, L, a, b…) is closest. This runs millions of times, so it's plain. */
function nearest(seen, L, a, b) {
  let [k, best] = [0, Infinity];
  for (let j = 0; j < seen.length; j += 3) {
    const [x, y, z] = [seen[j] - L, seen[j + 1] - a, seen[j + 2] - b];
    const d = x * x + HUE * (y * y + z * z);
    if (d < best) [best, k] = [d, j];
  }
  return k / 3;
}

/** A cube of every color (32 to a side), each holding the nearest one that's allowed. */
export const SIDE = 32;
export function cube(allowed) {
  const out = new Uint8Array(SIDE ** 3 * 4);
  const seen = allowed && Float32Array.from(allowed.flatMap(lab));
  for (let b = 0, i = 0; b < SIDE; b++)
    for (let g = 0; g < SIDE; g++)
      for (let r = 0; r < SIDE; r++, i += 4) {
        const c = [r, g, b].map((v) => (v * 255) / (SIDE - 1));
        out.set(seen ? allowed[nearest(seen, ...lab(c))] : c, i);
        out[i + 3] = 255;
      }
  return out;
}

/** The best `n` colors for a lot of samples: median cut, and then each moves to the middle of what it stands for. */
export function choose(samples, n) {
  const points = samples.map((c) => ({ c, at: lab(c) }));
  const mean = (l, of) => [0, 1, 2].map((k) => l.reduce((s, p) => s + p[of][k], 0) / l.length);
  const box = (l) => {
    const middle = mean(l, "at");
    const spread = [0, 1, 2].map((k) => l.reduce((s, p) => s + (p.at[k] - middle[k]) ** 2, 0) * (k ? HUE : 1));
    const axis = spread.indexOf(Math.max(...spread));
    return { l, axis, spread: spread[axis] ** 0.6 };
  };
  const boxes = [box(points)];
  while (boxes.length < n) {
    const b = boxes.reduce((a, c) => (c.l.length > 1 && c.spread > a.spread ? c : a));
    if (b.l.length < 2) break;
    b.l.sort((p, q) => p.at[b.axis] - q.at[b.axis]);
    const half = b.l.length >> 1;
    boxes.splice(boxes.indexOf(b), 1, box(b.l.slice(0, half)), box(b.l.slice(half)));
  }
  const middles = Float32Array.from(boxes.flatMap((b) => mean(b.l, "at")));
  const groups = boxes.map(() => []);
  for (const p of points) groups[nearest(middles, ...p.at)].push(p);
  return groups.map((l, k) => (l.length ? mean(l, "c") : mean(boxes[k].l, "c")));
}

/** Light on film: what comes out of the camera for this much light. (The same sum is in shaders.js.) */
export const film = (v) => 255 * Math.min(1, (v * (1 + v * 0.12)) / (v * 0.86 + 0.62)) ** (1 / 2.2);

/** Things that turn up on every floor: ink, paper, signs, numbers that glow, a balloon, a plant. */
export const ALWAYS =
  "#0b0810 #1b1524 #2a2230 #4a3a52 #6e5f72 #978b96 #bdb3b4 #ddd5cb #f0eadb #fbf8ee #ffffff #7a1f1c #c8392f #ef6b45 #ff8a5c #8c3a52 #b84e6a #e0607c #f08aa0 #fbc0c8 #1f4a37 #2f6b52 #4b8f68 #7fb58a #1f585c #3f8f8c #8fd0c4 #0c3b66 #2f7fb5 #7cc4e2 #392c78 #6a5cc0 #8a6a1e #c79f3a #ecd27a #6b4630"
    .split(" ")
    .map(hex);
