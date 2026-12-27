/* Getting up from the desk: moving about, what's in reach, and what happens as time passes.
   The engine is hall.js, the rooms are floors.js, field.js and small.js, and the things in them are props.js. */
import { open as build, layer as L, hash, clamp, mix } from "./hall.js";
import * as F from "./floors.js";
import { helium } from "./helium.js";
import { MONO, letter } from "./letters.js";
import * as W from "./words.js";
import { hour, shelf, site } from "./props.js";
import * as Field from "./field.js";
import * as Small from "./small.js";
import {
  $,
  $$,
  el,
  quiet,
  step,
  stepped,
  unstep,
  room,
  state,
  save,
  noticed,
  number,
  span,
  caption,
  captioned,
  say,
  sticky,
  open,
  frame,
  close,
  discard,
  carry,
  front,
  focus,
  turn,
  still,
  small,
  spend,
  square,
} from "./os.js";
import { sound, play, far } from "./sound.js";
import { files } from "./programs.js";
import * as season from "./season.js";

const canvas = $("#hall"),
  act = $("#act"),
  panel = $("#panel"),
  tell = $("#tell"),
  said = $("span", act);
export { leave };
export let hall = null,
  walking = false;
let floor = "2s",
  spots = [],
  here = null,
  balloon,
  double, // the same balloon, somewhere else
  you,
  ghost,
  other,
  bubble,
  held = false,
  loops = 0,
  energy = 0, // where the elevator is; it waits on 2s
  riding = null,
  touched = performance.now(), // when anybody last did anything
  nextWord = 14,
  wall = { x: 0, z: -1.2 },
  busy = false,
  trip = 0, // goes up each time you sit back down, so that nothing begun on one walk can finish on the next
  someone = null,
  lever = null,
  twin = 0,
  near = 7.6;

/* ---- floors */
const fogs = () => {
  const t = hour();
  return t > 21 || t < 5
    ? { fog: [0.27, 0.19, 0.34], fogd: 0.0009 }
    : t > 9 && t < 15
      ? { fog: [0.93, 0.84, 0.78], fogd: 0.0009 }
      : { fog: [0.93, 0.64, 0.64], fogd: 0.001 };
};
const zones = {},
  zone = (id) =>
    (zones[id] ??= {
      "2s": () => Object.assign(F.front(site), fogs()),
      "2p": F.openplan,
      "3s": () => F.breakroom(site),
      "3p": () => F.stacks(site),
      "3d": F.unfinished,
      "1s": () => F.home(site),
      "−37,558": F.sea,
      0: F.outside,
      137: F.coupling,
      elevator: F.elevator,
      field: () => Field.field(hour()),
      small: () => Small.small(site, fogs()),
    }[id]());
const starts = {
  "2s": { x: 0, z: 0.6, yaw: 0 },
  "2p": { x: 0.6, z: 3.1, yaw: 0 },
  "3s": { x: 0, z: 6.3, yaw: 0 },
  "3p": { x: 0, z: 3.1, yaw: 0 },
  "3d": { x: 0, z: 1.8, yaw: 0 },
  "1s": { x: 0, z: 5, yaw: 0 },
  "−37,558": { x: 0, z: 4.3, yaw: 0 },
  0: { x: 0, z: 1.8, yaw: 0 },
  137: { x: 0, z: 0.5, yaw: 0 },
  elevator: { x: 0, z: 0.7, yaw: 0 },
  field: { x: 0, z: 1.9, yaw: 0 },
  small: { x: 0, z: 1.6, yaw: 0 },
};
const place = {
  "2s": "hall",
  "2p": "open",
  "3s": "hall",
  "3p": "stacks",
  "3d": "unfinished",
  "1s": "home",
  "−37,558": "sea",
  0: "outside",
  137: "hall",
  elevator: "elevator",
  field: "field",
  small: "hall",
};
const heard = (id) => (hall.powerTo || ["elevator", "3d", "0", "field"].includes(id) ? place[id] : "dark");
export function go(id, at = {}) {
  floor = id;
  seated = 0;
  if (id === "field") delete zones.field; // the weather may have changed
  const Z = zone(id);
  hall.load(Z, { ...starts[id], pitch: 0, ...at });
  furnish(id);
  if (id === "field") Field.furnish(hall, Z);
  if (id === "small") Small.furnish(hall, figure);
  relist();
  panel.hidden = id !== "elevator";
  document.body.classList.toggle("riding", id === "elevator");
  hall.wash = 0;
  hall.flick[2] = 1;
  if (walking) sound.at(heard(id), id === "small" ? Small.depth() : 0);
  if (id === "elevator") elevator();
}
/** Something for a moment from now, unless you've left by then. Resolves to whether you were still there for it. */
const later = async (ms, job, anywhere) => {
  const [mine, where] = [trip, floor];
  await new Promise((done) => setTimeout(done, ms));
  const here = walking && trip === mine && (anywhere || floor === where);
  if (here) job?.();
  return here;
};
/** Lights down. Resolves to whether you're still on the same walk as when they started to go. */
const dim = async (ms = 420) => {
  const mine = trip;
  hall.fadeTo = 1;
  await new Promise((done) => setTimeout(done, still ? 60 : ms));
  return walking && mine === trip;
};
/** And up again, once there's light to see by. */
const show = async () => {
  const [zone, mine] = [hall.zone, trip];
  await hall.ready(4000);
  if (hall.zone !== zone || trip !== mine) return false;
  hall.fadeTo = 0;
  return true;
};
export async function pass(id, at, then) {
  if (busy || !walking) return;
  busy = true;
  bound = null;
  act.hidden = true;
  if (!(await dim())) return;
  go(id, at);
  if (!(await show())) return;
  busy = false;
  then?.();
}

/** Somebody, from a distance: a shape, always facing you. `only` is who can see it: your eye, or the security camera. */
const figure = (only) => {
  const o = hall.object((b) => {
    const r = hall.paint("figure", 64, 150, (g) => {
      g.fillStyle = "#2a1d38";
      g.beginPath();
      g.ellipse(32, 16, 11, 14, 0, 0, 7);
      g.fill();
      g.beginPath();
      g.moveTo(26, 26);
      g.quadraticCurveTo(8, 32, 8, 56);
      g.lineTo(11, 92);
      g.lineTo(18, 92);
      g.lineTo(20, 148);
      g.lineTo(30, 148);
      g.lineTo(32, 98);
      g.lineTo(34, 148);
      g.lineTo(44, 148);
      g.lineTo(46, 92);
      g.lineTo(53, 92);
      g.lineTo(56, 56);
      g.quadraticCurveTo(56, 32, 38, 26);
      g.fill();
    });
    b.pic(r, 0, 0, 0, 0.72, 1.72);
  });
  return Object.assign(o, { face: true, thin: true, on: false, only });
};

