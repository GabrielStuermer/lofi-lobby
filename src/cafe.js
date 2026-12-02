// The Lofi Café: the room behind the door of the town's front-right house (src/scenes.js), built in code
// in the town's low-poly look. Its big surfaces wear the town's own atlas tiles, like the houses: the floor
// and the counter its planks, the walls the houses' wall tile, the kerb and the fireplace their stone, the
// trims their dark wood. Small props are painted with vertex colours, like the town's benches and lamp
// posts. Everything is merged, so the whole room is a handful of draw calls. Warm lights that don't follow
// the time of day (only the windows do, with the sky and the weather outside), and Christmas decorations
// shown by the game's switch. Where everything goes: src/cafe-layout.js.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { part } from "./carousel.js";
import { onTile } from "./lake.js";
import { ATLAS, random } from "./lake-layout.js";
import { T, COLS, ROWS, BOUNDS, WALL_H, WALL_T, KERB_H, DOOR, TABLE_SEAT, cafeLayout, createBlocker } from "./cafe-layout.js";
import { baristaAt, catAt } from "./cafe-life.js";
import { createBarista } from "./cafe-barista.js";
import { createCat } from "./cat.js";

const C = {
  trim: "#5a321c",
  wood: "#a8703f", woodDark: "#7a4a28", woodLight: "#c99560",
  cushion: "#5f7d6a", cushionDark: "#4b6656", rugA: "#8e3b2f", rugB: "#d8b98a",
  soot: "#231512",
  metal: "#b9bcc4", metalDark: "#6b6f78", red: "#c8312d", white: "#f4eee2", cake: "#c98b5a",
  leaf: "#3f7a45", leafDark: "#2c5a33", pot: "#b5643c", pine: "#2f7d3a", pineDark: "#1f5a2b",
  board: "#24392f", chalk: "#e8eadf",
  books: ["#7a2430", "#2f4f7a", "#c9a24a", "#3f6b45", "#6b3f7a", "#a85a2a"],
  jars: ["#e9d9b0", "#b5643c", "#6b8f71", "#f4eee2", "#8e3b2f"],
};
const GLOW = { warm: "#ffcf7a", fire: "#ff8a2a", fireCore: "#ffd36b", bulb: "#ffd99a", red: "#ff4d4d", green: "#5dff7a", gold: "#ffd84a", blue: "#6ab8ff" };
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (top, bottom, h, n = 8) => new THREE.CylinderGeometry(top, bottom, h, n);
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// pixel-art streaks or flakes for the windows: the weather outside, seen through the glass
function weatherTexture(kind) {
  const cv = Object.assign(document.createElement("canvas"), { width: 16, height: 16 });
  const c = cv.getContext("2d");
  const rnd = random(kind === "rain" ? 7 : 11);
  c.fillStyle = kind === "rain" ? "rgba(200,220,255,0.9)" : "#ffffff";
  for (let i = 0; i < (kind === "rain" ? 7 : 9); i++) c.fillRect(Math.floor(rnd() * 16), Math.floor(rnd() * 16), 1, kind === "rain" ? 3 : 1);
  const tex = new THREE.CanvasTexture(cv);
  tex.magFilter = tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// painted parts merged into one mesh (null when there are none)
function merged(parts, material) {
  if (!parts.length) return null;
  const mesh = new THREE.Mesh(mergeGeometries(parts), material);
  parts.forEach((p) => p.dispose());
  return mesh;
}

/**
 * @param {{ atlas: THREE.Texture, onChristmas?: (fn: (on: boolean) => void) => void }} kit
 *   atlas: the town's texture (its plank tiles make the floor); onChristmas: main.js's whenChristmas
 */
export function createCafe({ atlas, onChristmas }) {
  const layout = cafeLayout();
  const group = new THREE.Group();
  group.name = "LofiCafe";
  const own = []; // materials, textures and loose geometries, freed by dispose()
  const keep = (x) => (own.push(x), x);
  const solidMat = keep(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  const glowMat = keep(new THREE.MeshBasicMaterial({ vertexColors: true })); // lamps, fire, bulbs: always bright
  const solid = [], glow = [], tiled = [];
  const S = (g, paint, at) => solid.push(part(g, paint, at));
  const G = (g, paint, at) => glow.push(part(g, paint, at));
  // Big surfaces (walls, the kerb, the fireplace, the counter, table tops) wear the town's own atlas
  // tiles, like its houses (AGENTS.md): a box on one tile, cut along its length into pieces about a
  // town tile long, so the tile keeps the town's pixel size instead of stretching.
  const B = (w, h, d, tile, { x = 0, y = 0, z = 0 } = {}) => {
    const alongX = w >= d;
    const len = alongX ? w : d;
    const n = Math.max(1, Math.round(len / T));
    for (let i = 0; i < n; i++) {
      const off = -len / 2 + (len / n) * (i + 0.5);
      tiled.push(onTile(box(alongX ? len / n : w, h, alongX ? d : len / n), tile).translate(x + (alongX ? off : 0), y, z + (alongX ? 0 : off)));
    }
  };
  const { minX, maxX, minZ, maxZ } = BOUNDS;
  const W = maxX - minX, D = maxZ - minZ;
  const inner = { minX: minX + WALL_T, maxX: maxX - WALL_T, minZ: minZ + WALL_T };

  // ---- floor: the town's own plank tiles ----
  const tiles = [];
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++)
      tiles.push(onTile(new THREE.PlaneGeometry(T, T).rotateX(-Math.PI / 2), r % 2 ? ATLAS.planks : ATLAS.plankLight).translate(minX + (c + 0.5) * T, 0, minZ + (r + 0.5) * T));
  const floor = new THREE.Mesh(mergeGeometries(tiles), keep(new THREE.MeshLambertMaterial({ map: atlas })));
  tiles.forEach((t) => t.dispose());
  floor.name = "Ground";
  group.add(floor);

  // ---- walls: the houses' own wall tile (its darker band is the skirting), a dark wood trim on top;
  // the front wall cut down to a stone kerb, the stone under the houses ----
  B(W, WALL_H, WALL_T, ATLAS.houseWall, { y: WALL_H / 2, z: minZ + WALL_T / 2 });
  for (const sx of [-1, 1]) B(WALL_T, WALL_H, D, ATLAS.houseWall, { x: sx * (W / 2 - WALL_T / 2), y: WALL_H / 2 });
  B(W + 0.1, 0.22, WALL_T + 0.1, ATLAS.bark, { y: WALL_H, z: minZ + WALL_T / 2 });
  for (const sx of [-1, 1]) B(WALL_T + 0.1, 0.22, D, ATLAS.bark, { x: sx * (W / 2 - WALL_T / 2), y: WALL_H });
  const doorL = DOOR.x - DOOR.w / 2, doorR = DOOR.x + DOOR.w / 2;
  for (const [a, b] of [[minX, doorL], [doorR, maxX]]) {
    B(b - a, KERB_H, WALL_T, ATLAS.foundation, { x: (a + b) / 2, y: KERB_H / 2, z: maxZ - WALL_T / 2 });
    B(b - a, 0.12, WALL_T + 0.08, ATLAS.bark, { x: (a + b) / 2, y: KERB_H, z: maxZ - WALL_T / 2 });
  }
  // the door: a frame standing on the cut wall, and a mat inside it
  for (const p of layout.doorPosts) B(0.3, 4.2, 0.4, ATLAS.bark, { x: p.x, y: 2.1, z: p.z });
  B(DOOR.w + 0.6, 0.35, 0.45, ATLAS.bark, { x: DOOR.x, y: 4.35, z: maxZ - WALL_T / 2 });
  S(box(2.4, 0.04, 1.4), "#6b4a2a", { x: DOOR.x, y: 0.02, z: maxZ - 1.2 });

  // ---- windows on the back wall: the sky outside, and its rain or snow on the glass ----
  const WIN_Y = 3.1, WIN_H = 2.4;
  const panes = [];
  for (const w of layout.windows) {
    for (const y of [WIN_Y - WIN_H / 2 - 0.1, WIN_Y + WIN_H / 2 + 0.1]) B(w.w + 0.4, 0.2, 0.25, ATLAS.bark, { x: w.x, y, z: inner.minZ + 0.12 });
    for (const sx of [-1, 1]) B(0.2, WIN_H + 0.4, 0.25, ATLAS.bark, { x: w.x + sx * (w.w / 2 + 0.1), y: WIN_Y, z: inner.minZ + 0.12 });
    S(box(0.1, WIN_H, 0.12), C.trim, { x: w.x, y: WIN_Y, z: inner.minZ + 0.1 });
    S(box(w.w, 0.1, 0.12), C.trim, { x: w.x, y: WIN_Y, z: inner.minZ + 0.1 });
    panes.push(new THREE.PlaneGeometry(w.w, WIN_H).translate(w.x, WIN_Y, inner.minZ + 0.02));
  }
  const paneGeo = keep(mergeGeometries(panes));
  panes.forEach((p) => p.dispose());
  const skyMat = keep(new THREE.MeshBasicMaterial({ color: "#070a18" }));
  const sky = new THREE.Mesh(paneGeo, skyMat);
  const rainTex = keep(weatherTexture("rain")), snowTex = keep(weatherTexture("snow"));
  rainTex.repeat.set(2, 2);
  snowTex.repeat.set(2, 2);
  const weatherMat = keep(new THREE.MeshBasicMaterial({ map: rainTex, transparent: true, opacity: 0, depthWrite: false }));
  const weather = new THREE.Mesh(paneGeo, weatherMat);
  weather.position.z = 0.01;
  weather.visible = false;
  group.add(sky, weather);

  // ---- the "hoje estou..." chalkboard: a line of chalk per line on it (setChalk) ----
  const cb = layout.chalkboard;
  S(box(cb.w + 0.4, 2.6, 0.2), C.woodDark, { x: cb.x, y: 2.9, z: cb.z + 0.1 });
  S(box(cb.w, 2.2, 0.06), C.board, { x: cb.x, y: 2.9, z: cb.z + 0.23 });
  S(box(2.2, 0.12, 0.02), C.chalk, { x: cb.x - 0.8, y: 3.75, z: cb.z + 0.27 }); // its title
  const CHALK_LINES = 7;
  const chalk = new THREE.InstancedMesh(keep(box(1, 0.07, 0.02)), keep(new THREE.MeshLambertMaterial({ color: C.chalk })), CHALK_LINES);
  const chalkRnd = random(20261130);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < CHALK_LINES; i++) {
    const len = 1.6 + chalkRnd() * 2;
    chalk.setMatrixAt(i, m4.makeScale(len, 1, 1).setPosition(cb.x - cb.w / 2 + 0.3 + len / 2, 3.45 - i * 0.24, cb.z + 0.27));
  }
  chalk.count = 0;
  group.add(chalk);

  // ---- tables of four, each with a lamp, a cup and its question card ----
  for (const t of layout.tables) {
    B(t.w, 0.2, t.d, ATLAS.plankLight, { x: t.x, y: 2.3, z: t.z }); // the top: the Lago's picnic tables' planks
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) S(box(0.18, 2.2, 0.18), C.woodDark, { x: t.x + sx * (t.w / 2 - 0.25), y: 1.1, z: t.z + sz * (t.d / 2 - 0.25) });
    for (const side of [-1, 1])
      for (const sx of [-1.1, 1.1]) {
        const x = t.x + sx, z = t.z + side * TABLE_SEAT;
        S(box(0.9, 0.14, 0.8), C.wood, { x, y: 1.5, z });
        // a low back on the near chairs, so it doesn't hide whoever sits there from the camera
        const back = side < 0 ? 1.1 : 0.6;
        S(box(0.9, back, 0.12), C.woodDark, { x, y: 1.55 + back / 2, z: z + side * 0.4 });
        for (const lx of [-0.35, 0.35]) for (const lz of [-0.32, 0.32]) S(box(0.1, 1.45, 0.1), C.woodDark, { x: x + lx, y: 0.72, z: z + lz });
      }
    S(cyl(0.12, 0.16, 0.5), C.metalDark, { x: t.x + 1.1, y: 2.65, z: t.z - 0.3 });
    G(cyl(0.22, 0.38, 0.4), GLOW.warm, { x: t.x + 1.1, y: 3.05, z: t.z - 0.3 });
    S(box(0.6, 0.35, 0.05), C.white, { x: t.x - 0.7, y: 2.58, z: t.z, rx: -0.3 });
    S(cyl(0.16, 0.13, 0.3), C.white, { x: t.x + 0.2, y: 2.55, z: t.z + 0.4 });
  }

  // ---- the sofa by the fireplace, on a rug, with a floor lamp ----
  const so = layout.sofa;
  S(box(5.2, 0.03, 6.4), C.rugA, { x: -14.6, y: 0.015, z: so.z });
  S(box(4.4, 0.03, 5.6), C.rugB, { x: -14.6, y: 0.03, z: so.z });
  S(box(3.0, 0.03, 4.0), C.rugA, { x: -14.6, y: 0.045, z: so.z });
  S(box(so.w, 1.0, so.d), C.cushionDark, { x: so.x, y: 0.7, z: so.z });
  S(box(so.w - 0.4, 0.3, so.d - 0.6), C.cushion, { x: so.x - 0.2, y: 1.35, z: so.z });
  S(box(0.5, 1.4, so.d), C.cushionDark, { x: so.x + so.w / 2 - 0.25, y: 1.9, z: so.z });
  for (const sz of [-1, 1]) S(box(so.w, 0.6, 0.4), C.cushionDark, { x: so.x, y: 1.5, z: so.z + sz * (so.d / 2 - 0.2) });
  const fl = layout.floorLamp;
  S(cyl(0.4, 0.4, 0.1), C.metalDark, { x: fl.x, y: 0.05, z: fl.z });
  S(cyl(0.07, 0.07, 4), C.metalDark, { x: fl.x, y: 2, z: fl.z });
  G(cyl(0.35, 0.6, 0.7), GLOW.warm, { x: fl.x, y: 4.2, z: fl.z });

  // ---- the fireplace: brick, a mantel with candles, logs and a fire that flickers (its light too) ----
  const fp = layout.fireplace;
  const front = fp.x + fp.w / 2;
  B(fp.w, fp.h, fp.d, ATLAS.foundation, { x: fp.x, y: fp.h / 2, z: fp.z }); // the houses' stone
  B(fp.w - 0.4, WALL_H - fp.h, fp.d - 1.4, ATLAS.foundation, { x: fp.x - 0.2, y: fp.h + (WALL_H - fp.h) / 2, z: fp.z });
  S(box(0.08, 1.5, 2.2), C.soot, { x: front + 0.03, y: 0.95, z: fp.z });
  B(0.9, 0.22, fp.d + 0.6, ATLAS.bark, { x: front + 0.1, y: 2.55, z: fp.z }); // the mantel
  for (const dz of [-1.5, 1.5]) {
    S(cyl(0.12, 0.12, 0.4), C.white, { x: front + 0.2, y: 2.86, z: fp.z + dz });
    G(box(0.08, 0.16, 0.08), GLOW.fireCore, { x: front + 0.2, y: 3.15, z: fp.z + dz });
  }
  // the fire burns on a stone hearth in front of the fireplace (inside its stone it would not be seen)
  const he = layout.hearth;
  B(he.w, 0.15, he.d, ATLAS.foundation, { x: he.x, y: 0.075, z: he.z });
  for (const dz of [-0.35, 0.35]) S(box(0.3, 0.25, 1.5), C.woodDark, { x: he.x, y: 0.28, z: fp.z + dz * 0.6, ry: dz });
  const fire = merged(
    [[-0.4, 0.6, GLOW.fire], [0.3, 0.75, GLOW.fire], [0, 0.95, GLOW.fireCore], [0.55, 0.45, GLOW.fireCore]].map(([dz, h, col]) => part(box(0.32, h, 0.32), col, { y: h / 2, z: dz })),
    glowMat,
  );
  fire.position.set(he.x, 0.3, fp.z);
  group.add(fire);

  // ---- the counter: espresso machine, cups that steam, a cake and a record player that turns ----
  const co = layout.counter, ce = layout.counterEnd, top = co.h;
  B(co.w, top - 0.15, co.d, ATLAS.planks, { x: co.x, y: (top - 0.15) / 2, z: co.z });
  B(co.w + 0.2, 0.15, co.d + 0.25, ATLAS.plankLight, { x: co.x, y: top - 0.075, z: co.z });
  B(ce.w, ce.h, ce.d, ATLAS.planks, { x: ce.x, y: ce.h / 2, z: ce.z });
  const mx = co.x - co.w / 2 + 1.6;
  S(box(1.4, 1.1, 0.9), C.metal, { x: mx, y: top + 0.55, z: co.z - 0.2 });
  S(box(1.4, 0.15, 0.9), C.red, { x: mx, y: top + 1.15, z: co.z - 0.2 });
  for (const dx of [-0.35, 0.35]) S(cyl(0.1, 0.1, 0.25), C.metalDark, { x: mx + dx, y: top + 0.35, z: co.z + 0.3 });
  const cups = [0, 1, 2].map((i) => ({ x: mx + 1.4 + i * 0.45, z: co.z + 0.35 }));
  for (const c of cups) S(cyl(0.16, 0.13, 0.3), C.white, { x: c.x, y: top + 0.15, z: c.z });
  S(cyl(0.55, 0.55, 0.06, 10), C.white, { x: co.x + 1, y: top + 0.03, z: co.z });
  S(cyl(0.38, 0.38, 0.32, 10), C.cake, { x: co.x + 1, y: top + 0.22, z: co.z });
  const vx = co.x + co.w / 2 - 1.8;
  S(box(1.3, 0.35, 1.1), C.woodDark, { x: vx, y: top + 0.17, z: co.z });
  S(box(0.08, 0.08, 0.8), C.metal, { x: vx + 0.5, y: top + 0.45, z: co.z + 0.05, ry: -0.4 });
  const record = merged([part(cyl(0.48, 0.48, 0.04, 16), "#141414"), part(cyl(0.16, 0.16, 0.05, 12), C.red, { y: 0.01 }), part(box(0.05, 0.06, 0.12), C.white, { y: 0.02, z: 0.08 })], solidMat);
  record.position.set(vx - 0.1, top + 0.38, co.z);
  group.add(record);
  for (const st of layout.stools) {
    S(cyl(0.35, 0.35, 0.06), C.metalDark, { x: st.x, y: 0.03, z: st.z });
    S(cyl(0.07, 0.07, 1.4), C.metalDark, { x: st.x, y: 0.75, z: st.z });
    S(cyl(0.42, 0.42, 0.14, 10), C.red, { x: st.x, y: 1.5, z: st.z });
  }
  // the shelves on the wall behind it, with jars and mugs
  const shelfRnd = random(7);
  for (const y of [3.0, 3.9]) {
    S(box(co.w - 1, 0.12, 0.6), C.woodDark, { x: co.x + 0.5, y, z: inner.minZ + 0.3 });
    for (let x = co.x - co.w / 2 + 1.2; x < co.x + co.w / 2 - 0.4; x += 0.7)
      S(cyl(0.16, 0.16, 0.35 + shelfRnd() * 0.25), C.jars[Math.floor(shelfRnd() * C.jars.length)], { x, y: y + 0.25, z: inner.minZ + 0.3 });
  }

  // ---- books against the east wall ----
  const sh = layout.shelf;
  B(sh.w, sh.h, sh.d, ATLAS.bark, { x: sh.x, y: sh.h / 2, z: sh.z });
  const bookRnd = random(3);
  for (let i = 0; i < 4; i++) {
    const y = 0.3 + i * 1.05;
    S(box(sh.w + 0.1, 0.1, sh.d), C.wood, { x: sh.x - 0.05, y, z: sh.z });
    for (let z = sh.z - sh.d / 2 + 0.25; z < sh.z + sh.d / 2 - 0.25; ) {
      const bw = 0.18 + bookRnd() * 0.16, bh = 0.6 + bookRnd() * 0.3;
      S(box(0.5, bh, bw), C.books[Math.floor(bookRnd() * C.books.length)], { x: sh.x - sh.w / 2 - 0.1, y: y + 0.05 + bh / 2, z: z + bw / 2 });
      z += bw + 0.02;
    }
  }

  // ---- plants ----
  for (const p of layout.plants) {
    S(cyl(0.5, 0.38, 0.8), C.pot, { x: p.x, y: 0.4, z: p.z });
    S(new THREE.IcosahedronGeometry(0.9, 0), C.leaf, { x: p.x, y: 1.5, z: p.z });
    S(new THREE.IcosahedronGeometry(0.6, 0), C.leafDark, { x: p.x + 0.3, y: 2.1, z: p.z - 0.2 });
  }

  // ---- cozy details: pictures, hanging plants, the menu, things on the tables, cushions, curtains ----
  // little pictures in frames (three bands each: a sunset, a hill at night, the sea); n: the way it faces
  const picture = ({ x, y, z, nx = 0, nz = 0 }, colors, w = 1.4, h = 1) => {
    const flat = nz ? (a, b) => box(a, b, 0.06) : (a, b) => box(0.06, b, a);
    S(flat(w + 0.24, h + 0.24), C.trim, { x, y, z });
    colors.forEach((col, i) => S(flat(w, h / 3), col, { x: x + nx * 0.04, y: y + h / 3 - (i * h) / 3, z: z + nz * 0.04 }));
  };
  const SUNSET = ["#f2a37a", "#e0784f", "#3f5a6b"], HILL = ["#1f2a4a", "#3b4f7a", "#2f5a3a"], SEA = ["#bfe0ff", "#6aa8d8", "#e8d3a0"];
  picture({ x: 0.2, y: 3.4, z: inner.minZ + 0.03, nz: 1 }, SUNSET, 1.1, 0.9);
  picture({ x: inner.minX + 0.03, y: 3.2, z: 3.5, nx: 1 }, HILL);
  picture({ x: inner.minX + 0.03, y: 3.2, z: 7.5, nx: 1 }, SEA);
  picture({ x: inner.maxX - 0.03, y: 3.2, z: 9, nx: -1 }, SUNSET);
  // plants hanging from the top of the back wall, their leaves trailing down
  for (const hx of [-13.4, 6.8]) {
    const hz = inner.minZ + 0.6;
    S(box(0.04, 0.8, 0.04), C.trim, { x: hx, y: WALL_H - 0.4, z: hz });
    S(cyl(0.35, 0.25, 0.45), C.pot, { x: hx, y: WALL_H - 1.0, z: hz });
    for (let i = 0; i < 6; i++) S(box(0.22, 0.22, 0.22), i % 2 ? C.leaf : C.leafDark, { x: hx + ((i % 3) - 1) * 0.28, y: WALL_H - 1.3 - i * 0.28, z: hz + 0.05 });
  }
  // the menu, in chalk, on the wall behind the counter
  const menuX = inner.maxX - 0.04, menuZ = layout.counter.z - 3.4;
  S(box(0.08, 1.9, 2.8), C.trim, { x: menuX, y: 3.6, z: menuZ });
  S(box(0.06, 1.6, 2.5), C.board, { x: menuX - 0.04, y: 3.6, z: menuZ });
  [[1.6, 4.1], [1.2, 3.75], [1.5, 3.5], [1.0, 3.25], [1.3, 3.0]].forEach(([len, y], i) =>
    S(box(0.02, i ? 0.07 : 0.1, len), C.chalk, { x: menuX - 0.08, y, z: menuZ - 0.9 + len / 2 }),
  );
  // on the tables: open laptops with their screens lit, and stacks of books
  layout.tables.forEach((t, i) => {
    if (i !== 1) {
      S(box(0.8, 0.05, 0.55), "#2b2e38", { x: t.x + 0.1, y: 2.43, z: t.z - 0.2 });
      S(box(0.8, 0.5, 0.05), "#2b2e38", { x: t.x + 0.1, y: 2.68, z: t.z - 0.47, rx: -0.2 });
      G(box(0.7, 0.4, 0.02), "#9fd0ff", { x: t.x + 0.1, y: 2.68, z: t.z - 0.44, rx: -0.2 });
    }
    if (i !== 0) {
      S(box(0.6, 0.12, 0.45), C.books[i], { x: t.x - 1.0, y: 2.46, z: t.z + 0.55 });
      S(box(0.55, 0.1, 0.42), C.books[i + 2], { x: t.x - 1.0, y: 2.57, z: t.z + 0.55, ry: 0.2 });
    }
  });
  // cushions on the sofa, against its back
  S(box(0.35, 0.6, 0.9), "#c9952f", { x: so.x + 0.35, y: 1.75, z: so.z - 1.2, rx: 0.2 });
  S(box(0.35, 0.6, 0.9), "#b5533a", { x: so.x + 0.35, y: 1.75, z: so.z + 1.2, rx: -0.2 });
  // curtains on both sides of each window, on a rod
  for (const w of layout.windows) {
    S(box(w.w + 1.6, 0.08, 0.08), C.trim, { x: w.x, y: WIN_Y + WIN_H / 2 + 0.45, z: inner.minZ + 0.3 });
    for (const sx of [-1, 1]) S(box(0.55, WIN_H + 0.8, 0.1), "#a8453a", { x: w.x + sx * (w.w / 2 + 0.5), y: WIN_Y - 0.05, z: inner.minZ + 0.28 });
  }
  // a clock over the chalkboard, on your own time (its hands are set in update)
  const clockY = 4.68, clockZ = inner.minZ + 0.05;
  S(cyl(0.44, 0.44, 0.08, 16), C.trim, { x: cb.x, y: clockY, z: clockZ, rx: Math.PI / 2 });
  S(cyl(0.37, 0.37, 0.09, 16), C.white, { x: cb.x, y: clockY, z: clockZ + 0.01, rx: Math.PI / 2 });
  const hand = (len, w) => {
    const m = new THREE.Mesh(part(box(w, len, 0.02).translate(0, len / 2, 0), C.trim), solidMat);
    m.position.set(cb.x, clockY, clockZ + 0.07);
    group.add(m);
    return m;
  };
  const hourHand = hand(0.2, 0.07), minuteHand = hand(0.31, 0.05);

  // ---- warm string lights along the top of the walls, all year ----
  const sag = (i) => WALL_H - 0.4 - 0.18 * Math.abs(Math.sin(i * 1.3));
  for (let x = inner.minX + 0.6, i = 0; x < inner.maxX; x += 1.2, i++) G(box(0.14, 0.18, 0.14), GLOW.bulb, { x, y: sag(i), z: inner.minZ + 0.12 });
  for (const sx of [-1, 1])
    for (let z = inner.minZ + 0.6, i = 0; z < maxZ - 0.6; z += 1.2, i++) G(box(0.14, 0.18, 0.14), GLOW.bulb, { x: sx * (inner.maxX - 0.12), y: sag(i), z });

  group.add(merged(solid, solidMat), merged(glow, glowMat), merged(tiled, keep(new THREE.MeshLambertMaterial({ map: atlas, alphaTest: 0.5 }))));

  // ---- Christmas, by the game's switch: a tree, a garland over the counter, stockings, a wreath ----
  const xmas = new THREE.Group();
  const xs = [], xg = [], xa = [], xb = []; // solid, steady glow, and two sets of bulbs that blink in turn
  const XS = (g, paint, at) => xs.push(part(g, paint, at));
  const tr = layout.tree;
  XS(cyl(0.3, 0.35, 0.8), C.woodDark, { x: tr.x, y: 0.4, z: tr.z });
  XS(cyl(1.0, 1.0, 0.3, 10), C.red, { x: tr.x, y: 0.15, z: tr.z });
  const tiers = [[1.8, 1.9, 1.6], [1.4, 1.6, 2.7], [1.0, 1.3, 3.6], [0.6, 1.0, 4.3]];
  tiers.forEach(([r, h, y], i) => XS(new THREE.ConeGeometry(r, h, 8), i % 2 ? C.pine : C.pineDark, { x: tr.x, y, z: tr.z }));
  for (const rz of [0, Math.PI / 4]) xg.push(part(box(0.4, 0.4, 0.12), GLOW.gold, { x: tr.x, y: 4.95, z: tr.z, rz }));
  const colors = [GLOW.red, GLOW.gold, GLOW.green, GLOW.blue];
  let k = 0;
  for (const [r, h, y] of tiers) {
    const n = Math.round(r * 5);
    for (let i = 0; i < n; i++, k++) {
      const a = (i / n) * Math.PI * 2 + y;
      (k % 2 ? xb : xa).push(part(box(0.16, 0.16, 0.16), colors[k % 4], { x: tr.x + Math.sin(a) * r * 0.75, y: y - h * 0.25, z: tr.z + Math.cos(a) * r * 0.75 }));
    }
  }
  for (const [dx, dz, col] of [[1.2, 0.5, C.red], [-1.1, 0.8, GLOW.gold], [0.3, -1.3, C.pine]]) {
    XS(box(0.6, 0.5, 0.6), col, { x: tr.x + dx, y: 0.25, z: tr.z + dz });
    XS(box(0.62, 0.52, 0.12), C.white, { x: tr.x + dx, y: 0.25, z: tr.z + dz });
  }
  XS(box(co.w, 0.22, 0.22), C.pine, { x: co.x, y: top - 0.35, z: co.z + co.d / 2 + 0.14 });
  for (let x = co.x - co.w / 2 + 0.4, i = 0; x < co.x + co.w / 2; x += 0.8, i++)
    (i % 2 ? xb : xa).push(part(box(0.14, 0.14, 0.14), i % 2 ? GLOW.red : GLOW.green, { x, y: top - 0.5, z: co.z + co.d / 2 + 0.28 }));
  for (const dz of [-1.2, 0, 1.2]) {
    XS(box(0.12, 0.55, 0.35), C.red, { x: front + 0.5, y: 2.1, z: fp.z + dz });
    XS(box(0.14, 0.15, 0.4), C.white, { x: front + 0.5, y: 2.4, z: fp.z + dz });
  }
  XS(new THREE.TorusGeometry(0.42, 0.13, 6, 12), C.pine, { x: DOOR.x, y: 4.35, z: maxZ - WALL_T / 2 + 0.3 });
  XS(box(0.32, 0.2, 0.1), C.red, { x: DOOR.x, y: 3.98, z: maxZ - WALL_T / 2 + 0.38 });
  const blinkA = merged(xa, glowMat), blinkB = merged(xb, glowMat);
  xmas.add(merged(xs, solidMat), merged(xg, glowMat), blinkA, blinkB);
  xmas.visible = false;
  group.add(xmas);
  onChristmas?.((on) => (xmas.visible = on));

  // ---- light: warm, the same day and night; no shadows (cheap, and the room doesn't need them) ----
  const light = (color, intensity, distance, x, y, z) => {
    const l = new THREE.PointLight(color, intensity, distance, 1.6);
    l.position.set(x, y, z);
    group.add(l);
    return l;
  };
  light("#ffc98a", 110, 34, -1.5, 7, 4);
  light("#ffd29a", 60, 18, co.x, 6.5, co.z + 1);
  const FIRE = 45;
  const fireLight = light("#ff9a4a", FIRE, 14, front + 0.8, 1.5, fp.z);

  // ---- steam over the cups on the counter ----
  const steam = cups.map((c) => {
    const s = new THREE.Sprite(keep(new THREE.SpriteMaterial({ color: "#ffffff", transparent: true, opacity: 0, depthWrite: false })));
    s.scale.set(0.16, 0.16, 1);
    s.userData = { x: c.x, z: c.z };
    group.add(s);
    return s;
  });

  // ---- dust glinting in the warm light (with the ambient animations only) ----
  const MOTES = 40;
  const motePos = new Float32Array(MOTES * 3);
  const moteRnd = random(42);
  const moteBase = Array.from({ length: MOTES }, () => [-16 + moteRnd() * 32, 1 + moteRnd() * 4, -12 + moteRnd() * 22, moteRnd() * 6.28]);
  const moteGeo = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(motePos, 3));
  const motes = new THREE.Points(moteGeo, keep(new THREE.PointsMaterial({ color: "#ffd9a0", size: 0.09, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending })));
  motes.frustumCulled = false;
  group.add(motes);

  // ---- the barista behind the counter, and the café's cat (what they do: src/cafe-life.js) ----
  const barista = createBarista();
  const cat = createCat("orange");
  cat.mesh.castShadow = false;
  group.add(barista.mesh, cat.mesh);

  const seatBoxes = [
    ...layout.tables.map((t) => new THREE.Box3(V(t.x - t.w / 2, 0, t.z - t.d / 2), V(t.x + t.w / 2, 2.4, t.z + t.d / 2))),
    new THREE.Box3(V(so.x - so.w / 2, 0, so.z - so.d / 2), V(so.x + so.w / 2, 2.6, so.z + so.d / 2)),
    new THREE.Box3(V(co.x - co.w / 2, 0, co.z - co.d / 2), V(co.x + co.w / 2, top, co.z + co.d / 2)),
  ];

  return {
    group,
    walk: [floor], // what the trainers stand on
    box: new THREE.Box3(V(minX, 0, minZ), V(maxX, WALL_H, maxZ)),
    blocked: createBlocker(layout, { tree: () => xmas.visible }), // no invisible tree without Christmas
    seats: layout.seats.map((s) => ({ ...s, y: 0 })), // { x, y, z, face }: two seats each, as main.js's benches
    seatBoxes, // they hide whoever stands behind them (main.js, updateOcclusion)
    indoor: true, // main.js: no sun, sky or weather in here
    tables: layout.tables,
    chalkboard: { x: cb.x, z: cb.z },
    barista: barista.mesh, // main.js: its depth, its lines and "E: pedir um café"
    cat: cat.mesh, // main.js: its depth and "E: fazer carinho"
    /** @param {number} n lines on today's board: that many lines of chalk (up to 7) */
    setChalk(n) {
      chalk.count = Math.max(0, Math.min(CHALK_LINES, n | 0));
    },
    /**
     * @param {{ t: number, now: number, tilt?: number, sky: THREE.Color, rain?: number, snow?: boolean, animate?: boolean }} o
     *   t: seconds (for the animations); now: the room's clock in ms (for the barista and the cat); tilt: how far the
     *   billboards lean toward the camera; sky: the colour outside
     * @returns {{ brewing: boolean }} the barista is at the espresso machine (src/cafe-sound.js hisses)
     */
    update({ t, now, tilt = 0, sky: outside, rain = 0, snow = false, animate = true }) {
      const b = baristaAt(now);
      barista.mesh.position.set(b.x, 0, b.z);
      barista.mesh.rotation.set(tilt, 0, 0);
      barista.set(b.pose, b.dir, now);
      const c = catAt(now);
      cat.mesh.position.set(c.x, 0, c.z);
      cat.mesh.rotation.set(tilt, 0, 0);
      cat.setPose(c.pose);
      cat.setDir(c.dir);
      cat.update(now);
      const d = new Date();
      minuteHand.rotation.z = -((d.getMinutes() + d.getSeconds() / 60) / 60) * Math.PI * 2;
      hourHand.rotation.z = -(((d.getHours() % 12) + d.getMinutes() / 60) / 12) * Math.PI * 2;
      motes.visible = animate;
      if (animate) {
        moteBase.forEach(([x, y, z, p], i) => motePos.set([x + Math.sin(t * 0.13 + p) * 0.6, y + Math.sin(t * 0.21 + p * 2) * 0.35, z + Math.cos(t * 0.11 + p) * 0.6], i * 3));
        moteGeo.attributes.position.needsUpdate = true;
      }
      skyMat.color.copy(outside);
      const raining = rain > 0.05;
      weatherMat.map = raining ? rainTex : snowTex;
      weatherMat.opacity = raining ? 0.7 * rain : snow ? 0.8 : 0;
      weather.visible = weatherMat.opacity > 0.01;
      if (weather.visible && animate) weatherMat.map.offset.y = t * (raining ? 1.6 : 0.15);
      fireLight.intensity = FIRE * (animate ? 0.85 + 0.15 * Math.sin(t * 9) * Math.sin(t * 5.3) : 1);
      fire.scale.y = animate ? 1 + 0.15 * Math.sin(t * 11) : 1;
      if (animate) record.rotation.y = t * 3.5;
      steam.forEach((s, i) => {
        const k = (t * 0.45 + i / 3) % 1;
        s.position.set(s.userData.x + Math.sin(t * 2 + i) * 0.05, top + 0.4 + k * 0.9, s.userData.z);
        s.material.opacity = animate ? 0.55 * (1 - k) : 0;
      });
      const phase = Math.floor(t * 1.5) % 2 === 0;
      if (blinkA) blinkA.visible = !animate || phase;
      if (blinkB) blinkB.visible = !animate || !phase;
      return { brewing: b.pose === "brew" };
    },
    dispose() {
      barista.dispose();
      cat.dispose();
      group.removeFromParent();
      group.traverse((o) => o.geometry?.dispose());
      own.forEach((x) => x.dispose?.());
    },
  };
}

