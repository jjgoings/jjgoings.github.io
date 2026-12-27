/* Lettering for the signs. The same words are a different width on every machine, depending on whose Georgia it has and
   whose Helvetica, if it has one at all. So nothing here goes by how wide they ought to be. It measures them, and if they'd
   run off the edge it paints them smaller. */
export const SANS = "Helvetica, Arial, sans-serif",
  SERIF = "Georgia, 'Times New Roman', serif",
  MONO = "ui-monospace, Menlo, Consolas, monospace";

/** Set the type to `size`, or to as much of it as leaves `room` for the widest of these. Returns what it came to. */
export function sized(g, lines, room, size, style = "", face = SANS) {
  const set = (px) => (g.font = `${style} ${px}px ${face}`);
  set(size);
  const wide = Math.max(...lines.map((s) => g.measureText(s).width));
  if (wide > room) set((size *= room / wide));
  return size;
}

/** Paint a line, or a list of them, with the first at `y`. */
export function letter(g, words, x, y, room, size, style, face, lead = 1.2) {
  const lines = [words].flat();
  size = sized(g, lines, room, size, style, face);
  lines.forEach((s, k) => g.fillText(s, x, y + k * size * lead));
}

/** Words in lines no wider than `room`, in the type that's already set. One that's too long for any of them can be parted
    at a hyphen, a slash or a comma. */
export function wrap(g, words, room) {
  const fits = (s) => g.measureText(s).width <= room;
  const lines = [""];
  for (const word of words.split(" "))
    (fits(word) ? [word] : word.match(/.+?([-/,]|$)/g)).forEach((part, k) => {
      const line = lines.at(-1);
      const longer = line && line + (k ? "" : " ") + part;
      if (!line) lines[lines.length - 1] = part;
      else if (fits(longer)) lines[lines.length - 1] = longer;
      else lines.push(part);
    });
  return lines;
}

/** The same, in the biggest type from `size` down to `least` that gets them all into a space `room` wide and `high` high. */
export function fit(g, words, room, high, size, { least = 7, style = "", face = SANS, lead = 1.2 } = {}) {
  for (; ; size -= 0.5) {
    g.font = `${style} ${size}px ${face}`;
    const lines = wrap(g, words, room);
    const fits = lines.length * size * lead <= high && lines.every((s) => g.measureText(s).width <= room);
    if (fits || size <= least) return { lines, size };
  }
}
