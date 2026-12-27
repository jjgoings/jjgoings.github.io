/* The light, checked against things that are known for certain. Run with: node --test tests/ */
import test from "node:test";
import assert from "node:assert/strict";
import { Light } from "../assets/js/light.js";

const GRAY = [0.5, 0.5, 0.5];
const RED = [0.8, 0.05, 0.05];
/** The floor, ceiling and walls of a room `w` by `d` meters, starting at `x0`. */
function inside(w, d, wall = () => 0, x0 = 0) {
  const cells = [];
  for (let z = 0; z < d; z++)
    for (let x = 0; x < w; x++) {
      const walls = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]
        .filter(([a, b]) => x + a < 0 || x + a >= w || z + b < 0 || z + b >= d)
        .map(([a, b]) => [a, b, [wall(a, b)]]);
      cells.push([x0 + x, z, 0, 0, 2.7, walls]);
    }
  return cells;
}
/** An empty room, `w` by `d` meters, with whatever lamps and furniture. Everything's made of `colors[0]` unless it says. */
function room({ w = 5, d = 4, colors = [GRAY], lamps, props = [], wall = () => 0 }) {
  const light = new Light({ size: [2, 2], grain: 4, height: 2.7, colors });
  light.add({ cx: 0, cz: 0, cells: inside(w, d, wall), props, lamps });
  while (light.all().length);
  const sent = light.chunks.get("0,0").sent;
  /** Light falling on something at x, y, z that faces way `f`. */
  const falling = (x, y, z, f, c = 0) => {
    const at = light.box(Math.floor((x + 0.5) * 4), Math.floor(y / light.dy), Math.floor((z + 0.5) * 4));
    return (light.sum[at * 18 + f * 3 + c] * 16) / light.dy / sent;
  };
  return { light, falling, w, d, sent };
}
const lamp = (x, z, color = [1, 1, 1]) => ({ x, z, y: 2.7, color, ch: 0 });

test("what the lamps give out, the walls take in", () => {
  const r = room({ lamps: [lamp(2, 1), lamp(3, 3)] });
  // add up the light falling on every quarter-meter of floor, ceiling and wall, and how much of it stays there
  let taken = 0;
  const [area, side] = [1 / 16, r.light.dy / 4];
  for (let x = -0.375; x < r.w - 0.5; x += 0.25)
    for (let z = -0.375; z < r.d - 0.5; z += 0.25) taken += (r.falling(x, 0.1, z, 2) + r.falling(x, 2.6, z, 3)) * area;
  for (let y = 0.15; y < 2.7; y += 0.3) {
    for (let z = -0.375; z < r.d - 0.5; z += 0.25)
      taken += (r.falling(-0.375, y, z, 0) + r.falling(r.w - 0.625, y, z, 1)) * side;
    for (let x = -0.375; x < r.w - 0.5; x += 0.25)
      taken += (r.falling(x, y, -0.375, 4) + r.falling(x, y, r.d - 0.625, 5)) * side;
  }
  assert.ok(Math.abs(taken * 0.5 - 2) < 0.06, `two lamps' worth went out and ${(taken * 0.5).toFixed(3)} came back`);
});

test("light falls off with distance, and the same on both sides", () => {
  const r = room({ w: 7, d: 7, lamps: [lamp(3, 3)] });
  assert.ok(r.falling(3, 0.1, 3, 2) > 1.5 * r.falling(0, 0.1, 3, 2));
  const [left, right] = [r.falling(1, 0.1, 3, 2), r.falling(5, 0.1, 3, 2)];
  assert.ok(Math.abs(left / right - 1) < 0.15, `${left} on one side and ${right} on the other`);
});

test("a red wall reddens the wall opposite", () => {
  const r = room({ colors: [GRAY, RED], lamps: [lamp(2, 2)], wall: (a) => (a === 1 ? 1 : 0) });
  const across = [0, 1].map((c) => r.falling(-0.375, 1.3, 2, 0, c));
  assert.ok(across[0] > 1.05 * across[1]);
});

test("there's a shadow under a table", () => {
  const lamps = [lamp(2, 2)];
  const props = [[2, 0.7, 2, 1.5, 0.05, 1.5, 0, 0]];
  const [bare, set] = [room({ lamps }), room({ lamps, props })];
  assert.ok(set.falling(2, 0.1, 2, 2) < 0.45 * bare.falling(2, 0.1, 2, 2));
  assert.ok(set.falling(2, 1.0, 2, 2) > 0.8 * bare.falling(2, 1.0, 2, 2));
});

test("you can leave before there's any light to see by", async () => {
  // the worker, without a browser. Whoever it's for has moved on the moment it finishes, and that part of the room's gone
  const plan = (cx) => ({
    cx,
    cz: 0,
    cells: inside(5, 4, undefined, 16 * cx),
    props: [],
    lamps: [lamp(16 * cx + 2, 2)],
  });
  const said = [];
  await new Promise((done, fail) => {
    process.once("uncaughtException", fail);
    globalThis.onmessage = null;
    globalThis.postMessage = (message) => {
      if (message.walkers && !said.some((m) => m.walkers)) onmessage({ data: { plans: [plan(2)] } }); // it goes where the first was
      said.push(message);
      if (message.table) done();
    };
    import("../assets/js/light.js?worker").then(() => {
      const paints = { specks: [[GRAY]] };
      onmessage({ data: { room: 7, size: [2, 2], grain: 4, height: 2.7, colors: [GRAY], paints } });
      onmessage({ data: { plans: [plan(0)] } });
    }, fail);
  });
  assert.ok(said.every((m) => m.walkers || m.room === 7));
  assert.equal(said.filter((m) => m.picture).length, 1, "nobody wants a picture of the part that's gone");
  globalThis.postMessage = () => {}; // it has a bit left to do
});