function furnish(id) {
  const Z = hall.zone,
    H = Z.H ?? 2.7;
  const dressed = season.balloon(hall);
  const { flipped, twice } = season.now() ?? {};
  const way = flipped ? -1 : 1; // up, usually
  balloon = hall.object((b) => {
    const s = 0.25;
    if (dressed) b.pic(dressed.art, 0, -s, 0, 2 * s, dressed.tall);
    else
      b.quad(
        [
          [-s, -s * way, 0],
          [s, -s * way, 0],
          [s, s * way, 0],
          [-s, s * way, 0],
        ],
        [
          [0, 1],
          [1, 1],
          [1, 0],
          [0, 0],
        ],
        L.balloon,
        0,
        0,
        1,
      );
    for (let k = 0; k < 10; k++) {
      const a = Math.sin(k * 0.7) * 0.03,
        c = Math.sin((k + 1) * 0.7) * 0.03,
        y = (-0.24 - k * 0.1) * way;
      b.quad(
        [
          [c - 0.006, y - 0.1 * way, 0],
          [c + 0.006, y - 0.1 * way, 0],
          [a + 0.006, y, 0],
          [a - 0.006, y, 0],
        ],
        [
          [0, 1],
          [1, 1],
          [1, 0],
          [0, 0],
        ],
        L.white,
        0,
        0,
        0.9,
      );
    }
  });
  Object.assign(balloon, {
    face: true,
    thin: true,
    top: flipped ? 0.27 : Math.min(H, 2.9) - 0.26 - (dressed?.lower ?? 0),
    x: 0.35,
    z: -8,
    on: !["elevator", "1s", "137", "small"].includes(id) || held,
  });
  balloon.y = balloon.top;
  if (id === "3d" && !flipped) balloon.top = 2.9;
  if (id === "0" && !flipped) balloon.top = 2.3;
  const far = {
    "2p": [2, -9],
    "3s": [1.6, -2.5],
    "3p": [1.6, -10],
    "3d": [-3, -14],
    field: [-2.5, -7],
    "−37,558": [0.4, -10],
    0: [0.6, -13],
  }[id];
  if (far) [balloon.x, balloon.z] = far;
  if (held) [balloon.x, balloon.z] = hand();
  double = twice ? { ...balloon } : null;
  hall.loose.push(balloon, ...(twice ? [double] : []));
  you = figure("cctv");
  other = figure("eye");
  hall.loose.push(you, other);
  if (id === "2s") {
    ghost = hall.object((b) => {
      const s = 0.3;
      b.quad(
        [
          [-s, -s, 0],
          [s, -s, 0],
          [s, s, 0],
          [-s, s, 0],
        ],
        [
          [0, 1],
          [1, 1],
          [1, 0],
          [0, 0],
        ],
        L.balloon,
        0,
        0,
        1.2,
      );
      b.quad(
        [
          [-0.01, -1.2, 0],
          [0.01, -1.2, 0],
          [0.01, -0.28, 0],
          [-0.01, -0.28, 0],
        ],
        [
          [0, 1],
          [1, 1],
          [1, 0],
          [0, 0],
        ],
        L.white,
        0,
        0,
        1,
      );
    });
    Object.assign(ghost, { face: true, thin: true, on: false, only: "cctv", y: 2.1 });
    hall.loose.push(ghost);
    hall.watch = () => ({ x: -3.0, z: -31.0, y: 2.45, yaw: -2.55, pitch: -0.42, fov: 74 });
  }
  someone = null;
  if (id === "2s") {
    const { haunted } = season.now() ?? {};
    someone = haunted
      ? Object.assign(hall.object(season.ghost), { face: true, thin: true, only: "eye" })
      : figure("eye");
    Object.assign(someone, { x: 0.3, z: -hall.zone.END + 4.4, haunted });
    someone.on = !!haunted && hall.z - someone.z > 17; // on one night of the year, whether the lights are on or not
    hall.loose.push(someone);
  }
  lever = null;
  if (id === "137") {
    lever = [1, 0].map((up) => {
      const o = hall.object((b) => {
        b.box(0, 0, 0, 0.09, 0.13, 0.11, L.plastic);
      });
      return Object.assign(o, { x: 0, y: up ? 1.345 : 1.205, z: -4.39, on: !!hall.powerTo === !!up, up });
    });
    hall.loose.push(...lever);
  }
  bubble = null;
  if (id === "−37,558") {
    const r = hall.paint("bubble", 96, 96, (g) => {
      g.clearRect(0, 0, 96, 96);
      g.strokeStyle = "#fbfaee";
      g.lineWidth = 7;
      g.beginPath();
      g.arc(48, 48, 40, 0, 7);
      g.stroke();
      g.lineWidth = 3;
      g.strokeStyle = "#f9a6dc";
      g.beginPath();
      g.arc(48, 48, 29, 0, 7);
      g.stroke();
    }).uv;
    bubble = hall.object((b) =>
      b.quad(
        [
          [-0.7, 0, 0.7],
          [0.7, 0, 0.7],
          [0.7, 0, -0.7],
          [-0.7, 0, -0.7],
        ],
        [
          [r[0], r[3]],
          [r[2], r[3]],
          [r[2], r[1]],
          [r[0], r[1]],
        ],
        -1,
        0,
        0,
        1,
        4,
      ),
    );
    Object.assign(bubble, { thin: true, y: 0.03 });
    hall.loose.push(bubble);
  }
}

