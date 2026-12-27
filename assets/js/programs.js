/* What's on the computer. The useful things work the way you'd hope. */
import {
  $,
  $$,
  el,
  app,
  open,
  local,
  page,
  entitle,
  filter,
  say,
  state,
  save,
  noticed,
  number,
  seen,
  icon,
  image,
  crisp,
  close,
  links,
  still,
  stocked,
  clocked,
} from "./os.js";
import { scrollbar } from "./scroll.js";
import { play } from "./sound.js";
import { SEASONS, choose, now, up } from "./season.js";
import * as W from "./words.js";
import { typeset } from "./equations.js";
import { helium } from "./helium.js";
import { shift } from "./atom.js";
import { tally } from "./light.js";
import { clerk } from "./clerk.js";

/** One of Josh's links, as it is in his own window. */
const link = (site) => $(`.home a[href*="${site}"]`).outerHTML;
const LINKEDIN = link("linkedin.com");
const DONE = "Document: Done";
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const minus = (v, digits) => v.toFixed(digits).replace("-", "−");
const time = (t) => new Date(t).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
const status = (w, text) => ($(".status span", w).textContent = text);

/* ---- the files */
export const files = (async () => {
  const [p, a, t, me] = await Promise.all(["papers", "archive", "talks", "about"].map(page));
  const text = (e) => e?.textContent.trim().replace(/\s+/g, " ") || "";
  const year = (li) => +text($("h2", li.closest(".year")));
  return {
    papers: $$("li[data-topics]", p).map((li) => {
      const names = text($("h3 + p", li));
      return {
        title: text($("h3", li)),
        url: $("h3 a", li)?.href,
        names,
        first: names.split(",").length > 2 ? names.split(",")[0].replace(/.* /, "") + " et al." : names,
        meta: text($(".meta", li)),
        year: year(li),
        topics: li.dataset.topics.split(" "),
      };
    }),
    posts: $$("li", a).map((li) => ({
      title: text($("a", li)),
      url: $("a", li).href,
      year: year(li),
      when: text($("time", li)),
    })),
    talks: $$("li", t).map((li) => ({
      title: text($("h3", li)),
      url: $("h3 a", li)?.href,
      meta: text($(".meta", li)),
      year: year(li),
    })),
    code: $$(".software a", me).map((a) => ({ title: text(a), url: a.href })),
    topics: Object.fromEntries($$("[data-topic]", p).map((b) => [b.dataset.topic, b.textContent])),
  };
})();

/** Put one of the site's own pages in a window. */
function show(w, name, then) {
  const body = $(".body", w);
  body.replaceChildren(...local(name).childNodes);
  links(w);
  status(w, DONE);
  then?.(body);
}
/** Or an old post, which has to be fetched, along with what posts are set in if it's the first. The window's its full size
    from the start, and the post goes in all at once, equations included. */
let styled;
const style = () =>
  (styled ??= new Promise((done) => {
    const href = new URL("../css/post.css", import.meta.url);
    document.head.append(
      Object.assign(document.createElement("link"), { rel: "stylesheet", href, onload: done, onerror: done }),
    );
  }));
async function fetched(w, { url, title }) {
  const body = $(".body", w);
  if (title) entitle(w, title);
  try {
    const [content] = await Promise.all([page(url), style()]);
    if (content.dataset.title !== title) entitle(w, content.dataset.title);
    body.style.visibility = "hidden";
    body.replaceChildren(...content.childNodes);
    links(w);
    const set = typeset(body).then(() => document.fonts.ready);
    await Promise.race([set, new Promise((done) => setTimeout(done, 4000))]).catch((e) => console.warn(e.message));
    status(w, DONE);
  } catch {
    body.innerHTML = `<p>That didn’t load. Try <a href="${url}" data-leave>the page itself</a>.</p>`;
    status(w, "Document: Not found");
  }
  body.style.visibility = "";
}
const its = (name) => () => $(`.home [data-open="${name}"]`).href;
const doc = (id, title, pic, size, more = {}) =>
  app(id, { title, pic, ...size, cls: "doc", status: "Loading", at: its(id), ready: (w) => show(w, id), ...more });

