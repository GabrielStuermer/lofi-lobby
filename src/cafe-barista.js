// The café's barista: a pixel-art billboard drawn in code at the trainers' size (16x16 logical pixels, 2x,
// on a 5-unit plane): a green beanie, a cream shirt and a dark green apron. What it does comes from the
// room's clock (src/cafe-life.js); this file only draws it.
import * as THREE from "three";

const W = 16, H = 16, P = 2;
const FRAMES = ["down0", "down1", "left0", "left1", "right0", "right1", "brew0", "brew1", "wipe0", "wipe1", "up0"];
const C = {
  skin: "#e9b48c", shade: "#c98e66", hair: "#3b2a20", beanie: "#3f6b4a", fold: "#2f5238",
  shirt: "#efe3c8", apron: "#2f5a44", pants: "#2c2f3e", shoes: "#1b1b24", eye: "#1b1b24", cloth: "#f4f4f4", outline: "#1b1b24",
};

// one frame as a grid of colours (null = transparent), outlined like the capybara
function frame(name) {
  const g = Array.from({ length: H }, () => Array(W).fill(null));
  const r = (x, y, w, h, c) => {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (i >= 0 && i < W && j >= 0 && j < H) g[j][i] = c;
  };
  const view = name.slice(0, -1),
    f = +name.at(-1);
  if (view === "right") {
    // side view, facing right (left is this, mirrored)
    r(5, 0, 6, 2, C.beanie), r(5, 2, 6, 1, C.fold);
    r(6, 3, 5, 4, C.skin), r(5, 3, 2, 3, C.hair), r(11, 5, 1, 1, C.skin), r(9, 4, 1, 1, C.eye);
    r(6, 7, 4, 5, C.shirt), r(9, 8, 1, 5, C.apron), r(6, 11, 4, 2, C.apron);
    // an arm swinging with the step
    r(f ? 8 : 6, 8, 2, 2, C.shirt), r(f ? 9 : 6, 10, 1, 1, C.skin);
    if (f) r(5, 12, 2, 3, C.pants), r(9, 12, 2, 3, C.pants), r(5, 15, 2, 1, C.shoes), r(9, 15, 3, 1, C.shoes);
    else r(6, 12, 4, 3, C.pants), r(6, 15, 5, 1, C.shoes);
  } else {
    // front and back
    r(4, 0, 8, 2, C.beanie), r(4, 2, 8, 1, C.fold);
    if (view === "up") r(4, 3, 8, 4, C.hair);
    else {
      r(4, 3, 8, 4, C.skin), r(4, 3, 1, 2, C.hair), r(11, 3, 1, 2, C.hair);
      const blink = name === "down1";
      r(6, blink ? 5 : 4, 1, 1, blink ? C.shade : C.eye), r(9, blink ? 5 : 4, 1, 1, blink ? C.shade : C.eye);
      r(7, 6, 2, 1, C.shade);
    }
    r(4, 7, 8, 5, C.shirt);
    if (view === "up") r(7, 9, 2, 1, C.apron); // the apron's bow, on the back
    else r(5, 8, 6, 5, C.apron), r(5, 7, 1, 1, C.apron), r(10, 7, 1, 1, C.apron);
    r(3, 7, 1, 3, C.shirt), r(12, 7, 1, 3, C.shirt); // sleeves
    if (view === "brew") r(5, f ? 9 : 10, 2, 1, C.skin), r(9, f ? 10 : 9, 2, 1, C.skin); // hands on the machine, in turn
    else if (view === "wipe") r(3, 10, 1, 1, C.skin), r(12 + f, 10, 2, 1, C.skin), r(12 + f, 11, 3, 1, C.cloth); // a cloth on the counter
    else r(3, 10, 1, 1, C.skin), r(12, 10, 1, 1, C.skin);
    r(5, 13, 2, 2, C.pants), r(9, 13, 2, 2, C.pants), r(5, 15, 2, 1, C.shoes), r(9, 15, 2, 1, C.shoes);
  }
  const out = g.map((row) => row.slice());
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) if (!g[y][x] && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => g[y + b]?.[x + a])) out[y][x] = C.outline;
  return out;
}

export function createBarista() {
  const cv = Object.assign(document.createElement("canvas"), { width: W * P * FRAMES.length, height: H * P });
  const c = cv.getContext("2d");
  FRAMES.forEach((name, i) => {
    const mirror = name.startsWith("left");
    const grid = frame(mirror ? "right" + name.at(-1) : name);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const col = grid[y][mirror ? W - 1 - x : x];
        if (col) (c.fillStyle = col), c.fillRect((i * W + x) * P, y * P, P, P);
      }
  });
  const tex = new THREE.CanvasTexture(cv);
  tex.magFilter = tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.repeat.set(1 / FRAMES.length, 1);
  const geo = new THREE.PlaneGeometry(1, 1).translate(0, 0.45, 0); // feet near the origin, like the trainers
  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide }));
  mesh.scale.set(5, 5, 1);
  mesh.name = "Barista";
  const show = (name) => (tex.offset.x = FRAMES.indexOf(name) / FRAMES.length);
  show("down0");
  return {
    mesh,
    /** @param {string} pose stand | walk | brew | wipe | shelf @param {string} dir @param {number} t room clock (ms) */
    set(pose, dir, t) {
      if (pose === "walk") show(`${dir === "left" ? "left" : "right"}${Math.floor(t / 180) % 2}`);
      else if (pose === "brew") show(`brew${Math.floor(t / 300) % 2}`);
      else if (pose === "wipe") show(`wipe${Math.floor(t / 250) % 2}`);
      else if (pose === "shelf") show("up0");
      else show(t % 4200 < 160 ? "down1" : "down0");
    },
    dispose() {
      geo.dispose();
      mesh.material.dispose();
      tex.dispose();
    },
  };
}
