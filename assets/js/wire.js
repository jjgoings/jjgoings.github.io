/* Messages. You can have one side of the conversation or the other. */
import { $, el, app, hang, icon, open, state, save, noticed } from "./os.js";
import { scrollbar } from "./scroll.js";
import { play } from "./sound.js";
const lines = [
  "hey",
  "you don't have to answer. i can't type while you're typing anyway",
  "there's a balloon in the hall with your name on it. it only goes to an up",
  "there's a door for that, halfway down on the left",
  "then come down to the ground floor. i might have just stepped out",
  "brb",
];
const AWAY = "I am away from my computer right now.";
const auto = [
  [/a\/?s\/?l/, "13.8 billion/½/1s"],
  [/\bcusp\b/, "you read it :)"],
];
const past = [];
const answer = (q) => auto.find(([r]) => r.test(q.toLowerCase()))?.[1] ?? AWAY;
const time = () => new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
app("im", {
  title: "↓ - Instant Message",
  pic: "im",
  w: 390,
  h: 400,
  cls: "im",
  status: "↓’s Warning Level: 0%",
  make: () => ({
    body: `<div class="view"><div class="log" role="log" aria-live="polite" tabindex="0"></div></div><p class="typing"></p><form><input type="text" autocomplete="off" enterkeyhint="send" aria-label="Message" maxlength="200"><button class="btn" type="submit">Send</button></form><div class="tools"><button type="button" class="link warn">Warn</button><button type="button" class="link info">Get info</button></div>`,
  }),
  ready(w) {
    noticed("a message");
    $(".task.flash")?.remove();
    const log = $(".log", w),
      hint = $(".typing", w),
      input = $("input", w),
      add = (p) => {
        log.append(el("p", { className: p[2] || "", html: p[0] ? `<b>${p[0]}:</b> ` : "" }, p[1]));
        log.scrollTop = 1e6;
      },
      put = (...p) => {
        past.push(p);
        add(p);
      };
    scrollbar(log, true);
    past.forEach(add);
    let step = state.im || 0,
      calm = 0,
      t = 0,
      was = "",
      over = step >= lines.length,
      stopped = 0;
    if (over && !past.length) put("", "↓ is not signed on.", "sys");
    if (!step) {
      // what the light on the strip was for
      put("↓", lines[step++], "them");
      state.im = step;
      save();
    }
    const busy = () => {
      calm = 0;
      if (t > 900 && !over) {
        stopped = 1100;
      }
      t = 0;
    };
    input.addEventListener("input", busy);
    input.addEventListener("keydown", busy);
    const clock = setInterval(() => {
      if (!w.isConnected) return clearInterval(clock);
      if (w.hidden || document.hidden) return;
      calm += 200;
      stopped -= 200;
      let now = "";
      if (over) now = "";
      else if (stopped > 0) now = "↓ has stopped typing";
      else if (calm > 1500) {
        t += 200;
        const line = lines[step],
          wait = step ? 1100 : 500;
        if (t > wait) now = "↓ is typing" + ".".repeat(1 + (Math.floor(t / 400) % 3));
        if (t > wait + 700 + line.length * 42) {
          put("↓", line, "them");
          play.msg();
          step++;
          t = 0;
          now = "";
          state.im = step;
          save();
          if (step >= lines.length) {
            over = true;
            noticed("a conversation");
            setTimeout(() => {
              put("", `↓ signed off at ${time()}.`, "sys");
              play.door();
            }, 1500);
          }
        }
      }
      if (now !== was) hint.textContent = was = now;
    }, 200);
    $("form", w).addEventListener("submit", (e) => {
      e.preventDefault();
      const q = input.value.trim();
      if (!q) return;
      put("You", q, "you");
      input.value = "";
      calm = -1800;
      t = 0;
      const a = answer(q);
      setTimeout(() => {
        put("Auto response from ↓", a, "them");
        play.msg();
      }, 420);
      if (/a\/?s\/?l/i.test(q)) noticed("a/s/l");
    });
    let warned = 0;
    $(".warn", w).addEventListener("click", () => {
      play.oops();
      noticed("a warning");
      warned = Math.min(100, warned + 20);
      $(".status span", w).textContent = `Your Warning Level: ${warned}%`;
    });
    $(".info", w).addEventListener("click", () => open("web"));
  },
});
/** a light on the strip that wasn't there before */
export function arrive() {
  if (state.im || $(".task.flash") || $(".win[data-app='im']")) return;
  const b = el(
    "button",
    {
      type: "button",
      className: "task flash",
      ariaLabel: "A message from the down arrow",
      onclick: () => {
        b.remove();
        open("im");
      },
    },
    el("img", { src: icon("im", 16), alt: "", width: 16, height: 16 }),
    el("span", { textContent: "↓ - Instant Message" }), // the same as the one that takes its place
  );
  hang(b);
  $("#tasks").append(b);
  play.msg();
}
