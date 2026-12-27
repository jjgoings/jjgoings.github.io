/* A small engine for walking around indoors. One meter per cell, drawn small and dithered down to a few dozen colors. */
import { tiles, lookup, layer, colors, specks, withRamp, DEPTHS } from "./paint.js";
import { Light, tally } from "./light.js";
import { film } from "./palette.js";
import { SHADERS } from "./shaders.js";
export { layer };
export const CH = 16,
  clamp = (v, a, b) => Math.min(b, Math.max(a, v)),
  mix = (a, b, t) => a + (b - a) * t;
export const hash = (x, z, k = 0) => {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263) ^ Math.imul(k | 0, 2147483647 - 58);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  h = Math.imul(h, 2246822507);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
};

export class Build {
  // collects triangles for one chunk or one loose object
  constructor(hall) {
    this.v = [];
    this.hall = hall;
    this.solids = [];
    this.props = []; // everything that light can bump into
    this.lamps = [];
  }
  /** Something flat that gives off light: a screen, a window, a sign. */
  shine(x, y, z, yaw, w, h, color, { ch = 0 } = {}) {
    this.lamps.push({ x, y, z, yaw, w, h, color, ch });
  }
  quad(p, uv, l, nx, nz, s, e = 0) {
    const S = typeof s === "number" ? [s, s, s, s] : s;
    for (const i of [0, 1, 2, 0, 2, 3]) this.v.push(p[i][0], p[i][1], p[i][2], uv[i][0], uv[i][1], l, nx, nz, S[i], e);
  }
  wall(x, z, dx, dz, bands, h, e = 0, inset = 0) {
    // the face between an open cell and its solid neighbor, in 90 cm bands
    const tx = -dz,
      tz = dx,
      X = x + dx * (0.5 + inset),
      Z = z + dz * (0.5 + inset),
      A = [X - tx * 0.5, Z - tz * 0.5],
      B = [X + tx * 0.5, Z + tz * 0.5],
      shade = [0.6, 0.9, 1.04, 0.95, 0.9, 0.9, 0.9];
    for (let k = 0; k < bands.length; k++) {
      const y0 = k * 0.9,
        y1 = Math.min(h, y0 + 0.9),
        t = 1 - (y1 - y0) / 0.9;
      if (y1 <= y0) break;
      this.quad(
        [
          [A[0], y0, A[1]],
          [B[0], y0, B[1]],
          [B[0], y1, B[1]],
          [A[0], y1, A[1]],
        ],
        [
          [0, 0.984],
          [1, 0.984],
          [1, Math.max(0.016, t)],
          [0, Math.max(0.016, t)],
        ],
        bands[k],
        -dx,
        -dz,
        [shade[k], shade[k], shade[k + 1], shade[k + 1]],
        e,
      );
    }
  }
  flat(x, z, y, l, up, s = 0.95, e = 0, w = 1, d = 1) {
    const a = x - w / 2,
      b = x + w / 2,
      c = z - d / 2,
      f = z + d / 2;
    this.quad(
      up
        ? [
            [a, y, f],
            [b, y, f],
            [b, y, c],
            [a, y, c],
          ]
        : [
            [a, y, c],
            [b, y, c],
            [b, y, f],
            [a, y, f],
          ],
      up
        ? [
            [a + 0.5, f + 0.5],
            [b + 0.5, f + 0.5],
            [b + 0.5, c + 0.5],
            [a + 0.5, c + 0.5],
          ]
        : [
            [a + 0.5, c + 0.5],
            [b + 0.5, c + 0.5],
            [b + 0.5, f + 0.5],
            [a + 0.5, f + 0.5],
          ],
      l,
      0,
      0,
      s,
      e,
    );
  }
  box(x, y, z, w, h, d, skin, yaw = 0, { e = 0, solid = false, dim = 1, fit = true } = {}) {
    // skin: a layer, or { front, back, side, top, all }
    const c = Math.cos(yaw),
      s = Math.sin(yaw),
      at = (a, b, k) => [x + a * c + k * s, y + b, z - a * s + k * c],
      L = (k) => (typeof skin === "number" ? skin : (skin[k] ?? skin.all)),
      w2 = w / 2,
      d2 = d / 2;
    const face = (P, l, a, k, sh, u, v) => {
      if (l === undefined || l === null) return;
      const U = fit ? 1 : u,
        V = fit ? 1 : v;
      this.quad(
        P,
        [
          [0, V],
          [U, V],
          [U, 0],
          [0, 0],
        ],
        l,
        a * c + k * s,
        -a * s + k * c,
        sh,
        e,
      );
    };
    face(
      [at(-w2, 0, d2), at(w2, 0, d2), at(w2, h, d2), at(-w2, h, d2)],
      L("front"),
      0,
      1,
      [0.82 * dim, 0.82 * dim, dim, dim],
      w,
      h,
    );
    face(
      [at(w2, 0, -d2), at(-w2, 0, -d2), at(-w2, h, -d2), at(w2, h, -d2)],
      L("back"),
      0,
      -1,
      [0.8 * dim, 0.8 * dim, 0.96 * dim, 0.96 * dim],
      w,
      h,
    );
    face(
      [at(w2, 0, d2), at(w2, 0, -d2), at(w2, h, -d2), at(w2, h, d2)],
      L("side"),
      1,
      0,
      [0.68 * dim, 0.68 * dim, 0.86 * dim, 0.86 * dim],
      d,
      h,
    );
    face(
      [at(-w2, 0, -d2), at(-w2, 0, d2), at(-w2, h, d2), at(-w2, h, -d2)],
      L("side"),
      -1,
      0,
      [0.68 * dim, 0.68 * dim, 0.86 * dim, 0.86 * dim],
      d,
      h,
    );
    face([at(-w2, h, d2), at(w2, h, d2), at(w2, h, -d2), at(-w2, h, -d2)], L("top"), 0, 0, 1.06 * dim, w, d);
    if (y > 0.3)
      face(
        [at(-w2, 0, -d2), at(w2, 0, -d2), at(w2, 0, d2), at(-w2, 0, d2)],
        L("under") ?? L("side"),
        0,
        0,
        0.4 * dim,
        w,
        d,
      );
    const look = typeof skin === "number" ? skin : (skin.all ?? skin.front ?? skin.top);
    if (skin === layer.glow)
      this.lamps.push({
        x,
        y: y + h / 2,
        z,
        bulb: true,
        color: [w * h * 90, w * h * 76, w * h * 52],
        ch: e === 3 ? 3 : 0,
      });
    else if (look !== undefined && w * h * d > 2e-4) this.props.push([x, y, z, w, h, d, yaw, look]);
    if (solid) {
      const r = Math.abs(Math.sin(yaw * 2)) > 0.1 ? Math.max(w, d) * 0.72 : 0,
        q = Math.abs(Math.round(Math.sin(yaw))) === 1;
      this.solids.push([x, z, r || (q ? d2 : w2), r || (q ? w2 : d2)]);
    }
  }
  /** the shadow of something standing on carpet */
  shadow(x, z, w, d) {
    if (this.hall.lit) return; // where the light's calculated, so are the shadows
    const [a, c, e, f] = [x - w / 2, x + w / 2, z - d / 2, z + d / 2];
    this.quad(
      [
        [a, 0.012, f],
        [c, 0.012, f],
        [c, 0.012, e],
        [a, 0.012, e],
      ],
      [
        [0, 1],
        [1, 1],
        [1, 0],
        [0, 0],
      ],
      layer.shadow,
      0,
      0,
      0.96,
    );
  }
  cross(x, y, z, w, h, l, dim = 1) {
    this.props.push([x, y, z, w * 0.6, h * 0.8, w * 0.6, 0, l, 0.45]);
    for (const a of [0.4, 0.4 + Math.PI / 2]) {
      const c = (Math.cos(a) * w) / 2,
        s = (Math.sin(a) * w) / 2;
      for (const f of [1, -1])
        this.quad(
          [
            [x - c * f, y, z - s * f],
            [x + c * f, y, z + s * f],
            [x + c * f, y + h, z + s * f],
            [x - c * f, y + h, z - s * f],
          ],
          [
            [0, 1],
            [1, 1],
            [1, 0],
            [0, 0],
          ],
          l,
          0,
          0,
          [0.7 * dim, 0.7 * dim, 1.05 * dim, 1.05 * dim],
        );
    }
  }
  door(s, z, x = 1.5, inset = 0.1) {
    // a closed door set into a side wall, with the wall flush above it
    const X = s * x,
      D = X + s * inset,
      a = z - 0.5 * s,
      c = z + 0.5 * s,
      P = (k, y, q) => [k, y, q],
      up = (l, y0, y1, v0, v1, at = D) =>
        this.quad(
          [P(at, y0, a), P(at, y0, c), P(at, y1, c), P(at, y1, a)],
          [
            [0, v0],
            [1, v0],
            [1, v1],
            [0, v1],
          ],
          l,
          -s,
          0,
          [0.8, 0.8, 0.95, 0.95],
        );
    up(layer.door1, 0, 0.9, 0.984, 0.016);
    up(layer.door2, 0.9, 1.8, 0.984, 0.016);
    up(layer.door3, 1.8, 2.1, 0.984, 0.67);
    up(layer.high0, 2.1, 2.7, 0.67, 0.016, X);
    this.quad(
      [P(X, 0, a), P(D, 0, a), P(D, 2.1, a), P(X, 2.1, a)],
      [
        [0, 1],
        [0.1, 1],
        [0.1, 0],
        [0, 0],
      ],
      layer.jamb,
      0,
      s,
      0.72,
    );
    this.quad(
      [P(D, 0, c), P(X, 0, c), P(X, 2.1, c), P(D, 2.1, c)],
      [
        [0, 1],
        [0.1, 1],
        [0.1, 0],
        [0, 0],
      ],
      layer.jamb,
      0,
      -s,
      0.72,
    );
    const x0 = Math.min(X, D),
      x1 = Math.max(X, D),
      z0 = z - 0.5,
      z1 = z + 0.5;
    this.quad(
      [P(x0, 2.1, z0), P(x1, 2.1, z0), P(x1, 2.1, z1), P(x0, 2.1, z1)],
      [
        [0, 0],
        [0.1, 0],
        [0.1, 1],
        [0, 1],
      ],
      layer.jamb,
      -s * 2,
      0,
      0.5,
    );
    this.quad(
      [P(x0, 0.002, z1), P(x1, 0.002, z1), P(x1, 0.002, z0), P(x0, 0.002, z0)],
      [
        [0, 1],
        [0.1, 1],
        [0.1, 0],
        [0, 0],
      ],
      layer.black,
      -s * 2,
      0,
      0.7,
    );
  }
  pic(r, x, y, z, w, h, yaw = 0, e = 0) {
    // a painted picture or sign, facing +z before it is turned
    const c = Math.cos(yaw),
      s = Math.sin(yaw),
      at = (a, b) => [x + a * c, y + b, z - a * s],
      [u0, v0, u1, v1] = r.uv;
    this.quad(
      [at(-w / 2, 0), at(w / 2, 0), at(w / 2, h), at(-w / 2, h)],
      [
        [u0, v1],
        [u1, v1],
        [u1, v0],
        [u0, v0],
      ],
      r.live ? -2 : -1,
      s,
      c,
      1.03,
      e,
    );
  }
}

