/* Everything the building says. */
export const pick = (list, r = Math.random()) => list[Math.floor(r * list.length) % list.length];
/** Random numbers that are the same all day, and different tomorrow. */
export const daily = (salt = 0, d = new Date()) => {
  let h = Math.imul(d.getFullYear() * 372 + d.getMonth() * 31 + d.getDate() + salt * 7717, 2654435761) >>> 0;
  return () => {
    h ^= h << 13;
    h >>>= 0;
    h ^= h >>> 17;
    h ^= h << 5;
    h >>>= 0;
    return h / 4294967296;
  };
};

/* ---- notes, all in the same hand */
export const notes = {
  fridge: ["↑,", "Half the cake’s yours.", "We keep both buying milk.", "↓"],
  phone: ["↑,", "You had a call, ten after four. I said you’d just left.", "↓"],
  chairs: ["↑,", "They sent fourteen chairs. I told them it’s just the two of us.", "↓"],
  tapes: ["↑,", "I went through the tapes. You come in as soon as I leave. Every time.", "↓"],
  umbrella: ["↑,", "Is this umbrella yours? It isn’t mine.", "↓"],
  line: ["↑,", "Nobody ever stands on the line. I don’t either. I couldn’t tell you why.", "↓"],
  homework: [
    "↑,",
    "This is all the front office’s old homework. There’s one about two people. It comes to −2.8626, and then it says “Boom”.",
    "↓",
  ],
  pool: ["↑,", "Pool’s full.", "There’s a bubble that goes left when I go right. I told the front desk.", "↓"],
  building: ["↑,", "Still not finished. I moved the tape so you won’t trip.", "↓"],
  tag: ["For ↑, in case I’m out when you get in.", "It’s the ground floor. The door’s open.", "↓"],
};
export const letter = (since) => [
  "↑,",
  "You made it. I just stepped out.",
  "I figured out why we never meet. When you come near, I go, and when I come near, you do. It isn’t anything you did. It saves us 1.1 electron volts, and the whole building sits a little lower for it.",
  `Your mug’s the one on the left. It’s been out ${since}. Stay as long as you like.`,
  "↓",
  "P.S. There’s one place we’d meet, if we ever did. The man in the front office has a word for it. It’s <b>cusp</b>. Tell him, and he’ll know you were here.",
];

/* ---- what happens when you try a door that doesn't open */
export const doors = [
  "[locked]",
  "[locked. somebody tries the other side]",
  "[there’s a light under the door. it goes off]",
  "[typing. it stops]",
  "[a voice says just a minute]",
  "[it opens an inch, onto the same door]",
];
/* ---- and what goes on in the distance: the caption, and the sound that it's for */
export const distant = {
  hall: [
    ["[a phone, two floors away]", "phone"],
    ["[footsteps, stopping]", "stopping"],
    ["[a door]", "door"],
  ],
  open: [["[somebody typing]", "typing"]],
  sea: [["[a drip]", "drip"]],
  stacks: [["[a switch]", "clunk"]],
  unfinished: [["[a hammer, once]", "hammer"]],
  home: [
    ["[a kettle]", "kettle"],
    ["[humming, in the next room]", "humming"],
  ],
  field: [["[a sign, creaking]", "creak"]],
};

/* ---- the bulletin board: six of these a day */
const NOTICES = [
  "Whoever has the good chair, please bring it back.",
  "FIRE DRILL Thursday at 10. Residents will please assemble separately.",
  "The clock on the microwave has been reported.",
  "The copier can no longer tell the original from the copy. Please mark yours.",
  "LOST: one glove (left).<br>FOUND: one glove (left).",
  "Following a survey, Room 137 is now Room 137.036.",
  "Lights on 3p are on a sensor. If they go off, you have stopped moving.",
  "CHOIR, Tuesdays. Still looking for a second voice.",
  "The x wing is closed for cleaning. Please use the y or z wing, which are the same.",
  "The elevator does not stop at 0. Please do not open the doors there.",
  "Milk: we have milk.",
  "Parking: one space each.",
  "Please leave the switch in 137 alone. It is all of them.",
  "SWIMMING, basement. Full.",
  "Badges are to be worn ↑ or ↓, not sideways.",
  "The building has been weighed again. It is 1.1 eV under.",
];
export function notices(n = 6, d) {
  const r = daily(3, d);
  const left = [...NOTICES];
  return Array.from({ length: n }, () => left.splice(Math.floor(r() * left.length), 1)[0]);
}
/* ---- the ones that are only up for a day. (The holidays are in season.js) */
export const HANUKKAH = "Hanukkah. The number of candles in the break room is right. The microwave isn’t.";
const ODD = {
  "2-2": "GROUNDHOG DAY. See yesterday’s notice.",
  "2-29": "There’s an extra day in the break room. Please help yourself.",
  "6-21": "Longest day of the year. No change on 3d.",
  "12-21": "Shortest day of the year. No change on 3d.",
};
export function odd(d = new Date()) {
  const [month, date, day] = [d.getMonth() + 1, d.getDate(), d.getDay()];
  const way =
    month === 3 && date > 6 && date < 14
      ? "forward"
      : month === 11
        ? date < 7 && "back"
        : date === 31 && month === 10 && "back";
  if (day === 6 && way) return `Clocks go ${way} an hour tonight. The microwave’s staying where it is.`;
  const monday = date - day + 1;
  if (month === 10 && day % 6 && monday > 0 && monday < 8)
    return "If the phone rings in 137 this week, it isn’t Stockholm. We asked.";
  return ODD[`${month}-${date}`];
}
/* ---- and what's been turned in */
const TURNED_IN = [
  ["Glove (left)", "2s, copier"],
  ["Glove (left)", "3s"],
  ["Photo of a bulletin board", "3s, bulletin board"],
  ["Birthday card, not signed", "2s"],
  ["Book, last page only", "3p"],
  ["Umbrella, dry", "2s"],
  ["Reading glasses", "3p, 2013"],
  ["Half a cake", "3s"],
  ["Ladder, small", "2s, by the small door"],
  ["Chair", "2s, Active Space"],
  ["Swim goggles", "basement"],
  ["Spoon", "3s"],
  ["Tape, rewound", "2s, security"],
  ["Mug, no letter", "1s"],
];
export const found = (d) => {
  const r = daily(5, d);
  const left = [...TURNED_IN];
  return Array.from({ length: 4 }, () => left.splice(Math.floor(r() * left.length), 1)[0]);
};

