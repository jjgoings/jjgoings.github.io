/* The strip along the bottom: the menu, the clock, the sound, and which way up you are. */
import { $, $$ } from "./dom.js";
import { state, save, noticed } from "./memory.js";
import { play, sound } from "./sound.js";
import { caption, spend } from "./windows.js";
import { arrows } from "./scroll.js";

const punch = $("#punch");
const list = $("#menu");
export let clocked = 0;

export function menu(show = list.hidden) {
  list.hidden = !show;
  punch.setAttribute("aria-expanded", String(show));
  spend(450);
  if (!show) return;
  if (!clocked) {
    clocked = Date.now();
    state.card.push([clocked, 0]);
    state.card = state.card.slice(-14);
    save();
  }
  play.click();
  more();
  $("a, button", list).focus({ preventScroll: true });
}
punch.addEventListener("click", (e) => {
  e.stopPropagation();
  menu();
});
const more = arrows($("ul", list));
document.addEventListener("click", (e) => {
  if (!list.hidden && (!e.target.closest("#menu") || e.target.closest("a, button"))) menu(false);
});
list.addEventListener("keydown", (e) => {
  const items = $$("a, button", list);
  const at = items.indexOf(document.activeElement);
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    items[(at + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length].focus();
  } else if (e.key === "Escape") {
    menu(false);
    punch.focus();
  } else if (/^[a-z]$/i.test(e.key)) {
    items.find((i) => $("u", i)?.textContent.toLowerCase() === e.key.toLowerCase())?.click(); // the underlined letters
  } else return;
  e.preventDefault();
});

/* ---- the clock has three faces */
const clock = $("#clock");
let face = 0;
const FACES = [
  (d) => d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }),
  (d) => `${d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}, 1996`,
  () => `${(performance.now() / 1000 / 2.4188843e-17).toExponential(3).replace("e+", " × 10^")} a.u.`,
];
const tick = () => {
  const now = new Date();
  const text = FACES[face](now);
  if (clock.textContent !== text) clock.textContent = text;
  if (clock.title)
    clock.title = now.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });
};
clock.title = " ";
setInterval(tick, 1000);
tick();
clock.addEventListener("click", () => {
  face = (face + 1) % FACES.length;
  if (face === 2) noticed("atomic time");
  tick();
  play.click();
});

/* ---- sound is off until somebody asks for it */
const ears = [$("#ear"), $("#ear2")];
for (const ear of ears)
  ear.addEventListener("click", () => {
    const on = sound.toggle();
    for (const e of ears) {
      e.setAttribute("aria-pressed", String(on));
      e.classList.toggle("on", on);
    }
    if (on) caption("[hum]");
  });

/* ---- which way up you are */
const spin = $("#spin");
export function turn(to) {
  state.spin = to;
  save();
  spin.textContent = to;
  document.dispatchEvent(new Event("spin"));
}
spin.textContent = state.spin;
spin.addEventListener("click", () => {
  play.click();
  caption(`You’re ${state.spin}. The changing rooms are halfway down the hall.`, 5000);
});
