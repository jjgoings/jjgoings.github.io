/* Scroll bars that are always there, with arrows, the way they used to be.

   The box underneath still scrolls by itself, by wheel, finger or keyboard; this only draws how far it's gotten and
   gives you something to hold. So if any of it fails, nothing's lost, and screen readers never hear about it. */
import { el } from "./dom.js";

const LINE = 44; // two lines of text for a press on an arrow
const SMALLEST = 16;

/** Do something now, and again and again while the button's held. */
function hold(event, act) {
  event.preventDefault();
  act();
  let timer = setTimeout(function again() {
    act();
    timer = setTimeout(again, 45);
  }, 320);
  for (const end of ["pointerup", "pointercancel"]) addEventListener(end, () => clearTimeout(timer), { once: true });
}

/** Put a bar beside `box`, inside the same flex row. With `always`, it shows even when there's nothing to scroll. */
export function scrollbar(box, always = false) {
  const up = el("i", { textContent: "\uE004" });
  const down = el("i", { textContent: "\uE005" });
  const thumb = el("b");
  const trough = el("span", {}, thumb);
  const bar = el("div", { className: "sb", ariaHidden: "true" }, up, trough, down);
  let length = 0; // of the thumb

  const room = () => box.scrollHeight - box.clientHeight;
  const place = () => {
    thumb.style.top = Math.round(((trough.clientHeight - length) * box.scrollTop) / Math.max(1, room())) + "px";
  };
  const measure = () => {
    const fits = room() < 2;
    bar.hidden = fits && !always;
    bar.classList.toggle("all", fits);
    if (fits) return;
    const track = trough.clientHeight;
    length = Math.min(track, Math.max(SMALLEST, Math.round((track * box.clientHeight) / box.scrollHeight)));
    thumb.style.height = length + "px";
    place();
  };

  for (const [arrow, way] of [
    [up, -1],
    [down, 1],
  ])
    arrow.addEventListener("pointerdown", (e) => {
      arrow.classList.add("on");
      for (const end of ["pointerup", "pointercancel"])
        addEventListener(end, () => arrow.classList.remove("on"), { once: true });
      hold(e, () => box.scrollBy(0, way * LINE));
    });
  trough.addEventListener("pointerdown", (e) => {
    if (e.target === thumb) return;
    const way = e.clientY < thumb.getBoundingClientRect().top ? -1 : 1;
    hold(e, () => {
      const t = thumb.getBoundingClientRect();
      if (way < 0 ? t.top > e.clientY : t.bottom < e.clientY) box.scrollBy(0, way * (box.clientHeight - 30));
    });
  });
  let grab = null;
  thumb.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    grab = { y: e.clientY, top: box.scrollTop };
    thumb.setPointerCapture(e.pointerId);
  });
  thumb.addEventListener("pointermove", (e) => {
    if (grab) box.scrollTop = grab.top + ((e.clientY - grab.y) * room()) / Math.max(1, trough.clientHeight - length);
  });
  for (const end of ["pointerup", "pointercancel"]) thumb.addEventListener(end, () => (grab = null));

  const sizes = new ResizeObserver(measure);
  const watch = () => {
    for (const child of box.children) sizes.observe(child);
    measure();
  };
  sizes.observe(box);
  new MutationObserver(watch).observe(box, { childList: true });
  box.addEventListener("scroll", place, { passive: true });
  box.after(bar);
  watch();
  return bar;
}

/** For a menu that's too long for the screen: an arrow at whichever end there's more of it. Rest on it, or press it. */
export function arrows(box) {
  const shows = [];
  for (const [end, mark, way] of [
    ["top", "\uE004", -1],
    ["bottom", "\uE005", 1],
  ]) {
    const arrow = el("i", { className: "more " + end, textContent: mark, ariaHidden: "true" });
    let timer;
    const rest = () => clearInterval(timer);
    const show = () => {
      const left = way < 0 ? box.scrollTop : box.scrollHeight - box.clientHeight - box.scrollTop;
      arrow.hidden = left < 2;
      if (arrow.hidden) rest();
    };
    arrow.addEventListener("pointerenter", (e) => {
      rest();
      if (e.pointerType === "mouse") timer = setInterval(() => box.scrollBy(0, way * 6), 30);
    });
    arrow.addEventListener("pointerleave", rest);
    arrow.addEventListener("pointerdown", (e) => hold(e, () => box.scrollBy(0, way * LINE * 2)));
    shows.push(show);
    box.addEventListener("scroll", show, { passive: true });
    new ResizeObserver(show).observe(box);
    box.parentElement.append(arrow);
  }
  return () => shows.forEach((show) => show());
}
