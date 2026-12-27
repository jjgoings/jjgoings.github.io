/* Windows: opening them, moving them, putting them away, and knowing which address belongs in which. */
import { $, $$, el, hang, icon, mouse, small, soon, square, still } from "./dom.js";
import { scrollbar } from "./scroll.js";
import { play } from "./sound.js";
import { state } from "./memory.js";
import { step, stepped, unstep } from "./back.js";

const desk = $("#desk");
const tasks = $("#tasks");
const MARK = { minimize: "\uE000", maximize: "\uE001", restore: "\uE002", close: "\uE003" }; // in the font, like the real ones

/* ---- programs: each has an id, and open(id) gives you its window */
const apps = Object.create(null); // or an address like /#constructor would find something in it
const live = new Map(); // open windows, by id and key
export const app = (id, a) => (apps[id] = { id, ...a });
export const known = (id) => apps[id];

const walking = () => document.body.classList.contains("walking");
/** The one in front. */
export const front = () => $$(".win:not([hidden])", desk).sort((a, b) => b.style.zIndex - a.style.zIndex)[0];
let top = 10;

const NAME = document.title;
export function focus(w) {
  if (!w?.isConnected) return;
  if (w.task) document.title = w.dataset.app === "home" ? NAME : `${$(".bar h2", w).textContent} | Joshua Goings`;
  w.style.zIndex = ++top;
  for (const o of $$(".win", desk)) o.classList.toggle("off", o !== w);
  for (const b of tasks.children) b.setAttribute("aria-pressed", String(b.win === w));
}