/* ---- what you can do, and where */
const tools = {
  still,
  caption,
  noticed,
  wait: later,
  get busy() {
    return busy || !!$(".win.over"); // the wind holds off while you're reading
  },
};
/** Where you stand in the front hall when you come back out of a door. */
const BESIDE = { field: { x: 0.6, z: -10, yaw: -Math.PI / 2 } };
const note = (k, cls) => () => {
  noticed("a note: " + k);
  const ps = k === "fridge" && season.now()?.ps;
  sticky(ps ? [...W.notes[k], "P.S. " + ps] : W.notes[k], { key: k, cls });
};
const paper = (p) => () => {
  frame({
    title: String(p.year),
    pic: "papers",
    w: 420,
    body: `<h3>${p.title}</h3><p>${p.names}</p><p class="meta">${p.meta}</p><div class="row"><a class="btn" href="${p.url}">Open the paper</a></div>`,
    cls: "doc sign",
  });
};
function things(id) {
  const s = [],
    add = (x, z, label, run, o = {}) => {
      const spot = { x, z, label, run, r: 1.7, ...o };
      s.push(spot);
      return spot;
    },
    Z = hall.zone,
    up = () => (play.ding(), pass("elevator"));
  if (id === "2s") {
    const E = Z.END;
    add(-0.25, 2.5, "Sit back down", leave, { r: 1.5 });
    add(0, -E + 1, "Call the elevator", up, { r: 2.2, wide: 1.6 });
    add(4.9, -5.2, "Look at the screen", () => open("night"));
    add(5.9, -6.5, "Open the drawer", () => open("cv"));
    add(6, -4.4, "Read the board", () => open("about"));
    add(-3.9, -8, "Copy", () => {
      noticed("the copier");
      play.oops();
      say("Error 1982. The original could not be copied.", ["OK"], { title: "Copier", pic: "stop" });
    });
    add(4.3, -15.9, "Read the note", note("chairs"));
    add(-1.4, -18, state.spin === "↑" ? "Go in" : "Change into an ↑", () => change("↑"));
    add(-1.4, -23, state.spin === "↓" ? "Go in" : "Change into a ↓", () => change("↓"));
    add(1.4, -25, "Try 137", () => {
      if (state.seen["a note: phone"]) {
        play.door();
        noticed("Room 137");
        return pass("137");
      }
      play.phone();
      caption("[locked. a phone, on the other side]");
      later(900, note("phone"));
    });
    add(1.4, -10, "Go outside", () => {
      play.door();
      noticed("the field");
      pass("field", {}, () => caption("[outside]"));
    });
    add(-6.2, -33.4, "Look at the monitor", () => {
      noticed("the monitor");
      caption("[you, from behind, with a balloon]");
      later(2600, note("tapes"));
    });
    add(1.4, -35, "Push the bar", again);
    add(-1.2, -43, state.keys ? "Use the small keys" : "Try the small door", () => {
      if (!state.keys) {
        play.knock();
        noticed("the small door");
        return caption("[locked. it's a very small keyhole]", 4600);
      }
      noticed("the small hallway");
      play.clunk();
      Small.reset();
      descend();
    });
    add(3.0, -45, "Ring the bell", () => {
      play.bell();
      open("ask");
    });
    add(
      3.0,
      -46.6,
      "Look in the boxes",
      () => {
        open("lost");
        later(500, note("umbrella"));
      },
      { r: 1.3 },
    );
    for (const d of [-1, 1])
      for (let z = d < 0 ? -3 : -5; z > -E + 2; z -= 5) {
        if (!s.some((q) => Math.abs(q.z - z) < 1.2 && Math.sign(q.x || 1) === d && q.r > 1))
          add(d * 1.4, z, "Try the door", () => {
            play.knock();
            caption(W.doors[Math.floor(hash(z, d, state.visits) * W.doors.length)], 4600);
            state.doors = (state.doors || 0) + 1;
            if (state.doors === 9) noticed("persistence");
          });
      }
    for (const { paper: p, s: d, z } of Z.hung) add(d * 1.4, z, "Read this one", paper(p), { r: 1.05 });
  }
  if (id === "2p") {
    add(0, 4.1, "Call the elevator", up);
    add(0, -7.6, "Read the note", note("line"));
    for (const side of [-1, 1])
      add(
        side * 6 + 0.5,
        -10.9,
        "Pick up the phone",
        () => {
          play.click();
          noticed("the other side");
          caption("[the desk across the line. they say the opposite]", 5000);
        },
        { r: 1.5 },
      );
  }
  if (id === "3s") {
    add(0, 7.1, "Call the elevator", up);
    add(0.95, -3.6, "Read the fridge", note("fridge"));
    add(-2.7, -3.6, "Have breakfast", () => open("cereal"));
    add(-0.8, -3.6, "Make coffee", () => {
      noticed("coffee");
      caption("[there's always a little left in the bottom]", 4600);
    });
    add(3.3, -3.2, "Buy something", () => {
      play.oops();
      noticed("selection rules");
      caption("SELECTION NOT ALLOWED");
    });
    add(-4, 0.6, "Read the bulletin board", () => {
      noticed("the bulletin board");
      frame({
        title: "Bulletin board",
        pic: "plain",
        w: 420,
        cls: "doc sign",
        body: `<ul class="pinned"><li><b>MISSING: ↑.</b> Last seen everywhere, faintly. <button type="button" class="link" data-open="missing">Case file</button></li>${season
          .notices()
          .map((t) => `<li>${t}</li>`)
          .join("")}</ul>`,
      });
    });
    add(4, -1.4, "Look out the window", () => {
      noticed("the window");
      const m = W.moon();
      const night = hour() > 18 || hour() < 6;
      caption(
        night ? `[the moon, ${m > 0.47 && m < 0.53 ? "full" : m < 0.5 ? "waxing" : "waning"}]` : "[daylight]",
        4600,
      );
    });
    add(
      0,
      1.1,
      "Read the card",
      () => {
        const c = W.cake();
        noticed("the cake");
        caption(
          c.ago
            ? `[${c.ago === 1 ? "yesterday" : c.ago + " days ago"}. half of it's still here]`
            : "[today. half of it's gone]",
          5200,
        );
      },
      { r: 1.5 },
    );
    add(4, 1.2, "Get some water", () => caption("[one bubble]"));
  }
  if (id === "3p") {
    add(0, 4.1, "Call the elevator", up);
    add(0, -1.5, "Read the note on the floor", note("homework"), { r: 1.2 });
    site.posts.forEach((p, i) => {
      const [x, , z, d] = shelf(i);
      add(x - d * 0.2, z, `${p.year}: ${p.title}`, () => open(...room(p.url)), { r: 1.1 });
    });
  }
  if (id === "3d") {
    add(0, 2.4, "Call the elevator", up);
    add(1.9, -3.2, "Read the sign", note("building"));
    add(-1.7, -3, "Sit and watch it", () => rest("[it doesn't go down]"));
  }
  if (id === "−37,558") {
    add(0, 5.1, "Call the elevator", up);
    add(1.6, 2.2, "Read the note", note("pool"), { r: 1.4 });
    add(-1.6, 1.4, "Put your feet in", () => rest("[warm]"), { r: 1.5 });
  }
  if (id === "1s") {
    add(0, 5.2, "Call the elevator", up, { r: 0.9 });
    add(
      2.6,
      0.8,
      "Read the fridge",
      () => {
        state.home = true;
        save();
        noticed("home");
        play.hello();
        sticky(W.letter(span(Date.now() - state.first)), { key: "letter", cls: "letter" });
        document.dispatchEvent(new Event("home"));
      },
      { r: 1.5 },
    );
    add(
      -0.4,
      1.3,
      "Pick up the mug",
      () => {
        noticed("your mug");
        caption("[it says ↑. it's still warm]", 4600);
      },
      { r: 1.2 },
    );
    add(0.5, 1.3, "Pick up the other mug", () => caption("[it says ↓. it's warmer]", 4600), { r: 0.9 });
    add(
      -2.6,
      0,
      "Knock",
      () => {
        play.knock();
        noticed("the next room");
        caption("[nobody. the kettle's still hot]", 4600);
      },
      { r: 1.3 },
    );
    add(0, -2.7, "Look out the window", () => caption("[there's nothing else out there]", 4600));
    add(-1.7, -1.6, "Lie down", () => caption("[yours]"), { r: 1 });
    add(1.7, -1.6, "Look at the other bed", () => caption("[made, in a hurry]"), { r: 1 });
  }
  if (id === "small")
    Small.things(add, {
      caption,
      deeper: descend,
      out: () => (play.door(), pass("2s", { x: -0.6, z: -43, yaw: Math.PI / 2 }, () => caption(Small.SAID[0], 5000))),
    });
  if (id === "field")
    Field.things(add, {
      tools,
      away: () => (play.door(), pass("2s", BESIDE.field)),
      paper: site.papers.find((p) => /trial state quality/i.test(p.title))?.url,
      read: (title, body) => frame({ title, pic: "field", w: 430, cls: "doc sign", body }),
    });
  if (id === "0") add(0, 2.2, "Go back in", up);
  if (id === "137") {
    add(
      0,
      1.6,
      "Go out",
      () => {
        play.door();
        pass("2s", { x: 0.7, z: -25, yaw: -Math.PI / 2 });
      },
      { r: 1.5 },
    );
    add(0, -4.4, hall.powerTo ? "Turn off the light" : "Turn on the light", throwSwitch);
    add(
      1.4,
      -2.2,
      "Pick up the phone",
      () => {
        noticed("the phone");
        play.click();
        caption("[your own voice, asking if anybody's there]", 5200);
      },
      { r: 1.6 },
    );
  }
  return s;
}
/** Sit down for a while. Moving gets you up again. */
let seated = 0;
function rest(said) {
  noticed("sitting down");
  seated = 1;
  later(4200, () => seated && caption(said, 6000));
}
function descend() {
  play.door();
  const to = Small.deeper();
  pass(to, {}, () => caption(Small.SAID[Small.depth()], 5600));
}
function throwSwitch() {
  const on = (hall.powerTo = hall.powerTo ? 0 : 1);
  play.clunk();
  for (const o of lever || []) o.on = !!o.up === !!on;
  sound.at(heard(floor));
  noticed(on ? "the light, on" : "the light, off");
  caption(on ? "[hum]" : "[the hum stops]", 4200);
  relist();
}
async function change(to) {
  play.door();
  if (!(await dim())) return;
  const was = state.spin;
  turn(to);
  hall.x = -0.9;
  hall.yaw = Math.PI / 2;
  hall.fadeTo = 0;
  relist(); // the doors say something else now
  noticed("the other door");
  if (was === to) return caption(`[you were ${to} already]`);
  caption(`[you're ${to}]`, 4600);
  if (to === "↑" && !held) later(5600, () => caption("[something's coming down the hall]", 6000));
}
async function again() {
  play.door();
  loops++;
  noticed("the fire door");
  await pass("2s", { x: 0, z: 0.4, yaw: 0 });
  if (!walking) return;
  if (loops === 3) hall.wash = 1;
  caption("[a hallway]");
}

