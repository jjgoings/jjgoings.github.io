/* The light, by Monte Carlo.

   Nothing in the building was lit by hand. Every lamp sends out walkers. Each one goes in a straight line until it meets
   something, takes on a little of its color, and sets off again in a new direction, until sooner or later one of the
   walls keeps it. The air is divided into small boxes, and a walker leaves light in every box it passes through, in
   proportion to how far it went in there and which way it was going. After enough of them the picture stops changing.

   It runs in a worker while you're looking at it, so for the first second or two the light is still arriving. */

import { ALWAYS, choose, cube, film } from "./palette.js";

const FACES = 6; // surfaces facing +x −x +y −y +z −z each see different light
const VOID = 1; // what's outside the part of the building that's been described
const TOP = 4; // the brightest light that can be written down
const DECK = 0.3; // how tall a box of air is, in meters, near enough
const STEP = 500; // walkers at a time
const ROUNDS = [1500, 8000, 24000, 48000]; // walkers from each lamp by the end of each round

/** How many have set out since the page was opened. */
export const tally = { walkers: 0 };

export class Light {
  /** `size` is the room to be described at once, in chunks of 16 meters (it wraps around), `grain` is boxes to the meter. */
  constructor({ size, grain, height, colors }) {
    this.grain = grain;
    this.S = 16 * grain;
    this.size = size;
    this.nx = size[0] * this.S;
    this.nz = size[1] * this.S;
    this.ny = Math.max(1, Math.round(height / DECK));
    this.dy = height / this.ny;
    const boxes = this.nx * this.nz * this.ny;
    this.what = new Uint16Array(boxes).fill(VOID); // 0 is air
    this.floor = new Uint16Array((boxes / this.ny / grain / grain) | 0);
    this.ceiling = new Uint16Array(this.floor.length);
    this.sum = new Float32Array(boxes * FACES * 3);
    this.unsteady = new Float32Array(boxes * FACES); // from the lamps that flicker, kept apart so that they can
    this.chunks = new Map();
    this.takes = new Uint8Array(size[0] * size[1]);
    // materials: how likely you are to hit it going along x, y, z, and then its color. The first ones are solid.
    this.colors = colors;
    this.stuff = [[1, 1, 1, 0, 0, 0], [1, 1, 1, 0, 0, 0], ...colors.map((c) => [1, 1, 1, ...c])];
    this.solid = this.stuff.length;
    this.seed = 2463534242;
    this.walkers = 0;
  }

  slot(cx, cz) {
    const [a, b] = this.size;
    return (((cz % b) + b) % b) * a + (((cx % a) + a) % a);
  }
  box(x, y, z) {
    const { nx, nz } = this;
    return ((((z % nz) + nz) % nz) * nx + (((x % nx) + nx) % nx)) * this.ny + y;
  }
  cell(x, z) {
    const [a, b] = [this.nx / this.grain, this.nz / this.grain];
    return (((z % b) + b) % b) * a + (((x % a) + a) % a);
  }

