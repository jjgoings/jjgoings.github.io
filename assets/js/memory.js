/* What the building remembers about you. It's kept on your machine and never sent anywhere. */

const KEY = "fieldwork";

function recall() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return {}; // private browsing, or storage that's switched off: a visitor with no past
  }
}

export const state = {
  visits: 0,
  first: Date.now(),
  last: 0,
  walker: 1 + Math.floor(Math.random() * 9998),
  spin: "↓",
  weight: 1,
  seen: {}, // things noticed, and when
  card: [], // [in, out] times
  home: false, // has ↑ been to the ground floor
  smooth: false, // display settings
  whole: matchMedia("(pointer: coarse)").matches,
  colors: 256,
  ...recall(),
};

export function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* nothing to be done, and nothing depends on it */
  }
}

export const THINGS = 77; // how many there are to notice
export const seen = () => `${Object.keys(state.seen).length} of ${THINGS}`;
/** Remember that something's been noticed. */
export function noticed(what) {
  if (state.seen[what]) return;
  state.seen[what] = Date.now();
  save();
}

export const number = String(state.walker).padStart(4, "0");

/** "12 seconds", "4 minutes", "3 days" */
export function span(ms) {
  const s = Math.round(ms / 1000);
  const m = Math.round(s / 60);
  const h = Math.round(m / 60);
  if (s < 90) return `${s} seconds`;
  if (m < 90) return `${m} minutes`;
  return h < 36 ? `${h} hours` : `${Math.round(h / 24)} days`;
}