// ---- The town side: a hanging sign over the café's door and warm light in the window beside it ----
const LETTERS = {
  C: ["111", "100", "100", "100", "111"],
  A: ["010", "101", "111", "101", "101"],
  F: ["111", "100", "110", "100", "100"],
  E: ["111", "100", "110", "100", "111"],
};
const CUP = ["01010", "00000", "11110", "11111", "11110", "01100"]; // steam, a cup and its handle
function signTexture() {
  const cv = Object.assign(document.createElement("canvas"), { width: 26, height: 10 });
  const c = cv.getContext("2d");
  c.fillStyle = C.trim;
  c.fillRect(0, 0, 26, 10);
  c.fillStyle = "#f4e3c1";
  const dot = (x, y) => c.fillRect(x, y, 1, 1);
  CUP.forEach((row, y) => [...row].forEach((v, x) => v === "1" && dot(2 + x, 2 + y)));
  [..."CAFE"].forEach((ch, i) => LETTERS[ch].forEach((row, y) => [...row].forEach((v, x) => v === "1" && dot(9 + i * 4 + x, 3 + y))));
  dot(22, 1); // the accent: CAFÉ
  const tex = new THREE.CanvasTexture(cv);
  tex.magFilter = tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * @param {{ x: number, y: number, z: number }} door CAFE_DOOR (src/scenes.js): the door's middle, the ground, the facade
 * @returns {{ group: THREE.Group, update: (night: number) => void }} night: 0 by day .. 1 at night
 */
export function createCafeSign(door) {
  const group = new THREE.Group();
  group.name = "CafeSign";
  const wood = merged(
    [
      ...[-1.1, 1.1].map((dx) => part(box(0.15, 0.15, 0.8), C.trim, { x: door.x + dx, y: door.y + 5.3, z: door.z + 0.4 })), // arms out of the wall
      part(box(2.5, 0.15, 0.15), C.trim, { x: door.x, y: door.y + 5.3, z: door.z + 0.8 }), // the bar the sign hangs from
      ...[-1, 1].map((dx) => part(box(0.05, 0.35, 0.05), C.metalDark, { x: door.x + dx, y: door.y + 5.05, z: door.z + 0.8 })),
      part(box(2.6, 1.1, 0.12), C.woodDark, { x: door.x, y: door.y + 4.35, z: door.z + 0.8 }), // just over the door's top
    ],
    new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
  );
  const map = signTexture();
  const face = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.92), new THREE.MeshLambertMaterial({ map, emissive: "#ffffff", emissiveMap: map, emissiveIntensity: 0.3 }));
  face.position.set(door.x, door.y + 4.35, door.z + 0.87);
  // the window beside the door (x 15..18 in the town, from +1.4 to +4.2), lit from inside
  const glow = new THREE.MeshBasicMaterial({ color: GLOW.warm, transparent: true, opacity: 0.2, depthWrite: false });
  const windowLight = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 2.7), glow);
  windowLight.position.set(door.x + 5, door.y + 2.8, door.z - 0.32);
  group.add(wood, face, windowLight);
  return {
    group,
    update(night) {
      glow.opacity = 0.12 + 0.4 * night;
    },
  };
}