doc(
  "papers",
  "Papers",
  "papers",
  { w: 720, h: 640 },
  {
    ready: (w, arg) =>
      show(w, "papers", (body) => {
        w.find = filter(body, (q) => {
          if (!/^(me|you|walker)$/.test(q)) return "";
          noticed("yourself in the papers");
          return `Walker ${number}. In preparation.`;
        });
        if (arg?.find) w.find.search(arg.find);
      }),
    again: (w, arg) => arg?.find && w.find?.search(arg.find),
  },
);
doc("cv", "CV", "cv", { w: 760, h: 660 });
doc("talks", "Talks", "talks", { w: 640, h: 560 });
doc("about", "About Josh", "about", { w: 600, h: 620 });
doc("archive", "Archive", "archive", { w: 640, h: 620 });
doc(
  "post",
  "Archive",
  "archive",
  { w: 720, h: 660 },
  { cls: "doc post", needs: true, at: (a) => a.url, ready: fetched },
);
const readme = stocked
  .then(() => fetch($("[data-open='readme'][href]").href))
  .then((r) => (r.ok ? r.text() : "File not found"))
  .catch(() => "File not found");
app("readme", {
  title: "README.TXT",
  pic: "plain",
  w: 420,
  h: 580,
  cls: "doc plain",
  ready: async (w) => {
    const text = el("pre", { tabIndex: 0 });
    $(".body", w).append(text);
    text.textContent = await readme;
  },
});

/* ---- the night clerk */
const asked = files.then(async (f) => {
  const cv = await page("cv");
  for (const list of $$(".refs", cv)) list.remove(); // he's got those already
  return clerk(f, {
    job: $(".home .job").textContent.replace("I’m", "He’s"),
    cv: cv.textContent,
    linkedin: LINKEDIN,
    github: link("github.com"),
    scholar: link("scholar.google").replace(">Scholar", ">Google Scholar"),
    spin: () => state.spin,
    time: () => time(Date.now()),
    day: () => new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }),
    noticed,
  });
});
app("ask", {
  title: "Ask the night clerk",
  pic: "ask",
  w: 500,
  h: 400, // on a phone, about as much as there is above the keyboard
  cls: "asks",
  status: "Ready",
  make: () => ({
    body: `<form class="ask"><label for="ask">Look up a paper, a topic or a year.</label><div><input id="ask" type="text" autocomplete="off" enterkeyhint="go" maxlength="200"><button class="btn bell" type="submit" aria-label="Ring the bell"><img src="${icon("ask")}" alt="" width="48" height="48"></button></div></form><div class="view"><div class="slips" aria-live="polite" tabindex="0"></div></div>`,
  }),
  ready(w) {
    const slips = $(".slips", w);
    scrollbar(slips, true);
    const input = $("input", w);
    const slip = (props) => el("p", props);
    const go = async () => {
      const q = input.value.trim();
      play.bell();
      if (!q) return slips.replaceChildren(slip({ textContent: "Yes?" }));
      const r = (await asked)(q);
      if (!r.answer && !still) {
        const wait = slip({ className: "busy" });
        slips.replaceChildren(wait);
        for (const [where, n] of r.counts) {
          wait.append(`${(where + " ").padEnd(16, ".")} ${n}\n`);
          await new Promise((done) => setTimeout(done, 220));
        }
        if (!wait.isConnected) return;
      }
      slips.replaceChildren(slip({ className: "q", textContent: q }));
      if (r.answer) slips.append(slip({ html: r.answer }));
      if (r.found.length)
        slips.append(
          el("ul", {
            html: r.found
              .map(
                (x) =>
                  `<li><a href="${x.url || "#talks"}">${esc(x.title)}</a><small>${x.kind}${x.year ? `, ${x.year}` : ""}</small></li>`,
              )
              .join(""),
          }),
        );
      links(slips);
      for (const a of $$("a[data-find]", slips))
        a.addEventListener("click", (e) => {
          e.preventDefault();
          e.stopPropagation();
          open("papers", { find: a.dataset.find });
        });
      input.select();
    };
    const examples = ["QC-AFQMC", "Proteins", "Hartree-Fock", "2020"];
    slips.append(
      el("p", { textContent: "For example:" }),
      el(
        "ul",
        {},
        ...examples.map((t) => {
          const onclick = () => {
            input.value = t;
            go();
          };
          return el("li", {}, el("button", { type: "button", className: "link", textContent: t, onclick }));
        }),
      ),
    );
    $("form", w).addEventListener("submit", (e) => {
      e.preventDefault();
      go();
    });
    setTimeout(() => matchMedia("(pointer: fine)").matches && input.focus(), 60);
  },
});

