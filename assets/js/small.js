/* Behind the small door: the same hallway, a tenth of the size. And so on.
   (Look at some things from further away and they stay the same. It's called scale invariance, and it won a prize in 1982.) */
import * as F from "./floors.js";
import { hash } from "./hall.js";
import { play } from "./sound.js";

export const LEVELS = 3; // after this many, you're the right size again
let level = 0;
let someone, eye, looked;

export const reset = () => (level = 0);
export const depth = () => level;

export function small(site, fogs) {
  return Object.assign(F.front(site), fogs, {
    id: "small",
    pace: 5.4, // it's a small building, so you cover it quickly
    stoop: 2.34, // and your head's nearly at the ceiling
  });
}

const eyeArt = (hall) =>
  hall.paint("eye", 240, 150, (g, w, h) => {
    g.fillStyle = "#2a1d38";
    g.fillRect(0, 0, w, h);
    const almond = (grow) => {
      g.beginPath();
      g.moveTo(14 - grow, 80);
      g.quadraticCurveTo(w / 2, -6 - grow * 2, w - 14 + grow, 74);
      g.quadraticCurveTo(w / 2, 152 + grow, 14 - grow, 80);
    };
    g.fillStyle = "#4a3553";
    almond(12);
    g.fill();
    g.save();
    almond(0);
    g.clip();
    g.fillStyle = "#fbfaee";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#e6c9cd";
    g.fillRect(0, 0, w, 34);
    for (const [r, c] of [
      [43, "#123840"],
      [39, "#357a79"],
      [31, "#5fa39b"],
      [18, "#0f0a16"],
    ]) {
      g.fillStyle = c;
      g.beginPath();
      g.arc(w / 2, 74, r, 0, 7);
      g.fill();
    }
    g.strokeStyle = "#1f585c";
    for (let k = 0; k < 40; k++) {
      const a = (k / 40) * Math.PI * 2;
      g.beginPath();
      g.moveTo(w / 2 + Math.cos(a) * 20, 74 + Math.sin(a) * 20);
      g.lineTo(w / 2 + Math.cos(a) * (32 + hash(k, 3) * 6), 74 + Math.sin(a) * (32 + hash(k, 3) * 6));
      g.stroke();
    }
    g.fillStyle = "#fbfaee";
    g.fillRect(w / 2 - 20, 54, 13, 13);
    g.restore();
  });

export function furnish(hall, figure) {
  looked = 0;
  someone = Object.assign(figure("eye"), { x: -0.7, y: 0, z: -40.6, size: 1.42, on: true });
  eye = Object.assign(
    hall.object((b) => b.pic(eyeArt(hall), 0, 0, 0, 2.9, 1.8, Math.PI, 4)),
    { x: 0, y: 0.62, z: 3.46, on: true },
  );
  hall.loose.push(someone, eye);
}

export function things(add, { deeper, out, caption }) {
  add(-1.2, -43, "Go through the small door", deeper, { r: 2.4 });
  add(-0.25, 2.5, "Sit down", () => caption("[your knees won't go under it]", 4200), { r: 2.2 });
  add(4.9, -5.2, "Look at the screen", () => caption("[this page, very small]", 4200), { r: 2.2 });
  add(1.4, -10, "Try the door", out, { r: 2 });
}
/** The next one down, or back out at the top. */
export function deeper() {
  level = (level + 1) % (LEVELS + 1);
  return level ? "small" : "2s";
}
export const SAID = ["[the right size again]", "[the same hallway, a tenth of the size]", "[and again]", "[and again]"];

export function tick(dt, hall, { caption, noticed }) {
  if (someone.on && hall.z - someone.z < 15) {
    someone.on = false;
    play.door();
    caption("[somebody, going through a small door]", 4600);
  }
  // it's only there until you've looked at it
  if (eye.on && looked >= 0 && Math.cos(hall.yaw) < -0.55 && hall.z > -14) {
    looked += dt;
    eye.y = looked > 1.1 && looked < 1.3 ? -9 : 0.62; // a blink
    if (looked > 2.6) {
      eye.on = false;
      noticed("somebody looking in");
      caption("[you, looking in]", 4600);
    }
  }
}
