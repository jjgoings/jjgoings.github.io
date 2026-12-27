/* A helium atom, from the basis set up. Nothing is stored: the first time something needs a number, it's calculated here,
 * which takes a few milliseconds. The elevator gets its floors from this, and the night shift gets its Hamiltonian.
 *
 *   integrals         McMurchie-Davidson, as in /2017/04/28/integrals/ but shorter, because with only one atom every
 *                     distance is zero
 *   Hartree-Fock      Roothaan's equations, round and round until they settle, as in
 *                     /2013/04/24/hartree-fock-self-consistent-field-procedure/
 *   change of basis   one index at a time, as in /2013/05/14/efficient-two-electron-integral-transformations-[...]/
 *   the exact answer  Davidson's method, as in /2013/08/23/davidsons-method/
 *
 * Same numbers as PySCF, to eight decimals: see tests/helium.test.mjs. */
const Z = 2;

/* cc-pVTZ for helium: Woon and Dunning, J. Chem. Phys. 100, 2975 (1994). Exponent, coefficient. */
const BASIS = [
  ["s", [[234, 0.002587], [35.16, 0.019533], [7.989, 0.090998], [2.212, 0.27205]]], // prettier-ignore
  ["s", [[0.6669, 1]]],
  ["s", [[0.2089, 1]]],
  ["p", [[3.044, 1]]],
  ["p", [[0.758, 1]]],
  ["d", [[1.965, 1]]],
];
/* Every way each shape can point, as a sum of c·xⁱyʲzᵏ. */
const SHAPES = {
  s: [[[1, 0, 0, 0]]],
  p: [[[1, 1, 0, 0]], [[1, 0, 1, 0]], [[1, 0, 0, 1]]], // prettier-ignore
  d: [
    [[1, 1, 1, 0]],
    [[1, 0, 1, 1]],
    [[1, 1, 0, 1]],
    [[1, 2, 0, 0], [-1, 0, 2, 0]],
    [[2, 0, 0, 2], [-1, 2, 0, 0], [-1, 0, 2, 0]],
  ], // prettier-ignore
};

/** xⁱ exp(-px²) written in Hermite Gaussians: how much of the t-th there is. */
const E = (i, t, p) =>
  t < 0 || t > i ? 0 : i ? E(i - 1, t - 1, p) / (2 * p) + (t + 1) * E(i - 1, t + 1, p) : 1; // prettier-ignore
/** The Coulomb integral of one Hermite Gaussian with another at the same place. Boys' function is 1/(2n+1) there. */
const R = (t, u, v, p, n = 0) => {
  if (t > 1) return (t - 1) * R(t - 2, u, v, p, n + 1);
  if (u > 1) return (u - 1) * R(t, u - 2, v, p, n + 1);
  if (v > 1) return (v - 1) * R(t, u, v - 2, p, n + 1);
  return t || u || v ? 0 : (-2 * p) ** n / (2 * n + 1);
};

/** The product of two functions, as a list of Hermite Gaussians: [exponent, t, u, v, how much]. */
function product(a, b) {
  const sum = new Map();
  for (const [ca, ea, i, j, k] of a)
    for (const [cb, eb, l, m, n] of b) {
      const p = ea + eb;
      for (let t = i + l; t >= 0; t -= 2)
        for (let u = j + m; u >= 0; u -= 2)
          for (let v = k + n; v >= 0; v -= 2) {
            const key = [p, t, u, v].join();
            const was = sum.get(key)?.[4] ?? 0;
            sum.set(key, [p, t, u, v, was + ca * cb * E(i + l, t, p) * E(j + m, u, p) * E(k + n, v, p)]);
          }
    }
  return [...sum.values()];
}
/** -½∇² of a function, which is another function. */
const kinetic = (f) =>
  f.flatMap(([c, e, ...l]) =>
    [0, 1, 2].flatMap((x) => {
      const shifted = (by) => l.map((v, k) => (k === x ? v + by : v));
      const out = [
        [c * e * (2 * l[x] + 1), e, ...l],
        [-2 * c * e * e, e, ...shifted(2)],
      ];
      if (l[x] > 1) out.push([(-c * l[x] * (l[x] - 1)) / 2, e, ...shifted(-2)]);
      return out;
    }),
  );