/* ---- the elevator */
const stop = () => F.FLOORS().find((f) => Math.abs(f[1] - energy) < 0.01);
const park = () => (energy = helium().levels["2s"]);
const light = (floor) => {
  for (const b of panel.children) b.classList.toggle("lit", b.value === floor);
};
function elevator(from = energy) {
  energy = from;
  hall.led.draw(energy);
  riding = null;
  if (!panel.firstChild)
    panel.append(
      ...F.FLOORS().map(([n, e, t]) =>
        el("button", {
          type: "button",
          value: n,
          className: "btn" + (t ? "" : " wide"),
          html: `${n}${t ? `<small>${t}</small>` : ""}`,
          onclick: () => ride(n, e),
        }),
      ),
      el("button", { type: "button", className: "btn wide", textContent: "Open the doors", onclick: doors }),
    );
  light(stop()?.[0]);
}
function ride(n, e) {
  if (riding) return;
  if (n === "1s" && state.spin === "↓") {
    play.oops();
    noticed("full");
    return caption("1s: no vacancy for ↓. The changing rooms are on 2s.", 6000);
  }
  if (Math.abs(e - energy) < 0.01) return doors();
  play.click();
  riding = [n, e];
  light(n);
  if (sound.on) caption("[music]");
}
function doors() {
  play.click();
  if (!riding) {
    const f = stop();
    play.door();
    return pass(f?.[0] || "2s", f?.[0] === "2s" ? { x: 0, z: -zone("2s").END + 1.7, yaw: Math.PI } : {});
  }
  if (Math.abs(energy) < 0.075) {
    noticed("the way out");
    riding = null;
    play.ding();
    return pass("0");
  }
  caption("[between floors]", 2600);
}
const pickOne = (l) => l[Math.floor(Math.random() * l.length)];

/* ---- in and out */
/** Get up from the desk, and perhaps go straight to one of the floors. */
export function enter(to, { quietly = false } = {}) {
  if (!hall) return;
  if (walking) return void (to && pass(to));
  walking = true;
  touched = performance.now();
  spend(600); // the way back is right where the icon was
  document.body.classList.add("walking");
  if (quietly) stepped("hallway", sit);
  else step("hallway", to || "hallway", sit);
  noticed("the hallway");
  sound.at(heard(floor));
  hall.z = Math.min(hall.z, 0.4);
  canvas.focus({ preventScroll: true });
  const how = matchMedia("(pointer: coarse)").matches ? "Hold to walk" : "Arrow keys to walk, or hold the mouse";
  if (to !== "elevator") later(900, () => caption(how + ". Drag to look.", 5200), true);
  if (to) pass(to);
}
const leave = () => walking && (unstep("hallway"), sit());
async function sit() {
  if (!walking) return;
  spend(800);
  if (!(await dim(260))) return; // somebody pressed it twice
  walking = busy = false;
  riding = bound = null;
  trip++;
  $("#dark")?.remove(); // if you were outside
  quiet();
  document.body.classList.remove("walking", "riding");
  act.hidden = panel.hidden = true;
  hall.push.f = hall.push.t = hall.push.s = 0;
  if (floor !== "2s") go("2s");
  Object.assign(hall, { x: wall.x, z: wall.z, yaw: 0, pitch: 0 });
  park();
  near = 7.6;
  balloon.x = 0.35;
  show();
  sound.at("desk");
  // notes and signs stay in the building, and anything that's on the computer stays on that
  for (const w of $$(".win.over")) w.dataset.app ? carry(w, false) : discard(w);
  focus(front());
}
$("#back").addEventListener("click", leave);
/* the corner of the screen is your badge, and it'll explain itself */
tell.addEventListener("click", () => {
  play.click();
  const about =
    floor === "field"
      ? `<p><b>${Field.minus(Field.energy(hall), 4)}</b> is the energy where you’re standing, in hartrees, for four hydrogen atoms in a square. Home is the lowest there is.</p>`
      : `<table class="badge"><tr><th>Walker<td>${number}<tr><th>Spin<td>${state.spin}<tr><th>Weight<td>${state.weight.toFixed(3)}</table>
         <ol><li>No two of a kind in the same room.</li><li>Changing rooms are on 2s, on the left.</li><li>Follow the signs. You’ll be weighed as you go.</li><li>Under ${LEAST}, you’ll be let go. Over ${MOST}, you’ll be copied.</li></ol>`;
  frame({ title: "Your badge", pic: "about", w: 360, cls: "doc sign", body: about });
});
function use(spot) {
  spend(500);
  bound = null;
  spot.run();
  act.blur();
  canvas.focus({ preventScroll: true });
}
act.addEventListener("click", () => here && use(here));

/* ---- hands */
const keys = new Set(),
  keymap = {
    ArrowUp: "f",
    KeyW: "f",
    ArrowDown: "b",
    KeyS: "b",
    ArrowLeft: "l",
    KeyA: "l",
    ArrowRight: "r",
    KeyD: "r",
    KeyQ: "sl",
    KeyE: "sr",
  };