/* ---- who's in */
app("board", {
  title: "Who’s in",
  pic: "board",
  w: 440,
  status: () => (state.home ? "Occupancy: 2 of 2" : "Occupancy: 1 of 2"),
  make: () => {
    const rows = [
      ["GOINGS, J.", true, LINKEDIN],
      ["NIGHT CLERK", true, "until 6"],
      ["DAY CLERK", false, "vacant"],
      [`<button type="button" class="link" data-open="im">↓</button>`, false, "back in 5 min."],
      ["↑", state.home, state.home ? "" : "expected"],
      [`WALKER ${number}`, true, `since ${time(clocked || Date.now())}`],
      ["GHOST, O.", up() === "halloween", "counterpoise"],
    ];
    const dot = (on) => (on ? "<i></i>" : "");
    return {
      body: `<table class="board"><tr><th>Name<th>In<th>Out<th>Remarks</tr>${rows
        .map(([name, here, remark]) => `<tr><td>${name}<td>${dot(here)}<td>${dot(!here)}<td>${remark}</tr>`)
        .join("")}</table>`,
    };
  },
});

/* ---- lost and found */
app("lost", {
  title: "Lost & Found",
  pic: "lost",
  w: 470,
  make: () => {
    const day = (ago) => {
      const d = new Date(Date.now() - ago * 864e5);
      return `${d.getMonth() + 1}/${d.getDate()}`;
    };
    const items = [
      ...W.found().map(([what, where], k) => [day(k), what, where]),
      [day(6), "Disc, “80 HOURS”", "2s, in the mail", () => open("disc")],
      [day(9), "Homework, one page", "3p", homework],
    ];
    if (!state.keys) items.splice(3, 0, [day(2), "Keys, very small", "2s, by the elevator", keys]);
    if (now()) items.unshift([day(0), ...now().lost]);
    const rows = items.map(([when, what, where, take]) =>
      el(
        "tr",
        {},
        el("td", { textContent: when }),
        el(
          "td",
          {},
          take ? el("button", { type: "button", className: "link", textContent: what, onclick: take }) : what,
        ),
        el("td", { textContent: where }),
      ),
    );
    const head = el("tr", { html: "<th>Date<th>Item<th>Found" });
    return { body: el("table", { className: "log" }, head, ...rows), status: `${items.length} items` };
  },
});
async function homework() {
  const p = W.pick((await files).posts);
  play.click();
  say(`<a href="${p.url}">${esc(p.title)}</a> (${p.year})`, ["OK"], { title: "Homework" });
}
async function keys(e) {
  const row = e.target.closest("tr");
  play.click();
  const take = "Take them";
  if ((await say("Two keys on a ring. The tag says 2s.", [take, "Cancel"], { title: "Lost & Found" })) !== take) return;
  state.keys = true;
  save();
  noticed("some small keys");
  row.remove();
  document.dispatchEvent(new Event("keys"));
}

/* ---- display settings, all of which work */
export function smooth(on = state.smooth) {
  document.documentElement.toggleAttribute("data-smooth", on);
}
app("display", {
  title: "Display",
  fixed: true,
  pic: "display",
  w: 350,
  make: () => ({
    body: `<form class="display"><label class="pick-label">Colors<span class="pick"><select name="colors"><option value="16">16 Color</option><option value="256">256 Color</option><option value="65536">High Color (16 bit)</option></select></span></label><label class="pick-label">Decorations<span class="pick"><select name="season"><option value="auto">By the calendar</option><option value="">None</option>${Object.entries(
      SEASONS,
    )
      .map(([id, { name }]) => `<option value="${id}">${name}</option>`)
      .join(
        "",
      )}</select></span></label><label class="check"><input type="checkbox" name="smooth"> Smooth edges of screen fonts</label><label class="check"><input type="checkbox" name="whole"> Show window contents while dragging</label><fieldset><legend>Screen saver</legend><p>Hallway, after 90 seconds</p><button type="button" class="btn">Preview</button></fieldset></form>`,
  }),
  ready(w) {
    const form = $("form", w).elements;
    form.colors.value = String(state.colors);
    form.smooth.checked = state.smooth;
    form.whole.checked = state.whole;
    form.colors.addEventListener("change", () => {
      state.colors = +form.colors.value;
      save();
      document.dispatchEvent(new Event("colors"));
    });
    form.season.value = state.season ?? "auto";
    form.season.addEventListener("change", () => {
      choose(form.season.value === "auto" ? undefined : form.season.value);
      save();
      document.dispatchEvent(new Event("season"));
    });
    form.smooth.addEventListener("change", () => {
      state.smooth = form.smooth.checked;
      save();
      smooth();
    });
    form.whole.addEventListener("change", () => {
      state.whole = form.whole.checked;
      save();
    });
    $("button[type=button].btn", w).addEventListener("click", () => {
      close(w);
      setTimeout(() => document.dispatchEvent(new Event("saver")), 500);
    });
  },
});

