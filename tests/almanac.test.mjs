/* Are the decorations up on the right days? Run with: node --test tests/almanac.test.mjs */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = readFileSync(new URL("../_includes/almanac.js", import.meta.url), "utf8");
const almanac = new Function(source + "\nreturn almanac")();
const on = (y, m, d, hour = 12) => almanac(new Date(y, m - 1, d, hour, 30));

test("the holidays that move are where they should be", () => {
  // each is the day itself, from published calendars
  const days = {
    easter:
      "2027-3-28 2028-4-16 2029-4-1 2030-4-21 2031-4-13 2032-3-28 2033-4-17 2034-4-9 2035-3-25 2038-4-25 2049-4-18",
    lunar: "2027-2-6 2028-1-26 2029-2-13 2030-2-3 2031-1-23 2032-2-11 2033-1-31 2034-2-19 2035-2-8 2036-1-28",
    diwali: "2027-10-29 2028-10-17 2029-11-5 2030-10-26 2031-11-14 2032-11-2 2033-10-22 2034-11-10 2035-10-30",
    thanksgiving: "2026-11-26 2027-11-25 2028-11-23 2029-11-22 2030-11-28 2031-11-27 2035-11-22",
  };
  for (const [season, list] of Object.entries(days))
    for (const date of list.split(" ")) assert.equal(on(...date.split("-").map(Number)).season, season, date);
});

test("and so are the ones that don't", () => {
  const days = {
    christmas: "11-30 12-1 12-24 12-25 12-30",
    newyear: "12-31 1-1 1-3",
    valentine: "2-14",
    pi: "3-14",
    patrick: "3-17",
    quantum: "4-14",
    earth: "4-22",
    fourth: "7-1 7-4",
    helium: "8-18",
    mole: "10-23",
    halloween: "10-24 10-31",
    "": "1-4 5-1 6-15 8-17 9-9 10-10 11-17",
  };
  for (const [season, list] of Object.entries(days))
    for (const date of list.split(" ")) assert.equal(on(2026, ...date.split("-").map(Number)).season, season, date);
  assert.equal(on(2027, 4, 1).season, "fools");
  assert.equal(on(2029, 4, 1).season, "easter"); // the two together, which happens
});

test("Hanukkah has the right number of candles, in the evening", () => {
  const lit = (...when) => on(...when).candles;
  assert.deepEqual(
    [4, 5, 11, 12].map((d) => lit(2026, 12, d, 19)),
    [1, 2, 8, undefined],
  );
  assert.deepEqual([lit(2026, 12, 4, 9), lit(2026, 12, 6, 9), lit(2026, 12, 6, 2)], [0, 0, 2]); // before, between, and long after
  assert.deepEqual(
    [lit(2035, 12, 31, 20), lit(2036, 1, 1, 20), lit(2036, 1, 2, 1), lit(2036, 1, 2, 20)],
    [7, 8, 8, undefined],
  );
  assert.deepEqual([lit(2027, 12, 25, 18), on(2027, 12, 25).season], [2, "christmas"]);
});

test("most of the year there's nothing up, and nothing stays up for more than five weeks and a bit", () => {
  for (let y = 2026; y < 2051; y++) {
    const year = Array.from({ length: 366 }, (_, k) => on(y, 1, 1 + k)).slice(0, y % 4 ? 365 : 366);
    const bare = year.filter((d) => !d.season).length;
    assert.ok(bare > 245 && bare < 290, `${bare} ordinary days in ${y}`);
    const runs = year
      .map((d) => d.season)
      .join()
      .split(/,,+/);
    for (const run of runs) {
      const longest = Math.max(...[...run.matchAll(/(\w+)(,\1)*/g)].map((m) => m[0].split(",").length));
      assert.ok(longest < 37, `${longest} days of the same thing in ${y}`);
    }
  }
});

test("the lists of dates haven't run out", () => {
  const left = 2035 - new Date().getFullYear();
  assert.ok(
    left > 0,
    "Diwali after 2035 isn't in _includes/almanac.js. It's the evening of the new moon in the middle of October to the middle of November",
  );
});
