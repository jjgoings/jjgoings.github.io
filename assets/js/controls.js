/* The small things a desktop does that nobody notices until they're missing: tooltips, lists that drop down, a dotted
   box when you drag across the background, and arrow keys that go from icon to icon. */
import { $, $$, el } from "./dom.js";

const mouse = matchMedia("(hover: hover) and (pointer: fine)");
const within = (v, most) => Math.max(2, Math.min(v, most - 2));

/* ---- tooltips, from `title`. They wait half a second, and then stay under the pointer until it leaves */
let tip = null;
let waiting = 0;
function hush() {
  clearTimeout(waiting);
  if (tip?.of) tip.of.title = tip.text; // give it back
  tip?.box?.remove();
  tip = null;
}
addEventListener("pointerover", (e) => {
  const of = e.target.closest?.("[title]");
  if (!mouse.matches || e.pointerType !== "mouse" || !of?.title) return;
  hush();
  tip = { of, text: of.title };
  of.title = ""; // or the browser shows its own
  let at = e;
  const follow = (m) => (at = m);
  of.addEventListener("pointermove", follow);
  of.addEventListener("pointerleave", () => (of.removeEventListener("pointermove", follow), hush()), { once: true });
  waiting = setTimeout(() => {
    if (!of.isConnected) return hush();
    const box = (tip.box = el("div", { className: "tip", textContent: tip.text, ariaHidden: "true" }));
    document.body.append(box);
    const { width, height } = box.getBoundingClientRect();
    const below = at.clientY + 21 + height < innerHeight;
    box.style.left = Math.round(within(at.clientX - 2, innerWidth - width)) + "px";
    box.style.top = Math.round(below ? at.clientY + 21 : at.clientY - height - 6) + "px";
  }, 500);
});
addEventListener("pointerdown", hush, true);
addEventListener("keydown", hush, true);

/* ---- lists. A phone's own way of picking from a list is better, so this is only for a mouse */
let list = null;
/** Put the list away, having chosen something or not. */
function put(choice) {
  const was = list;
  list = null;
  was?.box.remove();
  if (!was || choice === undefined || choice === was.select.selectedIndex) return;
  was.select.selectedIndex = choice;
  was.select.dispatchEvent(new Event("change", { bubbles: true }));
}
function light(i) {
  list.at = Math.max(0, Math.min(list.box.children.length - 1, i));
  [...list.box.children].forEach((o, k) => o.classList.toggle("on", k === list.at));
}
addEventListener(
  "mousedown",
  (e) => {
    const inside = e.target.closest?.(".list");
    const select = e.target.closest?.("select");
    if (list && !inside) {
      const again = select === list.select;
      put();
      if (again) return e.preventDefault();
    }
    if (!select || select.disabled || !mouse.matches) return;
    e.preventDefault();
    select.focus({ preventScroll: true });
    const box = el(
      "ul",
      { className: "list", ariaHidden: "true" },
      ...[...select.options].map((o) => el("li", { textContent: o.textContent })),
    );
    document.body.append(box);
    const from = select.getBoundingClientRect();
    const height = box.offsetHeight;
    const top = from.bottom + height < innerHeight ? from.bottom : from.top - height;
    Object.assign(box.style, {
      left: Math.round(from.left) + "px",
      top: Math.round(Math.max(2, Math.min(top, innerHeight - height - 2))) + "px", // a long one can cover the box
      width: Math.round(from.width) + "px",
    });
    list = { box, select, at: select.selectedIndex };
    light(list.at);
    const row = (m) => [...box.children].indexOf(document.elementFromPoint(m.clientX, m.clientY));
    box.addEventListener("mousemove", (m) => row(m) >= 0 && light(row(m)));
    // press, drag to one and let go; or click, and click again
    let moved = false;
    const drag = (m) => {
      moved ||= Math.abs(m.clientY - e.clientY) > 6;
      if (row(m) >= 0) light(row(m));
    };
    addEventListener("mousemove", drag);
    addEventListener("mouseup", (m) => (removeEventListener("mousemove", drag), moved && row(m) >= 0 && put(row(m))), {
      once: true,
    });
    box.addEventListener("click", (m) => row(m) >= 0 && put(row(m)));
  },
  true,
);
addEventListener(
  "keydown",
  (e) => {
    if (!list) return;
    if (e.key === "ArrowDown") light(list.at + 1);
    else if (e.key === "ArrowUp") light(list.at - 1);
    else if (e.key === "Enter" || e.key === " ") put(list.at);
    else put();
    e.preventDefault();
    e.stopPropagation();
  },
  true,
);
for (const type of ["blur", "resize"]) addEventListener(type, () => put());
addEventListener("wheel", (e) => !e.target.closest?.(".list") && put(), { passive: true });

