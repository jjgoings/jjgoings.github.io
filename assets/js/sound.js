/* All of it is made on the spot; there isn't a single recording in the building. It's off until somebody asks.

   Levels are in decibels below full scale. ROOMS sets how loud each place's hum and air are on average. In SOUNDS, the
   first number is a trim, chosen by rendering each sound and measuring its peak: quiet for a click, more for a bell. */

const gainOf = (db) => 10 ** (db / 20);

/*            hum, air, and where the air stops being audible (Hz) */
const ROOMS = {
  hall: [-40, -46, 700],
  open: [-43, -44, 500],
  elevator: [-46, -48, 300],
  stacks: [-41, -48, 420],
  sea: [-99, -42, 900],
  unfinished: [-99, -42, 1000],
  home: [-52, -54, 400],
  outside: [-99, -44, 1800],
  field: [-99, -39, 950],
  desk: [-46, -52, 500],
  dark: [-99, -56, 300],
  off: [-99, -99, 300],
};
const HUM = [
  // B flat, and what sits on top of it. The lower ones are for headphones and the upper ones for phones
  [58.27, 0.3],
  [116.54, 0.42],
  [174.8, 0.1],
  [233.1, 0.2],
  [466.2, 0.05],
];
const MASTER = 0.9;

let ctx = null;
let out; // everything ends up here
let wet; // the empty building: anything sent here echoes
let hum, air, airCut;
let voices = [];
let on = false;
let place = "hall";
let tune = null;
const now = () => ctx.currentTime;

function start() {
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (navigator.audioSession) navigator.audioSession.type = "playback"; // or an iPhone set to silent wouldn't make a sound
  out = new GainNode(ctx, { gain: 0 });
  const limit = new DynamicsCompressorNode(ctx, { threshold: -7, knee: 4, ratio: 14, attack: 0.002, release: 0.14 });
  out.connect(limit).connect(ctx.destination);

  // two and a half seconds of decaying noise, duller as it goes, is what a long hall does to a sound
  const length = Math.round(ctx.sampleRate * 2.5);
  const tail = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = tail.getChannelData(c);
    let dull = 0;
    for (let i = 0; i < length; i++) {
      const t = i / length;
      dull += ((Math.random() * 2 - 1) * (1 - t) ** 3.4 - dull) * (0.75 - 0.6 * t);
      d[i] = dull;
    }
  }
  wet = new GainNode(ctx, { gain: 0.5 });
  wet.connect(new ConvolverNode(ctx, { buffer: tail })).connect(out);

  hum = new GainNode(ctx, { gain: 0 });
  hum.connect(out);
  const loud = Math.sqrt(HUM.reduce((s, [, g]) => s + (g * g) / 2, 0));
  voices = HUM.map(([frequency, g]) => {
    const o = new OscillatorNode(ctx, { frequency, detune: Math.random() * 4 - 2 });
    o.connect(new GainNode(ctx, { gain: g / loud })).connect(hum);
    o.start();
    return o;
  });

  // air: noise with less in it the higher you go
  const breath = ctx.createBuffer(1, ctx.sampleRate * 5, ctx.sampleRate);
  const d = breath.getChannelData(0);
  let slow = 0;
  let sum = 0;
  for (let i = 0; i < d.length; i++) {
    slow = slow * 0.94 + (Math.random() * 2 - 1) * 0.3;
    d[i] = slow;
    sum += slow * slow;
  }
  const level = 1 / Math.sqrt(sum / d.length);
  const noise = new AudioBufferSourceNode(ctx, { buffer: breath, loop: true });
  airCut = new BiquadFilterNode(ctx, { type: "lowpass", frequency: 420 });
  air = new GainNode(ctx, { gain: 0 });
  noise
    .connect(new BiquadFilterNode(ctx, { type: "highpass", frequency: 130 }))
    .connect(airCut)
    .connect(new GainNode(ctx, { gain: level * 1.5 }))
    .connect(air)
    .connect(out);
  noise.start();
}
function settle() {
  if (!ctx) return;
  const [h, a, cut] = ROOMS[place] || ROOMS.hall;
  const t = now() + 0.02;
  hum.gain.setTargetAtTime(gainOf(h), t, 0.6);
  air.gain.setTargetAtTime(gainOf(a), t, 0.6);
  airCut.frequency.setTargetAtTime(cut, t, 0.8);
}