const typing = (e) => /^(input|textarea|select)$/i.test(e.target.tagName) || e.metaKey || e.ctrlKey || e.altKey;
addEventListener("keydown", (e) => {
  if (!walking || typing(e)) return;
  if (e.key === "Escape") {
    const w = $$(".win.over").at(-1);
    return w ? close(w) : leave();
  }
  if (
    (e.key === "Enter" || e.key === " ") &&
    here &&
    document.activeElement?.tagName !== "BUTTON" &&
    !document.activeElement?.closest(".win")
  ) {
    e.preventDefault();
    bound = null;
    return here.run();
  }
  const k = keymap[e.code];
  if (k && !document.activeElement?.closest?.(".win.doc")) {
    keys.add(k);
    bound = null;
    e.preventDefault();
  }
});
addEventListener("keyup", (e) => keys.delete(keymap[e.code]));
addEventListener("blur", () => keys.clear());
let hold = null;
let press = null; // on the wallpaper
let tapped = false; // or on something in the building, and let go again without going anywhere
canvas.addEventListener("pointerdown", (e) => {
  touched = performance.now();
  if (!walking) return void (press = e);
  if (hold) return;
  bound = null;
  tapped = false;
  hold = {
    id: e.pointerId,
    touch: e.pointerType !== "mouse",
    x: e.clientX,
    y: e.clientY,
    t: performance.now(),
    sx: e.clientX,
    sy: e.clientY,
    walk: false,
    far: 0,
  };
  try {
    canvas.setPointerCapture(e.pointerId);
  } catch {}
});
canvas.addEventListener("pointermove", (e) => {
  if (!walking || !hold || e.pointerId !== hold.id) return;
  const dx = e.clientX - hold.x,
    dy = e.clientY - hold.y;
  hold.x = e.clientX;
  hold.y = e.clientY;
  hold.far = Math.max(hold.far, Math.hypot(e.clientX - hold.sx, e.clientY - hold.sy));
  const k = 0.0052 * (hold.walk ? 0.8 : 1);
  hall.yaw -= dx * k;
  hall.pitch = clamp(hall.pitch + dy * k * 0.7, -0.75, 0.75);
});
for (const t of ["pointerup", "pointercancel"])
  canvas.addEventListener(t, (e) => {
    if (hold?.id !== e.pointerId) return;
    tapped = t === "pointerup" && !hold.walk && hold.far < 9;
    hold = null;
  });
canvas.addEventListener("click", (e) => {
  if (walking) tapped && point(e);
  else if (press && Math.hypot(e.clientX - press.clientX, e.clientY - press.clientY) < 5) poke(press);
  press = null;
  tapped = false;
});
canvas.addEventListener("contextmenu", (e) => hold && hold.touch && e.preventDefault()); // holding is how a finger walks
for (const t of ["touchmove", "gesturestart"])
  canvas.addEventListener(t, (e) => e.cancelable && e.preventDefault(), { passive: false });
/* seeing, both ways round */
/** How far something is to your right, and how far ahead. */
const from = (x, z) => {
  const [dx, dz] = [x - hall.x, z - hall.z];
  const [c, s] = [Math.cos(hall.yaw), Math.sin(hall.yaw)];
  return [dx * c + dz * s, dx * s - dz * c];
};
/** Half as much as you can see from top to bottom, and from side to side, a meter in front of you. */
const height = () => Math.tan(((innerWidth < innerHeight ? 78 : 62) * Math.PI) / 360);
const breadth = () => (height() * innerWidth) / innerHeight;
const ground = (x, z) => hall.zone.floor?.(x, z) ?? 0;
const eyes = () => ground(hall.x, hall.z) + (hall.zone.stoop ?? hall.eye);
/** Where something is on the screen, and how far in front of you. */
export const project = (x, y, z) => {
  const [aside, ahead] = from(x, z);
  const up = y - eyes();
  const [c, s] = [Math.cos(hall.pitch), Math.sin(hall.pitch)];
  const f = ahead * c + up * s;
  return [
    ((aside / f / breadth() - hall.lens[0]) * 0.5 + 0.5) * innerWidth,
    (0.5 - ((up * c - ahead * s) / f / height() - hall.lens[1]) * 0.5) * innerHeight,
    f,
  ];
};
/** The other way round: what's at a place on the screen, and how far off? It's a wall, the furniture or the floor. And on
    the way there it might go by one of the things you can do something with, which are about a meter wide. */
function behind(px, py) {
  const side = ((px / innerWidth) * 2 - 1) * breadth();
  const rise = (1 - (py / innerHeight) * 2) * height();
  const [c, s] = [Math.cos(hall.pitch), Math.sin(hall.pitch)];
  const ahead = c - rise * s;
  const along = Math.hypot(side, ahead);
  const up = (d) => eyes() + ((s + rise * c) / along) * d;
  const turn = hall.yaw + Math.atan2(side, ahead);
  const [dx, dz] = [Math.sin(turn), -Math.cos(turn)];
  const hit = { d: 80 };
  for (let d = 0.2; d < 80; d += 0.05) {
    const [x, z] = [hall.x + dx * d, hall.z + dz * d];
    const h = up(d) - ground(x, z);
    if (h < 0) Object.assign(hit, { d, x, z, floor: true });
    else if (!hall.zone.cell(Math.round(x), Math.round(z)) || (h < 2.1 && hall.solid(x, z))) hit.d = d;
    if (hit.d === d) break;
  }
  let least = Infinity;
  for (const spot of spots) {
    const [x, z] = [spot.x - hall.x, spot.z - hall.z];
    const d = x * dx + z * dz;
    const off = Math.abs(x * dz - z * dx);
    const h = up(d) - ground(spot.x, spot.z);
    if (d < 0.2 || d > hit.d + 0.8 || off > (spot.wide ?? 0.5) || h < -0.1 || h > 2.2) continue;
    const far = off + 0.4 * Math.min(1, Math.abs(hit.d - d)); // it's most likely whatever the tap stopped at
    if (far < least) [least, hit.spot] = [far, spot];
  }
  return hit;
}

/* pointing at things */
let bound = null; // what you've pointed at, and are on your way to
const loose = () => balloon.on && !held;
/** Go up to it. Or if you're there already, it's the same as the button. */
function point({ clientX, clientY }) {
  if (busy || !walking || floor === "elevator") return;
  const [bx, by, bf] = project(balloon.x, balloon.y, balloon.z);
  if (loose() && bf > 0 && Math.hypot(clientX - bx, clientY - by) < Math.max(22, (0.3 / bf) * innerHeight))
    return here === string ? use(string) : head(string);
  const { spot, floor: place, x, z } = behind(clientX, clientY);
  if (spot && Math.hypot(...from(spot.x, spot.z)) < spot.r * 1.3) use(spot);
  else if (spot || place) head(spot || { x, z });
}
const head = (to) => !still && (bound = { to, best: Infinity, stuck: 0 });
/** One moment of the way there. Returns whether to walk or only turn. */
function toward(dt) {
  const { to } = bound;
  const [aside, ahead] = to === string ? from(balloon.x, balloon.z) : from(to.x, to.z);
  const d = Math.hypot(aside, ahead);
  const off = d < 0.1 ? 0 : Math.atan2(aside, ahead);
  hall.yaw += clamp(off * 6, -2.6, 2.6) * dt;
  const enough = to === string ? (state.spin === "↑" ? 1.5 : 5) : to.run ? Math.min(1.1, to.r * 0.9) : 0.3;
  if (d < enough) {
    if (Math.abs(off) < 0.08 || !to.run) bound = null;
    return 0;
  }
  if (d < bound.best - 0.01) Object.assign(bound, { best: d, stuck: 0 });
  else if (Math.abs(off) < 0.6 && (bound.stuck += dt) > 1.2) bound = null; // something's in the way
  return Math.abs(off) < 0.6 ? 1 : 0;
}

