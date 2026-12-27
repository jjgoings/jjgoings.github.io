/* Equations in the archived notes. MathJax is fetched only when a page or a window needs it. */
const SOURCE = "https://cdn.jsdelivr.net/npm/mathjax@4.1.3/tex-chtml.js";
let ready;
let drawn; // to call when it's drawn some

function load() {
  ready ??= new Promise((done, fail) => {
    window.MathJax = {
      // short ones stay in one piece: half of an equation at the end of a line and half at the start of the next is hard to read
      output: { font: "mathjax-stix2", displayOverflow: "scroll", linebreaks: { inline: false } },
      // they're on the page at step 200. At step 210 it starts working out what a screen reader should say for each,
      // which can take seconds, and there's no need for anybody to look at a blank page meanwhile
      options: { renderActions: { drawn: [205, () => drawn(), () => {}] } },
      startup: { typeset: false, pageReady: () => done() },
    };
    const script = document.createElement("script");
    script.src = SOURCE;
    script.onerror = () => {
      ready = undefined; // so the next window that needs it tries again
      fail(new Error("The equations didn't load."));
    };
    document.head.append(script);
  });
  return ready;
}

/** One lot at a time, since there's one `drawn`. */
let turn = Promise.resolve();
const draw = (box) =>
  (turn = turn.then(
    () =>
      new Promise((done) => {
        drawn = done;
        MathJax.typesetPromise([box]).catch(console.warn).then(done);
      }),
  ));

/** Draw a box's equations, and wait for the type that they need. */
export async function typeset(box) {
  if (!/\\\(|\\\[/.test(box.textContent)) return;
  await load();
  if (!box.isConnected) return;
  await draw(box);
  const room = box.clientWidth; // asking is also what sends for the type
  await document.fonts.ready;
  // one that's too wide for the screen scrolls, so the page doesn't have to
  for (const e of box.querySelectorAll("mjx-container:not([display])"))
    if (e.getBoundingClientRect().width > room) e.classList.add("wide");
}

// on a page of its own, nothing's shown until they're all in place, so that none of it jumps
const here = document.querySelector("body.page .prose");
if (here)
  typeset(here)
    .catch(console.warn)
    .then(() => {
      document.documentElement.classList.remove("setting");
      if (location.hash) document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView();
    });
