/* Joshua Goings. The front page, and whatever else is in here. */
import {
  $,
  $$,
  el,
  app,
  open,
  caption,
  state,
  save,
  noticed,
  number,
  still,
  square,
  stocked,
  menu,
  focus,
  close,
  links,
  follow,
  minimize,
  movable,
  task,
} from "./os.js";
import { heat, smooth, tonight } from "./programs.js";
import { helium } from "./helium.js";
import * as W from "./words.js";
import * as walk from "./walk.js";
import { play } from "./sound.js";
import { arrive } from "./wire.js";
import "./trail.js";

state.visits++;
state.last = Date.now();
save();
setInterval(() => {
  state.last = Date.now();
  save();
}, 20000);
const home = $(".home"),
  occupancy = () => {
    for (const e of $$("[data-occupancy]")) e.textContent = `Occupancy: ${state.home ? 2 : 1} of 2`;
  };
occupancy();
document.addEventListener("home", occupancy);
home.tabIndex = -1;
movable(home);
task(home, "Joshua Goings", "about"); // it's only in the strip while it's minimized
$(".cap", home).addEventListener("click", () => minimize(home));
focus(home);
links(home);
smooth();
const lettered = () => square(...$$(".icon span"));
document.fonts.load("14px S14").then(lettered, lettered); // some people block fonts

app("hallway", {
  run: () => {
    menu(false);
    for (const w of $$(".win:not(.home)")) close(w);
    walk.enter();
  },
});
app("field", {
  run: () => {
    for (const w of $$(".win:not(.home)")) close(w);
    noticed("the field");
    walk.enter("field");
  },
});
app("elevator", {
  run: () => {
    for (const w of $$(".win:not(.home)")) close(w);
    walk.enter("elevator");
  },
});
app("out", { run: clockOut });
function clockOut() {
  menu(false);
  const today = state.card.at(-1);
  if (today && !today[1]) {
    today[1] = Date.now();
    save();
  }
  play.shut();
  noticed("clocking out");
  const button = el("button", { type: "button", className: "btn", textContent: "Clock back in" });
  const dark = el("div", { id: "dark", role: "dialog" }, el("p", { textContent: W.farewell }), button);
  document.body.append(dark);
  button.focus();
  button.addEventListener("click", async () => {
    state.card.push([Date.now(), 0]);
    save();
    await startUp(dark);
    dark.remove();
  });
}
/** The machine coming back on, a line at a time. Any key or click skips it. */
async function startUp(dark) {
  let skip = still;
  const hurry = () => (skip = true);
  const text = el("pre");
  dark.replaceChildren(text);
  dark.classList.add("waking");
  play.start();
  await new Promise((done) => setTimeout(done)); // let the click that started this finish first
  addEventListener("keydown", hurry, { once: true });
  dark.addEventListener("click", hurry, { once: true });
  for (const line of W.waking(number, helium())) {
    text.append(line + "\n");
    if (!skip) await new Promise((done) => setTimeout(done, line ? 330 : 140));
  }
  if (!skip) await new Promise((done) => setTimeout(done, 600));
  removeEventListener("keydown", hurry);
}

/* looking away. Things are where you left them, except for the balloon. */
let left = 0;
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    left = Date.now();
    return;
  }
  if (!left || Date.now() - left < 7000) return;
  walk.closer();
  walk.wake();
  if (!walk.walking && !$("#dark")) noticed("looking away");
});

/* too warm, and things start to shake. It wears off when the thermostat's put away */
let shaking = 0;
if (!still)
  setInterval(() => {
    if (!$(".win[data-app='heat']")) heat.t = 68;
    const by = heat.t > 76 ? (heat.t - 72) * 0.085 : heat.t ? 0 : 0.5;
    if (!by && !shaking) return;
    shaking = by;
    const shake = () => (by ? ((Math.random() - 0.5) * 2 * by).toFixed(1) : 0) + "px";
    for (const w of $$(".win")) w.style.translate = by ? `${shake()} ${shake()}` : "";
  }, 90);

/* the screen saver: if you sit still long enough, somebody else goes for a walk */
const asleep = () => document.body.classList.contains("asleep");
function doze() {
  if (asleep() || walk.walking || !walk.hall) return;
  document.body.classList.add("asleep");
  walk.drift(true);
}
let woken = false; // by a touch, which isn't meant for whatever happens to be underneath
function stir({ type }) {
  walk.wake();
  if (type === "pointerdown") woken = asleep();
  if (!asleep()) return;
  document.body.classList.remove("asleep");
  walk.drift(false);
  noticed("somebody else's walk");
}
for (const type of ["pointerdown", "pointermove", "keydown", "wheel", "touchstart"])
  addEventListener(type, stir, { passive: true });
addEventListener(
  "click",
  (e) => {
    if (!woken) return;
    woken = false;
    e.preventDefault();
    e.stopPropagation();
  },
  true,
);
document.addEventListener("saver", doze); // the Preview button
setInterval(() => {
  // not while somebody's reading, though
  if (!still && !document.hidden && walk.idling() > 90 && !$("#dark, .win.doc:not([hidden])")) doze();
}, 1500);

