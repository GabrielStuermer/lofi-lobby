import { test } from "node:test";
import assert from "node:assert/strict";
import { T, COLS, ROWS, BOUNDS, WALL_T, DOOR, TABLE_SEAT, SEAT_COUNT, CHALK_NEAR, cafeLayout, createBlocker, tableOfSeat } from "../src/cafe-layout.js";

const layout = cafeLayout();
const blocked = createBlocker(layout);
const BODY = 0.72; // the trainer's collision radius in main.js (BODY_RADIUS * 0.8)
const SIT_RANGE = 3.6; // main.js: how close you must be to a seat to sit
const START = { x: DOOR.x, z: 10.4 }; // where you arrive from the town (src/scenes.js)

// main.js seatSpot: two seats per entry, 1.1 to each side; 1.05 in front facing the camera or away, 0.2 sideways
const FACING = { down: [0, 1], up: [0, -1], left: [-1, 0], right: [1, 0] };
function seatSpot(id) {
  const b = layout.seats[id >> 1];
  const [fx, fz] = FACING[b.face];
  const side = id & 1 ? 1 : -1;
  const fwd = fz ? 1.05 : 0.2;
  return { x: b.x - fz * side * 1.1 + fx * fwd, z: b.z + fx * side * 1.1 + fz * fwd };
}
// every spot a trainer can walk to from the door, on a half-unit grid
function reachable() {
  const step = 0.5, seen = new Set(), out = [], queue = [[START.x, START.z]];
  const key = (x, z) => `${Math.round(x / step)},${Math.round(z / step)}`;
  seen.add(key(START.x, START.z));
  while (queue.length) {
    const [x, z] = queue.pop();
    out.push({ x, z });
    for (const [dx, dz] of [[step, 0], [-step, 0], [0, step], [0, -step]]) {
      const nx = x + dx, nz = z + dz, k = key(nx, nz);
      if (seen.has(k) || blocked(nx, nz, BODY)) continue;
      seen.add(k);
      queue.push([nx, nz]);
    }
  }
  return out;
}
const spots = reachable();
const reach = (x, z, d) => spots.some((s) => Math.hypot(s.x - x, s.z - z) < d);

test("one room on the town's tile size", () => {
  assert.equal(T, 3.2);
  assert.equal(BOUNDS.maxX - BOUNDS.minX, COLS * T);
  assert.equal(BOUNDS.maxZ - BOUNDS.minZ, ROWS * T);
  assert.deepEqual(cafeLayout(), cafeLayout(), "the same room for everyone");
});

test("16 seats: three tables of four, the sofa and two stools", () => {
  assert.equal(SEAT_COUNT, 16);
  assert.equal(layout.seats.length * 2, SEAT_COUNT);
  assert.equal(layout.tables.length, 3);
  for (let id = 0; id < 12; id++) assert.equal(tableOfSeat(id), id >> 2);
  for (const id of [12, 13, 14, 15, -1, 16, 1.5, "3", null, undefined]) assert.equal(tableOfSeat(id), -1, String(id));
});

test("the sitters of a table sit on its chairs, and every seat is inside the walls", () => {
  const near = (a, b) => Math.abs(a - b) < 1e-9; // seat positions are sums of decimals
  layout.tables.forEach((t, i) => {
    assert.ok(near(seatSpot(i * 4).z, t.z - TABLE_SEAT), "the far chairs");
    assert.ok(near(seatSpot(i * 4 + 2).z, t.z + TABLE_SEAT), "the near chairs");
  });
  for (let id = 0; id < SEAT_COUNT; id++) {
    const { x, z } = seatSpot(id);
    assert.ok(x > BOUNDS.minX + WALL_T && x < BOUNDS.maxX - WALL_T && z > BOUNDS.minZ + WALL_T && z < BOUNDS.maxZ - WALL_T, `seat ${id}`);
  }
});

test("walls hold, the front kerb too, but its door lets you through", () => {
  assert.equal(blocked(0, BOUNDS.minZ + 0.2, BODY), true);
  assert.equal(blocked(BOUNDS.minX + 0.2, 0, BODY), true);
  assert.equal(blocked(BOUNDS.maxX - 0.2, 0, BODY), true);
  assert.equal(blocked(0, BOUNDS.maxZ - 0.3, BODY), true, "the kerb");
  assert.equal(blocked(DOOR.x, BOUNDS.maxZ - 0.6, BODY), false, "the door");
  assert.equal(blocked(START.x, START.z, BODY), false, "where you arrive");
  for (const t of layout.tables) assert.equal(blocked(t.x, t.z, BODY), true);
});

test("from the door you can reach every seat, the chalkboard and the door again", () => {
  for (let id = 0; id < SEAT_COUNT; id++) {
    const s = seatSpot(id);
    assert.ok(reach(s.x, s.z, SIT_RANGE), `seat ${id}`);
  }
  assert.ok(reach(layout.chalkboard.x, layout.chalkboard.z, CHALK_NEAR), "the chalkboard");
  assert.ok(spots.some((s) => s.z > BOUNDS.maxZ - 1 && Math.abs(s.x - DOOR.x) < DOOR.w / 2), "the door");
});

test("the Christmas tree only blocks the way while it stands; the hearth always does", () => {
  const t = layout.tree;
  assert.equal(createBlocker(layout, { tree: () => true })(t.x, t.z, BODY), true);
  assert.equal(createBlocker(layout, { tree: () => false })(t.x, t.z, BODY), false, "no invisible wall without Christmas");
  assert.equal(blocked(layout.hearth.x, layout.hearth.z, BODY), true);
  assert.ok(layout.hearth.x - layout.hearth.w / 2 >= layout.fireplace.x + layout.fireplace.w / 2 - 1e-9, "in front of the fireplace");
});