/* poking the wallpaper */
function poke(e) {
  const [bx, by, bf] = project(balloon.x, balloon.y, balloon.z),
    R = Math.max(26, (0.32 / bf) * innerHeight);
  if (bf > 0 && Math.hypot(e.clientX - bx, e.clientY - by) < R) {
    near = Math.min(13, near + 2.6);
    play.squeak();
    noticed("the balloon");
    caption("[squeak]", 1600);
    return;
  }
  const [cx, cy] = project(0, 1.3, -40);
  if (Math.hypot(e.clientX - cx, e.clientY - cy) < Math.min(innerWidth, innerHeight) * 0.17) {
    noticed("the wallpaper");
    enter();
  }
}

/* ---- time passing */
const code = {
    A: ".-",
    B: "-...",
    C: "-.-.",
    D: "-..",
    E: ".",
    F: "..-.",
    G: "--.",
    H: "....",
    I: "..",
    J: ".---",
    K: "-.-",
    L: ".-..",
    M: "--",
    N: "-.",
    O: "---",
    P: ".--.",
    Q: "--.-",
    R: ".-.",
    S: "...",
    T: "-",
    U: "..-",
    V: "...-",
    W: ".--",
    X: "-..-",
    Y: "-.--",
    Z: "--..",
  },
  signal = [..."YOU ARE THE OTHER ONE"]
    .flatMap((c) =>
      c === " " ? [0, 0, 0, 0] : [...code[c]].flatMap((k) => (k === "." ? [1, 0] : [1, 1, 1, 0])).concat([0, 0]),
    )
    .concat(Array(14).fill(1));
let last = 0,
  flickT = 0,
  fl = 1,
  sinceMove = 0;
const lerpTo = (o, k, v, r) => (o[k] = mix(o[k], v, r));
function float(dt) {
  bob(dt);
  if (walking && balloon.on && hall.zone.floor) balloon.y += hall.zone.floor(balloon.x, balloon.z);
  if (!double) return;
  // the other one's a meter to the left, unless you're close enough to tell which is which
  const close = walking && Math.hypot(balloon.x - hall.x, balloon.z - hall.z) < 4;
  double.on = balloon.on && !held && !close;
  Object.assign(double, { x: Math.max(-1.1, balloon.x - 1), y: balloon.y, z: balloon.z });
}
/** Where it is while you've got it: up on your left. */
const hand = () => [hall.x + Math.sin(hall.yaw - 0.5) * 0.95, hall.z - Math.cos(hall.yaw - 0.5) * 0.95];
/** Where it is on its own floor; float() adds the lay of the land. */
function bob(dt) {
  // it keeps its distance, unless you're different
  if (!balloon.on) return;
  const t = hall.time;
  if (!walking) {
    balloon.z = mix(balloon.z, hall.z - near, 1 - Math.exp(-0.7 * dt));
    balloon.x = 0.3 + Math.sin(t * 0.21) * 0.35;
    balloon.y = balloon.top + Math.sin(t * 0.8) * 0.012;
    return;
  }
  const dx = balloon.x - hall.x,
    dz = balloon.z - hall.z,
    d = Math.hypot(dx, dz) || 1e-3,
    wet = ["−37,558", "3d", "0", "field"].includes(floor);
  if (held) {
    const [bx, bz] = hand();
    lerpTo(balloon, "x", bx, 1 - Math.exp(-2.2 * dt));
    lerpTo(balloon, "z", bz, 1 - Math.exp(-2.2 * dt));
    lerpTo(balloon, "y", Math.min(balloon.top, 2.2), 1 - Math.exp(-2 * dt));
    return;
  }
  let vx = 0,
    vz = 0;
  if (state.spin === "↓") {
    if (d < 5.2) {
      if (!state.seen["a shy balloon"]) {
        noticed("a shy balloon");
        caption("[it keeps away from you]", 4600);
      }
      const s = 2.3 * (1 - d / 5.4) + 0.25;
      vx = (dx / d) * s;
      vz = (dz / d) * s;
    } else if (d > 11) {
      vx = (-dx / d) * 1.6;
      vz = (-dz / d) * 1.6;
    }
  } else if (d > 1.25) {
    const s = Math.min(1.5, d * 0.35);
    vx = (-dx / d) * s;
    vz = (-dz / d) * s;
  }
  const ok = (x, z) => wet || hall.open(x, z) || !!hall.zone.cell(Math.round(x), Math.round(z)),
    nx = balloon.x + vx * dt,
    nz = balloon.z + vz * dt;
  if (ok(nx + Math.sign(vx) * 0.25, balloon.z)) balloon.x = nx;
  else if (floor === "2s") balloon.x *= 1 - dt;
  if (ok(balloon.x, nz + Math.sign(vz) * 0.25)) balloon.z = nz;
  else if (state.spin === "↓" && d < 1.4) {
    balloon.z = hall.z + (dz > 0 ? -7 : 7);
    if (!ok(balloon.x, balloon.z)) {
      balloon.x = 0;
      balloon.z = -8;
    }
    noticed("almost");
    caption("[it's behind you]");
  }
  if (floor === "2s" && Math.abs(balloon.x) > 1.1 && Math.abs(dz) > 1) balloon.x *= 1 - dt * 0.8;
  balloon.y = balloon.top + Math.sin(t * 0.8) * 0.014 - (state.spin === "↑" && d < 2.4 ? 0.35 : 0);
}
const string = {
  label: "Take the string",
  run: () => {
    held = true;
    state.tag = true;
    save();
    noticed("the balloon, up close");
    play.squeak();
    sticky(W.notes.tag, { key: "tag", cls: "tag" });
  },
};
/** How much something's in front of you: the nearer, and the nearer the middle of what you can see, the more. Nothing, if
    it's out of reach or out of sight. To reach for something it has to be fairly close, but you can keep hold of it from
    a bit further off. */
function reach(s, holding = false) {
  const [aside, ahead] = from(s.x, s.z);
  const d = Math.hypot(aside, ahead);
  if (d > s.r * (holding ? 1.6 : 1.3)) return 0;
  if (d < 0.35) return 1 / (0.4 + d); // you're standing on it
  const edge = ahead * breadth();
  // nearly everything's wide enough to be seen when the middle of it isn't
  if (ahead < 0.05 || Math.abs(aside) - 0.3 > edge * (holding ? 1.1 : 0.9)) return 0;
  return (1 - 0.6 * Math.min(1, Math.abs(aside) / edge)) / (0.4 + d);
}
/** The button at the bottom is for whatever's in front of you once you've stopped. It doesn't come and go while you walk
    past things, and once it's there, it stays until you've really left. */