/* ---- what the building's made of, and how it's getting on */
app("system", {
  title: "System",
  fixed: true,
  pic: "system",
  w: 370,
  make: () => {
    const { n, averaged, exact, took } = helium();
    const rows = [
      ["Hartree-Fock", minus(averaged, 6)],
      ["Exact, in this basis", minus(exact, 6)],
      ["Time taken", `${Math.max(1, Math.round(took))} ms`],
      ["Light", "", "light"],
      ["Colors", state.colors === 256 ? "256, from this room" : state.colors.toLocaleString("en-US")],
      ["Objects seen", "", "seen"],
    ];
    return {
      body: `<div class="system"><img src="${icon("system")}" alt="" width="48" height="48"><dl><dt>System:<dd>Fieldwork<dd>2.0023<dt>Registered to:<dd>Goings, J.<dd>${number}-${state.spin}-${state.weight.toFixed(3)}<dt>Computer:<dd>Helium<dd>cc-pVTZ, ${n} orbitals<dd>2 electrons</dl></div><fieldset><legend>Performance</legend><table>${rows.map(([k, v, live]) => `<tr><th>${k}<td${live ? ` data-live="${live}"` : ""}>${v}</tr>`).join("")}</table></fieldset><div class="row"><button type="button" class="btn">OK</button></div>`,
    };
  },
  ready(w) {
    noticed("the system");
    const live = () => {
      $("[data-live=light]", w).textContent = `${tally.walkers.toLocaleString("en-US")} walkers`;
      $("[data-live=seen]", w).textContent = seen();
    };
    live();
    const timer = setInterval(() => (w.isConnected ? live() : clearInterval(timer)), 400);
    $(".btn", w).addEventListener("click", () => close(w));
  },
});

/* ---- the thermostat */
export const heat = { t: 68 };
app("heat", {
  title: "Thermostat",
  fixed: true,
  pic: "heat",
  w: 320,
  make: () => ({
    body: `<div class="dial"><output></output><input class="slider" type="range" min="0" max="110" value="${heat.t}" aria-label="Temperature"><p>PLEASE DO NOT ADJUST</p></div>`,
  }),
  ready(w) {
    const slider = $("input", w);
    const set = () => {
      heat.t = +slider.value;
      $("output", w).textContent = heat.t ? heat.t + "°" : "½"; // it never quite stops
      if (!heat.t) noticed("one half");
    };
    slider.addEventListener("input", set);
    set();
  },
});

/* ---- the time card */
app("card", {
  title: "Time card",
  pic: "card",
  w: 370,
  make: () => {
    const f = (t) =>
      t
        ? new Date(t).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })
        : "&nbsp;";
    const rows = state.card.map(([a, b]) => [f(a), f(b)]);
    // and one from last night, which wasn't you
    const d = new Date(state.card.at(-1)?.[0] || Date.now());
    d.setDate(d.getDate() - 1);
    d.setHours(3, 17, 0);
    rows.splice(Math.max(0, rows.length - 1), 0, [f(+d), f(+d + 14 * 6e4)]);
    const end = new Date();
    end.setDate(end.getDate() + ((6 - end.getDay() + 7) % 7));
    return {
      body: `<table class="punches"><caption>WALKER ${number} ${state.spin}</caption><tr><th>In<th>Out</tr>${rows.map(([a, b]) => `<tr><td>${a}<td>${b}</tr>`).join("")}</table>`,
      status: `Week ending ${end.getMonth() + 1}/${end.getDate()}`,
    };
  },
});