/* ---- the two things that every sound is made of. `bus` is the sound being made, with its trim */
let bus = null;
/** A note: from f to `to`, over `len` seconds, `at` seconds from now. */
function tone(f, len, { type = "sine", g = 0.1, a = 0.004, to = f, echo = 0, at = 0, cut = 0 } = {}) {
  const t = now() + at;
  const o = new OscillatorNode(ctx, { type, frequency: f });
  const v = new GainNode(ctx, { gain: 0.0001 });
  o.frequency.setValueAtTime(f, t);
  if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + len);
  v.gain.setValueAtTime(0.0001, t);
  v.gain.exponentialRampToValueAtTime(g, t + a);
  v.gain.exponentialRampToValueAtTime(0.0001, t + len);
  (cut ? o.connect(new BiquadFilterNode(ctx, { type: "lowpass", frequency: cut })) : o).connect(v);
  send(v, echo);
  o.start(t);
  o.stop(t + len + 0.05);
}
/** A burst of noise around f, dying away over `len` seconds. */
function hiss(len, { f = 900, q = 0.8, g = 0.12, echo = 0, at = 0, a = 0, type = "bandpass" } = {}) {
  const n = Math.ceil(ctx.sampleRate * len);
  const rise = a * ctx.sampleRate;
  const buffer = ctx.createBuffer(1, n, ctx.sampleRate);
  const d = buffer.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2 * (i < rise ? i / rise : 1);
  const v = new GainNode(ctx, { gain: g });
  const s = new AudioBufferSourceNode(ctx, { buffer });
  s.connect(new BiquadFilterNode(ctx, { type, frequency: f, Q: q })).connect(v);
  send(v, echo);
  s.start(now() + at);
}
function send(v, echo) {
  v.connect(bus.dry);
  if (echo) v.connect(new GainNode(ctx, { gain: echo })).connect(bus.wet);
}

