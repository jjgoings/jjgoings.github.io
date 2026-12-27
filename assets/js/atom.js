/* The night shift: phaseless auxiliary-field quantum Monte Carlo on the helium atom next door (helium.js).
 *
 * Two electrons repel each other, which makes the problem hard. Trade the repulsion for random fields and they don't have
 * to know about each other any more: each walker is one orbital, wandering, with both electrons in it. The Hartree-Fock
 * orbital is the guide. It tells the walkers which way to go, and lets go of any whose phase turns too far from its own.
 * Zhang and Krakauer, Phys. Rev. Lett. 90, 136401 (2003). */
import { helium } from "./helium.js";

/** Random numbers that can be had again (xorshift), and pairs of them from a bell curve. */
function dice(seed) {
  let s = seed >>> 0 || 1;
  const flat = () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
  let spare = null;
  const normal = () => {
    if (spare !== null) {
      const x = spare;
      spare = null;
      return x;
    }
    const r = Math.sqrt(-2 * Math.log(1 - flat()));
    const a = 2 * Math.PI * flat();
    spare = r * Math.sin(a);
    return r * Math.cos(a);
  };
  return { flat, normal };
}

/** The error of an average whose samples remember each other: pair them up until they've forgotten, and take the worst.
    Flyvbjerg and Petersen, J. Chem. Phys. 91, 461 (1989). */
export function uncertainty(x) {
  let worst = NaN;
  while (x.length >= 12) {
    const mean = x.reduce((a, b) => a + b) / x.length;
    const spread = x.reduce((a, b) => a + (b - mean) ** 2, 0) / (x.length - 1);
    worst = Math.max(worst || 0, Math.sqrt(spread / x.length));
    x = Array.from({ length: x.length >> 1 }, (_, i) => (x[2 * i] + x[2 * i + 1]) / 2);
  }
  return worst;
}