  /** Describe 16 by 16 meters: `cells` are [x, z, floor, ceiling, height, walls], and everything standing in them. */
  add({ cx, cz, cells, props, lamps }) {
    const { grain: g, ny } = this;
    const slot = this.slot(cx, cz);
    const old = [...this.chunks.values()].find((c) => c.slot === slot);
    if (old) this.chunks.delete(old.key);
    const fill = (x, z, y0, y1, m) => {
      for (let j = 0; j < g; j++)
        for (let i = 0; i < g; i++) {
          const at = this.box(x * g + i, 0, z * g + j);
          for (let y = y0; y < y1; y++) this.what[at + y] = m;
        }
    };
    for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) fill(cx * 16 + x, cz * 16 + z, 0, ny, VOID);
    for (const [x, z, floor, ceiling, height] of cells) {
      const top = Math.min(ny, Math.round(height / this.dy));
      fill(x, z, 0, top, 0);
      fill(x, z, top, ny, ceiling + 2);
      this.floor[this.cell(x, z)] = floor + 2;
      this.ceiling[this.cell(x, z)] = ceiling + 2;
    }
    // the walls, which belong to the solid cells next door
    for (const [x, z, , , , walls] of cells)
      for (const [dx, dz, bands] of walls ?? [])
        for (let y = 0; y < ny; y++) {
          const m = bands[Math.min(bands.length - 1, Math.floor(((y + 0.5) * this.dy) / 0.9))] + 2;
          for (let j = 0; j < g; j++)
            for (let i = 0; i < g; i++) {
              const at = this.box((x + dx) * g + i, y, (z + dz) * g + j);
              if (this.what[at] === VOID) this.what[at] = m;
            }
        }
    for (const p of props) this.place(p);
    this.chunks.set(cx + "," + cz, {
      key: cx + "," + cz,
      cx,
      cz,
      slot,
      lamps,
      props,
      sent: 0,
      inside: cells.length > 0,
    });
    this.clear(cx, cz);
    this.takes[slot] = 0; // it can join in at the next round
  }
  clear(cx, cz) {
    const { S, ny } = this;
    for (let z = 0; z < S; z++)
      for (let x = 0; x < S; x++) {
        const at = this.box(cx * S + x, 0, cz * S + z);
        this.sum.fill(0, at * 18, (at + ny) * 18);
        this.unsteady.fill(0, at * 6, (at + ny) * 6);
      }
  }

  /** Something standing in the air: each box that it's partly in gets some chance of stopping you. */
  place([x, y, z, w, h, d, yaw, surface, dense = 1]) {
    const color = this.colors[surface];
    const { grain: g, dy, ny } = this;
    const [c, s] = [Math.abs(Math.cos(yaw)), Math.abs(Math.sin(yaw))];
    const [W, D] = [w * c + d * s, w * s + d * c];
    const span = (a, b, n) => Math.max(0, Math.min(b, n + 1) - Math.max(a, n));
    const [x0, x1] = [(x - W / 2 + 0.5) * g, (x + W / 2 + 0.5) * g];
    const [z0, z1] = [(z - D / 2 + 0.5) * g, (z + D / 2 + 0.5) * g];
    const [y0, y1] = [y / dy, (y + h) / dy];
    for (let k = Math.floor(z0); k < z1; k++)
      for (let i = Math.floor(x0); i < x1; i++)
        for (let j = Math.max(0, Math.floor(y0)); j < Math.min(ny, y1); j++) {
          const [a, b, e] = [span(x0, x1, i), span(y0, y1, j), span(z0, z1, k)];
          const chance = [b * e, a * e, a * b].map((v) => Math.min(1, v) * dense);
          if (Math.max(...chance) < 0.04) continue;
          const at = this.box(i, j, k);
          const was = this.what[at];
          if (was && was < this.solid) continue;
          const had = was ? this.stuff[was] : [0, 0, 0, 0, 0, 0];
          const [p, q] = [had[0] + had[1] + had[2], chance[0] + chance[1] + chance[2]];
          this.stuff.push([
            ...chance.map((v, n) => 1 - (1 - v) * (1 - had[n])),
            ...color.map((v, n) => (v * q + had[n + 3] * p) / (p + q)),
          ]);
          this.what[at] = this.stuff.length - 1;
        }
  }

  /** The parts of the room that have had any light yet. Sometimes there aren't any left: you can be gone before it's done. */
  get lit() {
    return [...this.chunks.values()].filter((c) => c.inside && c.sent);
  }
  /** Walkers from each lamp by the end of each round. Where there are a lot of lamps, each has less to do. (A dim one can
      have a `share` of less than 1: it sends that many fewer, and each of them carries more.) */
  rounds() {
    const lamps = [...this.chunks.values()].flatMap((c) => c.lamps).reduce((n, l) => n + (l.share ?? 1), 0);
    return ROUNDS.map((r) => Math.round(r * Math.min(1, 45 / lamps)));
  }
  /** How many walkers a chunk ought to see from each lamp: the most where you are, and fewer further off. */
  patience({ cx, cz, inside }, rounds) {
    if (!inside) return 0;
    const [x, z, far] = this.at ?? [cx, cz, 1];
    const away = Math.max(Math.abs(cx - x), Math.abs(cz - z));
    return rounds.at(away <= far ? -1 : away === far + 1 ? -2 : -3);
  }
  /** One round, for whichever chunks have seen fewest: gives way every few hundred walkers, and ends with the chunks. */
  *round() {
    const rounds = this.rounds();
    const waiting = [...this.chunks.values()].filter((c) => c.sent < this.patience(c, rounds));
    if (!waiting.length) return [];
    const least = Math.min(...waiting.map((c) => c.sent));
    const group = waiting.filter((c) => c.sent === least);
    const n = rounds.find((r) => r > least) - least;
    this.takes.fill(0);
    for (const c of group) this.takes[c.slot] = 1;
    const reaches = (l, c) => Math.max(Math.abs(l.x - c.cx * 16 - 7.5), Math.abs(l.z - c.cz * 16 - 7.5)) < 17;
    const lamps = [...this.chunks.values()].flatMap((c) => c.lamps).filter((l) => group.some((c) => reaches(l, c)));
    for (const lamp of lamps) {
      const some = Math.ceil(n * (lamp.share ?? 1));
      const each = { ...lamp, color: lamp.color.map((v) => (v * n) / some) };
      for (let left = some; left > 0; left -= STEP) {
        this.shine(each, Math.min(STEP, left));
        yield;
      }
      this.walkers += some;
    }
    for (const c of group) c.sent += n;
    return group.filter((c) => this.chunks.get(c.key) === c); // some may have been left behind in the meantime
  }
  /** A whole round, however long it takes. */
  all() {
    const round = this.round();
    for (;;) {
      const { done, value } = round.next();
      if (done) return value;
    }
  }

  shine(lamp, n) {
    if (this.table?.length !== this.stuff.length * 6) this.table = new Float32Array(this.stuff.flat());
    const { grain: g, dy, nx, ny, nz, S, what, floor, ceiling, sum, unsteady, takes, table, solid } = this;
    const [chunksAcross, shift] = [this.size[0], Math.log2(S)];
    const cellsAcross = nx / g;
    const perCell = Math.log2(g);
    let seed = this.seed;
    const u = () => {
      seed ^= seed << 13;
      seed ^= seed >>> 17;
      seed ^= seed << 5;
      return (seed >>> 0) / 4294967296;
    };
    const steady = !lamp.ch;
    const [lr, lg, lb] = lamp.color;
    const mod = (a, b) => ((a % b) + b) % b;
    for (let k = 0; k < n; k++) {
      // set out
      let [r, gr, b] = [lr, lg, lb];
      let x, y, z, dx, dy_, dz;
      const t0 = 6.283185307179586 * u();
      if (lamp.yaw !== undefined) {
        // a lit sheet on a wall: a screen, a window, a sign
        const [c, s] = [Math.cos(lamp.yaw), Math.sin(lamp.yaw)];
        const across = (u() - 0.5) * lamp.w;
        x = lamp.x + across * c + s * 0.02;
        z = lamp.z - across * s + c * 0.02;
        y = lamp.y + u() * lamp.h;
        const m = u();
        const e = Math.sqrt(m);
        const [a, q, f] = [e * Math.cos(t0), e * Math.sin(t0), Math.sqrt(1 - m)];
        [dx, dy_, dz] = [a * c + f * s, q, -a * s + f * c];
      } else {
        // a panel in the ceiling, or a bulb. Some of it leaves sideways and lights the ceiling around it.
        const wide = lamp.bulb ? 0.05 : 1;
        x = lamp.x + (u() - 0.5) * 0.5 * wide;
        z = lamp.z + (u() - 0.5) * 0.92 * wide;
        if (lamp.bulb) {
          y = lamp.y;
          dy_ = 2 * u() - 1;
          const e = Math.sqrt(1 - dy_ * dy_);
          [dx, dz] = [e * Math.cos(t0), e * Math.sin(t0)];
        } else if (lamp.up) {
          y = lamp.y;
          const m = u();
          const e = Math.sqrt(m);
          [dx, dy_, dz] = [e * Math.cos(t0), Math.sqrt(1 - m), e * Math.sin(t0)];
        } else if (u() < 0.16) {
          y = lamp.y - 0.09;
          const e = 0.02 + 0.3 * u();
          dy_ = Math.sin(e);
          [dx, dz] = [Math.cos(e) * Math.cos(t0), Math.cos(e) * Math.sin(t0)];
        } else {
          y = lamp.y - 0.001;
          const m = u();
          const e = Math.sqrt(m);
          [dx, dy_, dz] = [e * Math.cos(t0), -Math.sqrt(1 - m), e * Math.sin(t0)];
        }
      }
      // from here on, everything's counted in boxes
      let px = (x + 0.5) * g;
      let py = y / dy;
      let pz = (z + 0.5) * g;
      let ix = Math.floor(px);
      let iy = Math.min(ny - 1, Math.max(0, Math.floor(py)));
      let iz = Math.floor(pz);
      for (let bounce = 0; bounce < 12; bounce++) {
        const [sx, sy, sz] = [dx * g, dy_ / dy, dz * g];
        const [ux, uy, uz] = [sx > 0 ? 1 : -1, sy > 0 ? 1 : -1, sz > 0 ? 1 : -1];
        const [ax, ay, az] = [Math.abs(dx), Math.abs(dy_), Math.abs(dz)];
        const [ex, ey, ez] = [1 / Math.abs(sx), 1 / Math.abs(sy), 1 / Math.abs(sz)];
        let tx = (sx > 0 ? ix + 1 - px : px - ix) * ex;
        let ty = (sy > 0 ? iy + 1 - py : py - iy) * ey;
        let tz = (sz > 0 ? iz + 1 - pz : pz - iz) * ez;
        const [fx, fy, fz] = [dx < 0 ? 0 : 1, dy_ < 0 ? 2 : 3, dz < 0 ? 4 : 5];
        let wx = mod(ix, nx);
        let wz = mod(iz, nz);
        let t = 0;
        let hit = 0;
        let axis = 0;
        for (let steps = 0; steps < 400; steps++) {
          const next = tx < ty ? (tx < tz ? tx : tz) : ty < tz ? ty : tz;
          const far = next - t;
          t = next;
          if (takes[(wz >> shift) * chunksAcross + (wx >> shift)]) {
            const at = (wz * nx + wx) * ny + iy;
            if (steady) {
              const o = at * 18;
              const [qx, qy, qz] = [far * ax, far * ay, far * az];
              let i = o + fx * 3;
              sum[i] += r * qx;
              sum[i + 1] += gr * qx;
              sum[i + 2] += b * qx;
              i = o + fy * 3;
              sum[i] += r * qy;
              sum[i + 1] += gr * qy;
              sum[i + 2] += b * qy;
              i = o + fz * 3;
              sum[i] += r * qz;
              sum[i + 1] += gr * qz;
              sum[i + 2] += b * qz;
            } else {
              const v = (0.3 * r + 0.6 * gr + 0.1 * b) * far;
              unsteady[at * 6 + fx] += v * ax;
              unsteady[at * 6 + fy] += v * ay;
              unsteady[at * 6 + fz] += v * az;
            }
          }
          if (next === tx) {
            axis = 0;
            ix += ux;
            wx = (wx + ux + nx) % nx;
            tx += ex;
          } else if (next === ty) {
            axis = 1;
            iy += uy;
            ty += ey;
            if (iy < 0 || iy === ny) {
              const c = (wz >> perCell) * cellsAcross + (wx >> perCell);
              hit = iy < 0 ? floor[c] : ceiling[c];
              iy -= uy;
              break;
            }
          } else {
            axis = 2;
            iz += uz;
            wz = (wz + uz + nz) % nz;
            tz += ez;
          }
          const m = what[(wz * nx + wx) * ny + iy];
          if (!m) continue;
          if (m < solid) {
            hit = m;
            if (axis === 0) ix -= ux;
            else if (axis === 1) iy -= uy;
            else iz -= uz;
            break;
          }
          // partly there
          const o = m * 6;
          const [cx, cy, cz] = [table[o] * ax, table[o + 1] * ay, table[o + 2] * az];
          const all = cx + cy + cz;
          let v = u() * (ax + ay + az);
          if (v >= all) continue;
          hit = m;
          const face = v < cx ? 0 : v < cx + cy ? 1 : 2;
          if (face === axis) {
            if (axis === 0) ix -= ux;
            else if (axis === 1) iy -= uy;
            else iz -= uz;
          }
          axis = face;
          break;
        }
        if (hit < 2) break;
        const o = hit * 6;
        const [mr, mg, mb] = [table[o + 3], table[o + 4], table[o + 5]];
        const keep = Math.max(mr, mg, mb);
        if (u() > keep) break;
        r *= mr / keep;
        gr *= mg / keep;
        b *= mb / keep;
        px = Math.min(ix + 0.9999, Math.max(ix + 0.0001, px + sx * t));
        py = Math.min(iy + 0.9999, Math.max(iy + 0.0001, py + sy * t));
        pz = Math.min(iz + 0.9999, Math.max(iz + 0.0001, pz + sz * t));
        const m = u();
        const e = Math.sqrt(m);
        const w = 6.283185307179586 * u();
        const [out, p, q] = [Math.sqrt(1 - m), e * Math.cos(w), e * Math.sin(w)];
        if (axis === 0) [dx, dy_, dz] = [-ux * out, p, q];
        else if (axis === 1) [dx, dy_, dz] = [p, -uy * out, q];
        else [dx, dy_, dz] = [p, q, -uz * out];
      }
    }
    this.seed = seed;
  }

  /** What a chunk looks like so far: for each way of facing, a stack of layers from the floor up, square-rooted into bytes.
      It's smoothed across each surface, a lot at first and hardly at all once there's been a crowd. */
  picture({ cx, cz, sent }) {
    const { S, ny, nx, nz, what, sum, unsteady, solid, grain, dy } = this;
    const smooth = [3, 2, 1, 1][this.rounds().findIndex((r) => r >= sent)] ?? 1;
    const EDGE = 3; // how much of the chunks next door is needed for that
    const M = S + 2 * EDGE;
    let from = (this.scratch ??= [0, 1].map(() => new Float32Array(M * M * ny * 24)))[0];
    let to = this.scratch[1];
    const known = (this.known ??= new Uint8Array(M * M * ny));
    known.fill(0);
    const list = []; // the boxes there's anything to say about
    const mod = (a, b) => ((a % b) + b) % b;
    const air = (m) => m === 0 || m >= solid;
    const row = nx * ny;
    const at6 = new Int32Array(FACES);
    for (let z = 0; z < M; z++)
      for (let x = 0; x < M; x++) {
        const [X, Z] = [mod(cx * S + x - EDGE, nx), mod(cz * S + z - EDGE, nz)];
        const column = (Z * nx + X) * ny;
        const east = X + 1 < nx ? ny : ny - row;
        const west = X ? -ny : row - ny;
        const south = Z + 1 < nz ? row : row - row * nz;
        const north = Z ? -row : row * nz - row;
        for (let y = 0; y < ny; y++) {
          const at = column + y;
          if (air(what[at])) at6.fill(at);
          else {
            // inside a wall: borrow from the air in front, so that corners don't go dark
            const near = [
              air(what[at + east]) ? at + east : -1,
              air(what[at + west]) ? at + west : -1,
              y + 1 < ny && air(what[at + 1]) ? at + 1 : -1,
              y && air(what[at - 1]) ? at - 1 : -1,
              air(what[at + south]) ? at + south : -1,
              air(what[at + north]) ? at + north : -1,
            ];
            const any = near.find((v) => v >= 0);
            if (any === undefined) continue;
            for (let f = 0; f < FACES; f++) {
              const [a, b] = [near[(f + 2) % 6], near[(f + 4) % 6]];
              at6[f] = near[f] >= 0 ? near[f] : a >= 0 ? a : b >= 0 ? b : any;
            }
          }
          const k = (z * M + x) * ny + y;
          known[k] = 1;
          list.push(k);
          for (let f = 0; f < FACES; f++) {
            const [p, i] = [at6[f] * 18 + f * 3, k * 24 + f * 4];
            from[i] = sum[p];
            from[i + 1] = sum[p + 1];
            from[i + 2] = sum[p + 2];
            from[i + 3] = unsteady[at6[f] * 6 + f];
          }
        }
      }
    for (let pass = 0; pass < smooth; pass++)
      for (const [axis, d] of [ny, 1, M * ny].entries()) {
        for (const k of list) {
          const y = k % ny;
          const a = (axis !== 1 || y > 0) && known[k - d] ? 1 : 0;
          const b = (axis !== 1 || y < ny - 1) && known[k + d] ? 1 : 0;
          const w = 1 / (2 + a + b);
          for (let i = k * 24, f = 0; f < 24; f++, i++)
            to[i] = f >> 3 === axis ? from[i] : (2 * from[i] + a * from[i - d * 24] + b * from[i + d * 24]) * w;
        }
        [from, to] = [to, from];
      }
    const out = new Uint8Array(S * S * ny * 24);
    const scale = (((grain * grain) / dy / sent) * 255 * 255) / TOP;
    for (const k of list) {
      const y = k % ny;
      const x = (((k / ny) | 0) % M) - EDGE;
      const z = ((k / ny / M) | 0) - EDGE;
      if (x < 0 || z < 0 || x >= S || z >= S) continue;
      for (let f = 0; f < FACES; f++) {
        const [i, o] = [k * 24 + f * 4, (((f * ny + y) * S + z) * S + x) * 4];
        for (let c = 0; c < 4; c++) out[o + c] = Math.min(255, Math.sqrt(from[i + c] * scale));
      }
    }
    return out;
  }
}

