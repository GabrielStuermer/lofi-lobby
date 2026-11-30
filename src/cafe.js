// The Lofi Café: the room behind the door of the town's front-right house (src/scenes.js), built in code
// in the town's low-poly look: the floor from the town's own plank tiles, everything else painted with
// vertex colours and merged, so the whole room is a handful of draw calls. Warm lights that don't follow
// the time of day (only the windows do, with the sky and the weather outside), and Christmas decorations
// shown by the game's switch. Where everything goes: src/cafe-layout.js.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { part } from "./carousel.js";
import { onTile } from "./lake.js";
import { ATLAS, random } from "./lake-layout.js";
import { T, COLS, ROWS, BOUNDS, WALL_H, WALL_T, KERB_H, DOOR, TABLE_SEAT, cafeLayout, createBlocker } from "./cafe-layout.js";

const C = {
  plaster: "#e7d3b3", plasterShade: "#d9c19c", wainscot: "#7b4a2b", trim: "#5a321c",
  wood: "#a8703f", woodDark: "#7a4a28", woodLight: "#c99560",
  cushion: "#5f7d6a", cushionDark: "#4b6656", rugA: "#8e3b2f", rugB: "#d8b98a",
  brick: "#9c4a35", brickDark: "#6e2f22", soot: "#231512",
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
  const solid = [], glow = [];
  const S = (g, paint, at) => solid.push(part(g, paint, at));
  const G = (g, paint, at) => glow.push(part(g, paint, at));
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

  // ---- walls: plaster over a wooden wainscot and a trim on top; the front wall cut down to a kerb ----
  S(box(W, WALL_H, WALL_T), C.plaster, { y: WALL_H / 2, z: minZ + WALL_T / 2 });
  for (const sx of [-1, 1]) S(box(WALL_T, WALL_H, D), C.plasterShade, { x: sx * (W / 2 - WALL_T / 2), y: WALL_H / 2 });
  S(box(W, 1.4, 0.06), C.wainscot, { y: 0.7, z: inner.minZ + 0.03 });
  for (const sx of [-1, 1]) S(box(0.06, 1.4, D - WALL_T), C.wainscot, { x: sx * (W / 2 - WALL_T - 0.03), y: 0.7, z: WALL_T / 2 });
  S(box(W, 0.14, 0.12), C.trim, { y: 1.45, z: inner.minZ + 0.06 });
  S(box(W + 0.1, 0.22, WALL_T + 0.1), C.trim, { y: WALL_H, z: minZ + WALL_T / 2 });
  for (const sx of [-1, 1]) S(box(WALL_T + 0.1, 0.22, D), C.trim, { x: sx * (W / 2 - WALL_T / 2), y: WALL_H });
  const doorL = DOOR.x - DOOR.w / 2, doorR = DOOR.x + DOOR.w / 2;
  for (const [a, b] of [[minX, doorL], [doorR, maxX]]) {
    S(box(b - a, KERB_H, WALL_T), C.plasterShade, { x: (a + b) / 2, y: KERB_H / 2, z: maxZ - WALL_T / 2 });
    S(box(b - a, 0.12, WALL_T + 0.08), C.trim, { x: (a + b) / 2, y: KERB_H, z: maxZ - WALL_T / 2 });
  }
  // the door: a frame standing on the cut wall, and a mat inside it
  for (const p of layout.doorPosts) S(box(0.3, 4.2, 0.4), C.trim, { x: p.x, y: 2.1, z: p.z });
  S(box(DOOR.w + 0.6, 0.35, 0.45), C.trim, { x: DOOR.x, y: 4.35, z: maxZ - WALL_T / 2 });
  S(box(2.4, 0.04, 1.4), "#6b4a2a", { x: DOOR.x, y: 0.02, z: maxZ - 1.2 });

  // ---- windows on the back wall: the sky outside, and its rain or snow on the glass ----
  const WIN_Y = 3.1, WIN_H = 2.4;
  const panes = [];
  for (const w of layout.windows) {
    for (const y of [WIN_Y - WIN_H / 2 - 0.1, WIN_Y + WIN_H / 2 + 0.1]) S(box(w.w + 0.4, 0.2, 0.25), C.trim, { x: w.x, y, z: inner.minZ + 0.12 });
    for (const sx of [-1, 1]) S(box(0.2, WIN_H + 0.4, 0.25), C.trim, { x: w.x + sx * (w.w / 2 + 0.1), y: WIN_Y, z: inner.minZ + 0.12 });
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
    S(box(t.w, 0.2, t.d), C.woodLight, { x: t.x, y: 2.3, z: t.z });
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
  S(box(fp.w, fp.h, fp.d), C.brick, { x: fp.x, y: fp.h / 2, z: fp.z });
  S(box(fp.w - 0.4, WALL_H - fp.h, fp.d - 1.4), C.brick, { x: fp.x - 0.2, y: fp.h + (WALL_H - fp.h) / 2, z: fp.z });
  for (let row = 0; row < 5; row++)
    for (let i = 0; i < 3; i++) S(box(0.04, 0.22, 0.6), C.brickDark, { x: front + 0.02, y: 0.4 + row * 0.62, z: fp.z - 1.6 + i * 1.6 + (row % 2) * 0.8 - 0.4 });
  S(box(0.08, 1.5, 2.2), C.soot, { x: front + 0.03, y: 0.95, z: fp.z });
  S(box(0.9, 0.22, fp.d + 0.6), C.woodDark, { x: front + 0.1, y: 2.55, z: fp.z });
  for (const dz of [-1.5, 1.5]) {
    S(cyl(0.12, 0.12, 0.4), C.white, { x: front + 0.2, y: 2.86, z: fp.z + dz });
    G(box(0.08, 0.16, 0.08), GLOW.fireCore, { x: front + 0.2, y: 3.15, z: fp.z + dz });
  }
  for (const dz of [-0.35, 0.35]) S(box(0.3, 0.25, 1.5), C.woodDark, { x: front - 0.3, y: 0.32, z: fp.z + dz * 0.6, ry: dz });
  const fire = merged(
    [[-0.4, 0.6, GLOW.fire], [0.3, 0.75, GLOW.fire], [0, 0.95, GLOW.fireCore], [0.55, 0.45, GLOW.fireCore]].map(([dz, h, col]) => part(box(0.32, h, 0.32), col, { y: h / 2, z: dz })),
    glowMat,
  );
  fire.position.set(front - 0.35, 0.45, fp.z);
  group.add(fire);

  // ---- the counter: espresso machine, cups that steam, a cake and a record player that turns ----
  const co = layout.counter, ce = layout.counterEnd, top = co.h;
  S(box(co.w, top - 0.15, co.d), C.wood, { x: co.x, y: (top - 0.15) / 2, z: co.z });
  S(box(co.w, 0.25, 0.06), C.woodDark, { x: co.x, y: 0.45, z: co.z + co.d / 2 + 0.03 });
  S(box(co.w + 0.2, 0.15, co.d + 0.25), C.woodLight, { x: co.x, y: top - 0.075, z: co.z });
  S(box(ce.w, ce.h, ce.d), C.wood, { x: ce.x, y: ce.h / 2, z: ce.z });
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
  S(box(sh.w, sh.h, sh.d), C.woodDark, { x: sh.x, y: sh.h / 2, z: sh.z });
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

  // ---- warm string lights along the top of the walls, all year ----
  const sag = (i) => WALL_H - 0.4 - 0.18 * Math.abs(Math.sin(i * 1.3));
  for (let x = inner.minX + 0.6, i = 0; x < inner.maxX; x += 1.2, i++) G(box(0.14, 0.18, 0.14), GLOW.bulb, { x, y: sag(i), z: inner.minZ + 0.12 });
  for (const sx of [-1, 1])
    for (let z = inner.minZ + 0.6, i = 0; z < maxZ - 0.6; z += 1.2, i++) G(box(0.14, 0.18, 0.14), GLOW.bulb, { x: sx * (inner.maxX - 0.12), y: sag(i), z });

  group.add(merged(solid, solidMat), merged(glow, glowMat));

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

  const seatBoxes = [
    ...layout.tables.map((t) => new THREE.Box3(V(t.x - t.w / 2, 0, t.z - t.d / 2), V(t.x + t.w / 2, 2.4, t.z + t.d / 2))),
    new THREE.Box3(V(so.x - so.w / 2, 0, so.z - so.d / 2), V(so.x + so.w / 2, 2.6, so.z + so.d / 2)),
    new THREE.Box3(V(co.x - co.w / 2, 0, co.z - co.d / 2), V(co.x + co.w / 2, top, co.z + co.d / 2)),
  ];

  return {
    group,
    walk: [floor], // what the trainers stand on
    box: new THREE.Box3(V(minX, 0, minZ), V(maxX, WALL_H, maxZ)),
    blocked: createBlocker(layout),
    seats: layout.seats.map((s) => ({ ...s, y: 0 })), // { x, y, z, face }: two seats each, as main.js's benches
    seatBoxes, // they hide whoever stands behind them (main.js, updateOcclusion)
    indoor: true, // main.js: no sun, sky or weather in here
    tables: layout.tables,
    chalkboard: { x: cb.x, z: cb.z },
    /** @param {number} n lines on today's board: that many lines of chalk (up to 7) */
    setChalk(n) {
      chalk.count = Math.max(0, Math.min(CHALK_LINES, n | 0));
    },
    /** @param {{ t: number, sky: THREE.Color, rain?: number, snow?: boolean, animate?: boolean }} o t in seconds; sky: the colour outside */
    update({ t, sky: outside, rain = 0, snow = false, animate = true }) {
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
    },
    dispose() {
      group.removeFromParent();
      group.traverse((o) => o.geometry?.dispose());
      own.forEach((x) => x.dispose?.());
    },
  };
}