const overlap = (pair) => pair.reduce((s, [p, t, u, v, c]) => (t || u || v ? s : s + c * (Math.PI / p) ** 1.5), 0);
const attraction = (pair) => pair.reduce((s, [p, t, u, v, c]) => s - ((Z * c * 2 * Math.PI) / p) * R(t, u, v, p), 0);
/** (ab|cd) */
function repulsion(ab, cd) {
  if (((ab[0][1] ^ cd[0][1]) | (ab[0][2] ^ cd[0][2]) | (ab[0][3] ^ cd[0][3])) & 1) return 0; // one's odd where the other's even
  let s = 0;
  for (const [p, t, u, v, c] of ab)
    for (const [q, x, y, z, d] of cd) {
      const sign = (x + y + z) & 1 ? -1 : 1;
      s += ((sign * c * d) / (p * q * Math.sqrt(p + q))) * R(t + x, u + y, v + z, (p * q) / (p + q));
    }
  return 2 * Math.PI ** 2.5 * s;
}

/* Matrices are square and flat: row i, column j is at [i * n + j]. */
function times(A, B) {
  const n = Math.sqrt(A.length);
  const C = new Float64Array(n * n);
  for (let i = 0; i < n; i++)
    for (let k = 0; k < n; k++) {
      const a = A[i * n + k];
      if (a) for (let j = 0; j < n; j++) C[i * n + j] += a * B[k * n + j];
    }
  return C;
}
function turned(A) {
  const n = Math.sqrt(A.length);
  return A.map((_, p) => A[(p % n) * n + ((p / n) | 0)]);
}
function dot(a, b) {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}
/** Eigenvalues, lowest first, and the eigenvectors in columns. Jacobi, 1846. */
function eigen(M) {
  const n = Math.sqrt(M.length);
  const A = Float64Array.from(M);
  const V = A.map((_, p) => +(p % (n + 1) === 0));
  /** Mix two rows (or columns) of B, starting at p and q, `step` apart. */
  const mix = (B, p, q, step, c, s) => {
    for (let k = 0; k < n; k++, p += step, q += step) {
      const [x, y] = [B[p], B[q]];
      B[p] = c * x - s * y;
      B[q] = s * x + c * y;
    }
  };
  for (let off = 1; off > 1e-24;) {
    off = 0;
    for (let p = 0; p < n; p++)
      for (let q = p + 1; q < n; q++) {
        const a = A[p * n + q];
        if (Math.abs(a) < 1e-16) continue;
        off += a * a;
        const x = (A[q * n + q] - A[p * n + p]) / (2 * a);
        const t = (x < 0 ? -1 : 1) / (Math.abs(x) + Math.hypot(x, 1));
        const c = 1 / Math.hypot(t, 1);
        mix(A, p, q, n, c, t * c);
        mix(A, p * n, q * n, 1, c, t * c);
        mix(V, p, q, n, c, t * c);
      }
  }
  const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => A[a * n + a] - A[b * n + b]);
  return { values: order.map((i) => A[i * n + i]), vectors: V.map((_, p) => V[((p / n) | 0) * n + order[p % n]]) };
}

