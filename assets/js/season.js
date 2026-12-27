/* Decorations. Somebody puts them up, nobody's ever seen doing it, and they come down by themselves. _includes/almanac.js
   says when. All of it's hung on top of what's already there, so on an ordinary day there's nothing here to see. */
import { hash, layer as L } from "./hall.js";
import { SERIF } from "./letters.js";
import { state } from "./memory.js";
import { HANUKKAH, odd, notices as usual } from "./words.js";
import { film, hex } from "./palette.js";
import { shade } from "./paint.js";
import { block, blow, piece, pin, rgb, swags, turned, walled } from "./trim.js";
import {
  BALL,
  EGGS,
  LIGHTS,
  SIZE,
  TURN,
  banner,
  bat,
  bauble,
  both,
  chocolates,
  cone,
  dark,
  disc,
  egg,
  envelope,
  fill,
  firstDigits,
  flat,
  fortune,
  globe,
  grin,
  hang,
  hats,
  heart,
  isLand,
  knot,
  lace,
  lamp,
  lantern,
  lay,
  leaf,
  lights,
  mango,
  marigold,
  menorah,
  molehill,
  onDoors,
  oneEgg,
  onPlants,
  pennant,
  pie,
  present,
  printed,
  pumpkin,
  rangoli,
  rosette,
  round,
  shamrock,
  sheet,
  star,
  stocking,
  stray,
  strung,
  threeLeaves,
  turkey,
  valentine,
  wallEnds,
  wreath,
} from "./trimmings.js";

/** Which ones are up: a name from the list below, or nothing. It's written on the page before it's drawn. */
export const up = () => document.documentElement?.dataset?.season ?? "";
/** Everything about it, or nothing. */
export const now = () => SEASONS[up()];
/** Change them, from the Display window: a name, "" for none, or undefined to go by the calendar. */
export function choose(season) {
  state.season = season;
  const today = globalThis.almanac();
  const page = document.documentElement.dataset;
  page.season = season ?? today.season;
  if (season === undefined && today.candles !== undefined) page.candles = today.candles;
  else delete page.candles;
}

/* The year. Each has a `name` for the Display window, the `month` it belongs to, what's said about it on the bulletin board
   (`notice`), by ↓ on the fridge (`ps`) and in Lost & Found (`lost`), and what to put where: in the front `hall`, on the
   `table` in the break room, at `home` on the bottom floor, and on the `balloon`, with `over` for how much room it needs
   above it and `low` for how far down to keep it. The `colors` are the ones that it can't do without, and any that shine
   are in brackets. */