export function shift({ walkers = 48, dt = 0.01, seed = 1 } = {}) {
  const { n, h, squares, averaged } = helium();
  const { flat, normal } = dice(seed);
  const fields = squares.length;
  const root = Math.sqrt(dt);

  // most of every square is zero, so keep only what isn't: field k is entries [first[k], first[k + 1])
  const first = new Uint32Array(fields + 1);
  const entries = squares.flatMap((L, k) => {
    const list = [];
    L.forEach((v, at) => Math.abs(v) > 1e-9 && list.push([at, v]));
    first[k + 1] = first[k] + list.length;
    return list;
  });
  const where = Uint16Array.from(entries, (e) => e[0]);
  const value = Float64Array.from(entries, (e) => e[1]);

  // the guide's own density gives each field an average; take it out, and the walkers have less to be random about
  const usual = Float64Array.from(squares, (L) => 2 * L[0]);
  const constant = -0.5 * usual.reduce((s, v) => s + v * v, 0);
  const still = Float64Array.from(h); // everything that isn't random
  squares.forEach((L, k) => {
    for (let p = 0; p < n; p++)
      for (let q = 0; q < n; q++) {
        still[p * n + q] += usual[k] * L[p * n + q];
        for (let r = 0; r < n; r++) still[p * n + q] -= 0.5 * L[p * n + r] * L[r * n + q];
      }
  });
  const half = Float64Array.from(h, (_, p) => +(p % (n + 1) === 0)); // exp(-dt/2 · still)
  for (let k = 1, term = half; k < 24; k++) {
    const next = new Float64Array(n * n);
    for (let p = 0; p < n; p++)
      for (let r = 0; r < n; r++)
        for (let q = 0; q < n; q++) next[p * n + q] -= (dt / 2 / k) * term[p * n + r] * still[r * n + q];
    term = next;
    next.forEach((v, i) => (half[i] += v));
  }

  // the walkers: complex orbitals, starting out as the guide, so the overlap with the guide is the first number in each
  const [re, im] = [new Float64Array(walkers * n), new Float64Array(walkers * n)];
  const weight = new Float64Array(walkers).fill(1);
  for (let w = 0; w < walkers; w++) re[w * n] = 1;

  const [gr, gi] = [new Float64Array(fields), new Float64Array(fields)];
  const [Ar, Ai] = [new Float64Array(n * n), new Float64Array(n * n)];
  const [a, b, c, d] = Array.from({ length: 4 }, () => new Float64Array(n));

  /** What each field looks like to the guide and walker `o` between them. */
  function look(o) {
    const [x, y] = [re[o], im[o]];
    const m = x * x + y * y;
    for (let k = 0; k < fields; k++) {
      let r = 0;
      let i = 0;
      for (let e = first[k]; e < first[k + 1] && where[e] < n; e++) {
        r += value[e] * re[o + where[e]];
        i += value[e] * im[o + where[e]];
      }
      gr[k] = (r * x + i * y) / m;
      gi[k] = (i * x - r * y) / m;
    }
  }
  /** The energy between the guide and walker `o`, after a look. */
  function local(o) {
    const [x, y] = [re[o], im[o]];
    let [r, i] = [0, 0];
    for (let q = 0; q < n; q++) {
      r += h[q] * re[o + q];
      i += h[q] * im[o + q];
    }
    let energy = (2 * (r * x + i * y)) / (x * x + y * y);
    for (let k = 0; k < fields; k++) energy += gr[k] * gr[k] - gi[k] * gi[k];
    return energy;
  }
  function drift(o) {
    a.fill(0);
    b.fill(0);
    for (let p = 0; p < n; p++)
      for (let q = 0; q < n; q++) {
        a[p] += half[p * n + q] * re[o + q];
        b[p] += half[p * n + q] * im[o + q];
      }
    re.set(a, o);
    im.set(b, o);
  }
  /** Multiply walker `o` by the exponential of A = Ar + i·Ai, as a series. */
  function kick(o) {
    a.set(re.subarray(o, o + n));
    b.set(im.subarray(o, o + n));
    for (let k = 1; k < 8; k++) {
      for (let p = 0; p < n; p++) {
        let [r, i] = [0, 0];
        for (let q = 0, at = p * n; q < n; q++, at++) {
          r += Ar[at] * a[q] - Ai[at] * b[q];
          i += Ar[at] * b[q] + Ai[at] * a[q];
        }
        c[p] = r / k;
        d[p] = i / k;
      }
      a.set(c);
      b.set(d);
      for (let p = 0; p < n; p++) {
        re[o + p] += c[p];
        im[o + p] += d[p];
      }
    }
  }

  let expected = averaged;
  let steps = 0;
  let gone = 0;
  let block = [0, 0];
  const total = [0, 0];
  const blocks = [];

  function move(w) {
    const o = w * n;
    look(o);
    const [x0, y0] = [re[o], im[o]];
    Ar.fill(0);
    Ai.fill(0);
    let [size, turn] = [0, 0]; // the log of what this does to the weight
    for (let k = 0; k < fields; k++) {
      const x = normal();
      const fr = root * 2 * gi[k]; // the way the guide would lean
      const fi = root * (usual[k] - 2 * gr[k]);
      const zr = x - fr;
      const zi = -fi;
      size += x * fr - 0.5 * (fr * fr - fi * fi) + root * zi * usual[k];
      turn += x * fi - fr * fi - root * zr * usual[k];
      for (let e = first[k]; e < first[k + 1]; e++) {
        Ar[where[e]] -= root * zi * value[e];
        Ai[where[e]] += root * zr * value[e];
      }
    }
    drift(o);
    kick(o);
    drift(o);
    const m = x0 * x0 + y0 * y0;
    const qr = (re[o] * x0 + im[o] * y0) / m;
    const qi = (im[o] * x0 - re[o] * y0) / m;
    const [or, oi] = [qr * qr - qi * qi, 2 * qr * qi]; // two electrons, so the overlap goes as the square
    weight[w] *= Math.exp(size - dt * (constant - expected)) * Math.hypot(or, oi);
    weight[w] *= Math.max(0, Math.cos(turn + Math.atan2(oi, or))); // a quarter turn or more, and that's it
    let norm = 0;
    for (let p = o; p < o + n; p++) norm += re[p] ** 2 + im[p] ** 2;
    norm = 1 / Math.sqrt(norm);
    for (let p = o; p < o + n; p++) {
      re[p] *= norm;
      im[p] *= norm;
    }
  }

  /** Same number of walkers, but the ones that matter are copied and the ones that don't are let go. */
  function comb() {
    const gap = weight.reduce((s, v) => s + v) / walkers;
    const [r0, i0] = [re.slice(), im.slice()];
    let at = gap * flat();
    let run = 0;
    let from = 0;
    let kept = 0;
    for (let w = 0, last = -1; w < walkers; w++, at += gap) {
      while (run + weight[from] < at && from < walkers - 1) run += weight[from++];
      if (from !== last) kept++;
      last = from;
      re.set(r0.subarray(from * n, from * n + n), w * n);
      im.set(i0.subarray(from * n, from * n + n), w * n);
    }
    gone += walkers - kept;
    weight.fill(1);
  }

  function step() {
    for (let w = 0; w < walkers; w++) if (weight[w] > 0) move(w);
    if (++steps % 5 === 0)
      for (let w = 0; w < walkers; w++) {
        if (!(weight[w] > 0)) continue;
        look(w * n);
        block[0] += weight[w] * local(w * n);
        block[1] += weight[w];
      }
    if (steps % 10 === 0) comb();
    if (steps % 100 === 0) {
      // the first few blocks still remember where everyone started
      if (steps > 400) {
        blocks.push(block[0] / block[1]);
        total[0] += block[0];
        total[1] += block[1];
        expected = total[0] / total[1];
      }
      block = [0, 0];
    }
  }

  return {
    step,
    get steps() {
      return steps;
    },
    get blocks() {
      return blocks.length;
    },
    get letGo() {
      return gone;
    },
    get energy() {
      // with only a few blocks to go on, it would sound surer than it is
      return blocks.length
        ? { mean: total[0] / total[1], error: blocks.length < 24 ? NaN : uncertainty(blocks) }
        : null;
    },
  };
}