const at = (r) => ({ left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px" });
/** A frame that flies from one place to another, to show where a window came from or went. Under a finger it's in the way. */
function zoom(from, to) {
  if (still || !mouse.matches || !from?.width || !to?.width) return 0;
  const box = el("div", { className: "outline" });
  document.body.append(box);
  box.animate([at(from), at(to)], { duration: 170, easing: "steps(7)" }).finished.finally(() => box.remove());
  return 170;
}

/** Something's being dragged. While it is, only an outline moves, unless the display settings say otherwise.
    `to(event)` is where that puts the window, and `put(window, place)` puts it there. */
function drag(handle, w, start, put) {
  handle.addEventListener("pointerdown", (e) => {
    const r = w.getBoundingClientRect();
    const to = start(e, r);
    if (!to) return;
    handle.setPointerCapture(e.pointerId);
    let box = null;
    let place = null;
    const move = (m) => {
      if (!place && Math.hypot(m.clientX - e.clientX, m.clientY - e.clientY) < 3) return;
      place = to(m);
      if (state.whole) return put(w, place);
      if (!box) document.body.append((box = el("div", { className: "outline" })));
      Object.assign(box.style, at(place));
    };
    const end = (m) => {
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", end);
      handle.removeEventListener("pointercancel", end);
      box?.remove();
      if (place && m.type === "pointerup") put(w, place);
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", end);
    handle.addEventListener("pointercancel", end);
  });
}
const settle = (w, r) => Object.assign(w.style, at(r), { right: "auto", bottom: "auto", translate: "none" });

/** Drag by the title bar. The bar can never leave the screen, or there'd be no way to get it back. */
export function movable(w) {
  w.addEventListener("pointerdown", () => focus(w), true);
  const start = (e, r) => {
    // on a phone there's nowhere to put one but where it is
    if (e.target.closest("button, .bar > img") || e.button || small() || w.classList.contains("full")) return null;
    return (m) => ({
      left: Math.round(Math.min(innerWidth - 60, Math.max(60 - r.width, r.left + m.clientX - e.clientX))),
      top: Math.round(Math.min(desk.clientHeight - 30, Math.max(0, r.top + m.clientY - e.clientY))),
      width: r.width,
      height: r.height,
    });
  };
  drag($(".bar", w), w, start, (w, r) => {
    settle(w, r);
    if (!w.sized) w.style.height = ""; // it's still as tall as what's in it
  });
}

/** Drag any edge, or a corner. */
function resizable(w) {
  for (const way of ["n", "s", "e", "w", "ne", "nw", "sw", "se"]) {
    const edge = el("span", { className: "edge " + way });
    const start = (e, r) => {
      if (e.button || w.classList.contains("full")) return null;
      return (m) => {
        const [x, y] = [m.clientX - e.clientX, m.clientY - e.clientY];
        const width = Math.max(260, r.width + (way.includes("e") ? x : way.includes("w") ? -x : 0));
        const height = Math.max(150, r.height + (/^s/.test(way) ? y : /^n/.test(way) ? -y : 0));
        return {
          left: Math.round(way.includes("w") ? r.right - width : r.left),
          top: Math.round(Math.max(0, /^n/.test(way) ? r.bottom - height : r.top)),
          width: Math.round(width),
          height: Math.round(Math.min(height, desk.clientHeight - (/^n/.test(way) ? 0 : r.top))),
        };
      };
    };
    drag(edge, w, start, (w, r) => {
      settle(w, r);
      w.style.maxHeight = "none";
      w.sized = true;
    });
    w.append(edge);
  }
  w.append(el("span", { className: "grip" }));
}

/** The button for a window in the strip along the bottom. */
export function task(w, title, pic) {
  const b = el(
    "button",
    { type: "button", className: "task", onclick: () => (front() === w && !w.hidden ? minimize(w) : restore(w)) },
    pic ? el("img", { src: icon(pic, 16), alt: "", width: 16, height: 16 }) : null,
    el("span", { textContent: title }),
  );
  hang(b);
  b.win = w;
  w.task = b;
  b.ariaLabel = title; // on a phone it's only the icon
  return b;
}
/** What a window's called, in its title bar and in the strip. */
export function entitle(w, title) {
  $(".bar h2", w).textContent = w.task.lastChild.textContent = w.task.ariaLabel = title;
  focus(front());
}
export function minimize(w) {
  const from = w.getBoundingClientRect();
  if (!w.task.isConnected) tasks.prepend(w.task);
  zoom(from, w.task.getBoundingClientRect());
  w.hidden = true;
  spend(450);
  play.shut();
  focus(front());
}
export function restore(w) {
  spend(450);
  if (w.hidden) {
    w.hidden = false;
    zoom(w.task.getBoundingClientRect(), w.getBoundingClientRect());
  }
  if (w.dataset.app === "home") w.task.remove();
  focus(w);
}
function maximize(w) {
  const button = $(".cap.size", w);
  if (!button) return;
  const full = w.classList.toggle("full");
  if (full) {
    w.was = w.getAttribute("style");
    Object.assign(w.style, {
      left: 0,
      top: 0,
      right: 0,
      bottom: 0,
      width: "auto",
      height: "auto",
      maxHeight: "none",
      translate: "none",
    });
  } else w.setAttribute("style", w.was);
  mark(w);
  focus(w);
}
function mark(w) {
  const button = $(".cap.size", w);
  const full = w.classList.contains("full");
  if (!button) return;
  button.textContent = full ? MARK.restore : MARK.maximize;
  button.ariaLabel = button.title = full ? "Restore" : "Maximize";
}

const KIND = { close: " x", maximize: " size" };
export const cap = (what, title, onclick) =>
  el("button", {
    type: "button",
    className: "cap" + (KIND[what] || ""),
    ariaLabel: title,
    title,
    textContent: MARK[what],
    onclick,
  });

let count = 0;
/** Build a window. `fixed` ones can't be resized, and `plain` ones are messages: in the middle, with no button in the strip. */
export function frame({
  id = "",
  title,
  body,
  status,
  cls = "",
  w = 560,
  h = 0,
  pic,
  x,
  y,
  at,
  plain = false,
  fixed = plain,
}) {
  const step = count++ % 5;
  const label = "w" + count;
  const win = el("section", { className: `win ${cls}`, tabIndex: -1, role: "dialog", "aria-labelledby": label });
  win.dataset.app = id;
  win.opener = document.activeElement;
  if (walking()) win.classList.add("over");

  const bar = el(
    "header",
    { className: "bar" },
    pic ? el("img", { src: icon(pic, 16), alt: "", width: 16, height: 16 }) : null,
    el("h2", { id: label, textContent: title }),
    fixed ? null : cap("minimize", "Minimize", () => minimize(win)),
    fixed || small() ? null : cap("maximize", "Maximize", () => maximize(win)),
    cap("close", "Close", () => close(win)),
  );
  bar.addEventListener("dblclick", (e) => {
    if (e.target.closest("button")) return;
    if (e.target.tagName === "IMG") close(win);
    else maximize(win);
  });
  const box = el("div", { className: "body" }, ...(typeof body === "string" ? [] : [body]));
  if (typeof body === "string") box.innerHTML = body;
  win.append(bar, el("div", { className: "view" }, box));
  if (status !== undefined)
    win.append(
      el("footer", {
        className: "status",
        html: `<span>${status}</span>${at ? `<span><a href="${at}" data-leave>Open as a page</a></span>` : ""}`,
      }),
    );

  win.place = () => place(win, { step, w, h, x, y, plain });
  hang(win);
  desk.append(win);
  win.place();
  if (!plain) {
    scrollbar(box, win.classList.contains("doc"));
    if (!fixed && !small()) resizable(win);
    tasks.append(task(win, title, pic));
  }
  movable(win);
  focus(win);
  links(win);
  // a document takes the arrow keys, the space bar and so on; anything else just knows it's in front
  const reads = win.classList.contains("doc");
  if (reads) box.tabIndex = -1;
  (reads ? box : win).focus({ preventScroll: true });
  spend(450);
  play.open();
  return win;
}
/** Where a window goes, and how big it is. On a phone a document has the whole screen, and anything else is always in the
    same place at the top of it. */
function place(win, { step, w, h, x, y, plain }) {
  const H = desk.clientHeight;
  const doc = win.classList.contains("doc") && !win.classList.contains("over");
  win.classList.toggle("full", small() && doc);
  mark(win);
  if (plain) {
    const width = Math.min(w, innerWidth - 32);
    win.style.cssText = `z-index: ${win.style.zIndex}; width: ${width}px; max-height: ${H - 16}px`;
    win.style.left = Math.round((innerWidth - win.offsetWidth) / 2) + "px";
    win.style.top = Math.round(Math.max(8, (H - win.offsetHeight) * 0.4)) + "px";
  } else if (small()) {
    const tall = h ? `height: ${Math.min(h, H - 13)}px` : `max-height: ${H - 13}px`;
    win.style.cssText = `z-index: ${win.style.zIndex}; ${doc ? "inset: 0" : `left: 4px; right: 4px; top: 4px; ${tall}`}`;
  } else {
    const W = Math.min(w, innerWidth - 40);
    const left = Math.max(16, Math.min(innerWidth - W - 20, Math.max(490, (innerWidth - W) * 0.56) + step * 26));
    const top = Math.max(10, Math.min(H * 0.1 + step * 24, H - (h || 300) - 10));
    win.style.cssText = `z-index: ${win.style.zIndex}; width: ${W}px; max-height: ${H - 24}px; left: ${Math.round(x ?? left)}px; top: ${Math.round(y ?? top)}px`;
    if (h) win.style.height = Math.min(h, H - 30) + "px";
    win.sized = !!h;
    const over = win.offsetTop + win.offsetHeight + 8 - H;
    if (over > 0) win.style.top = Math.max(4, win.offsetTop - over) + "px";
  }
}
/** It's open in the building now, or it's back on the desk. On a phone a document has the whole screen in only one of those. */
export function carry(w, up) {
  if (w.classList.contains("over") === up) return;
  w.classList.toggle("over", up);
  if (small()) w.place();
}
/* If the screen changes shape, everything that no longer fits goes back to where it would have opened. */
let shape = small();
addEventListener("resize", () => {
  const changed = shape !== small();
  shape = small();
  for (const w of $$(".win", desk)) {
    if (w.dataset.app === "home") {
      if (changed) w.style.cssText = `z-index: ${w.style.zIndex}`;
    } else if (changed || w.offsetLeft + w.offsetWidth > innerWidth || w.offsetTop + w.offsetHeight > desk.clientHeight)
      w.place();
  }
});

/* ---- closing */
/** Take it away without a word. */
export function discard(w) {
  w.task?.remove();
  w.remove();
}
function remove(w) {
  if (w.onleave?.() === false) return false;
  if (w.dataset.key) live.delete(w.dataset.key);
  const inside = w.contains(document.activeElement);
  discard(w);
  spend(450);
  play.shut();
  focus(front());
  if (inside && w.opener?.isConnected) w.opener.focus({ preventScroll: true });
}
export function close(w) {
  if (!w || w.dataset.app === "home") return;
  if (remove(w) !== false && w.dataset.key) unstep(w.dataset.key);
}

let pressed = null; // the last thing clicked, so a window can come out of it
let spent = null; // a click that's already opened or closed something
addEventListener(
  "click",
  (e) => {
    // people double-click, out of habit. The second one isn't meant for whatever's just turned up under their finger,
    // and it isn't meant to undo the first
    if (spent && e.detail && e.timeStamp < spent.until && Math.hypot(e.clientX - spent.x, e.clientY - spent.y) < 24) {
      e.preventDefault();
      return e.stopPropagation();
    }
    const from = e.target.closest?.("a, button");
    const rect = from && ($("i", from) || from).getBoundingClientRect();
    pressed = from && { rect, when: e.timeStamp, x: e.clientX, y: e.clientY };
  },
  true,
);
export const spend = (ms) => (spent = pressed && { x: pressed.x, y: pressed.y, until: pressed.when + ms });

/** Open a program, or bring it to the front if it's already open. `arg.key` tells two windows of one program apart.
    It's quiet when the address said to, since then the address doesn't need telling. */
export function open(id, arg, { quietly = false } = {}) {
  const a = apps[id];
  if (!a || (a.needs && !arg)) return null; // #post by itself doesn't say which
  if (a.run) return a.run(arg);
  const key = id + (arg?.key || "");
  const was = live.get(key);
  if (was?.isConnected) {
    carry(was, walking());
    restore(was);
    a.again?.(was, arg);
    return was;
  }
  const rect = pressed && performance.now() - pressed.when < 400 ? pressed.rect : null;
  const w = frame({
    id,
    title: a.title,
    pic: a.pic,
    cls: a.cls,
    w: a.w,
    h: a.h,
    fixed: a.fixed,
    status: typeof a.status === "function" ? a.status(arg) : a.status,
    body: "",
    at: a.at?.(arg),
    ...a.make?.(arg),
  });
  w.dataset.key = key;
  live.set(key, w);
  a.ready?.(w, arg); // what's in it goes in before anybody sees it, so that it's the right size from the start
  hang(w);
  w.place();
  const wait = zoom(rect, w.getBoundingClientRect());
  if (wait) w.animate([{ opacity: 0 }, { opacity: 0 }], { duration: wait });
  const leave = () => remove(w);
  if (quietly) stepped(key, leave);
  else step(key, id, leave, arg);
  return w;
}

/* ---- the site's own pages open in windows */
const root = new URL(".", location.href).pathname;
const ROOMS = { publications: "papers", cv: "cv", about: "about", presentations: "talks", archive: "archive" };
/** Which window an address belongs in, as arguments for open(), or null if it isn't one of this site's pages. */
export function room(href) {
  const u = new URL(href, location.href);
  if (u.origin !== location.origin || !u.pathname.startsWith(root)) return null;
  const path = u.pathname
    .slice(root.length)
    .replace(/index\.html$/, "")
    .replace(/\/$/, "");
  if (ROOMS[path]) return [ROOMS[path]];
  return /^\d{4}\/\d\d\/\d\d\/[^/]+$/.test(path) ? ["post", { key: "/" + path, url: u.href }] : null;
}
/** A page's content, if it's in this document already. */
export const local = (name) => $(`template[data-page="${name}"]`)?.content.cloneNode(true);
/** A page's content: from this document if it's here, or else from its own address. */
export async function page(name) {
  const here = local(name);
  if (here) return here;
  const reply = await fetch(name);
  if (!reply.ok) throw new Error(reply.status);
  const doc = new DOMParser().parseFromString(await reply.text(), "text/html");
  const main = $("[data-doc]", doc);
  for (const e of $$("[href], [src]", main))
    for (const k of ["href", "src"]) {
      const v = e.getAttribute(k);
      if (v && !v.startsWith("#")) e.setAttribute(k, new URL(v, reply.url || name).href);
    }
  return main;
}
/** Links that leave the site open in a new tab. */
export function links(where) {
  for (const a of $$("a[href]", where))
    if (a.protocol.startsWith("http") && !a.matches("[href^='#'], [data-leave]") && !room(a.href)) {
      a.target = "_blank";
      a.rel = "noopener";
    }
}
document.addEventListener("click", (e) => {
  if (e.metaKey || e.ctrlKey || e.shiftKey) return;
  const link = e.target.closest("a[href]:not([data-open], [href^='#'], [data-leave], [data-plain])");
  const to = link && room(link.href);
  if (to) {
    e.preventDefault();
    if (to[1]) to[1].title = link.textContent.trim();
    return void soon(() => open(...to));
  }
  const a = e.target.closest("a[href^='#'], [data-open]");
  if (!a) return;
  const [name, sub] = (a.dataset.open || a.getAttribute("href").slice(1)).split("/");
  if (apps[name]) {
    e.preventDefault();
    return void soon(() => open(name, sub ? { key: "/" + sub, id: sub } : undefined));
  }
  // or it's somewhere further down the same document
  const place = a.closest(".win")?.querySelector("#" + CSS.escape(name));
  const body = place?.closest(".body");
  if (!body) return;
  e.preventDefault();
  body.scrollTop += place.getBoundingClientRect().top - body.getBoundingClientRect().top - 8;
});
// a browser will offer you the ghost of any link or picture you drag, which isn't what a desktop does
addEventListener("dragstart", (e) => e.target.closest?.(".icon, .bar, #strip, #menu") && e.preventDefault());
// an iPhone pushes the page up to make room for its keyboard, and doesn't always put it back
addEventListener("focusout", () => setTimeout(() => (scrollY || scrollX) && scrollTo(0, 0), 60));
addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || walking() || !$("#menu").hidden) return;
  const w = front();
  if (w && w.dataset.app !== "home") close(w);
});