export const SEASONS = {
  newyear: {
    name: "New Year’s",
    month: 0,
    notice: "HAPPY NEW YEAR. The banner is correct as printed.",
    ps: "I stayed up till midnight. I heard you go past.",
    lost: ["Noisemaker, quiet", "3s"],
    colors: ["gold", "violet", "sky", "rose", "silver", "yellow"],
    hall(b, Z, mine) {
      // 19, and then the number of years since 1900, which is what half the web said on January 1, 2000
      const nearest = new Date(Date.now() + 183 * 864e5).getFullYear();
      banner(b, mine, `HAPPY NEW YEAR 19${nearest - 1900}`);
      both((s) => {
        swags(b, Z, mine, s, wallEnds(Z), { color: "gold", thick: 0.05, sag: 0.2 });
        swags(b, Z, mine, s, wallEnds(Z), { color: "violet", thick: 0.05, sag: 0.32, x: 1.48 });
      });
      for (let k = 0; k < 420; k++) {
        const [x, z] = [(hash(k, 1, 51) - 0.5) * 2.7, 1.5 - hash(k, 2, 51) ** 1.4 * 24];
        if (!mine(Math.round(x), Math.round(z))) continue;
        const [a, r] = [hash(k, 3, 51) * TURN, 0.013 + hash(k, 4, 51) * 0.01];
        const at = (q) => [x + Math.sin(a + q * TURN) * r, 0.007, z + Math.cos(a + q * TURN) * r];
        piece(b, [at(0), at(1 / 4), at(1 / 2), at(3 / 4)], this.colors[k % 6]);
      }
      onPlants(b, Z, mine, [star("gold"), star("silver")], 0.12);
    },
    table(b, x, y, z) {
      cone(b, x, y, z, 0.07, 0.17, (k) => (k % 2 ? "gold" : "violet"));
      cone(b, x - 0.95, y, z + 0.5, 0.07, 0.17, (k) => (k % 2 ? "sky" : "rose"));
    },
    over: 44,
    low: 0.34,
    balloon: (g) => (round("violet")(g), hats.party(g)),
  },
  lunar: {
    name: "Lunar New Year",
    month: 1,
    notice: "Happy Lunar New Year. There’s no moon tonight. That’s how you can tell.",
    ps: "There was one dumpling left. I left it.",
    lost: ["Red envelope, opened", "2s, in the plant"],
    colors: [["red"], ["gold"], "red", "gold", "amber"],
    hall(b, Z, mine) {
      for (let z = -2; z > wallEnds(Z); z -= 4) both((s) => mine(s, z) && hang(b, s, z));
      onDoors(b, Z, mine, fortune(b.hall), 0.44);
      onPlants(b, Z, mine, [envelope], 0.13);
    },
    table(b, x, y, z) {
      for (const [dx, dy, dz] of [
        [-0.045, 0, 0.03],
        [0.045, 0, 0.03],
        [0, 0, -0.045],
        [0, 0.066, 0],
      ])
        turned(b, x + dx, y + dy, z + dz, BALL, "orange", { sides: 7 });
    },
    balloon(g) {
      // a lantern that floats
      knot(g, "gold");
      blow(g, SIZE, "round", (x, y) => {
        const [east, down] = globe(x, y);
        return rgb(down < 0.13 || down > 0.88 ? "gold" : stray(east * 20) > 0.32 ? "berry" : "red");
      });
    },
  },
  valentine: {
    name: "Valentine’s Day",
    month: 1,
    notice: "One valentine has come, for ↑, from ↓. Would whoever is ↑ please come and get it.",
    ps: "I left you half the chocolates. I don’t know which half.",
    lost: ["Valentine, no name", "2s, changing rooms"],
    colors: ["red", "rose", "pink", "white", "berry"],
    hall(b, Z, mine) {
      const hearts = [heart("red"), heart("pink"), heart("rose"), heart("white", "pink")];
      strung(b, Z, mine, hearts, { size: 0.15, every: 0.33, color: "berry" });
      onDoors(b, Z, mine, lace(b.hall), 0.42);
      onPlants(b, Z, mine, [heart("red"), heart("pink")], 0.1);
      if (mine(-1, -18)) pin(b, valentine(b.hall), -1, 1.56, 1.22, -18, 0.3, 0.3, 0.08); // on the door marked ↑
    },
    table: (b, x, y, z) => flat(b, chocolates(b.hall), x, y, z, 0.26, -0.3),
    balloon(g) {
      g.fillStyle = dark("red");
      g.fillRect(57, 117, 13, 6);
      blow(g, SIZE, "heart", () => rgb("red"));
    },
  },
  pi: {
    name: "Pi Day",
    month: 2,
    notice: "PI DAY. Pie at 1:59, one radian each. There’s always a bit left over.",
    ps: "The numbers go down one side of the hall and back up the other. I haven’t found where they repeat.",
    lost: ["Compass, one leg", "3s"],
    colors: ["cream", "mint", "navy", "tan"],
    hall(b, Z, mine) {
      const cards = [..."0123456789."].map((digit, k) =>
        b.hall.paint("digit " + digit, 52, 70, (g) => {
          g.fillStyle = shade(k % 2 ? "cream" : "mint");
          g.fillRect(0, 0, 52, 70);
          printed(g, digit, "navy", 58, 38, 26, 44, SERIF);
        }),
      );
      // down the left-hand wall, wherever there is one, and back along the other
      const [left, right] = [-1, 1].map((s) => {
        const at = [];
        for (let z = -3.75; z > wallEnds(Z) + 0.1; z -= 0.27)
          if (walled(Z, s, z + 0.1) && walled(Z, s, z - 0.1)) at.push([s, z]);
        return at;
      });
      const places = [...left, ...right.reverse()];
      const [three, ...rest] = firstDigits(places.length);
      places.forEach(([s, z], n) => {
        const digit = n > 1 ? rest[n - 2] : n ? 10 : three;
        if (mine(s, Math.round(z))) pin(b, cards[digit], s, 1.485, 2.47, z, 0.18, 0.243);
      });
    },
    table: (b, x, y, z) => pie(b, x, y, z, "tan", "berry"),
    balloon: (g) => (round("blue")(g), printed(g, "π", "white", 78, 56, 63, 80, SERIF)),
  },
  patrick: {
    name: "St. Patrick’s Day",
    month: 2,
    notice: "Please wear something green today. The carpet doesn’t count.",
    ps: "I found a four-leaf clover. Two of the leaves are yours.",
    lost: ["Clover, three leaves", "field"],
    colors: ["leaf", "green", "lime", "gold"],
    hall(b, Z, mine) {
      const three = [shamrock("leaf"), shamrock("green"), shamrock("lime")];
      strung(b, Z, mine, three, { size: 0.18, every: 0.36, color: "gold" });
      onPlants(b, Z, mine, [shamrock("lime")], 0.11);
    },
    balloon(g) {
      round("leaf")(g);
      g.translate(30, 22);
      g.scale(0.68, 0.68);
      fill(g, "white", () => threeLeaves(g));
    },
  },
  fools: {
    name: "April Fools’ Day",
    month: 3,
    notice: "There is nothing wrong with the pictures.",
    ps: "I didn’t touch anything.",
    lost: ["Nothing", "everywhere"],
    flipped: true, // every picture in the front hall, and the balloon
  },
  easter: {
    name: "Easter",
    month: 3,
    notice: "Some eggs have been hidden around the building. Not all of them are for Easter.",
    ps: "I hid yours. Then I forgot where, so it’s fair.",
    lost: ["Egg, hidden too well", "3p, 1996"],
    colors: [...EGGS, "white"],
    hall(b, Z, mine) {
      const paper = [
        egg("rose", "white", "yellow"),
        egg("mint", "yellow", "white"),
        egg("yellow", "lilac", "rose"),
        egg("lilac", "white", "mint"),
        egg("sky", "rose", "white"),
      ];
      strung(b, Z, mine, paper, { size: 0.19, every: 0.4, tilt: 0.16, color: "lime" });
      // and real ones: on top of some of the frames, and behind the plants
      Z.hung.forEach(({ s, z }, n) => {
        if (hash(n, 5, 77) > 0.3 || !mine(s, Math.round(z))) return;
        oneEgg(b, s * 1.452, 1.96, z + (hash(n, 6, 77) - 0.5) * 0.4, n);
      });
      Z.plants.forEach(([x, z], n) => {
        if (!mine(Math.round(x), Math.round(z))) return;
        for (let k = 0; k < 3; k++)
          oneEgg(b, x + (0.27 - k * 0.1) * Math.sign(-x), 0, z + 0.24 + (k & 1) * 0.1, n + 2 * k);
      });
    },
    table(b, x, y, z) {
      const basket = [
        [0.09, 0],
        [0.13, 0.07],
        [0.12, 0.07],
        [0.1, 0.045],
        [0, 0.045],
      ];
      turned(b, x, y, z, basket, (k, j) => ((k + j) % 2 ? "tan" : "brown"), { sides: 10 });
      oneEgg(b, x - 0.05, y + 0.045, z + 0.03, 0);
      oneEgg(b, x + 0.045, y + 0.045, z + 0.035, 1);
      oneEgg(b, x, y + 0.045, z - 0.045, 2);
      oneEgg(b, x + 0.005, y + 0.085, z + 0.005, 3);
    },
    balloon(g) {
      g.fillStyle = dark("lilac");
      g.fillRect(57, 118, 13, 6);
      const bands = ["yellow", "lilac", "white", "mint", "white", "rose", "yellow", "sky"];
      blow(g, SIZE, "egg", (x, y) => {
        const around = y - 0.1 * (1 - x * x); // the front of it's nearer
        const zigzag = Math.abs(around + 0.02) < 0.22 ? stray(x * 4) * 0.16 : 0;
        return rgb(bands[Math.max(0, Math.min(7, Math.floor((around + 1.12 + zigzag) * 3.7)))]);
      });
    },
  },
  quantum: {
    name: "World Quantum Day",
    month: 3,
    notice: "WORLD QUANTUM DAY (4.14). With thanks to Planck.",
    ps: "I saw your balloon by the copier. I saw it by the elevator, too.",
    lost: ["Balloon, the same one", "2s and 2s"],
    colors: ["violet", "lilac"],
    hall: (b, Z, mine) => banner(b, mine, "HAPPY h = 4.14 × 10^−15^ eV s DAY"),
    twice: true, // there are two of the balloon, until you look too closely
    low: 0.42,
    balloon: round("violet"),
  },
  earth: {
    name: "Earth Day",
    month: 3,
    notice: "EARTH DAY. Please turn off the lights when you leave. There’s only the one switch.",
    ps: "I watered the plants. If you did too, that’s why.",
    lost: ["Watering can, empty", "2s"],
    colors: ["blue", "leaf", "green", "white"],
    hall(b, Z, mine) {
      // more of these than usual, wherever there's room between a door and a paper
      const room = [];
      for (let z = -9.15; z > wallEnds(Z) + 1; z -= 10) room.push([1.2, z], [-1.2, z - 3]);
      room.forEach(([x, z], k) => {
        const taken = Z.plants.some((p) => Math.abs(p[1] - z) < 2 && p[0] * x > 0);
        if (taken || !mine(Math.round(x), Math.round(z))) return;
        b.box(x, 0, z, 0.3, 0.32, 0.3, L.pot, hash(k, 3) * 1.5, { solid: true });
        b.cross(x, 0.26, z, 0.9 + hash(k, 4) * 0.2, 0.9 + hash(k, 5) * 0.4, L.leaves);
      });
    },
    balloon(g) {
      knot(g, "blue");
      blow(g, SIZE, "round", (x, y) => {
        const [east, down] = globe(x, y);
        const cloud = Math.sin(down * 41 + Math.sin(east * 30) * 2) * Math.sin(east * 37 + down * 23) > 0.72;
        if (cloud || down < 0.07 || down > 0.93) return rgb("white");
        return rgb(!isLand(east + 0.24, down) ? "blue" : down < 0.26 ? "green" : "leaf");
      });
    },
  },
  fourth: {
    name: "Fourth of July",
    month: 6,
    notice: "No fireworks in the building. Please use the field.",
    ps: "I watched from the window. I think you were at the other one.",
    lost: ["Sparkler, spent", "field"],
    colors: ["red", "white", "blue", "navy"],
    hall(b, Z, mine) {
      const flags = [pennant("red"), pennant("white"), pennant("blue")];
      strung(b, Z, mine, flags, { size: 0.17, every: 0.2, tilt: 0.05, drop: 0.5, color: "white" });
      onDoors(b, Z, mine, rosette(b.hall), 0.38);
      onPlants(b, Z, mine, [star("red"), star("white"), star("blue")], 0.11);
    },
    balloon(g) {
      knot(g, "red");
      blow(g, SIZE, "round", (x, y) => {
        const [east, down] = globe(x, y);
        return rgb(down < 0.45 ? "navy" : Math.round(east * 18) & 1 ? "white" : "red");
      });
      for (const [x, y, r] of [
        [34, 34, 7],
        [54, 26, 8],
        [76, 27, 8],
        [94, 37, 7],
        [44, 48, 8],
        [65, 45, 9],
        [86, 50, 8],
      ])
        fill(g, "white", () => {
          for (let k = 0; k < 10; k++) {
            const [a, q] = [-TURN / 4 + (k * TURN) / 10, k % 2 ? r * 0.4 : r];
            g[k ? "lineTo" : "moveTo"](x + Math.cos(a) * q, y + Math.sin(a) * q);
          }
        });
    },
  },
  helium: {
    name: "The building’s birthday",
    month: 7,
    notice: "August 18, 1868: a yellow line is seen in the sun, and nobody knows what it is. Cake at 5:87.",
    ps: "It’s the building’s birthday. I got it balloons.",
    lost: ["Yellow line, one", "the sun"],
    colors: ["yellow", "amber", "gold", "cream"],
    hall(b, Z, mine) {
      // up against the ceiling, all the way down, and off to the sides, where they don't cover the signs or hang their
      // strings in your face
      const skin = [
        [0.02, -0.02],
        [0.09, 0.05],
        [0.17, 0.17],
        [0.195, 0.28],
        [0.16, 0.39],
        [0.08, 0.445],
        [0, 0.455],
      ];
      for (let k = 0; ; k++) {
        const [x, z] = [(k % 2 || -1) * (0.62 + hash(k, 1, 87) * 0.55), -4.4 - k * 0.5 - hash(k, 2, 87) * 0.4];
        if (z < wallEnds(Z)) break;
        if (!mine(Math.round(x), Math.round(z))) continue;
        const [y, string] = [2.24 - hash(k, 3, 87) * 0.02, 0.8 + hash(k, 4, 87) * 0.35];
        turned(b, x, y, z, skin, (side, ring) => (ring > 2 ? "yellow" : "amber"), { sides: 9, turn: k });
        block(b, x, y - string, z, 0.004, string, 0.004, "cream");
      }
    },
    balloon: round("yellow"),
  },
  mole: {
    name: "Mole Day",
    month: 9,
    notice: "MOLE DAY, 6:02 to 6:02. We have two. We need 602,214,075,999,999,999,999,998 more.",
    ps: "Something’s been digging in the carpet.",
    lost: ["Soil, a handful", "2s"],
    colors: ["brown", "bark", "pink", "violet"],
    hall(b, Z, mine) {
      for (const [x, z, home] of [
        [0.72, -4.4],
        [-0.55, -7.3, true],
        [0.62, -9.4],
        [0.2, -14.2],
        [-0.7, -19.6],
        [0.75, -27.3, true],
        [-0.3, -39.5],
        [0.5, -55.2, true],
      ])
        if (mine(Math.round(x), Math.round(z))) molehill(b, x, z, home);
    },
    balloon(g) {
      round("violet")(g);
      printed(g, "6.02", "white", 34, 48);
      printed(g, "×10²³", "white", 25, 77);
    },
  },
  halloween: {
    name: "Halloween",
    month: 9,
    notice: "COSTUMES, 3s. ↑ may come as ↓, and ↓ as ↑. If you swap, the sign changes.",
    ps: "There’s somebody at the end of the hall in a sheet. I thought it was you.",
    lost: ["Sheet, two holes", "2s"],
    colors: ["orange", "rust", "ink", ["amber"], ["yellow"], "white"],
    hall(b, Z, mine) {
      strung(b, Z, mine, [pumpkin, bat], { size: 0.19, every: 0.4, tilt: 0.14, sag: 0.2, color: "ink" });
      onDoors(b, Z, mine, pumpkin(b.hall), 0.4);
      onPlants(b, Z, mine, [sheet], 0.12);
      for (const [x, z, size] of [
        [-1.1, -6.15, 1.15],
        [1.15, -8.9, 1],
        [1.12, -26.4, 1.1],
        [-1.12, -40.6, 1],
        [0.95, -Z.END + 1, 1.3],
      ])
        if (mine(Math.round(x), Math.round(z))) lantern(b, x, 0, z, size);
    },
    table: (b, x, y, z) => lantern(b, x, y, z, 0.62),
    haunted: true, // and there's somebody at the end of it
    balloon(g) {
      knot(g, "orange");
      blow(g, SIZE, "round", (x, y) => rgb(stray(globe(x, y)[0] * 13) > 0.36 ? "rust" : "orange"));
      g.translate(13, 8);
      grin(g, "ink");
    },
  },
  diwali: {
    name: "Diwali",
    month: 10,
    notice: "Diwali. The lamps in the hall are the only lights here that aren’t on the switch in 137.",
    ps: "I lit one for you. It’s the one by the door.",
    lost: ["Matches, one left", "2s"],
    colors: ["orange", "amber", "leaf", "rose", "violet", ["yellow"], "rust"],
    hall(b, Z, mine) {
      const flowers = [marigold("orange")(b.hall), marigold("amber")(b.hall)];
      const green = mango(b.hall);
      both((s) => {
        swags(b, Z, mine, s, wallEnds(Z), { every: 0.1, sag: 0.2, color: "green" }, (x, y, z, n) => {
          if (n % 5 === 2) pin(b, green, s, 1.478, y - 0.07, z, 0.05, 0.12, (hash(n, s, 4) - 0.5) * 0.4);
          pin(b, flowers[n % 10 < 5 ? 0 : 1], s, 1.468, y, z, 0.095);
        });
        // a lamp every meter, except in the doorways, which come every five
        for (let k = 0, z = 2.2; z > wallEnds(Z); k++, z--) {
          const past = (((z + (s < 0 ? 3 : 5)) % 5) + 5) % 5;
          if (past < 0.6 || past > 4.4 || !walled(Z, s, z) || !mine(s, Math.round(z))) continue;
          lamp(b, s * 1.32, z, k % 4 === (s < 0 ? 1 : 3));
        }
      });
      for (const z of [-7.5, -Z.END + 2.4]) if (mine(0, Math.round(z))) lay(b, rangoli(b.hall), 0, z, 1.7);
    },
    balloon(g) {
      knot(g, "berry");
      blow(g, SIZE, "round", (x, y) => {
        const [east, down] = globe(x, y);
        const [petal, middle] = [stray(east * 16), Math.abs(down - 0.5)];
        if (middle < 0.035 || down < 0.16) return rgb("amber");
        return rgb(middle > 0.05 + petal * 0.16 ? "berry" : petal > 0.25 ? "amber" : "orange");
      });
    },
  },
  thanksgiving: {
    name: "Thanksgiving",
    month: 10,
    notice: "Thanksgiving. One turkey, two drumsticks. It works out.",
    ps: "I made the turkeys. It’s always the left hand.",
    lost: ["Glove (left), with paint", "2s"],
    colors: ["rust", "orange", "amber", "berry", "brown"],
    hall(b, Z, mine) {
      const fallen = [
        leaf("rust", "brown"),
        leaf("amber", "rust"),
        leaf("berry", "ink"),
        leaf("orange", "rust"),
        leaf("brown", "tan"),
      ];
      strung(b, Z, mine, fallen, { size: 0.17, every: 0.27, tilt: 0.7, color: "brown" });
      onPlants(b, Z, mine, fallen.slice(1, 3), 0.12);
      // and in between some of the papers
      both((s) => {
        const at = Z.hung.filter((h) => h.s === s).map((h) => h.z);
        for (let k = 0; k + 1 < at.length; k += 4) {
          const z = (at[k] + at[k + 1]) / 2;
          const paper = ["cream", "mint", "yellow", "sky"][(k / 4 + (s > 0)) % 4];
          if (mine(s, Math.round(z)))
            pin(b, turkey(paper)(b.hall), s, 1.482, 1.5, z, 0.36, 0.327, 0.1 - hash(k, s) * 0.2);
        }
      });
    },
    table: (b, x, y, z) => pie(b, x, y, z, "tan", "rust"),
    over: 14,
    balloon(g) {
      // the kind that gets led down the street
      ["berry", "orange", "amber", "leaf", "amber", "orange", "berry"].forEach((color, k) => {
        const a = -TURN / 4 + (k - 3) * 0.42;
        g.save();
        g.translate(64 + Math.cos(a) * 44, 62 + Math.sin(a) * 50);
        g.rotate(a + TURN / 4);
        fill(g, color, () => g.ellipse(0, 0, 14, 26, 0, 0, 7));
        fill(g, dark(color, 0.8), () => g.ellipse(0, 4, 3, 18, 0, 0, 7));
        g.restore();
      });
      knot(g, "brown");
      g.save();
      g.translate(17, 26);
      g.scale(0.74, 0.74);
      blow(g, SIZE, "round", () => rgb("brown"));
      g.restore();
      both((s) => {
        disc(g, "white", 64 + s * 13, 58, 8.5);
        disc(g, "ink", 64 + s * 12, 60, 4.5);
      });
      fill(g, "amber", () => (g.moveTo(54, 69), g.lineTo(74, 69), g.lineTo(64, 82)));
      fill(g, "red", () => g.ellipse(72, 83, 4.5, 11, 0.1, 0, 7));
    },
  },
  christmas: {
    name: "Christmas",
    month: 11,
    notice: "SECRET SANTA. There are two of us. Please try to look surprised.",
    ps: "I drew your name. I expect you drew mine.",
    lost: ["Santa hat, extra small", "2s, near the ceiling"],
    colors: [...LIGHTS.map((c) => [c]), "pine", "green", "red", "gold", "berry"],
    hall(b, Z, mine) {
      lights(b, Z, mine);
      onDoors(b, Z, mine, wreath(b.hall), 0.42);
      onPlants(b, Z, mine, ["red", "gold", "blue", "berry", "silver"].map(bauble), 0.14);
    },
    table(b, x, y, z) {
      block(b, x, y, z, 0.03, 0.06, 0.03, "bark");
      for (const [r, h, above] of [
        [0.11, 0.13, 0.05],
        [0.085, 0.12, 0.13],
        [0.06, 0.11, 0.2],
      ])
        cone(b, x, y + above, z, r, h, (k) => (k % 2 ? "green" : "pine"), 10);
      for (let k = 0; k < 11; k++) {
        const [a, h, r] = [k * 2.4, 0.07 + k * 0.019, 0.105 - k * 0.0082];
        block(b, x + Math.sin(a) * r, y + h, z + Math.cos(a) * r, 0.014, 0.014, 0.014, LIGHTS[k % 5], true);
      }
      block(b, x, y + 0.305, z, 0.03, 0.03, 0.03, "amber", true);
    },
    home(b) {
      // one for each of them, on the windowsill
      b.pic(stocking("↑", "red")(b.hall), -0.33, 0.6, -3.36, 0.26, 0.42);
      b.pic(stocking("↓", "green")(b.hall), 0.33, 0.6, -3.36, 0.26, 0.42);
      present(b, -0.75, -3.2, "↑");
    },
    over: 46,
    balloon: (g) => (round("rose")(g), hats.santa(g)),
  },
};