/* ---- the night shift */
let calc;
/** Start it off: a few steps at a time, and more when somebody's watching. */
export function tonight() {
  if (calc) return;
  calc = shift({ walkers: 48, seed: (Date.now() ^ (state.walker * 7919)) >>> 0 });
  setInterval(() => {
    if (document.hidden) return;
    const watched = $(".win[data-app='night']");
    const end = performance.now() + (watched ? 20 : 2);
    do calc.step();
    while (watched && performance.now() < end);
  }, 60);
}
app("night", {
  title: "Night shift",
  pic: "night",
  w: 460,
  status: "Running",
  make: () => {
    const { averaged, exact } = helium();
    return {
      body: `<div class="night"><p>Phaseless AFQMC on a helium atom in cc-pVTZ, with 48 walkers. It’s been running in your browser since you opened the page.</p><canvas aria-hidden="true"></canvas><table><tr><th>Energy<td class="e">&nbsp;<tr><th>Exact, in this basis<td>${minus(exact, 5)}<tr><th>Hartree-Fock<td>${minus(averaged, 5)}<tr><th>Steps<td class="s"><tr><th>Let go<td class="g"></table><p>Josh works on this method. The walkers wander at random, with a rough guess at the answer to steer them, and any that turn too far from it are let go. In a bigger molecule the guess matters a lot, and his comes from a quantum computer. There’s a version you can <a href="#field">walk around in</a>.</p></div>`,
    };
  },
  ready(w) {
    noticed("the night shift");
    tonight();
    const canvas = $("canvas", w);
    const g = canvas.getContext("2d");
    const { averaged, exact } = helium();
    const points = []; // the running average each time it's taken, with its error
    const draw = () => {
      const { width, height } = canvas;
      const y = (energy) => Math.round(height * (0.86 - (energy + 2.91) / 0.062));
      g.fillStyle = "#0c1c1f";
      g.fillRect(0, 0, width, height);
      g.fillStyle = "#17333a";
      for (let x = 20; x < width; x += 20) g.fillRect(x, 0, 1, height);
      for (let r = 14; r < height; r += 20) g.fillRect(0, r, width, 1);
      g.fillStyle = "#d8637a";
      g.fillRect(0, y(averaged), width, 1);
      g.fillStyle = "#5fa39b";
      for (let x = 0; x < width; x += 6) g.fillRect(x, y(exact), 3, 1);
      points.slice(-Math.floor((width - 8) / 5)).forEach(([mean, error], i) => {
        const x = 4 + i * 5;
        g.fillStyle = "#357a79";
        g.fillRect(x + 1, y(mean + error), 1, Math.max(1, y(mean - error) - y(mean + error)));
        g.fillStyle = "#d5f0e4";
        g.fillRect(x, y(mean) - 1, 3, 3);
      });
    };
    crisp(canvas, 0.3, draw);
    const look = () => {
      $(".s", w).textContent = calc.steps.toLocaleString("en-US");
      $(".g", w).textContent = calc.letGo.toLocaleString("en-US");
      const { mean, error } = calc.energy || {};
      if (mean) {
        const known = Number.isFinite(error);
        const digits = known ? Math.max(1, Math.min(5, Math.ceil(-Math.log10(error)))) : 3;
        $(".e", w).textContent = minus(mean, digits) + (known ? ` ± ${error.toFixed(digits)}` : "");
        if (points.at(-1)?.[2] !== calc.blocks) points.push([mean, error || 0.01, calc.blocks]);
      }
      draw();
    };
    look();
    const timer = setInterval(() => (w.isConnected ? look() : clearInterval(timer)), 500);
  },
});