let standing = 0;
function lookAround(dt) {
  if (!walking || busy) return;
  standing = hall.speed > 0.4 ? 0 : standing + dt;
  const reachable = here === string ? 2.4 : 1.8;
  const near = state.spin === "↑" && loose() && Math.hypot(...from(balloon.x, balloon.z)) < reachable;
  let next = here !== string && here && reach(here, true) ? here : null;
  if (near) next = string;
  else if (standing > 0.12) {
    let most = next ? reach(next, true) * 1.2 : 0; // something else has to be a good deal better
    for (const s of spots) if (reach(s) > most) [next, most] = [s, reach(s)];
  }
  offer(next);
}
const relist = () => {
  spots = things(floor);
  offer(null);
};
function offer(spot) {
  if (spot === here && act.hidden === !spot) return;
  here = spot;
  act.hidden = !spot;
  if (!spot) return;
  said.textContent = spot.label;
  square(act);
}
const LEAST = 0.17;
const MOST = 1.95;
/** How far you're going the way the signs say: 1 with them, -1 against. */
function agreement() {
  if (floor === "2s") return Math.cos(hall.yaw);
  const { dx, dz, far } = Field.guess(hall.x, hall.z);
  return far < 9 ? 0 : (Math.sin(hall.yaw) * dx - Math.cos(hall.yaw) * dz) / far;
}
function weigh(m) {
  if (!["2s", "field"].includes(floor) || !walking) return;
  const c = agreement();
  state.weight *= Math.exp(m * ((Math.random() - 0.5) * 0.09 + (c > 0 ? 0.011 * c : 0.1 * c)));
  if (state.weight < LEAST) {
    state.weight = 1;
    noticed("let go");
    const to = floor === "field" ? {} : { x: 0, z: -8 - Math.random() * (zone("2s").END - 16), yaw: 0 };
    pass(floor, to, () => caption("[you've been let go. somebody better placed is copied into your spot]", 6000));
  } else if (state.weight > MOST) {
    state.weight = 1;
    noticed("copied");
    twin = 2.6;
    if (floor === "2s") Object.assign(other, { on: true, x: 0.3, y: 0, z: hall.z - 13 });
    caption("[there are two of you now]", 5200);
  }
}
/** Milliseconds between frames of the wallpaper. Nothing in it moves but the balloon, so a few a second is plenty, unless
    it's changing. And if drawing it is hard work for this computer, it can have most of its time off. */
const between = () => {
  const changing = hall?.drift || hall?.settling || Math.abs(hall?.fade - hall?.fadeTo) > 0.01;
  return Math.max(still ? 500 : changing ? 33 : 110, (changing ? 2 : 9) * work);
};
let work = 0; // how long a frame takes, in milliseconds: until the browser's finished with it, not only until we have
let began = 0;
const finished = new MessageChannel();
finished.port1.onmessage = () => (work = mix(work, performance.now() - began, 0.3));
/** How far the wallpaper's shifted, so that the end of the hallway isn't behind the first window. */
function lean() {
  const w = $(".home");
  if (!small()) return [-0.28, -0.06];
  return [0, w.hidden ? -0.06 : (1.2 * w.getBoundingClientRect().top) / innerHeight - 1];
}
/** Is there a window over all of it? Then there's no point in drawing it, and a phone's battery would rather we didn't. */
function covered() {
  if (hall.drift) return false; // the windows have faded out
  return $$(".win:not([hidden])").some((w) => {
    const r = w.getBoundingClientRect();
    return r.width * r.height > innerWidth * (innerHeight - 40) * 0.93;
  });
}
export function frameTick(ms) {
  requestAnimationFrame(frameTick);
  const since = (ms - last) / 1000;
  const dt = Math.min(walking ? 0.05 : 0.15, since);
  if (!walking && ms - last < between()) return;
  last = ms;
  if (!hall?.zone || document.hidden || (!walking && !turned && covered())) return;
  turned = false;
  if (hall.fade === 1 && hall.fadeTo === 1 && !walking) return hall.brighten(); // nothing to see yet
  hall.time += dt;
  hall.fade = mix(hall.fade, hall.fadeTo, 1 - Math.exp(-(walking ? dt : Math.min(1, since)) * (still ? 60 : 9)));
  if (walking) {
    const f = bound && !busy ? toward(dt) : (keys.has("f") ? 1 : 0) - (keys.has("b") ? 0.75 : 0) + (hold?.walk ? 1 : 0);
    hall.push.f = busy ? 0 : f;
    hall.push.t = (keys.has("r") ? 1 : 0) - (keys.has("l") ? 1 : 0);
    hall.push.s = (keys.has("sr") ? 1 : 0) - (keys.has("sl") ? 1 : 0);
    if (hold && !hold.walk && hold.far < 9 && ms - hold.t > 170 && floor !== "elevator") hold.walk = true;
    if (!hold && !keys.size) hall.pitch = mix(hall.pitch, 0, 1 - Math.exp(-0.8 * dt));
    hall.lens[0] = mix(hall.lens[0], 0, 1 - Math.exp(-3 * dt));
    hall.lens[1] = mix(hall.lens[1], 0, 1 - Math.exp(-3 * dt));
    if (f || hall.push.s) seated = 0;
    hall.eye = mix(hall.eye, seated ? 0.95 : 1.52, 1 - Math.exp(-3 * dt));
    if (floor !== "elevator") hall.move(dt);
    lookAround(dt);
    sinceMove = Math.abs(f) ? 0 : sinceMove + dt;
    if ((nextWord -= dt) < 0) {
      nextWord = 24 + Math.random() * 34;
      const [said, sound] = pickOne(W.distant[place[floor]] ?? [[]]);
      if (said && !captioned()) {
        caption(said);
        far(sound);
      }
    }
    if (floor === "2s") {
      const inside = hall.x < -2.2 && Math.abs(hall.z + 33) < 4;
      you.on = ghost.on = true;
      Object.assign(you, { x: hall.x, z: hall.z });
      Object.assign(ghost, { x: hall.x - Math.sin(hall.yaw) * 0.85 + 0.2, z: hall.z + Math.cos(hall.yaw) * 0.85 });
      hall.watch.idle = !inside;
      if (someone) {
        const near = hall.z - someone.z < 17;
        if (hall.powerTo && !someone.haunted) {
          someone.on = false;
          someone.gone = false;
        } else if (near && someone.on) {
          someone.on = false;
          someone.gone = true;
          if (!hall.powerTo) noticed("somebody at the end of the hall");
          play.ding();
          caption("[the elevator, closing]", 5200);
        } else if (!someone.gone) someone.on = !near;
      }
    }
    if (twin > 0 && (twin -= dt) <= 0) other.on = false;
    if (floor === "2p") {
      const s = Math.sign(hall.x) || 1;
      if (hall.sign && s !== hall.sign) {
        noticed("the node");
        caption("[the sign changes]");
      }
      hall.sign = s;
    }
    if (bubble) {
      bubble.x = -hall.x;
      bubble.z = -15 - hall.z;
      bubble.yaw = -hall.yaw;
      if (Math.hypot(bubble.x - hall.x, bubble.z - hall.z) < 0.7 && !busy) {
        noticed("annihilation");
        hall.white = [1, 1, 1];
        play.ding();
        pass("2s", { x: 0, z: -20, yaw: 0 }, () => {
          caption("[two flashes of light, going opposite ways]", 5200);
          setTimeout(() => (hall.white = [0.06, 0.04, 0.09]), 600);
        });
      }
    }
    if (floor === "field") Field.tick(dt, tools);
    if (floor === "small") Small.tick(dt, hall, tools);
    if (floor === "0" && !busy) {
      const out = Math.max(0, Math.hypot(hall.x, hall.z - 1.8) - 9);
      hall.fade = Math.max(hall.fade, clamp(out / 9, 0, 1));
      hall.white = [1, 0.99, 0.98];
      if (out > 9) {
        busy = true;
        document.dispatchEvent(new Event("outside"));
      }
    }
    if (riding) {
      const [n, e] = riding,
        d = Math.sign(e - energy),
        v = 1.2 * (0.12 + Math.abs(energy)) * dt;
      energy = Math.abs(e - energy) <= v ? e : energy + d * v;
      hall.led.draw(energy);
      hall.x = still ? 0 : Math.sin(ms * 0.02) * 0.0022;
      if (energy === e) {
        riding = null;
        play.ding();
        if (n === "−37,558") noticed("the bottom");
        setTimeout(() => pass(n, n === "2s" ? { x: 0, z: -zone("2s").END + 1.7, yaw: Math.PI } : {}), 350);
      }
    }
  } else {
    const k = 1 - Math.exp(-4 * dt);
    if (!hall.drift) {
      const [x, y] = lean();
      hall.lens[0] = mix(hall.lens[0], x, k);
      hall.lens[1] = mix(hall.lens[1], y, k);
      hall.yaw = hall.pitch = 0;
      hall.x = wall.x;
      hall.z = Math.abs(hall.z - wall.z) < 0.002 ? wall.z : mix(hall.z, wall.z, k);
    } else {
      hall.z -= 0.62 * dt;
      hall.lens[0] = mix(hall.lens[0], 0, k * 0.2);
      hall.lens[1] = mix(hall.lens[1], 0, k * 0.2);
      if (hall.z < -zone("2s").END + 6) hall.z = 0;
      hall.tend();
    }
  }
  float(dt);
  if ((flickT -= dt) < 0) {
    fl = Math.random() < 0.35 ? 0.25 + Math.random() * 0.5 : 1;
    flickT = fl < 1 ? 0.18 + Math.random() * 0.2 : 0.8 + Math.random() * 5;
  }
  // behind the desktop the lights are steady: it's a picture until you get up
  const steady = still || (!walking && !hall.drift);
  hall.flick[0] = steady ? 1 : fl;
  hall.flick[1] =
    steady || floor === "3p"
      ? 1
      : mix(hall.flick[1], signal[Math.floor(hall.time / 0.19) % signal.length] ? 1 : 0.12, 0.55);
  const by = floor === "1s" ? Math.hypot(hall.x + 4, hall.z) : 9;
  if (floor === "1s") {
    const off = by < 2.9;
    if (off !== hall.gone) {
      hall.gone = off;
      if (off) {
        caption("[somebody, humming, stops]");
        play.click();
      }
    }
    hall.flick[2] = mix(hall.flick[2], off ? 0 : 1, 0.3);
  }
  hall.power = still ? hall.powerTo : mix(hall.power, hall.powerTo, 1 - Math.exp(-(hall.powerTo ? 5 : 16) * dt));
  hall.tend();
  began = performance.now();
  hall.draw();
  finished.port2.postMessage(0);
  if (walking) weighed(ms);
}
/** Your weight, in the corner. A few times a second is as often as anybody can read. */
let read = 0;
function weighed(ms) {
  if (ms - read < 250) return;
  read = ms;
  const text =
    floor === "field"
      ? `energy ${Field.minus(Field.energy(hall), 4)}`
      : `walker ${number} ${state.spin} ${state.weight.toFixed(3)}`;
  if (tell.textContent !== text) tell.textContent = text;
}
// if the screen changes shape, draw again before anybody sees the old picture on the new one
let turned = false;
addEventListener("resize", () => {
  turned = true;
  last = 0;
});
export const closer = () => {
  near = Math.max(2.4, near - 1.7);
};
export const drift = (on) => {
  if (!hall || hall.drift === on) return;
  hall.drift = on;
  if (!on) {
    const y = Math.max(0, Math.round(-hall.z / 2.5));
    return y;
  }
};
/** Seconds since anybody touched anything. */
export const idling = () => (performance.now() - touched) / 1000;
export const wake = () => {
  touched = performance.now();
};
export const papers = () => site.papers.length;
export const list = () => spots;
export const at = () => floor;
export const peek = () => energy;
export const back = () => {
  busy = false;
  hall.white = [0.06, 0.04, 0.09];
  hall.fade = 1;
  pass("elevator");
};

