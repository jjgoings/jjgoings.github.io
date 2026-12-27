/* What can be checked about the building without a browser. Run with: node --test tests/building.test.mjs */
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import test from "node:test";

// the modules expect a page; this is all they need of one
globalThis.document = { addEventListener() {}, hidden: false };
globalThis.matchMedia = () => ({ matches: false });

const js = new URL("../assets/js/", import.meta.url);
const read = (path) => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const sources = Object.fromEntries(
  readdirSync(js)
    .filter((f) => f.endsWith(".js"))
    .map((f) => [f, readFileSync(new URL(f, js), "utf8")]),
);
const all = Object.values(sources).join("\n");

test("the building is helium", async () => {
  const { helium } = await import(new URL("helium.js", js));
  const { averaged, exact, levels, n } = helium();
  // from PySCF 2.15: RHF and FCI in cc-pVTZ, and the orbital energies
  const near = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-7, `${what}: ${a}, but PySCF says ${b}`);
  near(averaged, -2.8611533448, "Hartree-Fock");
  near(exact, -2.900232169, "exact");
  const energies = { "1s": -0.91762508, "2s": 0.6366428, "2p": 1.50051369, "3s": 4.60856321, "3d": 6.35760442 };
  for (const [name, energy] of Object.entries({ ...energies, "3p": 7.84835915 })) near(levels[name], energy, name);
  assert.equal(n, 14);
});

test("the night shift gets it right", async () => {
  const { shift } = await import(new URL("atom.js", js));
  const { helium } = await import(new URL("helium.js", js));
  const { averaged, exact } = helium();
  const calc = shift({ walkers: 200, seed: 7 });
  for (let i = 0; i < 6000; i++) calc.step();
  const { mean, error } = calc.energy;
  assert.ok(error < 0.0005 && Math.abs(mean - exact) < 4 * error, `${mean} ± ${error}, but it should be ${exact}`);
  assert.ok(mean < averaged - 0.03, "it should do better than Hartree-Fock");
});

test("there are as many things to notice as it says", async () => {
  const { THINGS } = await import(new URL("memory.js", js));
  const things = new Set([...all.matchAll(/noticed\("([^"]+[^ "])"/g)].map((m) => m[1]));
  for (const [, note] of all.matchAll(/\bnote\("(\w+)"/g)) things.add("a note: " + note);
  for (const way of ["on", "off"]) things.add("the light, " + way);
  assert.equal(THINGS, things.size);
});

test("the field", async (t) => {
  const F = await import(new URL("field.js", js));
  const start = { x: 0, z: 0 };
  const { houses, lot } = F.PLACES;

  await t.test("repeats", () => {
    for (const [x, z] of [
      [5, 9],
      [-31, 40],
      [60.5, -12],
    ])
      assert.ok(Math.abs(F.height(x, z) - F.height(x + 144, z - 144)) < 1e-9);
  });
  await t.test("is flat where anything stands", () => {
    for (const p of [F.PLACES.door, F.PLACES.shed, lot, ...houses]) assert.equal(F.height(p.x, p.z), 0);
  });
  await t.test("the first signs lead to the empty lot, and the better ones to a house", () => {
    const poor = F.guess(20, -10, false);
    assert.ok(Math.hypot(20 + poor.dx - lot.x, -10 + poor.dz - lot.z) < 4);
    for (const [x, home] of [
      [-6, houses[0]],
      [6, houses[1]],
    ]) {
      const better = F.guess(x, -50, true);
      assert.ok(Math.hypot(x + better.dx - home.x, -50 + better.dz - home.z) < 1);
    }
  });
  await t.test("is lowest at home", () => {
    const [out, empty, home] = [start, { x: 0, z: -40 }, houses[0]].map(F.energy);
    assert.ok(out > empty && empty > home, `${out} > ${empty} > ${home}`);
    assert.ok(Math.abs(home - F.NUMBERS.exact) < 0.001);
  });
  await t.test("a better trial state means a better answer", () => {
    const { one, two, six } = F.NUMBERS;
    assert.ok(one > two && two > six && six > 0);
  });
});

test("the notices are the same all day, and different tomorrow", async () => {
  const { notices, cake, moon } = await import(new URL("words.js", js));
  const day = new Date(2026, 5, 3, 9);
  assert.deepEqual(notices(5, day), notices(5, new Date(2026, 5, 3, 22)));
  assert.notDeepEqual(notices(5, day), notices(5, new Date(2026, 5, 4)));
  for (let k = 0; k < 366; k++) assert.ok(cake(new Date(2028, 0, 1 + k)).name); // somebody's birthday is never far off
  const full = moon(new Date(Date.UTC(2026, 0, 3, 10))); // there was a full moon on 3 January 2026
  assert.ok(Math.abs(full - 0.5) < 0.03, `the moon was ${full}`);
});

test("everything that's opened by name exists", () => {
  const programs = new Set([...all.matchAll(/\b(?:app|doc)\(\s*"(\w+)"/g)].map((m) => m[1]));
  const front = read("index.html");
  const wanted = [
    ...(read("_includes/doc/about.html") + all).matchAll(/data-open=\\?"([\w-]+)"/g),
    ...front.match(/assign menu = "([^"]+)"/)[1].matchAll(/\|(\w+)/g),
    ...front.match(/assign loose = "([^"]+)"/)[1].matchAll(/\|(\w+)\|\w+(?:~|$)/g),
  ].filter(([, id]) => id !== "plain");
  for (const [, id] of wanted) assert.ok(programs.has(id), `nothing opens "${id}"`);
  for (const [, id] of all.matchAll(/href=\\?"#(\w+)"/g)) assert.ok(programs.has(id), `nothing opens "#${id}"`);
});

test("every icon has been drawn, large and small", () => {
  for (const [, name] of all.matchAll(/\bpic: "(\w+)"/g))
    for (const size of ["", "-16"]) {
      if (size && ["warn", "stop", "what"].includes(name)) continue; // these are only for messages
      assert.ok(existsSync(new URL(`../assets/img/i/${name}${size}.png`, import.meta.url)), name + size);
    }
});

test("every paper has a place on a wall, however many there are", async () => {
  const { front } = await import(new URL("floors.js", js));
  let was = 0;
  for (let n = 1; n < 160; n++) {
    const Z = front({ papers: Array.from({ length: n }, (_, k) => ({ title: String(k) })) });
    const solid = (x, z) => !Z.cell(Math.round(x), Math.round(z));
    const spots = Z.hung.map(({ s, z }) => [s, z]);
    assert.equal(spots.length, n);
    for (const [k, [s, z]] of spots.entries()) {
      for (const at of [z - 0.42, z, z + 0.42]) {
        assert.ok(
          Z.cell(s, Math.round(at)) && solid(2 * s, at),
          `${n} papers: number ${k} has no wall behind it at ${at}`,
        );
        assert.ok(Z.wall(s, Math.round(at), s, 0), `${n} papers: number ${k} is on a door at ${at}`);
      }
      const near = spots.filter(([t, y], j) => j !== k && t === s && Math.abs(y - z) < 0.8);
      assert.equal(near.length, 0, `${n} papers: number ${k} overlaps another one`);
    }
    assert.ok(Z.END >= was, "the hallway shouldn't get any shorter"); // than it was with one fewer
    was = Z.END;
  }
  assert.equal(front({ papers: Array(46).fill({ title: "" }) }).END, 68);
});
