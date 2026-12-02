// The Lofi Café: one room behind the door of the town's front-right house, seen from above like the
// town, its front (south) wall cut down to a kerb so the camera sees in. On the town's tile size.
// Pure data (no three.js): src/cafe.js builds it, the tests check it, the worker counts its seats.

export const T = 3.2; // one of the town's ground tiles
export const COLS = 12;
export const ROWS = 9;
export const BOUNDS = { minX: (-COLS * T) / 2, maxX: (COLS * T) / 2, minZ: (-ROWS * T) / 2, maxZ: (ROWS * T) / 2 };
export const WALL_H = 5.2; // the back and side walls
export const WALL_T = 0.4; // their thickness, inside BOUNDS
export const KERB_H = 0.6; // what is left of the front wall
export const DOOR = { x: 13.6, w: 4 }; // the gap in the front kerb: the way out (src/scenes.js)
export const TABLE_SEAT = 1.6; // from a table's middle to its chairs' middle
export const SEAT_COUNT = 16; // worker/index.js keeps this many seats for the café
export const CHALK_NEAR = 4; // how close to the chalkboard for "E: hoje estou..."

const FRONT = 1.05; // main.js seatSpot draws a sitter this far in front of its entry (facing the camera or away)

export function cafeLayout() {
  const tables = [-11, -1.5, 8].map((x) => ({ x, z: 5, w: 3.4, d: 2 }));
  const sofa = { x: -12.4, z: -4, w: 1.9, d: 4.6 }; // facing the fireplace (west), its back to the room
  const fireplace = { x: -18.1, z: -4, w: 1.4, d: 4.4, h: 3.6 };
  const hearth = { x: fireplace.x + fireplace.w / 2 + 0.5, z: fireplace.z, w: 1, d: 2.6 }; // the stone in front, where the fire burns
  const counter = { x: 13.2, z: -8, w: 11.2, d: 1.6, h: 2.4 }; // from x 7.6 to the east wall
  const counterEnd = { x: 7.75, z: -11.4, w: 0.3, d: 5.2, h: 2.4 }; // closes the space behind it
  const stools = [11.4, 13.6].map((x) => ({ x, z: -6.3 }));
  const tree = { x: -16.2, z: -11.4, r: 1.8 }; // the Christmas tree, in the back corner
  const shelf = { x: 18.4, z: 2, w: 1.2, d: 4.4, h: 4.6 }; // books, against the east wall
  const plants = [{ x: -17.8, z: 11.6 }, { x: 17.8, z: 11.6 }, { x: 5.6, z: -12.8 }].map((p) => ({ ...p, r: 0.8 }));
  const floorLamp = { x: -11, z: -6.9, r: 0.4 };
  const chalkboard = { x: -3, z: BOUNDS.minZ + WALL_T, w: 4.4 }; // on the back wall
  const windows = [-9.5, 3.5].map((x) => ({ x, w: 3.6 }));
  const doorPosts = [DOOR.x - DOOR.w / 2, DOOR.x + DOOR.w / 2].map((x) => ({ x, z: BOUNDS.maxZ - WALL_T / 2, r: 0.3 }));
  // Where people sit, as main.js's benches: each entry is two seats side by side. The order is the
  // seat numbers: 0-11 the tables (far side, near side, table by table), 12-13 the sofa, 14-15 the stools.
  const seats = [
    ...tables.flatMap((t) => [
      { x: t.x, z: t.z - TABLE_SEAT - FRONT, face: "down" },
      { x: t.x, z: t.z + TABLE_SEAT + FRONT, face: "up" },
    ]),
    { x: sofa.x, z: sofa.z, face: "left" },
    { x: (stools[0].x + stools[1].x) / 2, z: stools[0].z + FRONT, face: "up" },
  ];
  return { tables, sofa, fireplace, hearth, counter, counterEnd, stools, tree, shelf, plants, floorLamp, chalkboard, windows, doorPosts, seats };
}

// the table a seat is at (0..2), or -1 for the sofa, the stools and anything else
export const tableOfSeat = (id) => (Number.isInteger(id) && id >= 0 && id < 12 ? id >> 2 : -1);

// Collision without raycasts: the walls, the front kerb but its door, and a box or circle per thing.
// The Christmas tree only stands with the game's Christmas switch on: `tree` says whether it is there.
export function createBlocker(layout, { tree = () => true } = {}) {
  const { minX, maxX, minZ, maxZ } = BOUNDS;
  const boxes = [
    layout.fireplace, layout.hearth, layout.sofa, layout.counter, layout.counterEnd, layout.shelf,
    ...layout.tables.map((t) => ({ ...t, w: t.w + 0.4, d: 2 * TABLE_SEAT + 0.8 })), // the table and its chairs
  ];
  const circles = [layout.floorLamp, ...layout.plants, ...layout.doorPosts, ...layout.stools.map((s) => ({ ...s, r: 0.4 }))];
  const t = layout.tree;
  return (x, z, r) => {
    if (tree() && Math.hypot(x - t.x, z - t.z) < t.r + r) return true;
    if (x - r < minX + WALL_T || x + r > maxX - WALL_T || z - r < minZ + WALL_T || z > maxZ) return true;
    if (z + r > maxZ - WALL_T && Math.abs(x - DOOR.x) + r >= DOOR.w / 2) return true; // the kerb, but its door
    for (const b of boxes) if (Math.abs(x - b.x) < b.w / 2 + r && Math.abs(z - b.z) < b.d / 2 + r) return true;
    for (const c of circles) if (Math.hypot(x - c.x, z - c.z) < c.r + r) return true;
    return false;
  };
}
