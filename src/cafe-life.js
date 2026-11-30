// Life in the café: what the barista and the café's cat are doing, by the room's clock, so every player
// sees the same thing at the same moment without a message from the server (like the capybara). Pure
// (the tests import it): src/cafe.js draws them, src/main.js shows the lines and the E actions.
import { cafeLayout } from "./cafe-layout.js";

const layout = cafeLayout();
const co = layout.counter;
const MACHINE_X = co.x - co.w / 2 + 1.6; // src/cafe.js puts the espresso machine here
export const BARISTA_Z = co.z - co.d / 2 - 1.6; // behind the counter, in front of the shelves

// where you stand to order: in front of the espresso machine, at the counter's left end (clear of the stools)
export const ORDER_SPOT = { x: MACHINE_X, z: co.z + co.d / 2 + 0.9 };
export const ORDER_NEAR = 1.4;
export const CAT_PET_NEAR = 2.5;

// A day's routine, over and over: each step is something to do somewhere; between two steps the
// character walks from one to the next. `pass` steps are only a corner to walk around.
function timeline(steps, speed) {
  const segs = [];
  let t = 0;
  steps.forEach((s, i) => {
    const prev = steps[(i + steps.length - 1) % steps.length];
    const walk = (Math.hypot(s.x - prev.x, s.z - prev.z) / speed) * 1000;
    if (walk > 0) segs.push({ start: t, ms: walk, pose: "walk", from: prev, to: s }), (t += walk);
    if (s.ms > 0) segs.push({ start: t, ms: s.ms, pose: s.pose, from: s, to: s }), (t += s.ms);
  });
  return { segs, total: t };
}
const facing = (dx, dz) => (Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? "right" : "left") : dz > 0 ? "down" : "up");
function at({ segs, total }, t) {
  const phase = ((t % total) + total) % total;
  const seg = segs.find((s) => phase < s.start + s.ms) || segs[segs.length - 1];
  const k = Math.min(1, (phase - seg.start) / seg.ms);
  const x = seg.from.x + (seg.to.x - seg.from.x) * k,
    z = seg.from.z + (seg.to.z - seg.from.z) * k;
  return { x, z, pose: seg.pose, k, dir: seg.pose === "walk" ? facing(seg.to.x - seg.from.x, seg.to.z - seg.from.z) : seg.to.dir || "down" };
}

// The barista: looks at the room, makes coffee at the machine, wipes the counter, tidies the shelves.
const BARISTA = timeline(
  [
    { pose: "stand", x: 12.5, z: BARISTA_Z, ms: 8000 },
    { pose: "brew", x: MACHINE_X, z: BARISTA_Z, ms: 7000 },
    { pose: "wipe", x: 15, z: BARISTA_Z, ms: 9000 },
    { pose: "shelf", x: 16.8, z: BARISTA_Z, ms: 5000, dir: "up" }, // back to the room, at the shelves
  ],
  2.2,
);
/** @param {number} t the room's clock (ms) @returns {{x: number, z: number, pose: string, dir: string, k: number}} */
export function baristaAt(t) {
  const b = at(BARISTA, t);
  if (b.pose === "wipe") b.x += 0.4 * Math.sin(b.k * Math.PI * 6); // the cloth goes back and forth
  return b;
}

// The café's cat: naps on the rug by the fire, goes to sit under the window and under the chalkboard,
// and comes back (around the tree, not through it).
const CAT = timeline(
  [
    { pose: "sit", x: -15.6, z: -3, ms: 80_000 },
    { pose: "pass", x: -15.4, z: -8.2, ms: 0 },
    { pose: "sit", x: -9.5, z: -12.6, ms: 30_000 },
    { pose: "sit", x: -3, z: -12.6, ms: 45_000 },
    { pose: "pass", x: -9.5, z: -12.6, ms: 0 },
    { pose: "pass", x: -15.4, z: -8.2, ms: 0 },
  ],
  1,
);
/** @param {number} t the room's clock (ms) @returns {{x: number, z: number, pose: "sit" | "walk", dir: string}} */
export const catAt = (t) => at(CAT, t);

// What the barista says now and then (the same line for everyone, for a few seconds every minute or so)
export const BARISTA_PHRASES = [
  "mais um café pra quem tá focando?",
  "o lofi de hoje tá bom, hein",
  "capricha nesse commit aí",
  "cuidado, tá quentinho",
  "pausa também é produtividade",
  "o especial de hoje: paciência com cobertura de foco",
  "quem pediu o café com bug? brincadeira",
  "bebe água também, viu",
  "essa música me lembra uma madrugada de deploy",
  "o gato manda dizer que o sofá é dele",
  "espresso duplo pra quem tá na reta final",
  "já fez uma pausa nos últimos 25 minutos?",
  "aqui o wifi é bom e o café é melhor",
  "cheirinho de café e de código novo",
  "sem pressa: o café espera você",
  "tem bolo no balcão, só não conta pro gato",
  "chuva lá fora, café aqui dentro",
  "bom ver gente nova por aqui",
  "anota a ideia antes que ela fuja",
  "um café e um passo de cada vez",
  "respira. o bug não vai a lugar nenhum",
  "hoje eu tô no modo lofi também",
  "quem chegou primeiro hoje? eu, claro",
  "o segredo é moer na hora",
  "volta sempre, a mesa é sua",
];
const LINE_MS = 50_000;
const SHOW_MS = 6_000;
/** @param {number} t the room's clock (ms) @returns {{id: number, text: string} | null} the line being said now, if any */
export function baristaLine(t) {
  const id = Math.floor(t / LINE_MS);
  if (t - id * LINE_MS >= SHOW_MS) return null;
  const n = BARISTA_PHRASES.length;
  return { id, text: BARISTA_PHRASES[(((id * 7) % n) + n) % n] }; // 7 is coprime with 25: all of them come round
}

// for you only: the barista's answer when you order, and the cat's when you pet it
export const ORDER_REPLIES = ["saindo um quentinho!", "um café caprichado pra você", "aqui está, com carinho", "cuidado que tá quente!"];
export const PET_PHRASES = ["*ronrona*", "mrrr...", "*se espreguiça e volta a cochilar*", "*pisca devagar pra você*", "miau (tradução: mais carinho)", "*rola de barriga pra cima*"];