/** For anybody who's having the page read to them. */
const LABEL = canvas.ariaLabel;
const describe = () => {
  const name = season.now()?.name;
  canvas.ariaLabel = LABEL + (name ? ` It’s been decorated for ${name}.` : "");
};
/** Different decorations have been picked. The lights go down on the desktop, and when they come up, it's been done. */
let hands = 0;
async function redecorate() {
  const mine = ++hands;
  describe();
  for (const id of Object.keys(zones)) delete zones[id];
  hall.fadeTo = 1;
  await new Promise((done) => setTimeout(done, still ? 60 : 300));
  if (mine !== hands || walking) return;
  go("2s");
  Object.assign(hall, { x: wall.x, z: wall.z, yaw: 0, pitch: 0, fade: 1, lens: lean() });
  show();
}

/** The engine, and the two things in the building that light up. */
function make() {
  hall = build(canvas, {
    onStep: (z) => play.step(z.sound),
    onMove: weigh,
    depth: state.colors,
    onForgotten: resume,
    dress: season.dress,
    colors: season.colors,
  });
  if (!hall) return;
  hall.led = hall.screen(192, 0, 64, 24, (g, w, h, e) => {
    g.fillStyle = "#140f1a";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#ff8a5c";
    g.textAlign = "center";
    const digits = Math.abs(e).toFixed(Math.abs(e) > 99 ? 0 : 3);
    letter(g, (e < 0 ? "−" : "") + digits, w / 2, 17, w - 6, 14, "bold", MONO);
  });
  hall.led2 = hall.screen(192, 32, 64, 28, (g, w, h) => {
    g.fillStyle = "#140f1a";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#8acb95";
    g.textAlign = "center";
    letter(g, "12:60", w / 2, 21, w - 6, 20, "bold", MONO);
  });
  hall.led.draw(energy);
  hall.led2.draw();
}
/** A phone that's been doing something else can come back with nothing left on its graphics card. Start again from where
    you were standing. */
function resume() {
  const { x, z, yaw, lens, powerTo, drift } = hall;
  hall.dispose();
  make();
  Object.assign(hall, { lens, powerTo, power: powerTo, drift, fade: 1, fadeTo: 1 });
  go(floor, { x, z, yaw });
  hall.need(99);
  busy = false;
  show();
}

export async function start() {
  const f = await files;
  site.papers = f.papers;
  site.posts = f.posts;
  park();
  try {
    make();
  } catch (e) {
    console.error(e);
  }
  if (!hall) {
    document.documentElement.classList.add("nohall");
    return false;
  }
  document.addEventListener("colors", () => hall.colors(state.colors));
  document.addEventListener("season", redecorate);
  describe();
  document.addEventListener("keys", () => floor === "2s" && relist());
  document.fonts?.load("20px Hand");
  go("2s");
  Object.assign(hall, { x: 0, z: wall.z, yaw: 0, fade: 1, fadeTo: 1, lens: lean() });
  hall.need(99);
  show();
  requestAnimationFrame(frameTick);
  return hall;
}