/* ---- somebody else's home page */
const RING = {
  H: "Welcome to my page! It’s just me here.",
  He: "",
  Li: "There are three of us now. One’s moving out.",
  Be: "2 upstairs, 2 downstairs. Not much news.",
  B: "New arrival! He wanted his own floor.",
  C: "Always happy to meet new people. Room for four!",
  N: "3 singles. No pairs, please.",
  O: "Looking for 2.",
  F: "ONE ROOM LEFT!!!",
  Ne: "No vacancies. Please stop writing.",
};
const NAMES = "Hydrogen Helium Lithium Beryllium Boron Carbon Nitrogen Oxygen Fluorine Neon".split(" ");
app("web", {
  title: "My Home Page",
  pic: "web",
  w: 520,
  h: 560,
  cls: "geo",
  status: DONE,
  make: () => ({
    body: `<div class="stars"><p class="mq"><span>Welcome to my home page!!! &nbsp; &nbsp; Thanks for stopping by &nbsp; &nbsp; Please sign the guestbook</span></p><p class="huge">↓</p><p class="dig"><span>UNDER CONSTRUCTION</span></p><p>Hi! This is my first page. I am still learning HTML so please be patient :)</p><hr><h3>About Me</h3><p>I live on the ground floor with my roommate. We’ve lived together the whole time and have never once been home at the same time (long story). If you see them, say hi!</p><p class="nopic">picture of my roommate<br>coming soon</p><h3>My Interests</h3><p>spheres<br>peace and quiet<br>staying in</p><h3>Cool Links</h3><p><a href="#papers">The guy upstairs</a> (science)</p><hr><h3>Guestbook</h3><p class="left"><b>Li:</b> nice page! cozy<br><b>H:</b> hi neighbor<br><b>Ne:</b> very nice. we’re full too<br><b>↑:</b> </p><hr><p>You are visitor number <b class="odo">${String(state.visits).padStart(6, "0")}</b></p><div class="ring"><p><b>The Periodic Web Ring</b></p><p><button type="button" data-go="-1">&lt;&lt; prev</button> <span class="at">He</span> <button type="button" data-go="1">next &gt;&gt;</button></p><p class="next" aria-live="polite">You are here</p></div><p class="small">Last updated 3/14/98. Best viewed at 800 x 600.</p></div>`,
  }),
  ready(w) {
    play.line();
    noticed("another home page");
    const ring = Object.keys(RING);
    let i = 1;
    for (const b of $$("[data-go]", w))
      b.addEventListener("click", () => {
        i = (i + +b.dataset.go + ring.length) % ring.length;
        $(".at", w).textContent = ring[i];
        $(".next", w).innerHTML = RING[ring[i]] ? `<b>${NAMES[i]}</b><br>${RING[ring[i]]}` : "You are here";
        play.click();
        if (ring[i] === "Ne") noticed("neon");
      });
  },
});

/* ---- a disc in the mail */
app("disc", {
  title: "80 HOURS FREE",
  fixed: true,
  pic: "disc",
  w: 370,
  cls: "disc",
  make: () => ({
    body: `<div class="offer"><img class="reel" src="${image("ui/disc.png")}" alt="" width="80" height="80"><p class="huge">80 HOURS</p><p class="big">of FREE ENERGY*</p><div class="install"><button type="button" class="btn">Install</button><div class="going"><p>Installing</p><div class="gauge"></div><p class="hint">&nbsp;</p></div></div><p class="small">*Not usable at equilibrium.</p></div>`,
  }),
  ready(w) {
    noticed("free energy");
    $(".btn", w).addEventListener("click", (e) => {
      e.target.disabled = true;
      $(".install", w).classList.add("on");
      const gauge = $(".gauge", w);
      const blocks = Math.floor((gauge.clientWidth - 2) / 11);
      const began = performance.now();
      const PACE = 4; // seconds. It's a first-order process, so there are always about this many left.
      const timer = setInterval(() => {
        if (!w.isConnected) return clearInterval(timer);
        const done = 1 - Math.exp((began - performance.now()) / 1000 / PACE);
        while (gauge.childElementCount < Math.floor(done * blocks)) gauge.append(el("i"));
        const rate = (1 - done) / PACE;
        $(".hint", w).textContent = `About ${Math.round((1 - done) / rate)} seconds remaining`;
      }, 200);
    });
  },
});