/* ---- dragging across the background picks whatever the box touches */
const canvas = $("#hall");
const icons = () => $$("#loose .icon");
const unpick = () => icons().forEach((i) => i.classList.remove("picked"));
canvas.addEventListener("pointerdown", (e) => {
  unpick();
  if (e.pointerType !== "mouse" || e.button || document.body.classList.contains("walking")) return;
  let band = null;
  const move = (m) => {
    const [x, y] = [Math.min(e.clientX, m.clientX), Math.min(e.clientY, m.clientY)];
    const [w, h] = [Math.abs(e.clientX - m.clientX), Math.abs(e.clientY - m.clientY)];
    if (!band && Math.max(w, h) < 4) return;
    if (!band) document.body.append((band = el("div", { className: "band" })));
    Object.assign(band.style, { left: x + "px", top: y + "px", width: w + "px", height: h + "px" });
    for (const icon of icons()) {
      const r = icon.getBoundingClientRect();
      icon.classList.toggle("picked", r.left < x + w && r.right > x && r.top < y + h && r.bottom > y);
    }
  };
  addEventListener("pointermove", move);
  for (const end of ["pointerup", "pointercancel", "blur"])
    addEventListener(end, () => (removeEventListener("pointermove", move), band?.remove()), { once: true });
});

/* ---- arrow keys, to whichever icon is nearest in that direction */
const WAYS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
addEventListener("keydown", (e) => {
  const from = document.activeElement?.closest?.(".icon");
  const way = WAYS[e.key];
  if (!from || !way || e.ctrlKey || e.metaKey || e.altKey) return;
  const middle = (i) => {
    const r = i.getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2];
  };
  const [x, y] = middle(from);
  const ahead = $$(".icon", from.closest(".icons"))
    .map((icon) => {
      const [a, b] = middle(icon);
      const along = (a - x) * way[0] + (b - y) * way[1];
      return { icon, along, off: along + 3 * Math.abs((a - x) * way[1] + (b - y) * way[0]) };
    })
    .filter((o) => o.along > 4)
    .sort((a, b) => a.off - b.off);
  e.preventDefault();
  ahead[0]?.icon.focus();
});

/* ---- icons on a screen that shows one and a half dots for every pixel. Left alone, some of their pixels come out twice
        the size of others; blown up first and then shrunk, they're all the same, and only a little soft at the edges */
export function even(img) {
  const { naturalWidth: w, naturalHeight: h } = img;
  if (!w || w > 64 || img.dataset.even) return;
  const c = el("canvas", { width: w * 4, height: h * 4 });
  const g = c.getContext("2d");
  g.imageSmoothingEnabled = false;
  g.drawImage(img, 0, 0, w * 4, h * 4);
  img.dataset.even = "1";
  img.width ||= w;
  img.height ||= h;
  img.src = c.toDataURL();
}
const uneven = () => devicePixelRatio > 1 && devicePixelRatio < 2;
if (uneven()) {
  const fix = (root) => {
    for (const img of root.querySelectorAll?.("img[src*='/img/i/']") ?? [])
      if (img.complete) even(img);
      else img.addEventListener("load", () => even(img), { once: true });
  };
  fix(document);
  new MutationObserver((all) => all.forEach((m) => m.addedNodes.forEach(fix))).observe(document.body, {
    childList: true,
    subtree: true,
  });
}
