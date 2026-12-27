/* The decorations, without a browser. Run with: node --test tests/season.test.mjs */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const page = { dataset: {} };
globalThis.document = { addEventListener() {}, hidden: false, documentElement: page };
globalThis.matchMedia = () => ({ matches: false });
globalThis.almanac = new Function(
  readFileSync(new URL("../_includes/almanac.js", import.meta.url), "utf8") + "\nreturn almanac",
)();
const js = (file) => import(new URL("../assets/js/" + file, import.meta.url));
const S = await js("season.js");
const { front } = await js("floors.js");
const { layer } = await js("hall.js");
const { nails, walled } = await js("trim.js");
const names = Object.keys(S.SEASONS);

/** Put up one season's decorations in a hallway with `n` papers, and note down every piece. */
function hang(name, n = 46) {
  page.dataset.season = name;
  const Z = front({ papers: Array.from({ length: n }, (_, k) => ({ title: String(k) })) });
  const pieces = [];
  for (let cx = -1; cx < 1; cx++)
    for (let cz = -7; cz < 1; cz++) {
      const add =
        (kind) =>
        (...a) =>
          pieces.push([kind, ...a]);
      const b = { quad: add("quad"), box: add("box"), cross: add("cross"), pic: add("pic"), lamps: [] };
      b.hall = { paint: (key, w, h) => ({ key, w, h, uv: [0, 0, 1, 1] }), zone: Z };
      S.dress(b, Z, (x, z) => Math.floor(x / 16) === cx && Math.floor(z / 16) === cz);
      pieces.push(...b.lamps.map((l) => ["lamp", l]));
    }
  return { Z, pieces };
}

