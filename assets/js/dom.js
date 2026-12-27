/* Small helpers that everything else uses. */

export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

/** Make an element. `on…` props are listeners, `html` is markup, anything else is a property or an attribute. */
export function el(tag, props = {}, ...children) {
  const e = document.createElement(tag);
  for (const [name, value] of Object.entries(props)) {
    if (name === "html") e.innerHTML = value;
    else if (name.startsWith("on")) e.addEventListener(name.slice(2), value);
    else if (name in e && name !== "list") e[name] = value;
    else e.setAttribute(name, value);
  }
  e.append(...children.filter((c) => c !== null && c !== undefined));
  return e;
}

/** Somebody who has asked their computer for less movement gets less movement. */
export const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
export const small = () => innerWidth < 700;
export const mouse = matchMedia("(hover: hover) and (pointer: fine)");

export const image = (file) => new URL("../img/" + file, import.meta.url).href;
/** An icon: 48 pixels for the desktop, 16 for title bars and menus. They're drawn by scripts/make_icons.py. */
export const icon = (name, size = 48) => image(`i/${name}${size === 16 ? "-16" : ""}.png`);

/* Every size of type is a file of its own, and so is every picture. Left alone, a browser only asks for one the first time
   that something needs it, and until it comes, whatever needed it is blank or the wrong size. Even one that it's had before
   takes it a moment to find. So get them all now, don't open anything before the type is here, and have the pictures out
   ready, so that a window can be opened with them already in it. */
const SMALL =
  "about archive ask board card cv disc display field heat im lost missing night note papers plain system talks web";
const shelf = new Map(); // by address, pictures that nothing's using
function stock(src, count = 1) {
  const spare = shelf.get(src) ?? shelf.set(src, []).get(src);
  while (spare.length < count) spare.push(Object.assign(new Image(), { decoding: "sync", src }));
}
/** Hang the pictures in something that's about to be shown. */
export function hang(e) {
  for (const blank of $$("img", e)) {
    const spare = shelf.get(blank.src) ?? [];
    const at = spare.findIndex((p) => p.complete && p.naturalWidth);
    if (at < 0) continue;
    const [picture] = spare.splice(at, 1);
    for (const { name, value } of blank.attributes) if (name !== "src") picture.setAttribute(name, value);
    blank.replaceWith(picture);
    setTimeout(stock, 500, picture.src, 2); // for next time
  }
}
for (const name of SMALL.split(" ")) stock(icon(name, 16), 2); // one for the window and one for its button
for (const name of ["ask", "note", "stop", "system"]) stock(icon(name));
for (const file of ["face.png", "ui/disc.png"]) stock(image(file));
export const stocked = Promise.race([
  Promise.allSettled([...document.fonts].map((face) => face.load())),
  new Promise((done) => setTimeout(done, 2000)), // it's better to have it a little wrong than not at all
]);
let here = false;
stocked.then(() => (here = true));
/** Do something as soon as that's all here. Nearly always, that's now. */
export const soon = (job) => (here ? job() : void stocked.then(job));

/** Give a canvas one pixel for each pixel of the page it covers, so nothing's stretched, and draw it again if that changes. */
export function crisp(canvas, ratio, draw) {
  const fit = () => {
    const width = Math.round(canvas.clientWidth);
    if (!width || width === canvas.width) return;
    canvas.width = width;
    canvas.height = Math.round(width * ratio);
    draw();
  };
  new ResizeObserver(fit).observe(canvas);
  fit();
}

/** Centered words can start halfway between two pixels, and that smears a bitmap font. One more pixel of space on their
    right moves them along by half of one, so give that to any that need it. */
export function square(...elements) {
  for (const e of elements) {
    e.style.removeProperty("--odd");
    const words = document.createRange();
    words.selectNodeContents(e);
    const { left } = words.getBoundingClientRect();
    if (Math.abs(left - Math.round(left)) > 0.1) e.style.setProperty("--odd", "1px");
  }
}