/* ---- breakfast */
app("cereal", {
  title: "Slater-Type O’s",
  pic: "disc",
  w: 440,
  make: () => ({
    body: `<div class="fit"><p class="big">FREE GAME INSIDE!</p><p>Make an O out of three soft ones. Drag the dots until the lines match.</p><canvas tabindex="0" aria-label="A curve to match with three Gaussians"></canvas><table><tr><th>Overlap<td class="yours"><tr><th>Record (Hehre, Stewart and Pople, 1969)<td>${RECORD.toFixed(5)}</table></div>`,
  }),
  ready(w) {
    fit(w);
  },
});
const RECORD = 0.99983; // it's also as good as it gets: this is STO-3G
/** Three Gaussians and one Slater function. They never quite get the point at the origin. */
function fit(w) {
  const canvas = $("canvas", w);
  const g = canvas.getContext("2d");
  const out = $(".yours", w);
  // everything's laid out on a card 400 by 230, whatever size it's drawn at
  const [W, H, FLOOR, TALL] = [400, 230, 205, 185];
  const radius = (x) => (x / W) * 4.2;
  const slater = (x) => Math.exp(-radius(x));
  const dots = [
    [24, 150],
    [92, 120],
    [205, 170],
  ];
  let held = -1;

  const draw = () => {
    const k = canvas.width / W;
    const soft = dots.map(([x, y]) => ({
      a: 0.5 / Math.max(0.06, radius(x)) ** 2,
      h: Math.max(0, (FLOOR - y) / TALL),
    }));
    const one = (q) => (x) => q.h * Math.exp(-q.a * radius(x) ** 2);
    const all = (x) => soft.reduce((sum, q) => sum + one(q)(x), 0);
    let [ss, sf, ff] = [0, 0, 0];
    for (let x = 0; x < 4 * W; x++) {
      // out past the edge of the card, where there's still a little left
      const [s, f, r2] = [slater(x), all(x), radius(x) ** 2];
      ss += s * s * r2;
      sf += s * f * r2;
      ff += f * f * r2;
    }
    const overlap = sf / Math.sqrt(ss * ff || 1);

    const row = (v) => Math.round((FLOOR - v * TALL) * k);
    const curve = (f, color, thick) => {
      g.fillStyle = color;
      for (let px = 0, y = row(f(0)); px < canvas.width; px++) {
        const next = row(f((px + 1) / k));
        g.fillRect(px, Math.min(y, next), 1, Math.abs(next - y) + thick);
        y = next;
      }
    };
    g.fillStyle = "#fffdf5";
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.fillStyle = "#ddd6c6";
    for (let x = 0; x <= W; x += 40) g.fillRect(Math.round(x * k), 0, 1, canvas.height);
    for (let y = 25; y < H; y += 45) g.fillRect(0, Math.round(y * k), canvas.width, 1);
    for (const q of soft) curve(one(q), "#c7a1b2", 1);
    curve(slater, "#1f585c", 2);
    curve(all, "#d8637a", 2);
    dots.forEach(([x, y], i) => {
      const [px, py] = [Math.round(x * k), Math.round(y * k)];
      g.fillStyle = "#1d1726";
      g.fillRect(px - 7, py - 7, 14, 14);
      g.fillStyle = i === held ? "#ecd27a" : "#fffdf5";
      g.fillRect(px - 5, py - 5, 10, 10);
    });
    out.textContent = overlap.toFixed(5);
    if (overlap > 0.9995) noticed("breakfast");
  };

  const at = (e) => {
    const b = canvas.getBoundingClientRect();
    return [((e.clientX - b.left) / b.width) * W, ((e.clientY - b.top) / b.height) * H];
  };
  canvas.style.touchAction = "none";
  canvas.addEventListener("pointerdown", (e) => {
    const p = at(e);
    const far = dots.map((q) => Math.hypot(q[0] - p[0], q[1] - p[1]));
    held = far.indexOf(Math.min(...far));
    if (far[held] > 60) held = -1;
    else canvas.setPointerCapture(e.pointerId);
    draw();
  });
  canvas.addEventListener("pointermove", (e) => {
    if (held < 0) return;
    const p = at(e);
    dots[held] = [Math.min(W - 8, Math.max(8, p[0])), Math.min(FLOOR, Math.max(8, p[1]))];
    draw();
  });
  for (const end of ["pointerup", "pointercancel"])
    canvas.addEventListener(end, () => {
      held = -1;
      draw();
    });
  crisp(canvas, H / W, draw);
}
