/* Topic buttons and search over the list of papers. The page and the window both use this; without it, the full list shows. */
import { flat, plain } from "./lookup.js";

/** `reply` can answer some searches itself, by returning a line to show instead of the count. */
export function filter(box, reply = () => "") {
  const items = [...box.querySelectorAll("li[data-topics]")].map((e) => ({
    e,
    text: plain(e.textContent),
    topics: e.dataset.topics.split(" "),
  }));
  const search = box.querySelector("input");
  const count = box.querySelector(".count");
  const buttons = [...box.querySelectorAll("[data-topic]")];
  const everything = count.textContent;
  let topic = "";

  const pick = (name) => {
    topic = name;
    for (const b of buttons) b.setAttribute("aria-pressed", String(b.dataset.topic === name));
  };
  const on = ({ topics }) => !topic || topics.includes(topic);
  const matches = () => {
    const words = flat(search.value).split(" ");
    return items.filter(({ text }) => words.every((w) => text.includes(w)));
  };
  const apply = () => {
    const found = matches().filter(on);
    const shown = found.length;
    for (const item of items) item.e.hidden = !found.includes(item);
    for (const year of box.querySelectorAll(".year")) year.hidden = !year.querySelector("li:not([hidden])");
    count.textContent =
      reply(search.value.trim().toLowerCase()) ||
      (shown === items.length
        ? everything
        : shown
          ? `${shown} of ${items.length}`
          : "Nothing matches. Try fewer words.");
  };
  for (const b of buttons)
    b.addEventListener("click", () => {
      pick(b.dataset.topic);
      apply();
    });
  /** If what they're typing is only in some other topic, look in all of them. */
  const look = () => {
    const found = matches();
    if (found.length && !found.some(on)) pick("");
    apply();
  };
  search.addEventListener("input", look);
  return {
    search(text) {
      search.value = text;
      look();
    },
  };
}

const page = document.querySelector("body.page .pubs");
if (page) filter(page);