test("there's one for every name in the calendar, and the other way round", () => {
  const source = readFileSync(new URL("../_includes/almanac.js", import.meta.url), "utf8");
  const listed = new Set([...source.matchAll(/^\s*\["(\w+)"/gm)].map((m) => m[1]));
  assert.deepEqual([...listed].sort(), [...names].sort());
  const styles = readFileSync(new URL("../assets/css/office.css", import.meta.url), "utf8");
  for (const name of names)
    assert.ok(styles.includes(`[data-season="${name}"] {`), `${name} has no colors in office.css`);
  for (const [name, s] of Object.entries(S.SEASONS))
    for (const key of ["name", "notice", "ps", "lost"]) assert.ok(s[key]?.length, `${name} has no ${key}`);
});

test("nothing hangs in mid-air", () => {
  for (const n of [20, 46, 47, 60, 90])
    for (const name of names) {
      const { Z, pieces } = hang(name, n);
      for (const s of [-1, 1])
        for (const z of nails(Z, s, -Z.END + 4.5))
          assert.ok(walled(Z, s, z - 0.05) || walled(Z, s, z + 0.05), `${name}: a nail in nothing at ${z}`);
      for (const [kind, corners, , sheet] of pieces) {
        if (kind !== "quad" || sheet !== -1) continue;
        const xs = corners.map((c) => c[0]);
        const [x, y] = [xs[0], Math.min(...corners.map((c) => c[1]))];
        // things pinned to the wall itself, rather than to a string or a door
        if (Math.max(...xs) - Math.min(...xs) > 1e-6 || Math.abs(x) < 1.48 || Math.abs(x) > 1.5) continue;
        for (const [, , z] of corners) {
          const beyond = Z.cell(2 * Math.sign(x), Math.round(z));
          assert.ok(!beyond || (beyond.h ?? Z.H) <= y, `${name}, ${n} papers: something on no wall at ${z}`);
        }
      }
    }
});

test("nothing's put where somebody has to walk", () => {
  for (const name of names)
    for (const [kind, x, , z, , , , , , o] of hang(name).pieces)
      if (kind === "box" && o?.solid)
        assert.ok(Math.abs(x) > 1 && z < 0, `${name}: something in the way at ${x}, ${z}`);
});

test("walking down the middle, you can read every sign", () => {
  /** Where a line from the eye to a sign gets to, if that's inside one of the pieces. Good enough for things this small. */
  const through = ([ox, oy, oz], [tx, ty, tz], [kind, ...a]) => {
    let lo, hi;
    if (kind === "quad") {
      const along = [0, 1, 2].map((k) => a[0].map((c) => c[k]));
      [lo, hi] = [along.map((v) => Math.min(...v)), along.map((v) => Math.max(...v))];
    } else if (kind === "box" || kind === "cross") {
      const [x, y, z, w, h, d = w] = a;
      [lo, hi] = [
        [x - w / 2, y, z - d / 2],
        [x + w / 2, y + h, z + d / 2],
      ];
    } else return false;
    const [from, to] = [0, 1, 2].reduce(
      ([from, to], k) => {
        const [o, d] = [[ox, oy, oz][k], [tx - ox, ty - oy, tz - oz][k] || 1e-9];
        const [p, q] = [(lo[k] - 1e-6 - o) / d, (hi[k] + 1e-6 - o) / d];
        return [Math.max(from, Math.min(p, q)), Math.min(to, Math.max(p, q))];
      },
      [0, 0.999],
    );
    return from < to;
  };
  for (const name of names) {
    const { Z, pieces } = hang(name);
    for (const [z, text, { w, h }] of Z.signs)
      for (const far of [1.5, 2.5, 4, 6, 9]) {
        const near = pieces.filter(([, p, , q]) => (p.length ? Math.max(...p.map((c) => c[2])) > z : q > z - 1));
        const spots = [-0.42, -0.2, 0, 0.2, 0.42].flatMap((x) => [-0.25, 0.25].map((y) => [x, y]));
        const hidden = spots.filter(([x, y]) => {
          const spot = [(x * w) / 230, 2.36 + (y * h) / 230, z];
          return near.some((piece) => through([0, 1.52, z + far], spot, piece));
        });
        assert.ok(hidden.length < 2, `${name}: ${hidden.length} of ${spots.length} of ${text} hidden, from ${far} m`);
      }
  }
});

test("it isn't too much", () => {
  for (const name of names) {
    const { pieces } = hang(name);
    const quads = pieces.filter(([kind]) => kind === "quad").length;
    const lamps = pieces.filter(([kind]) => kind === "lamp");
    assert.ok(quads < 12000, `${name} has ${quads} pieces`);
    assert.ok(lamps.length < 45, `${name} has ${lamps.length} lamps`);
    // about as much light as one more ceiling panel, altogether
    const light = lamps.reduce((sum, [, l]) => sum + l.color.reduce((a, v) => a + v) / 3, 0);
    assert.ok(light < 40, `${name} gives off ${light.toFixed(0)}`);
  }
});

test("the lamps at Diwali aren't on the switch, and nothing else is like that but pumpkins", () => {
  const always = (name) =>
    hang(name).pieces.filter(([kind, , , sheet, , , , e]) => kind === "quad" && sheet === layer.lantern && e === 4);
  assert.ok(always("diwali").length > 100);
  assert.equal(always("christmas").length, 0);
});

test("the digits of pi are the digits of pi", async () => {
  const { firstDigits } = await js("trimmings.js");
  const known = "3141592653589793238462643383279502884197169399375105820974944592307816406286208998628034825342117067";
  assert.equal(firstDigits(100).slice(0, 100).join(""), known);
  assert.equal(firstDigits(780).slice(762, 768).join(""), "999999"); // which is famous
});

test("picking one, and going back to the calendar", async () => {
  const { state } = await js("memory.js");
  S.choose("halloween");
  assert.deepEqual(
    [state.season, page.dataset.season, S.now().name, S.outside()],
    ["halloween", "halloween", "Halloween", "autumn"],
  );
  assert.equal(S.notices()[0], S.SEASONS.halloween.notice);
  S.choose("");
  assert.deepEqual([page.dataset.season, S.now()], ["", undefined]);
  S.choose(undefined);
  assert.equal(page.dataset.season, almanac().season);
});

test("outdoors goes by the time of year", () => {
  const month = (m) => S.outside(new Date(2026, m - 1, 15));
  assert.deepEqual([12, 1, 2, 3, 5, 6, 8, 9, 11].map(month), [
    "winter",
    "winter",
    "winter",
    "spring",
    "spring",
    "summer",
    "summer",
    "autumn",
    "autumn",
  ]);
});