const STEPS = {
  carpet: () => hiss(0.09, { f: 260, g: 0.6, type: "lowpass" }),
  lino: () => hiss(0.05, { f: 1300, g: 0.4, echo: 0.3 }),
  steel: () => hiss(0.07, { f: 800, g: 0.4, echo: 0.6 }),
  cement: () => hiss(0.06, { f: 700, g: 0.4, echo: 0.8 }),
  tile: () => hiss(0.05, { f: 1900, g: 0.3, echo: 1.2 }),
  grass: () => hiss(0.11, { f: 2400, g: 0.15, q: 0.5 }),
  wood: () => {
    tone(120, 0.07, { g: 0.14, to: 80 });
    hiss(0.04, { f: 900, g: 0.12 });
  },
};
const HELLO = [
  [174.6, 0],
  [220, 0.12],
  [261.6, 0.24],
  [329.6, 0.36],
  [392, 0.5],
  [523.3, 0.7],
];
const SOUNDS = {
  click: [-3, () => hiss(0.02, { f: 2600 })],
  open: [
    -4,
    () => {
      tone(392, 0.09, { type: "triangle" });
      tone(587, 0.12, { type: "triangle", at: 0.06 });
    },
  ],
  shut: [
    -4,
    () => {
      tone(440, 0.08, { type: "triangle" });
      tone(294, 0.12, { type: "triangle", at: 0.06 });
    },
  ],
  oops: [
    -4,
    () => {
      tone(233, 0.25, { type: "triangle" });
      tone(220, 0.3, { type: "triangle", g: 0.08, at: 0.02 });
    },
  ],
  msg: [
    -2,
    () => {
      tone(988, 0.09, { type: "triangle" });
      tone(1319, 0.16, { type: "triangle", g: 0.09, at: 0.08 });
    },
  ],
  step: [-9, (floor) => STEPS[floor]?.()],
  bell: [
    -1,
    () => {
      tone(2093, 1.6, { echo: 0.4 });
      tone(4310, 0.9, { g: 0.045, echo: 0.4 });
      tone(6900, 0.4, { g: 0.02, echo: 0.4 });
    },
  ],
  ding: [
    -3,
    () => {
      tone(784, 1.6, { echo: 0.5 });
      tone(1568, 0.8, { g: 0.03, echo: 0.5 });
      tone(622, 2, { g: 0.08, echo: 0.5, at: 0.42 });
    },
  ],
  drip: [-3, () => tone(1300, 0.13, { to: 520, echo: 1.6 })],
  knock: [
    -2,
    () => {
      for (const at of [0, 0.17, 0.36]) {
        tone(190, 0.08, { g: 0.2, to: 100, at, echo: 0.3 });
        hiss(0.03, { f: 800, g: 0.3, at });
      }
    },
  ],
  door: [
    -2,
    () => {
      tone(110, 0.5, { type: "sawtooth", g: 0.03, to: 170, cut: 700 });
      hiss(0.12, { f: 400, g: 0.5, at: 0.5, type: "lowpass", echo: 0.5 });
    },
  ],
  clunk: [
    -3,
    () => {
      hiss(0.05, { f: 1500, g: 0.3, echo: 0.9 });
      tone(98, 0.3, { g: 0.22, to: 55, echo: 0.7 });
    },
  ],
  phone: [
    5,
    () => {
      for (let k = 0; k < 14; k++)
        tone(k & 1 ? 1020 : 820, 0.05, { type: "square", g: 0.05, at: k * 0.05, echo: 0.5, cut: 2400 });
    },
  ],
  squeak: [
    -2,
    () => {
      tone(620, 0.16, { type: "sawtooth", to: 1240, cut: 2600 });
      tone(1100, 0.12, { type: "sawtooth", g: 0.07, to: 700, at: 0.15, cut: 2400 });
    },
  ],
  creak: [
    5,
    () => {
      for (let k = 0; k < 9; k++)
        tone(210 + ((k * 97) % 160), 0.34, {
          type: "sawtooth",
          g: 0.04,
          a: 0.03,
          to: 330 + ((k * 61) % 190),
          at: k * 0.07,
          cut: 1500,
          echo: 0.3,
        });
    },
  ],
  gust: [
    5,
    () => {
      hiss(1.5, { f: 520, q: 0.7, g: 0.4, a: 0.6 });
      hiss(1.1, { f: 1300, q: 1.2, g: 0.12, a: 0.5, at: 0.15 });
    },
  ],
  chain: [
    -4,
    () => {
      // seven ions, one after another, and then together
      for (let k = 0; k < 7; k++)
        for (const at of [k * 0.17, 1.4 + k * 0.09, 2.2])
          tone(392 * 2 ** ([0, 2, 4, 7, 9, 12, 14][k] / 12), 1.2, { g: 0.05, a: 0.01, at, echo: 0.8 });
    },
  ],
  start: [
    2,
    () => {
      // the machine: a relay, a beep, and the disk getting up to speed
      hiss(0.03, { f: 1800, g: 0.3 });
      tone(880, 0.13, { type: "square", g: 0.03, at: 0.12, cut: 2600 });
      tone(92, 2.4, { type: "sawtooth", g: 0.03, to: 236, a: 0.8, at: 0.3, cut: 700 });
      for (let k = 0; k < 9; k++)
        hiss(0.02, { f: 900 + ((k * 377) % 700), g: 0.14, at: 1 + k * 0.13 + ((k * 7) % 5) * 0.02 });
    },
  ],
  hello: [
    -3,
    () => {
      for (const [f, at] of HELLO) {
        tone(f, 3.4 - at, { type: "triangle", g: 0.05, a: 0.5, at, echo: 0.8, cut: 1500 });
        tone(f * 1.004, 3.4 - at, { g: 0.04, a: 0.6, at, echo: 0.8 });
      }
    },
  ],
  line: [
    1,
    () => {
      // dialling somebody's home page
      let at = 0;
      for (const f of [1209, 697, 1336, 941, 1477, 770]) {
        tone(f, 0.08, { g: 0.05, at });
        tone(f * 0.62, 0.08, { g: 0.05, at });
        at += 0.12;
      }
      tone(2100, 0.7, { g: 0.03, at: at + 0.25 });
      at += 1;
      for (let k = 0; k < 16; k++, at += 0.055)
        tone(980 + ((k * 733) % 1500), 0.06, { type: "square", g: 0.02, at, cut: 3000 });
      hiss(1.1, { f: 1800, q: 0.4, g: 0.08, at });
    },
  ],
  // heard from a long way off, mostly: see far()
  stopping: [
    0,
    () => {
      for (const at of [0, 0.62, 1.22, 1.86]) hiss(0.07, { f: 420, g: 0.5, at, echo: 1, type: "lowpass" });
    },
  ],
  typing: [
    -2,
    () => {
      for (const at of [0, 0.13, 0.22, 0.38, 0.47, 0.6, 0.66, 0.85, 1.15, 1.23])
        hiss(0.018, { f: 2300, g: 0.2, at, echo: 0.4 });
    },
  ],
  hammer: [
    -4,
    () => {
      hiss(0.03, { f: 1700, g: 0.5, echo: 1 });
      tone(310, 0.18, { g: 0.12, to: 240, echo: 1 });
    },
  ],
  kettle: [
    0,
    () => {
      hiss(2.4, { f: 3200, q: 0.6, g: 0.1, a: 0.5, echo: 0.2 });
      tone(86, 1.6, { g: 0.05, a: 0.3 });
    },
  ],
  humming: [
    2,
    () => {
      // the first line of something
      for (const [f, at, len] of [
        [233.1, 0, 0.7],
        [261.6, 0.7, 0.5],
        [293.7, 1.2, 0.9],
        [233.1, 2.3, 1.1],
      ])
        tone(f, len, { type: "triangle", g: 0.05, a: 0.12, at, cut: 520, echo: 0.5 });
    },
  ],
  rewind: [-3, () => tone(300, 0.7, { type: "sawtooth", to: 1800, cut: 2000 })],
};
function make([trim, sound], args, dry = 0, echo = 0) {
  if (!on) return;
  bus = { dry: new GainNode(ctx, { gain: gainOf(trim + dry) }), wet: new GainNode(ctx, { gain: gainOf(trim + echo) }) };
  bus.dry.connect(out);
  bus.wet.connect(wet);
  sound(...args);
  bus = null;
}
export const play = Object.fromEntries(
  Object.entries(SOUNDS).map(([name, sound]) => [name, (...args) => make(sound, args)]),
);
/** The same sound, from a few rooms away: what's left of it is mostly echo. */
export const far = (name) => make(SOUNDS[name], [], -20, -4);