function solve() {
  const began = performance.now();
  // the functions, each scaled to hold exactly one electron
  const functions = BASIS.flatMap(([shape, primitives]) =>
    SHAPES[shape].map((terms) => {
      const f = primitives.flatMap(([e, c]) =>
        terms.map(([d, i, j, k]) => [c * d * (e ** (1.5 + i + j + k)) ** 0.5, e, i, j, k]),
      );
      const scale = overlap(product(f, f)) ** -0.5;
      return f.map(([c, ...rest]) => [c * scale, ...rest]);
    }),
  );
  const n = functions.length;
  const matrix = (f) => {
    const M = new Float64Array(n * n);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) M[i * n + j] = f(i, j);
    return M;
  };
  const pairs = [];
  const at = new Uint8Array(n * n);
  for (let i = 0; i < n; i++)
    for (let j = 0; j <= i; j++) at[i * n + j] = at[j * n + i] = pairs.push(product(functions[i], functions[j])) - 1;
  const S = matrix((i, j) => overlap(pairs[at[i * n + j]]));
  const H = matrix((i, j) => overlap(product(functions[i], kinetic(functions[j]))) + attraction(pairs[at[i * n + j]]));
  const I = pairs.map(() => new Float64Array(pairs.length));
  for (let p = 0; p < pairs.length; p++) for (let q = 0; q <= p; q++) I[p][q] = I[q][p] = repulsion(pairs[p], pairs[q]);

  // Hartree-Fock: put both electrons in the lowest orbital of the field they make themselves, and again, until it's the same
  const { values, vectors } = eigen(S);
  const X = times(
    vectors.map((v, p) => v / Math.sqrt(values[p % n])),
    turned(vectors),
  );
  let [F, C, levels, averaged] = [H, null, null, 0];
  for (let settled = 0; settled < 3;) {
    const last = averaged;
    const { values, vectors } = eigen(times(turned(X), times(F, X)));
    levels = values;
    C = times(X, vectors);
    const mine = matrix((i, j) => C[i * n] * C[j * n]);
    F = matrix((i, j) => {
      let f = H[i * n + j];
      for (let k = 0; k < n; k++)
        for (let l = 0; l < n; l++) {
          const m = mine[k * n + l];
          if (m) f += m * (2 * I[at[i * n + j]][at[k * n + l]] - I[at[i * n + k]][at[j * n + l]]);
        }
      return f;
    });
    averaged = dot(mine, H) + dot(mine, F);
    if (Math.abs(averaged - last) < 1e-12) settled++;
  }

  // the same integrals between those orbitals: one pair of them, and then the other
  const Ct = turned(C);
  const between = (A) => times(Ct, times(A, C));
  const h = between(H);
  const half = I.map((row) => between(matrix((i, j) => row[at[i * n + j]])));
  const V = Array.from({ length: n * n }, (_, kl) => between(matrix((i, j) => half[at[i * n + j]][kl]))); // (ij|kl) = V[kl][ij]

  // two electrons with opposite spins, exactly: the lowest eigenvalue among all n² ways to give each an orbital
  const act = (c) =>
    matrix((i, j) => {
      let s = 0;
      for (let k = 0; k < n; k++) {
        s += h[i * n + k] * c[k * n + j] + h[j * n + k] * c[i * n + k];
        const row = V[i * n + k];
        for (let l = 0; l < n; l++) s += row[j * n + l] * c[k * n + l];
      }
      return s;
    });
  const space = [Float64Array.of(1, ...new Array(n * n - 1).fill(0))];
  const acted = [act(space[0])];
  let exact = 0;
  for (;;) {
    const { values, vectors } = eigen(space.flatMap((a) => acted.map((b) => dot(a, b))));
    exact = values[0];
    const mix = space.map((_, m) => vectors[m * space.length]);
    const rest = matrix((i, j) =>
      mix.reduce((s, c, m) => s + c * (acted[m][i * n + j] - exact * space[m][i * n + j]), 0),
    );
    if (dot(rest, rest) < 1e-16) break;
    let next = rest.map((r, p) => r / (exact - levels[(p / n) | 0] - levels[p % n] + 2));
    for (const a of [...space, ...space]) {
      const d = dot(a, next);
      next = next.map((x, p) => x - d * a[p]);
    }
    const size = Math.sqrt(dot(next, next));
    space.push(next.map((x) => x / size));
    acted.push(act(space.at(-1)));
  }

  // the repulsion again, as a sum of squares (Cholesky), which is how the night shift likes it
  const squares = [];
  const left = Float64Array.from(V, (row, p) => row[p]);
  for (;;) {
    const most = left.indexOf(Math.max(...left));
    if (left[most] < 1e-6) break;
    const L = Float64Array.from(V[most]);
    for (const l of squares) {
      const c = l[most];
      if (c) for (let p = 0; p < L.length; p++) L[p] -= c * l[p];
    }
    const root = Math.sqrt(left[most]);
    for (let p = 0; p < L.length; p++) left[p] -= (L[p] /= root) ** 2;
    squares.push(L);
  }

  // an orbital goes by its shape, and numbers start from the first of that shape there can be
  const kinds = BASIS.flatMap(([shape]) => SHAPES[shape].map(() => shape));
  const seen = { s: 0, p: 0, d: 0 };
  const names = {};
  for (let k = 0; k < n; k++) {
    const shape = kinds[kinds.findIndex((_, i) => Math.abs(C[i * n + k]) > 1e-6)];
    names[Math.floor(seen[shape]++ / SHAPES[shape].length) + { s: 1, p: 2, d: 3 }[shape] + shape] = levels[k];
  }
  return { n, h, squares, levels: names, averaged, exact, took: performance.now() - began };
}

let solved;
/** Helium: its orbital energies by name, its Hartree-Fock and exact energies (all in hartrees), and its Hamiltonian.
    `took` is how long that was, in milliseconds. */
export const helium = () => (solved ??= solve());
