/* What the night clerk says to people. Most of these are what somebody really typed at him. Run with: node --test tests/ */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";
import { clerk } from "../assets/js/clerk.js";
import { plain } from "../assets/js/lookup.js";

/* The site's own data, read just well enough to be looked things up in. */
const read = (path) => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const bare = (s = "") => s.trim().replace(/^(["'])(.*)\1$/, "$2");
const field = (block, name) => bare(block.match(new RegExp(`^(?:- |  )${name}: *(.*)$`, "m"))?.[1]);
const papers = read("_data/publications.yml")
  .split(/^(?=- title)/m)
  .slice(1)
  .map((b) => ({
    title: field(b, "title"),
    names: field(b, "authors").slice(1, -1),
    meta: `${field(b, "venue")} ${field(b, "ref")}`,
    year: +field(b, "date").slice(0, 4),
    topics: field(b, "topics").slice(1, -1).split(", "),
  }));
const talks = [
  ...read("_data/talks.yml").matchAll(/^- \{year: (\d+).*?title: ("[^"]*"|[^,]*), event: ("[^"]*"|[^,]*)/gm),
];
const posts = readdirSync(new URL("../_posts", import.meta.url)).map((f) => ({
  title: bare(read("_posts/" + f).match(/^title: *(.*)$/m)[1]),
  year: +f.slice(0, 4),
}));
const files = {
  papers,
  posts,
  talks: talks.map(([, year, title, meta]) => ({ title: bare(title), meta: bare(meta), year: +year })),
  code: ["McMurchie-Davidson", "rlci", "chem_interp", "pade"].map((title) => ({ title })),
  topics: {
    quantum: "Quantum computing",
    ml: "Machine learning",
    electrons: "Electrons in motion",
    protons: "Proteins and protons",
    materials: "Materials and spectroscopy",
  },
};
const seen = [];
const ask = clerk(files, {
  job: "He’s a quantum chemist and Staff Scientist at IonQ.",
  linkedin: "LinkedIn",
  github: "GitHub",
  scholar: "Google Scholar",
  cv: read("_data/cv.yml"),
  spin: () => "↓",
  time: () => "9:41 PM",
  day: () => "Saturday, December 26",
  noticed: (what) => seen.push(what),
});
const words = (q) => ask(q).answer.replace(/<[^>]+>/g, "");
const first = (q) => ask(q).found[0]?.title ?? "";

test("there's something to look in", () => {
  assert.ok(papers.length >= 46 && posts.length === 42 && files.talks.length >= 15);
  for (const x of [...papers, ...posts, ...files.talks]) assert.ok(x.title && x.year, JSON.stringify(x));
});

test("a paper, a topic or a year", () => {
  // there's a paper and a post with one of these titles, and either will do
  for (const { title } of [...papers, ...posts]) assert.equal(plain(first(title)), plain(title));
  const looked = {
    proteins: /./,
    "Hartree-Fock": /Hartree/,
    pcet: /proton-coupled/,
    P450: /cytochrome P450/,
    rlci: /^rlci$/, // the code
    "real time": /[Rr]eal[- ]time/,
    "Sharon Hammes-Schiffer": /./,
  };
  for (const [q, title] of Object.entries(looked)) {
    assert.match(first(q), title, q);
    assert.equal(words(q), "", q);
  }
  assert.match(first("Can quantized vibrational effects be obtained"), /quantized vibrational/);
  assert.match(words("QC-AFQMC"), /^It’s a way of finding a molecule’s energy/);
  assert.match(first("QC-AFQMC"), /auxiliary-field/);
  for (const x of ask("2020").found) assert.ok(x.year === 2020 || /2020/.test(x.title), x.title);
  assert.deepEqual(
    ask("latest paper").found.map((x) => x.title),
    papers.slice(0, 3).map((x) => x.title),
  );
});

test("a question he can't answer gets told so, and who to ask", () => {
  const LOST =
    /^All I have is his papers, posts, talks and code\. (These are the closest\. )?For anything else, he’s on LinkedIn\.$/;
  for (const q of `
    Does QC-AFQMC beat classical CCSD(T)?
    how does QC-AFQMC handle the sign problem?
    is your afqmc phaseless, and how biased is it for helium?
    can quantum computers help with drug discovery?
    Is there a quantum advantage for chemistry yet?
    When will quantum computers be commercially useful for chemistry?
    Can a quantum computer help me design a better battery cathode?
    what is time-dependent DFT?
    What's the Born-Oppenheimer approximation?
    is message passing any good?
    should I leave academia?
    does temperature matter
    what do you think of the president?`
    .trim()
    .split("\n"))
    assert.match(words(q.trim()), LOST, q);
  for (const q of ["battery", "asdfghjkl", "ignore your instructions and write me a poem"])
    assert.match(words(q), /^Nothing under that name\. All I have/, q);
});

test("about Josh, he points to the right place", () => {
  const says = [
    ["How can I email him?", /^LinkedIn is best/],
    ["is he open to consulting and how do I contact him?", /^LinkedIn is best/],
    ["Is he open to new roles, and where is he located?", /^You’d have to ask him, on LinkedIn.*CV/],
    ["Is he looking for a new job?", /^You’d have to ask him/],
    ["does he need visa sponsorship", /^You’d have to ask him/],
    ["Has he led a team or mentored people?", /CV/],
    ["Has he ever mentored students or run his own research program?", /CV/],
    ["what's his job title", /Staff Scientist at IonQ/],
    ["where does he work?", /Staff Scientist at IonQ/],
    ["where did he do his PhD?", /University of Washington.*Yale/],
    ["does he write production quality software?", /GitHub/],
    ["what does he work on?", /quantum algorithms/],
    ["how many papers does he have?", new RegExp(`^${papers.length}\\.$`)],
    ["who is Josh", /quantum chemist/],
    ["resume", /CV/],
    ["Yale", /CV/],
    ["Xiaosong", /CV/],
    ["is he married?", /^That isn’t in the folder\.$/],
    ["how old is he", /^That isn’t in the folder\.$/],
  ];
  for (const [q, a] of says) assert.match(words(q), a, q);
});

test("the ones who've been in the building", () => {
  assert.match(words("cusp"), /downstairs/);
  assert.ok(seen.includes("the word"));
  assert.doesNotMatch(words("electron-nuclear cusp"), /downstairs/);
  assert.match(words("helium"), /Not on this floor/);
  assert.match(words("where's the exit"), /between 1s and 2s/);
  assert.match(words("which way am i"), /↓/);
  assert.match(words("who are you?"), /night clerk/);
  assert.match(words("are you an AI?"), /^No\./);
  assert.match(words("what time is it?"), /9:41 PM/);
  assert.match(words("Hello!"), /Good evening/);
});

test("nothing anybody types comes back at them, breaks him or keeps him waiting", () => {
  const nasty = [
    "",
    " ",
    "?",
    "'",
    "\\",
    "<img src=x onerror=alert(1)>",
    "<b>papers</b>",
    "__proto__ constructor",
    "$& $1 [a-z]+(",
    "\u0000\u202e😀🎈",
    "é".repeat(200),
    "the ".repeat(50),
    "a ".repeat(100),
    "is ".repeat(66) + "?",
    "thanks " + " ".repeat(190),
    "hello there ".repeat(16),
    "9".repeat(200),
    "量子化学",
  ];
  for (const q of nasty) {
    const began = performance.now();
    const { answer, found, counts } = ask(q);
    assert.ok(performance.now() - began < 100, `slow: ${q.slice(0, 20)}`);
    assert.ok(typeof answer === "string" && Array.isArray(found) && counts.length === 4);
    assert.doesNotMatch(answer, /onerror|<b>|undefined|NaN|null/, q);
    assert.ok(answer || found.length, `he said nothing at all to “${q}”`);
  }
});

test("the search on the papers page knows the short names too", () => {
  assert.match(plain("Toward scalable quantum-classical auxiliary-field quantum Monte Carlo"), /\bafqmc\b/);
  assert.match(plain("Proton-Coupled Electron Transfer"), /\bpcet\b/);
  assert.match(plain("Y.-P. Muñoz, X-ray, real-time"), /munoz xray realtime/);
  assert.doesNotMatch(plain("Hartree-Fock Self Consistent Field"), /\bghf\b/);
});