/* ---- the elevator's music: four chords, slowed down until they gave up */
const CHORDS = [
  [58, 65, 69, 74, 77],
  [57, 64, 67, 72, 76],
  [55, 62, 65, 70, 74, 81],
  [53, 60, 64, 69, 72],
];
const BEAT = 0.94;
const MUSIC = -7; // a trim, like the others
const hz = (note) => 440 * 2 ** ((note - 69) / 12);

function music(wanted) {
  if (tune) {
    clearInterval(tune.timer);
    const { bus: old, sag } = tune;
    old.gain.setTargetAtTime(0, now(), 0.4);
    setTimeout(() => (old.disconnect(), sag.stop()), 2500);
    tune = null;
  }
  if (!wanted || !on) return;
  const tape = new GainNode(ctx, { gain: 0 });
  tape.gain.setTargetAtTime(gainOf(MUSIC), now(), 0.5);
  tape.connect(out);
  tape.connect(new GainNode(ctx, { gain: 0.9 })).connect(wet);
  const dull = new BiquadFilterNode(ctx, { type: "lowpass", frequency: 1500 });
  dull.connect(tape);
  const sag = new OscillatorNode(ctx, { frequency: 0.31 }); // the tape's stretched
  const depth = new GainNode(ctx, { gain: 13 });
  sag.connect(depth);
  sag.start();
  let bar = 0;
  let next = now() + 0.15;
  const note = (n, t, len, g, type = "triangle") => {
    for (const detune of [-5, 5]) {
      const o = new OscillatorNode(ctx, { type, frequency: hz(n), detune });
      const v = new GainNode(ctx, { gain: 0.0001 });
      depth.connect(o.detune);
      v.gain.setValueAtTime(0.0001, t);
      v.gain.exponentialRampToValueAtTime(g, t + 0.03);
      v.gain.exponentialRampToValueAtTime(g * 0.35, t + len * 0.5);
      v.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(v).connect(dull);
      o.start(t);
      o.stop(t + len + 0.05);
    }
  };
  const go = () => {
    while (next < now() + 1.4) {
      const c = CHORDS[bar % 4];
      note(c[0] - 12, next, BEAT * 3.6, 0.07, "sine");
      c.slice(1).forEach((m, i) => {
        note(m, next + BEAT * 0.5 + i * 0.03, BEAT * 1.4, 0.026);
        note(m, next + BEAT * 2.5 + i * 0.03, BEAT * 1.2, 0.02);
      });
      if (bar % 2)
        for (let k = 0; k < 3; k++)
          if (Math.random() < 0.7)
            note(
              c[1 + Math.floor(Math.random() * (c.length - 1))] + 12,
              next + BEAT * (1 + k * 0.75),
              BEAT * 1.6,
              0.02,
              "sine",
            );
      next += BEAT * 4;
      bar++;
    }
  };
  go();
  tune = { bus: tape, sag, timer: setInterval(go, 500) };
}

export const sound = {
  get on() {
    return on;
  },
  toggle() {
    if (!ctx) start();
    on = !on;
    ctx.resume?.();
    out.gain.setTargetAtTime(on ? MASTER : 0, now(), on ? 0.15 : 0.08);
    settle();
    music(hasMusic());
    if (on) play.hello();
    return on;
  },
  /** Which room you're in, and how many sizes down: a smaller building hums higher. */
  at(room, smaller = 0) {
    const was = place;
    place = room;
    if (!ctx) return;
    for (const v of voices) v.detune.setTargetAtTime(smaller * 700, now(), 0.4);
    settle();
    if (was !== room) music(hasMusic());
  },
};
const hasMusic = () => on && ["elevator", "unfinished"].includes(place);
document.addEventListener("visibilitychange", () => {
  if (ctx && on) out.gain.setTargetAtTime(document.hidden ? 0 : MASTER, now(), 0.2);
});