/** The colors of a room: random places on its walls, floors and ceilings, in the light that falls on them. */
export function palette(light, { specks, expose = 1, extra = [] }) {
  const { S, ny, nx, nz, what, sum, unsteady, floor, ceiling, grain, dy, solid } = light;
  const samples = [];
  /** A speck of something, as it looks with the light that falls there. */
  const seen = (speck, at, f, sent) => {
    const k = ((grain * grain) / dy / sent) * expose;
    return speck.map((v, i) => film(v * ((sum[at * 18 + f * 3 + i] + unsteady[at * 6 + f]) * k + 0.004)));
  };
  const cellsAcross = nx / grain;
  const chunks = light.lit;
  let seed = 88172645;
  const u = () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) / 4294967296;
  };
  for (let tries = 0; tries < 200000 && samples.length < 5000; tries++) {
    const c = chunks[(u() * chunks.length) | 0];
    const [x, z] = [(((c.cx * S) % nx) + nx) % nx, (((c.cz * S) % nz) + nz) % nz].map((v) => v + ((u() * S) | 0));
    const y = (u() * ny) | 0;
    const at = (z * nx + x) * ny + y;
    if (what[at]) continue;
    const cell = Math.floor(z / grain) * cellsAcross + Math.floor(x / grain);
    const f = (u() * FACES) | 0;
    let m = 0;
    if (f === 2) m = y ? 0 : floor[cell];
    else if (f === 3) m = y === ny - 1 ? ceiling[cell] : 0;
    else {
      const [a, b] = [f < 2 ? 1 - 2 * (f & 1) : 0, f > 3 ? 1 - 2 * (f & 1) : 0]; // the wall behind a surface that faces this way
      m = what[(((z - b + nz) % nz) * nx + ((x - a + nx) % nx)) * ny + y];
    }
    if (m < 2 || m >= solid) continue;
    const near = specks[m - 2];
    if (!near?.length) continue;
    const s = near[(u() * near.length) | 0];
    samples.push(seen(s, at, f, c.sent));
  }
  // and near anything colored that gives off light
  const glows = chunks.flatMap((c) => c.lamps.filter((l) => l.w).map((l) => [l, c.sent]));
  for (let k = 0; k < 4000 && glows.length; k++) {
    const [l, sent] = glows[(u() * glows.length) | 0];
    const f = (u() * FACES) | 0;
    const [x, y, z] = [l.x + (u() - 0.5) * 4, u() * ny * dy, l.z + (u() - 0.5) * 4];
    const at = light.box(
      Math.floor((x + 0.5) * grain),
      Math.min(ny - 1, Math.floor(y / dy)),
      Math.floor((z + 0.5) * grain),
    );
    if (what[at]) continue;
    const next = [ny, -ny, 1, -1, nx * ny, -nx * ny][f];
    const m =
      f === 3 && at % ny === ny - 1
        ? ceiling[light.cell(Math.round(x), Math.round(z))]
        : f >> 1 === 1
          ? 0
          : what[at - next];
    const near = m > 1 && m < solid && specks[m - 2];
    if (near?.length) samples.push(seen(near[(u() * near.length) | 0], at, f, sent));
  }
  // and the things standing about in it
  const props = chunks.flatMap((c) => c.props.filter((p) => p[3] * p[4] * p[5] > 2e-3).map((p) => [p, c.sent]));
  for (let k = 0; k < 2500 && props.length; k++) {
    const [[x, y, z, w, h, d, , surface], sent] = props[(u() * props.length) | 0];
    const f = (u() * FACES) | 0;
    const side = 1 - 2 * (f & 1);
    const at = light.box(
      Math.floor((x + 0.5 + (f < 2 ? side * (w / 2 + 0.1) : (u() - 0.5) * w)) * grain),
      Math.min(ny - 1, Math.max(0, Math.floor((y + (f >> 1 === 1 ? (side > 0 ? h + 0.1 : -0.1) : u() * h)) / dy))),
      Math.floor((z + 0.5 + (f > 3 ? side * (d / 2 + 0.1) : (u() - 0.5) * d)) * grain),
    );
    const near = specks[surface];
    if (what[at] === 0 && near?.length) samples.push(seen(near[(u() * near.length) | 0], at, f, sent));
  }
  const known = [...ALWAYS, ...extra];
  return cube(samples.length > 500 ? [...known, ...choose(samples, 256 - known.length)] : null);
}