/** What's on the bulletin board: the usual six, under anything that's only true today. */
export function notices() {
  const { candles } = document.documentElement?.dataset ?? {};
  const first = [now()?.notice, candles && HANUKKAH, state.season === undefined && odd()].filter(Boolean);
  return [...first, ...usual()];
}

/* ---- outdoors, it goes by the time of year instead */
const SOUTH =
  /^(Australia|Antarctica|America\/Argentina)\/|\/(Auckland|Chatham|Johannesburg|Santiago|Punta_Arenas|Montevideo|Asuncion|Sao_Paulo|Buenos_Aires|Stanley)$/;
/** Winter, spring, summer or autumn: whichever it is where you are, or goes with the decorations that you've picked. */
export function outside(today = new Date()) {
  const picked = state.season === undefined ? undefined : now()?.month;
  const south = SOUTH.test(Intl.DateTimeFormat().resolvedOptions().timeZone) ? 6 : 0;
  const month = picked ?? today.getMonth() + south;
  return ["winter", "spring", "summer", "autumn"][Math.floor(((month + 1) % 12) / 3)];
}

/* ---- what the engine asks for */
/** Called for every 16 meters of every room, once it's been built. */
export function dress(b, Z, mine) {
  const s = now();
  if (Z.id === "2s" || Z.id === "small") s?.hall?.(b, Z, mine);
  if (Z.id === "1s" && mine(0, 0)) s?.home?.(b);
  if (Z.id === "3s") {
    if (mine(0, 0)) s?.table?.(b, 0.48, 0.75, 0.02);
    const { candles } = document.documentElement.dataset;
    if (candles && mine(4, 0)) menorah(b, 4.38, -1.4, +candles);
  }
}
/** The colors that a room's 256 had better include: some that are lit by what's around them, some that shine, and a gray
    winter's day, if it's got a window. */
export function colors(Z) {
  const at = (color, light) => hex(shade(color)).map((v) => Math.round(film((v / 255) ** 2.2 * light)));
  const hung = (now()?.colors ?? []).flatMap((c) =>
    typeof c === "string" ? [0.35, 0.8, 1.5].map((light) => at(c, light)) : [at(c[0], 2.6)],
  );
  const window = ["1s", "3s"].includes(Z.id) && outside() === "winter";
  return window ? [...hung, ...["#8093b5", "#96a8c4", "#b4bfd2", "#d0d8e4", "#e6ebf2"].map(hex)] : hung;
}
/** What to have instead of the usual balloon, and how much lower to keep it than usual. */
export function balloon(hall) {
  const s = now();
  if (!s?.balloon) return null;
  const over = s.over ?? 0;
  const art = hall.paint("balloon " + up(), SIZE, SIZE + over, (g) => (g.translate(0, over), s.balloon(g)));
  const tall = 0.5 * (1 + over / SIZE);
  return { art, tall, lower: tall - 0.5 + (s.low ?? 0) };
}
/** Somebody in a sheet. */
export const ghost = (b) => b.pic(sheet(b.hall), 0, 0, 0, 1.2, 1.62);