/* the other pointer. It's never where yours is. */
if (matchMedia("(hover: hover) and (pointer: fine)").matches && !still) {
  const c = el("canvas", { id: "other", width: 12, height: 18, ariaHidden: "true" });
  document.body.append(c);
  const g = c.getContext("2d");
  const row = [
    "X",
    "XX",
    "XoX",
    "XooX",
    "XoooX",
    "XooooX",
    "XoooooX",
    "XooooooX",
    "XoooooooX",
    "XooooooooX",
    "XoooooXXXXX",
    "XooXooX",
    "XoX XooX",
    "XX  XooX",
    "X    XooX",
    "     XooX",
    "      XX",
  ];
  row.forEach((r, y) =>
    [...r].forEach((k, x) => {
      if (k !== " ") {
        g.fillStyle = k === "X" ? "#fbfaee" : "#1d1726";
        g.fillRect(x, y, 1, 1);
      }
    }),
  );
  let mx = 0,
    my = 0,
    x = innerWidth * 0.8,
    y = innerHeight * 0.3,
    vx = 0,
    vy = 0,
    on = false,
    met = false;
  addEventListener("pointermove", (e) => {
    mx = e.clientX;
    my = e.clientY;
  });
  setTimeout(() => (on = true), 50000);
  let was = performance.now();
  (function go(t) {
    requestAnimationFrame(go);
    const dt = Math.min(0.05, (t - was) / 1000);
    was = t;
    if (!on || met || walk.walking || document.hidden) {
      c.style.opacity = 0;
      return;
    }
    const dx = x - mx,
      dy = y - my,
      d = Math.hypot(dx, dy) || 1,
      same = state.spin === "↓",
      push = same ? 90000 / (d + 40) ** 1.35 : d < 420 ? -150 : 0;
    vx += ((dx / d) * push * 9 + (innerWidth / 2 - x) * 0.35 + Math.sin(t * 0.0007) * 90 - vx * 2.4) * dt;
    vy += ((dy / d) * push * 9 + (innerHeight / 2 - y) * 0.35 + Math.cos(t * 0.0009) * 90 - vy * 2.4) * dt;
    x += vx * dt;
    y += vy * dt;
    if (x < 4 || x > innerWidth - 20) {
      x = Math.min(innerWidth - 20, Math.max(4, x));
      vx *= -0.4;
    }
    if (y < 4 || y > innerHeight - 40) {
      y = Math.min(innerHeight - 40, Math.max(4, y));
      vy *= -0.4;
    }
    c.style.opacity = 0.9;
    c.style.transform = `translate(${x}px, ${y}px)`;
    if (!same && d < 11) {
      met = true;
      noticed("the other pointer");
      play.hello();
    }
  })(was);
}

/* words that do something if you type them at nothing */
const spells = {
  async scf() {
    noticed("self-consistency");
    const windows = $$(".win:not([hidden])");
    const were = windows.map((w) => w.style.transform);
    for (let k = 0; k < 14; k++) {
      const a = 46 * 0.68 ** k * (k & 1 ? -1 : 1);
      windows.forEach((w, i) => (w.style.transform = `translate(${a * (i & 1 ? -1 : 1)}px, ${a * 0.4}px)`));
      await new Promise((done) => setTimeout(done, 95));
    }
    windows.forEach((w, i) => (w.style.transform = were[i]));
    caption("Converged in 14 cycles.");
  },
  helium() {
    noticed("the word nobody says");
    if (walk.hall) walk.hall.fade = 0.8; // every light in the building dips
  },
  cusp() {
    noticed("the word");
    play.ding();
    caption("[somewhere below, two doors open at once]", 5200);
  },
  xyzzy() {
    noticed("an older hallway");
    caption("Nothing happens.");
  },
  iddqd() {
    noticed("no danger");
    caption("Degreelessness Mode On");
  },
};
let typed = "";
addEventListener("keydown", (e) => {
  if (e.key.length !== 1 || /^(input|textarea)$/i.test(e.target.tagName) || walk.walking || e.metaKey || e.ctrlKey)
    return;
  typed = (typed + e.key.toLowerCase()).slice(-12);
  for (const [k, f] of Object.entries(spells))
    if (typed.endsWith(k)) {
      typed = "";
      f();
    }
});

/* somebody wants a word */
setTimeout(function knock() {
  if (document.hidden || walk.walking || $("#dark") || $(".win.doc:not([hidden])")) return setTimeout(knock, 9000);
  arrive();
}, 75000);

document.addEventListener("outside", () => {
  noticed("outside");
  const button = el("button", { type: "button", className: "btn", textContent: "Go back in" });
  const out = el(
    "div",
    { id: "dark", className: "light" },
    el("p", { textContent: "You’re outside." }),
    el("p", { html: `<a href="https://www.linkedin.com/in/joshuagoings">Josh is out here somewhere.</a>` }),
    button,
  );
  document.body.append(out);
  links(out);
  button.addEventListener("click", () => {
    out.remove();
    walk.back();
  });
  button.focus();
});

const ready = await walk.start();
if (!ready)
  for (const e of $$("[data-open='hallway'], [data-open='elevator'], #menu [data-open='field']"))
    e.closest("li").hidden = true;

/* an address like /#papers opens that window */
await stocked;
follow((hash, arg) => {
  const name = hash.slice(1).toLowerCase().replace(/\/$/, "");
  if (name === "hallway") walk.enter(null, { quietly: true });
  else if (name === "field" || name === "elevator") walk.enter(name, { quietly: true });
  else open(name, arg, { quietly: true });
});

setTimeout(tonight, 3000);
const { averaged, exact, took } = helium();
console.log(`He, cc-pVTZ: RHF ${averaged.toFixed(8)}, FCI ${exact.toFixed(8)} (${Math.round(took)} ms)`);

window.__hall = walk;
document.documentElement.dataset.papers = walk.papers();
document.documentElement.dataset.ready = ready ? "hall" : "desk"; // scripts/check_front.sh looks for this
