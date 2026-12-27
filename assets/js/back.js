/* The browser's Back and Forward buttons. Back puts away the last thing opened, which on a phone is what a thumb expects,
   and Forward opens it again.

   Every window, and the hallway, is a step in the browser's history. The browser only moves through its history a moment
   after it's asked to, so everything here that touches it takes turns. */
const trail = []; // what each step opened: { key, leave }, or null once that's been closed by its own button
let first; // what the address had already opened, before there were any steps
let stale = false; // that's been closed since, so the address shouldn't go on saying it
let arrive = () => {}; // opens whatever an address names
let landed = null; // set while a move through the history is our own doing
let works = true; // false where there's no history to be had; then Back does whatever it always did

let turn = Promise.resolve();
const inTurn = (job) => (turn = turn.then(job));
const place = () => history.state?.n || 0;

function write(how, state, hash) {
  try {
    history[how](state, "", hash);
  } catch {
    works = false;
  }
}
function freshen() {
  if (!stale || place()) return;
  stale = false;
  write("replaceState", { n: 0 }, location.pathname + location.search);
}
function move(by) {
  if (!works) return;
  const moved = new Promise((done) => {
    landed = done;
    history.go(by);
    setTimeout(done, 800); // in case the browser never says that it has
  });
  return moved.then(() => {
    landed = null;
    freshen();
  });
}
/** Steps with nothing left to show for them are no use once they're the latest, so go back past them. */
function tidy() {
  let spare = 0;
  for (; trail.length && !trail.at(-1); spare++) trail.pop();
  if (spare) inTurn(() => move(-spare));
  else freshen();
}

/** Something's been opened. `leave` puts it away again, and `arg` is whatever it would take to open it another time. */
export function step(key, hash, leave, arg) {
  const n = trail.push({ key, leave });
  inTurn(() => write("pushState", { n, arg }, "#" + hash));
}
/** Something's been opened because the address already said so. */
export function stepped(key, leave) {
  const n = place();
  if (n) trail[n - 1] = { key, leave };
  else first = key;
}
/** Something's been closed by its own button, so take its step out of the history too. */
export function unstep(key) {
  const at = trail.findLastIndex((s) => s?.key === key);
  if (at >= 0) trail[at] = null;
  else if (key === first) {
    first = undefined;
    stale = true;
  }
  tidy();
}

/** The page is at an address that hasn't been opened: it's just loaded, or that was Forward, or somebody typed it. */
function look() {
  const n = place();
  if (location.hash) arrive(location.hash, history.state?.arg);
  if (n) trail[n - 1] ??= null; // there was nothing to open
  tidy();
}
/** `open(hash, arg)` is how to open an address: the one the page was loaded with, now, and any others as they come up. */
export function follow(open) {
  arrive = open;
  if (!history.state) write("replaceState", { n: 0 });
  look();
}
addEventListener("popstate", () => {
  if (landed) return landed();
  if (!history.state) return; // a typed address, which is next
  const n = place();
  while (trail.length > n) trail.pop()?.leave();
  if (n && trail[n - 1] === undefined) look();
  else tidy();
});
addEventListener("hashchange", () => {
  if (history.state) return;
  write("replaceState", { n: trail.length + 1 }); // a step like any other, only not one of ours
  look();
});