export const farewell = "It is now safe to look away from your computer.";
/** What it says while it's starting up again. The numbers are calculated, not written down. */
export const waking = (walker, { n, averaged, exact }) => [
  "FIELDWORK 2.0023",
  "",
  `Orbitals ......... ${n}`,
  `SCF .............. ${averaged.toFixed(6)}`,
  `Exact ............ ${exact.toFixed(6)}`,
  "Electrons ........ 1 of 2",
  `Walker ........... ${walker}`,
  "",
  "Starting hallway",
];

/* ---- birthdays the break room keeps */
export const birthdays = {
  "1-1": ["Satyendra", 1894],
  "1-2": ["Walter H.", 1904],
  "1-31": ["Irving", 1881],
  "2-4": ["Friedrich", 1896],
  "2-11": ["Josiah", 1839],
  "2-20": ["Ludwig", 1844],
  "2-28": ["Linus", 1901],
  "3-2": ["Grete", 1901],
  "3-7": ["Fritz", 1900],
  "3-9": ["Walter K.", 1923],
  "3-14": ["Albert", 1879],
  "3-23": ["Emmy", 1882],
  "3-27": ["Douglas", 1897],
  "4-13": ["Stan", 1909],
  "4-23": ["Max P.", 1858],
  "4-25": ["Wolfgang", 1900],
  "5-4": ["Carl", 1902],
  "5-11": ["Dick", 1918],
  "5-12": ["Dorothy", 1910],
  "5-15": ["Egil", 1898],
  "5-31": ["Chien-Shiung", 1912],
  "6-7": ["Robert", 1896],
  "6-11": ["Nick", 1915],
  "6-13": ["James", 1831],
  "6-23": ["Alan", 1912],
  "6-28": ["Maria", 1906],
  "7-31": ["Friedrich W.", 1800],
  "8-5": ["Ettore", 1906],
  "8-8": ["Paul", 1902],
  "8-9": ["Erich", 1896],
  "8-12": ["Erwin", 1887],
  "8-15": ["Louis", 1892],
  "8-18": ["the building", 1868],
  "8-29": ["Clemens", 1918],
  "9-22": ["Michael", 1791],
  "9-29": ["Enrico", 1901],
  "10-7": ["Niels", 1885],
  "10-18": ["Pascual", 1902],
  "10-27": ["John L-J", 1894],
  "10-28": ["Per-Olov", 1916],
  "10-31": ["John P.", 1925],
  "11-7": ["Marie & Lise", 1867],
  "11-17": ["Eugene", 1902],
  "11-27": ["Lars", 1903],
  "12-5": ["Werner", 1901],
  "12-9": ["Grace", 1906],
  "12-10": ["Ada", 1815],
  "12-11": ["Max B.", 1882],
  "12-13": ["Charles", 1910],
  "12-20": ["Frank", 1911],
  "12-22": ["John & Vladimir", 1900],
  "12-28": ["Johnny", 1903],
};
export function cake(d = new Date()) {
  for (let k = 0; k < 40; k++) {
    const t = new Date(d.getFullYear(), d.getMonth(), d.getDate() - k),
      b = birthdays[`${t.getMonth() + 1}-${t.getDate()}`];
    if (b) return { name: b[0], ago: k };
  }
  return { name: "you", ago: 0 };
}
export const moon = (d = new Date()) => ((((d - Date.UTC(2000, 0, 6, 18, 14)) / 86400000 / 29.530588853) % 1) + 1) % 1; // 0 new, 0.5 full
