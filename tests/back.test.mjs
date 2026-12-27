/* The Back button's bookkeeping, against a pretend browser. Run with: node --test tests/ */
import test from "node:test";
import assert from "node:assert/strict";

let copies = 0;
const soon = (ms = 25) => new Promise((done) => setTimeout(done, ms));

/** A browser's history, near enough. It moves a moment after it's asked to, to wherever that was when it was asked. */
class Browser {
  constructor(hash = "") {
    this.entries = [{ state: null, hash }];
    this.at = 0;
    this.allowed = true;
  }
  get here() {
    return this.entries[this.at];
  }
  go(by) {
    const to = this.at + by;
    setTimeout(() => {
      if (!this.entries[to]) return;
      const moved = this.here.hash !== this.entries[to].hash;
      this.at = to;
      this.tell("popstate");
      if (moved) this.tell("hashchange");
    }, 2);
  }
  write(state, url) {
    if (!this.allowed) throw new Error("SecurityError");
    return { state: structuredClone(state), hash: url === undefined ? this.here.hash : url.replace(/^[^#]*/, "") };
  }
  tell(type) {
    for (const ear of this.ears[type] ?? []) ear({ type });
  }
  /** Somebody types an address. */
  type(hash) {
    this.entries.splice(this.at + 1, Infinity, { state: null, hash });
    this.at++;
    this.tell("popstate");
    this.tell("hashchange");
  }
  /** Load the page here, with a desktop on it that can open anything in `apps`. */
  async load(apps = ["papers", "cv", "about", "hallway"]) {
    const page = this;
    this.ears = {};
    globalThis.addEventListener = (type, ear) => (this.ears[type] ??= []).push(ear);
    globalThis.location = {
      pathname: "/",
      search: "",
      get hash() {
        return page.here.hash;
      },
    };
    globalThis.history = {
      get state() {
        return page.here.state;
      },
      go: (by) => page.go(by),
      replaceState: (state, _, url) => (page.entries[page.at] = page.write(state, url)),
      pushState: (state, _, url) => {
        page.entries.splice(page.at + 1, Infinity, page.write(state, url));
        page.at++;
      },
    };
    const { step, stepped, unstep, follow } = await import(`../assets/js/back.js?${copies++}`);
    const open = new Set();
    this.open = (key, quietly) => {
      if (!apps.includes(key) || open.has(key)) return;
      open.add(key);
      if (quietly) stepped(key, () => open.delete(key));
      else step(key, key, () => open.delete(key));
    };
    this.close = (key) => open.delete(key) && unstep(key);
    this.seen = () => [...open].join("+") + (page.here.hash && " " + page.here.hash);
    follow((hash) => this.open(hash.slice(1), true));
    await soon();
  }
}
const visit = async (hash) => {
  const page = new Browser(hash);
  await page.load();
  return page;
};
const after = async (page, ...jobs) => {
  for (const job of jobs) job();
  await soon();
  return page.seen();
};

test("Back puts away the last thing opened, and Forward opens it again", async () => {
  const p = await visit();
  assert.equal(await after(p, () => p.open("papers")), "papers #papers");
  assert.equal(await after(p, () => p.open("cv")), "papers+cv #cv");
  assert.equal(await after(p, () => p.go(-1)), "papers #papers");
  assert.equal(await after(p, () => p.go(-1)), "");
  assert.equal(await after(p, () => p.go(1)), "papers #papers");
  assert.equal(await after(p, () => p.go(1)), "papers+cv #cv");
});

test("closing windows by hand leaves no empty steps behind, in whatever order", async () => {
  const p = await visit();
  await after(p, ...["papers", "cv", "about"].map((k) => () => p.open(k)));
  assert.equal(await after(p, () => p.close("cv")), "papers+about #about");
  assert.equal(await after(p, () => p.close("about")), "papers #papers");
  assert.equal(await after(p, () => p.close("papers")), "");
  assert.equal(p.at, 0);
});

test("going into the hallway puts the windows away first, and Back comes out to the desk", async () => {
  const p = await visit();
  await after(
    p,
    () => p.open("papers"),
    () => p.open("cv"),
  );
  assert.equal(
    await after(
      p,
      () => p.close("papers"),
      () => p.close("cv"),
      () => p.open("hallway"),
    ),
    "hallway #hallway",
  );
  assert.equal(await after(p, () => p.go(-1)), "");
  assert.equal(p.at, 0);
});

test("after a reload, the steps are still there", async () => {
  const p = await visit();
  await after(
    p,
    () => p.open("papers"),
    () => p.open("cv"),
  );
  await p.load();
  assert.equal(p.seen(), "cv #cv");
  assert.equal(await after(p, () => p.go(-1)), "papers #papers");
  assert.equal(await after(p, () => p.go(-1)), "");
});

test("a link straight to a window opens it, and its address goes when it does", async () => {
  const p = await visit("#papers");
  assert.equal(p.seen(), "papers #papers");
  await after(p, () => p.open("cv"));
  assert.equal(await after(p, () => p.close("papers")), "cv #cv");
  assert.equal(await after(p, () => p.close("cv")), "");
});

test("a typed address opens its window, and one that means nothing changes nothing", async () => {
  const p = await visit();
  await after(p, () => p.open("papers"));
  assert.equal(await after(p, () => p.type("#about")), "papers+about #about");
  assert.equal(await after(p, () => p.type("#nonsense")), "papers+about #about");
  assert.equal(await after(p, () => p.go(-1)), "papers #papers");
});

test("where a page isn't allowed a history, closing a window doesn't take you off the site", async () => {
  const p = await visit();
  p.allowed = false;
  p.entries.unshift({ state: null, hash: "#somewhere-else" });
  p.at = 1;
  await after(p, () => p.open("papers"));
  await after(p, () => p.close("papers"));
  assert.equal(p.at, 1);
});