export function open(canvas, hooks = {}) {
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "low-power" });
  if (!gl) return null;
  const forget = (e) => e.preventDefault(); // or it won't be offered back
  const recall = () => hooks.onForgotten?.();
  canvas.addEventListener("webglcontextlost", forget);
  canvas.addEventListener("webglcontextrestored", recall);
  gl.clearColor(0x2a / 255, 0x1d / 255, 0x38 / 255, 1); // plain wallpaper, until there's something to see
  gl.clear(gl.COLOR_BUFFER_BIT);
  // start them all before asking after any of them, so that they can be compiled at the same time
  const programs = Object.entries(SHADERS).map(([name, sources]) => {
    const p = gl.createProgram();
    const shaders = sources.map((source, i) => {
      const shader = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(p, shader);
      return shader;
    });
    ["p", "t", "n"].forEach((attribute, i) => gl.bindAttribLocation(p, i, attribute));
    gl.linkProgram(p);
    return { name, p, shaders };
  });
  const prog = {};
  for (const { name, p, shaders } of programs) {
    if (!gl.getProgramParameter(p, gl.LINK_STATUS))
      throw new Error([name, gl.getProgramInfoLog(p), ...shaders.map((s) => gl.getShaderInfoLog(s))].join("\n"));
    const u = {};
    prog[name] = { p, u: new Proxy(u, { get: (o, n) => (n in o ? o[n] : (o[n] = gl.getUniformLocation(p, n))) }) };
  }
  let depth = hooks.depth ?? 256;
  const tex = tiles(gl),
    lut = gl.createTexture(),
    quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  // painted signs
  const A = 2048,
    sheet = document.createElement("canvas");
  sheet.width = sheet.height = A;
  const pen = sheet.getContext("2d"),
    signs = new Map();
  let sx = 2,
    sy = 2,
    row = 0,
    dirty = true;
  const atlas = gl.createTexture();
  // things that change: the screen in the security room, the number over the elevator
  const live = gl.createTexture(),
    LV = 256;
  gl.bindTexture(gl.TEXTURE_2D, live);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, LV, LV, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
  for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
  const LM = 384,
    light = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, light);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, LM, LM, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(LM * LM * 4));
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
  // the light in the rooms, which arrives a bit at a time from light.js
  const air = gl.createTexture();
  let arriving = []; // pictures waiting to be put up
  let room = 0;
  let worker = null;
  let slow = null; // the same thing done here, a little every frame, where there can't be a worker
  let round = null;
  try {
    worker = new Worker(new URL("./light.js", import.meta.url), { type: "module" });
    worker.onmessage = ({ data }) => {
      tally.walkers += data.walkers ?? 0;
      if (data.room !== room) return;
      if (!data.table) return arriving.push(data);
      // the colors come once there's been light everywhere, so this is the moment to show it
      hall.lit.table = data.table;
      lookup(gl, depth, lut, data.table);
      hall.lit.come();
    };
    worker.onerror = (e) => {
      e.preventDefault?.();
      worker = null;
      if (hall.lit) enlighten(hall.zone);
    };
  } catch {
    worker = null;
  }
  const tell = (message) => {
    if (worker) return worker.postMessage(message);
    if (message.size) {
      slow = new Light(message);
      round = null;
    }
    if (message.at) slow.at = message.at;
    for (const plan of message.plans ?? []) slow.add(plan);
  };
  /** Start on the light for somewhere new. */
  function enlighten(Z) {
    arriving = [];
    hall.lit = null;
    if (Z.sky || slow) hall.colors(depth); // otherwise they'll come with the light
    if (Z.sky) return void ++room;
    const view = Z.view ?? 3;
    const size = Z.span ?? [2 * view + 2, 2 * view + 2];
    const grain = Z.grain ?? 4;
    const height = Z.H ?? 2.7;
    const tall = Math.max(1, Math.round(height / 0.3));
    hall.lit = { size, S: 16 * grain, tall, deck: height / tall, grain, plans: [], arrived: false };
    hall.lit.wait = new Promise((done) => (hall.lit.come = done));
    const extra = hooks.colors?.(Z) ?? []; // for whatever's been hung up in there
    tell({ room: ++room, size, grain, height, colors, paints: { specks, expose: Z.expose, extra } });
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_3D, air);
    gl.texImage3D(
      gl.TEXTURE_3D,
      0,
      gl.RGBA8,
      size[0] * 16 * grain,
      size[1] * 16 * grain,
      tall * 6,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      null,
    );
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_3D, k, gl.LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_3D, k, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE);
    const plans = [...hall.chunks.values()].map((c) => c.plan).filter(Boolean);
    if (plans.length) tell({ plans });
  }
  function brighten(wait = false) {
    if (slow && hall.lit) {
      round ??= slow.round();
      for (const end = performance.now() + 6; round && performance.now() < end;) {
        const { done, value } = round.next();
        if (!done) continue;
        round = null;
        for (const c of value) arriving.push({ slot: c.slot, picture: slow.picture(c) });
        if (value.length) hall.lit.come();
        else break;
      }
      tally.walkers = slow.walkers;
    }
    // the first ones all go up together, and after that it's a couple a frame
    for (let k = 0; !wait && k < (hall.lit?.arrived ? 2 : 99) && arriving.length; k++) {
      const { slot, picture } = arriving.shift();
      const { size, S, tall } = hall.lit;
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_3D, air);
      gl.texSubImage3D(
        gl.TEXTURE_3D,
        0,
        (slot % size[0]) * S,
        Math.floor(slot / size[0]) * S,
        0,
        S,
        S,
        tall * 6,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        picture,
      );
    }
    if (hall.lit) hall.lit.arrived ||= !!(hall.lit.table || slow);
  }
  const target = (w, h, t = gl.createTexture()) => {
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      const f = gl.createFramebuffer(),
        d = gl.createRenderbuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      gl.bindRenderbuffer(gl.RENDERBUFFER, d);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
      return { t, f, d, w, h };
    },
    drop = (t) => t && (gl.deleteTexture(t.t), gl.deleteFramebuffer(t.f), gl.deleteRenderbuffer(t.d));
  const cctv = target(192, 144);
  let main = null,
    mirror = null,
    before = null, // the last picture in the old light, while it's turning into the new one
    turned = 1, // how far that's gone
    stood = ""; // where it was seen from
  const vao = (data, size = 10) => {
    const b = gl.createBuffer(),
      a = gl.createVertexArray();
    gl.bindVertexArray(a);
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    const F = 4 * size;
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, F, 0);
    if (size === 10) {
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 3, gl.FLOAT, false, F, 12);
      gl.enableVertexAttribArray(2);
      gl.vertexAttribPointer(2, 4, gl.FLOAT, false, F, 24);
    }
    return { a, b, n: data.length / size };
  };
  const flatV = gl.createVertexArray();
  gl.bindVertexArray(flatV);
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const hall = {
    x: 0,
    z: 0,
    yaw: 0,
    pitch: 0,
    eye: 1.52,
    zone: null,
    chunks: new Map(),
    loose: [],
    spots: [],
    time: 0,
    fade: 1,
    fadeTo: 0,
    power: 1,
    powerTo: 1,
    white: [0.06, 0.04, 0.09],
    flick: [1, 1, 1, 1],
    wash: 0,
    frozen: false,
    px: 2,
    fps: 0,
    lens: [0, 0],
    speed: 0, // meters a second, really covered
    push: { f: 0, t: 0, s: 0 },
    still: matchMedia("(prefers-reduced-motion: reduce)").matches,
    watch: null,
    gl,
    /** paint something once; returns where it lives */
    paint(key, w, h, fn) {
      const old = signs.get(key);
      if (old) return old;
      if (sx + w + 2 > A) {
        sx = 2;
        sy += row + 3;
        row = 0;
      }
      if (sy + h > A) {
        sx = 2;
        sy = 2;
        row = 0;
        signs.clear();
      }
      pen.save();
      pen.translate(sx, sy);
      pen.beginPath();
      pen.rect(0, 0, w, h);
      pen.clip();
      pen.clearRect(0, 0, w, h);
      fn(pen, w, h);
      pen.restore();
      const r = { uv: [(sx + 0.5) / A, (sy + 0.5) / A, (sx + w - 0.5) / A, (sy + h - 0.5) / A], w, h };
      signs.set(key, r);
      sx += w + 3;
      row = Math.max(row, h);
      dirty = true;
      return r;
    },
    screen(x, y, w, h, fn) {
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      const g = c.getContext("2d"),
        r = {
          live: true,
          uv: [(x + 0.5) / LV, (y + 0.5) / LV, (x + w - 0.5) / LV, (y + h - 0.5) / LV],
          draw(...a) {
            fn(g, w, h, ...a);
            gl.bindTexture(gl.TEXTURE_2D, live);
            gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, gl.RGBA, gl.UNSIGNED_BYTE, c);
          },
        };
      return r;
    },
    /** 16, 256 or 65536 colors */
    colors(n) {
      depth = n;
      const ramp = !hall.lit && hall.zone?.ramp;
      lookup(gl, n, lut, ramp ? withRamp(ramp) : hall.lit?.table);
    },
    camera: { live: true, uv: [0.002, 144 / LV, 192 / LV, 0.002] },
    object(fn) {
      const b = new Build(hall);
      fn(b);
      return { ...vao(b.v), x: 0, y: 0, z: 0, yaw: 0, size: 1, tint: [1, 1, 1], on: true };
    },
    open(x, z) {
      const c = cell(Math.round(x), Math.round(z));
      return !!c && !c.wet;
    },
    load(zone, at) {
      for (const c of hall.chunks.values()) c.v && (gl.deleteVertexArray(c.v.a), gl.deleteBuffer(c.v.b));
      hall.chunks.clear();
      // a clean sheet for the pictures too, or it'd run out of room halfway round the building
      signs.clear();
      pen.clearRect(0, 0, A, A);
      [sx, sy, row] = [2, 2, 0];
      hall.loose = [];
      hall.spots = [];
      hall.zone = zone;
      hall.frozen = false;
      turned = 1;
      stood = "";
      hall.watch = null;
      zone.start?.(hall, at);
      if (at) Object.assign(hall, at);
      enlighten(zone);
      need(99);
    },
    /** can a person stand here? */
    free(x, z) {
      const r = 0.27;
      for (const [a, b] of [
        [r, 0],
        [-r, 0],
        [0, r],
        [0, -r],
        [r * 0.7, r * 0.7],
        [-r * 0.7, r * 0.7],
        [r * 0.7, -r * 0.7],
        [-r * 0.7, -r * 0.7],
      ])
        if (!hall.open(x + a, z + b)) return false;
      return !hall.solid(x, z, r);
    },
    /** Is there furniture there, or within `r` of there? */
    solid(x, z, r = 0) {
      const hits = (s) => Math.abs(x - s[0]) < s[2] + r && Math.abs(z - s[1]) < s[3] + r;
      if (hall.loose.some((o) => o.on && o.solid && hits(o.solid))) return true;
      const cx = Math.floor((x + 0.5) / CH),
        cz = Math.floor((z + 0.5) / CH);
      for (let i = -1; i < 2; i++)
        for (let j = -1; j < 2; j++) if (hall.chunks.get(cx + i + "," + (cz + j))?.solids.some(hits)) return true;
      return false;
    },
    move(dt) {
      const p = hall.push,
        z = hall.zone;
      vel.f = mix(vel.f, p.f, 1 - Math.exp(-9 * dt));
      vel.t = mix(vel.t, p.t, 1 - Math.exp(-12 * dt));
      vel.s = mix(vel.s, p.s, 1 - Math.exp(-9 * dt));
      hall.yaw += vel.t * 1.9 * dt;
      const v = (z.pace ?? 1.75) * dt,
        dx = (Math.sin(hall.yaw) * vel.f + Math.cos(hall.yaw) * vel.s) * v,
        dz = (-Math.cos(hall.yaw) * vel.f + Math.sin(hall.yaw) * vel.s) * v;
      let moved = 0;
      if (hall.free(hall.x + dx, hall.z)) {
        hall.x += dx;
        moved += dx * dx;
      }
      if (hall.free(hall.x, hall.z + dz)) {
        hall.z += dz;
        moved += dz * dz;
      }
      moved = Math.sqrt(moved);
      if (vel.f > 0.3 && moved < v * 0.25) moved = around(v);
      walked += moved;
      hall.speed = moved / dt;
      if (moved > 0.0005) {
        const was = Math.floor(stride / 0.72);
        stride += moved;
        if (Math.floor(stride / 0.72) !== was) hooks.onStep?.(z);
        hooks.onMove?.(moved);
      }
    },
    get walked() {
      return walked;
    },
    /** Is better light on its way in? */
    get settling() {
      return turned < 1 || arriving.length > 0;
    },
    dispose() {
      worker?.terminate();
      canvas.removeEventListener("webglcontextlost", forget);
      canvas.removeEventListener("webglcontextrestored", recall);
    },
    size() {
      const w = innerWidth,
        h = innerHeight;
      if (!w || !h) return false;
      // each dot covers a whole number of the screen's own, and is about as big as it would have been then
      const fine = Math.max(1, devicePixelRatio || 1),
        dot = fine < 1.4 ? (w * h > 2400000 ? 3 : 2) : Math.round((fine * 4) / 3),
        px = (hall.px = dot / fine),
        W = Math.max(80, Math.ceil(w / px)),
        Hh = Math.max(80, Math.ceil(h / px));
      if (main && canvas.width === W && canvas.height === Hh) return true;
      canvas.width = W;
      canvas.height = Hh;
      Object.assign(canvas.style, { width: W * px + "px", height: Hh * px + "px" });
      for (const t of [main, mirror, before]) drop(t);
      main = target(W * 2, Hh * 2);
      before = target(W * 2, Hh * 2);
      mirror = target(W, Hh);
      turned = 1;
      return true;
    },
    draw() {
      if (!hall.zone || gl.isContextLost() || !hall.size()) return;
      // the same place in a better light would jump, so if you're standing still it turns into it over a second or so
      const from = [hall.x, hall.z, hall.yaw, hall.pitch, hall.eye, ...hall.lens].map((v) => v.toFixed(3)).join();
      if (from !== stood) turned = 1;
      else if (turned === 1 && arriving.length && hall.lit?.arrived) {
        [main, before] = [before, main];
        turned = 0;
      }
      const under = turned > 0 && turned < 1; // one change at a time
      if (under || (turned === 0 && !arriving.length)) turned = Math.min(1, turned + (hall.time - drawn) / 1.4);
      stood = from;
      drawn = hall.time;
      brighten(under);
      if (dirty) {
        gl.bindTexture(gl.TEXTURE_2D, atlas);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, sheet);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
        dirty = false;
      }
      const bob = hall.still
          ? 0
          : Math.sin((stride / 0.72) * Math.PI * 2) * 0.022 * Math.min(1, Math.abs(vel.f) + Math.abs(vel.s)),
        view = {
          x: hall.x,
          z: hall.z,
          y: (hall.zone.floor?.(hall.x, hall.z) ?? 0) + (hall.zone.stoop ?? hall.eye) + bob,
          yaw: hall.yaw,
          pitch: hall.pitch,
          lens: hall.lens,
        };
      if (hall.watch && ++tick % 3 === 0) {
        scene(cctv, hall.watch(), 1);
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, cctv.f);
        gl.bindTexture(gl.TEXTURE_2D, live);
        gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, 192, 144);
      }
      if (hall.zone.water !== undefined) scene(mirror, view, 1, true);
      scene(main, view, canvas.width / canvas.height);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.disable(gl.DEPTH_TEST);
      const u = use("post");
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, main.t);
      gl.uniform1i(u.src, 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_3D, lut);
      gl.uniform1i(u.lut, 1);
      gl.uniform1f(u.fade, hall.fade);
      gl.uniform3f(u.to, ...hall.white);
      gl.uniform1f(u.spread, DEPTHS[depth].dots);
      gl.uniform1f(u.wash, hall.wash);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, before.t);
      gl.uniform1i(u.was, 2);
      gl.uniform1f(u.turned, turned);
      gl.bindVertexArray(flatV);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.activeTexture(gl.TEXTURE0);
    },
    need: (n) => need(n),
    brighten: () => brighten(),
    /** Resolves when there's light to see by, or after `ms` anyway. */
    async ready(ms) {
      await Promise.race([hall.lit?.wait, new Promise((done) => setTimeout(done, ms))]);
      if (hall.lit && !hall.lit.table) hall.colors(depth); // it's late, so make do with the usual ones
    },
  };
  const vel = { f: 0, t: 0, s: 0 };
  /** You've walked into something. If there's a way past it within a step to one side, go that way. */
  function around(v) {
    const [fx, fz] = [Math.sin(hall.yaw), -Math.cos(hall.yaw)];
    for (let off = 0.1; off < 0.9; off += 0.1)
      for (const side of [1, -1]) {
        const [sx, sz] = [-fz * side, fx * side];
        if (!hall.free(hall.x + sx * off + fx * 0.3, hall.z + sz * off + fz * 0.3)) continue;
        // and if you've met it at an angle, slide along it
        for (const [mx, mz] of [
          [sx, sz],
          [sx, 0],
          [0, sz],
        ]) {
          if (Math.hypot(mx, mz) < 0.6 || !hall.free(hall.x + mx * v, hall.z + mz * v)) continue;
          hall.x += mx * v;
          hall.z += mz * v;
          return v;
        }
      }
    return 0;
  }
  let walked = 0,
    drawn = 0,
    stride = 0,
    tick = 0,
    now = null;
  const use = (k) => {
    const g = prog[k];
    if (now !== g) {
      gl.useProgram(g.p);
      now = g;
    }
    return g.u;
  };
  const cell = (x, z) => hall.zone.cell(x, z);

  // --- chunks: walls, floors, light
  function raise(cx, cz) {
    const Z = hall.zone,
      h = Z.H ?? 2.7,
      b = new Build(hall),
      R = 7,
      N = CH + 2 * R,
      ox = cx * CH - R,
      oz = cz * CH - R,
      g = new Array(N * N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) g[j * N + i] = cell(ox + i, oz + j) || null;
    const G = (x, z) => g[(z - oz) * N + (x - ox)];
    let any = false;
    for (let j = 0; j < CH; j++)
      for (let i = 0; i < CH; i++) {
        const x = cx * CH + i,
          z = cz * CH + j,
          c = G(x, z);
        if (!c) continue;
        any = true;
        if (c.f !== null && c.f !== undefined) b.flat(x, z, c.y ?? 0, c.f, true, 0.96);
        if (!c.wet && Z.water !== undefined)
          for (const [dx, dz] of [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ])
            if (G(x + dx, z + dz)?.wet) {
              const X = x + dx * 0.5,
                W = z + dz * 0.5,
                tx = dz / 2,
                tz = -dx / 2;
              b.quad(
                [
                  [X - tx, -0.6, W - tz],
                  [X + tx, -0.6, W + tz],
                  [X + tx, 0, W + tz],
                  [X - tx, 0, W - tz],
                ],
                [
                  [0, 0.6],
                  [1, 0.6],
                  [1, 0],
                  [0, 0],
                ],
                c.f,
                dx,
                dz,
                0.8,
              );
            }
        const hh = c.h ?? h;
        if (c.c !== null && c.c !== undefined) b.flat(x, z, hh, c.c, false, c.c === layer.lamp ? 1 : 0.8, c.ch || 0);
        for (const [dx, dz] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const o = G(x + dx, z + dz);
          if (!o) {
            const w = Z.wall(x, z, dx, dz);
            if (w) b.wall(x, z, dx, dz, w, hh, 0, w.inset || 0);
          } else if ((o.h ?? h) < hh) {
            const y0 = o.h ?? h,
              X = x + dx * 0.5,
              W = z + dz * 0.5,
              tx = -dz / 2,
              tz = dx / 2;
            b.quad(
              [
                [X - tx, y0, W - tz],
                [X + tx, y0, W + tz],
                [X + tx, hh, W + tz],
                [X - tx, hh, W - tz],
              ],
              [
                [0, 1],
                [1, 1],
                [1, 1 - (hh - y0)],
                [0, 1 - (hh - y0)],
              ],
              Z.lintel ?? layer.jamb,
              -dx,
              -dz,
              0.86,
            );
          }
        }
      }
    const mine = (x, z) => Math.floor(x / CH) === cx && Math.floor(z / CH) === cz;
    Z.build?.(b, cx, cz, mine);
    hooks.dress?.(b, Z, mine);
    if (hall.lit) {
      const plan = any ? describe(cx, cz, G, b) : null;
      if (plan) hall.lit.plans.push(plan);
      hall.chunks.set(cx + "," + cz, { cx, cz, v: b.v.length ? vao(b.v) : null, solids: b.solids, plan });
      return;
    }
    // light, two samples to the meter, in four channels: steady and three that flicker
    const n = CH * 2,
      px = new Uint8Array(n * n * 4),
      lamps = [];
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const c = g[j * N + i];
        if (c?.lamp) lamps.push([ox + i, oz + j, c.lamp, c.ch || 0]);
      }
    const sees = (x0, z0, x1, z1) => {
      const d = Math.hypot(x1 - x0, z1 - z0),
        s = Math.ceil(d * 2.5);
      for (let k = 1; k < s; k++) {
        const t = k / s;
        if (!G(Math.round(x0 + (x1 - x0) * t), Math.round(z0 + (z1 - z0) * t))) return false;
      }
      return true;
    };
    const val = new Float32Array(n * n * 4),
      ok = new Uint8Array(n * n),
      base = Z.base ?? 0.1;
    if (any || lamps.length)
      for (let j = 0; j < n; j++)
        for (let i = 0; i < n; i++) {
          const x = cx * CH - 0.5 + (i + 0.5) / 2,
            z = cz * CH - 0.5 + (j + 0.5) / 2,
            c = G(Math.round(x), Math.round(z));
          if (!c) continue;
          ok[j * n + i] = 1;
          const o = (j * n + i) * 4;
          let near = 1;
          for (const [a, d] of [
            [0.55, 0],
            [-0.55, 0],
            [0, 0.55],
            [0, -0.55],
          ])
            if (!G(Math.round(x + a), Math.round(z + d))) near -= 0.13;
          val[o] = base * near + (c.glow || 0);
          for (const [lx, lz, p, ch] of lamps) {
            const d2 = (lx - x) ** 2 + (lz - z) ** 2;
            if (d2 > 46 || !sees(x, z, lx, lz)) continue;
            val[o + ch] += ((p * near) / (1 + d2 * 0.42)) * (1 - d2 / 46) ** 2;
          }
        }
    for (let pass = 0; pass < 2; pass++) {
      const add = [];
      for (let j = 0; j < n; j++)
        for (let i = 0; i < n; i++) {
          const k = j * n + i;
          if (ok[k]) continue;
          let c = 0;
          const s = [0, 0, 0, 0];
          for (const [a, d] of [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ]) {
            const I = i + a,
              J = j + d;
            if (I < 0 || J < 0 || I >= n || J >= n || !ok[J * n + I]) continue;
            c++;
            for (let q = 0; q < 4; q++) s[q] += val[(J * n + I) * 4 + q];
          }
          if (c) add.push([k, s.map((v) => v / c)]);
        }
      for (const [k, s] of add) {
        ok[k] = 1;
        val.set(s, k * 4);
      }
    }
    for (let i = 0; i < px.length; i++) px[i] = clamp(val[i], 0, 1) * 255;
    const m = LM / n,
      X = ((cx % m) + m) % m,
      Y = ((cz % m) + m) % m;
    gl.bindTexture(gl.TEXTURE_2D, light);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, X * n, Y * n, n, n, gl.RGBA, gl.UNSIGNED_BYTE, px);
    hall.chunks.set(cx + "," + cz, { cx, cz, v: b.v.length ? vao(b.v) : null, solids: b.solids });
  }
  /** What the light needs to know about a chunk: where the air is, what's around it, and what's giving off light. */
  function describe(cx, cz, G, b) {
    const Z = hall.zone;
    const h = Z.H ?? 2.7;
    const tint = Z.lamp ?? [1.02, 1, 0.93];
    const cells = [];
    const lamps = b.lamps;
    const shut = [layer.door1, layer.door2, layer.door3];
    for (let z = cz * CH; z < cz * CH + CH; z++)
      for (let x = cx * CH; x < cx * CH + CH; x++) {
        const c = G(x, z);
        if (!c) continue;
        const walls = [];
        for (const [dx, dz] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ])
          if (!G(x + dx, z + dz)) walls.push([dx, dz, Z.wall(x, z, dx, dz) || shut]);
        cells.push([x, z, c.f ?? layer.deep, c.c ?? layer.plaster, c.h ?? h, walls]);
        if (c.under) lamps.push({ x, z, y: 0.02, up: true, color: [1.4, 6.2, 6.6], ch: 0 });
        if (c.lamp) {
          const p = c.lamp * (Z.bright ?? 1) * 17;
          lamps.push({
            x,
            z,
            y: c.c === layer.lamp ? (c.h ?? h) : (c.h ?? h) - 0.4,
            bulb: c.c !== layer.lamp,
            color: tint.map((v) => v * p),
            ch: c.ch || 0,
          });
        }
      }
    return { cx, cz, cells, props: b.props, lamps };
  }
  function need(limit = 1) {
    // raise what's near and missing, nearest first; let go of what's far
    const R = hall.zone.view ?? 3,
      cx = Math.floor((hall.x + 0.5) / CH),
      cz = Math.floor((hall.z + 0.5) / CH),
      want = [];
    for (let i = -R; i <= R; i++)
      for (let j = -R; j <= R; j++)
        if (i * i + j * j <= (R + 0.5) ** 2 && !hall.chunks.has(cx + i + "," + (cz + j)))
          want.push([i * i + j * j, cx + i, cz + j]);
    want.sort((a, b) => a[0] - b[0]);
    for (const [, a, b] of want.slice(0, limit)) raise(a, b);
    const lit = hall.lit;
    if (lit && (lit.plans.length || lit.at !== cx + "," + cz)) {
      lit.at = cx + "," + cz;
      tell({ at: [cx, cz, hall.zone.span ? 99 : 1], plans: lit.plans.splice(0) });
    }
    for (const [k, c] of hall.chunks)
      if (Math.max(Math.abs(c.cx - cx), Math.abs(c.cz - cz)) > R + 1) {
        if (c.v) {
          gl.deleteVertexArray(c.v.a);
          gl.deleteBuffer(c.v.b);
        }
        hall.chunks.delete(k);
      }
  }
  hall.tend = () => hall.zone && need(1);

  // --- one view of the place
  function scene(to, v, aspect, flip = false) {
    const Z = hall.zone,
      tall = aspect < 1,
      half = Math.tan(((v.fov ?? (tall ? 78 : 62)) * Math.PI) / 360),
      A2 = to.w / to.h,
      fx = 1 / (half * A2),
      fy = 1 / half,
      near = 0.05,
      far = 160,
      cy = Math.cos(v.yaw),
      sy2 = Math.sin(v.yaw),
      cp = Math.cos(v.pitch),
      sp = Math.sin(v.pitch),
      lx = v.lens?.[0] || 0,
      ly = v.lens?.[1] || 0;
    const r = [cy, 0, sy2],
      u = [-sy2 * sp, cp, cy * sp],
      f = [sy2 * cp, sp, -cy * cp],
      e = [v.x, v.y, v.z],
      dot = (a) => a[0] * e[0] + a[1] * e[1] + a[2] * e[2]; // camera looks along f
    const V = [r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -dot(r), -dot(u), dot(f), 1],
      P = [
        fx,
        0,
        0,
        0,
        0,
        fy,
        0,
        0,
        lx,
        ly,
        -(far + near) / (far - near),
        -1,
        0,
        0,
        (-2 * far * near) / (far - near),
        0,
      ],
      M = new Float32Array(16);
    for (let c = 0; c < 4; c++)
      for (let q = 0; q < 4; q++) {
        let s = 0;
        for (let k = 0; k < 4; k++) s += P[k * 4 + q] * V[c * 4 + k];
        M[c * 4 + q] = s;
      }
    if (flip) {
      const F = 2 * Z.water;
      for (let q = 0; q < 4; q++) {
        M[12 + q] += M[4 + q] * F;
        M[4 + q] = -M[4 + q];
      }
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, to.f);
    gl.viewport(0, 0, to.w, to.h);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    const power = Z.sky ? 1 : hall.power,
      fog = Z.fog.map((c, i) => c * power + [0.035, 0.028, 0.06][i] * (1 - power));
    // as far as you can see, everything's this color
    const distance = hall.lit ? fog.map((c) => film(c ** 2.2 * (Z.haze ?? 0.16)) / 255) : fog;
    gl.clearColor(...distance, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (Z.sky) {
      const s = use("sky");
      gl.disable(gl.DEPTH_TEST);
      gl.uniform4f(s.view, v.yaw, flip ? -v.pitch : v.pitch, half * A2, half);
      gl.uniform2f(s.lens, lx, ly);
      gl.uniform3f(s.a, ...Z.sky[0]);
      gl.uniform3f(s.b, ...Z.sky[1]);
      gl.uniform3f(s.c, ...Z.sky[2]);
      gl.uniform1f(s.sun, Z.sun ? 1 : 0);
      gl.uniform1f(s.stars, Z.stars ?? (Z.sun ? 1 : 0));
      gl.uniform1f(s.clouds, Z.clouds ?? 0);
      gl.uniform3f(s.land, ...(Z.land ?? [-1, 0, 0]));
      gl.uniform1f(s.time, hall.time);
      gl.bindVertexArray(flatV);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.enable(gl.DEPTH_TEST);
    }
    const s = use("room");
    gl.enable(gl.CULL_FACE);
    gl.frontFace(flip ? gl.CW : gl.CCW);
    gl.uniformMatrix4fv(s.vp, false, M);
    gl.uniform3f(s.eye, v.x, v.y, v.z);
    gl.uniform3f(s.fog, ...fog);
    gl.uniform1f(s.fogd, (Z.fogd ?? 0.0016) * (0.1 + 0.9 * power));
    gl.uniform3f(s.lamp, ...(Z.lamp ?? [1.02, 1, 0.93]));
    gl.uniform3f(s.shade, ...(Z.shade ?? [0.16, 0.12, 0.22]));
    gl.uniform4f(s.flick, ...hall.flick);
    gl.uniform1f(s.clip, flip ? 1 : 0);
    gl.uniform1f(s.still, 1);
    gl.uniform1f(s.power, power);
    gl.uniform1f(s.follow, Z.follow || 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
    gl.uniform1i(s.tex, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, atlas);
    gl.uniform1i(s.atlas, 1);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, live);
    gl.uniform1i(s.live, 2);
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, light);
    gl.uniform1i(s.light, 3);
    if (to === cctv) {
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, atlas);
    }
    gl.activeTexture(gl.TEXTURE4);
    gl.bindTexture(gl.TEXTURE_3D, air);
    gl.uniform1i(s.air, 4);
    const lit = hall.lit;
    // outdoors there aren't any, and it has to be told so, or it'll go on using the last room's
    if (lit) gl.uniform4f(s.boxes, 1 / (CH * lit.size[0]), 1 / (CH * lit.size[1]), lit.tall, lit.deck);
    else gl.uniform4f(s.boxes, 0, 0, 0, 1);
    gl.uniform1f(s.half_, lit ? 0.5 / lit.grain : 0);
    gl.uniform1f(s.bright, Z.expose ?? 1);
    gl.uniform1f(s.haze, Z.haze ?? 0.16);
    gl.uniform1f(s.flicker, hall.flick[(lit && Z.unsteady ? Z.unsteady(v.x, v.z) : 1) - 1] ?? 1);
    gl.uniform4f(s.at, 0, 0, 0, 1);
    gl.uniform2f(s.rot, 1, 0);
    gl.uniform3f(s.tint, 1, 1, 1);
    for (const c of hall.chunks.values()) {
      if (!c.v) continue;
      const X = (c.cx + 0.5) * CH - v.x,
        W = (c.cz + 0.5) * CH - v.z,
        along = X * sy2 - W * cy,
        side = X * cy + W * sy2;
      if (along < -12 || Math.abs(side) > (along + 12) * half * A2 * 1.05 + 13 + Math.abs(lx) * 12) continue;
      if (Z.unsteady) gl.uniform1f(s.flicker, hall.flick[Z.unsteady((c.cx + 0.5) * CH, (c.cz + 0.5) * CH) - 1]);
      gl.bindVertexArray(c.v.a);
      gl.drawArrays(gl.TRIANGLES, 0, c.v.n);
    }
    gl.uniform1f(s.still, 0);
    for (const o of hall.loose) {
      if (!o.on || (o.only && o.only !== (to === cctv ? "cctv" : "eye"))) continue;
      const yaw = o.face ? -v.yaw : o.yaw;
      gl.uniform4f(s.at, o.x, o.y, o.z, o.size);
      gl.uniform2f(s.rot, Math.cos(yaw), Math.sin(yaw));
      gl.uniform3f(s.tint, ...o.tint);
      if (o.thin) gl.disable(gl.CULL_FACE);
      gl.bindVertexArray(o.a);
      gl.drawArrays(gl.TRIANGLES, 0, o.n);
      if (o.thin) gl.enable(gl.CULL_FACE);
    }
    gl.disable(gl.CULL_FACE);
    gl.frontFace(gl.CCW);
    if (Z.water !== undefined && !flip) {
      const w = use("water"),
        y = Z.water,
        R = 90;
      if (!pool) {
        pool = { a: gl.createVertexArray(), b: gl.createBuffer() };
      }
      gl.bindVertexArray(pool.a);
      gl.bindBuffer(gl.ARRAY_BUFFER, pool.b);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([v.x - R, y, v.z + R, v.x + R, y, v.z + R, v.x - R, y, v.z - R, v.x + R, y, v.z - R]),
        gl.DYNAMIC_DRAW,
      );
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      gl.uniformMatrix4fv(w.vp, false, M);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, mirror.t);
      gl.uniform1i(w.refl, 1);
      gl.uniform1i(w.tex, 0);
      gl.uniform1f(w.deep, layer.deep);
      gl.uniform1f(w.time, hall.time);
      gl.uniform3f(w.eye, v.x, v.y, v.z);
      gl.uniform3f(w.fog, ...distance);
      gl.uniform1f(w.fogd, Z.fogd ?? 0.0016);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    gl.activeTexture(gl.TEXTURE0);
  }
  let pool = null;
  return hall;
}