/* ---- small windows */
/** A message with buttons. Resolves to the text of the button pressed, or null if it was just closed. */
export function say(text, buttons = ["OK"], { title = "Fieldwork", then, pic = "note" } = {}) {
  return new Promise((done) => {
    const row = el("div", { className: "row" });
    const w = frame({
      title,
      plain: true,
      cls: "say",
      w: 350,
      body: el(
        "div",
        {},
        el(
          "div",
          { className: "ask-me" },
          el("img", { src: icon(pic), alt: "", width: 32, height: 32 }),
          el("div", { html: /^<p/.test(text) ? text : `<p>${text}</p>` }),
        ),
        row,
      ),
    });
    let ended = false;
    const end = (answer) => {
      if (ended) return;
      ended = true;
      if (w.isConnected) close(w);
      then?.(answer);
      done(answer);
    };
    w.onleave = () => void end(null);
    for (const b of buttons)
      row.append(el("button", { type: "button", className: "btn", textContent: b, onclick: () => end(b) }));
    square(...$$(".btn", w));
    w.place();
    $(".btn", w).focus({ preventScroll: true });
  });
}
/** A note, by hand. */
export function sticky(lines, { title = "Note", cls = "", key } = {}) {
  const name = "note" + key;
  if (key && live.get(name)?.isConnected) return focus(live.get(name));
  const w = frame({
    title,
    plain: true,
    cls: "sticky " + cls,
    w: 290,
    body: lines.map((t) => `<p${t === "↓" || t === "↑," ? ' class="arrow"' : ""}>${t}</p>`).join(""),
  });
  if (key) live.set(name, w);
  return w;
}
let hush = 0;
/** A line at the bottom of the screen, like closed captions. */
export function caption(text, ms = 3600) {
  const c = $("#caption");
  c.textContent = text;
  c.classList.add("on");
  clearTimeout(hush);
  hush = setTimeout(quiet, ms);
}
export const quiet = () => $("#caption").classList.remove("on");
export const captioned = () => $("#caption").classList.contains("on");