/* ---- in a worker of its own, so that the page never waits for it, and in short spells, so that it hears when you've moved */
if (typeof document === "undefined" && globalThis.postMessage) {
  let light;
  let room;
  let round; // under way
  let done; // chunks whose pictures are wanted
  let paints; // until the room's colors have been chosen
  let busy = false;
  const work = () => {
    busy = false;
    for (const end = performance.now() + 30; performance.now() < end;) {
      if (done.length) {
        const c = done.shift();
        if (light.chunks.get(c.key) === c) {
          const picture = light.picture(c);
          postMessage({ room, slot: c.slot, picture }, [picture.buffer]);
        }
        if (done.length || !paints || !light.lit.length) continue;
        const table = palette(light, paints);
        postMessage({ room, table }, [table.buffer]);
        paints = null;
        continue;
      }
      round ??= light.round();
      const before = light.walkers;
      const step = round.next();
      if (!step.done) continue;
      round = null;
      done = step.value;
      if (!done.length) return; // everybody's been seen to
      postMessage({ walkers: light.walkers - before });
    }
    again();
  };
  const again = () => {
    if (!busy) setTimeout(work);
    busy = true;
  };
  onmessage = ({ data }) => {
    if (data.size) {
      room = data.room;
      light = new Light(data);
      paints = data.paints;
      round = null;
      done = [];
    }
    if (data.at) light.at = data.at;
    for (const plan of data.plans ?? []) light.add(plan);
    if (light.chunks.size) again();
  };
}
