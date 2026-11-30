import { test } from "node:test";
import assert from "node:assert/strict";
import { baristaAt, baristaLine, catAt, ORDER_SPOT, ORDER_NEAR, CAT_PET_NEAR, BARISTA_PHRASES, ORDER_REPLIES, PET_PHRASES, BARISTA_Z } from "../src/cafe-life.js";
import { cafeLayout, createBlocker } from "../src/cafe-layout.js";

const layout = cafeLayout();
const blocked = createBlocker(layout);
const co = layout.counter;
const T0 = 1_796_000_000_000; // some room time
const samples = (from, span, step) => Array.from({ length: Math.floor(span / step) }, (_, i) => from + i * step);

test("the barista stays behind the counter, out of everyone's way", () => {
  assert.ok(BARISTA_Z < co.z - co.d / 2, "behind the counter");
  for (const t of samples(T0, 120_000, 250)) {
    const b = baristaAt(t);
    assert.equal(b.z, BARISTA_Z);
    assert.ok(b.x > co.x - co.w / 2 + 0.5 && b.x < co.x + co.w / 2 - 0.5, `x ${b.x}`);
    assert.ok(["stand", "walk", "brew", "wipe", "shelf"].includes(b.pose), b.pose);
    assert.ok(["down", "up", "left", "right"].includes(b.dir), b.dir);
  }
});

test("the barista walks, never jumps, and makes coffee at the machine", () => {
  let brewing = 0;
  let prev = baristaAt(T0);
  for (const t of samples(T0 + 50, 120_000, 50)) {
    const b = baristaAt(t);
    assert.ok(Math.abs(b.x - prev.x) < 0.25, `a jump at ${t}: ${prev.x} -> ${b.x}`);
    if (b.pose === "brew") brewing++, assert.ok(Math.abs(b.x - (co.x - co.w / 2 + 1.6)) < 0.01, "at the espresso machine");
    prev = b;
  }
  assert.ok(brewing > 0, "makes coffee at least once in two minutes");
});

test("everyone sees the same barista and the same line at the same time", () => {
  assert.deepEqual(baristaAt(T0 + 12_345), baristaAt(T0 + 12_345));
  const lines = samples(T0, 600_000, 1000).map(baristaLine).filter(Boolean);
  assert.ok(lines.length > 0);
  for (const l of lines) assert.ok(BARISTA_PHRASES.includes(l.text));
  const ids = [...new Set(lines.map((l) => l.id))];
  assert.ok(ids.length >= 10, "a new line every minute or so");
  const texts = ids.map((id) => lines.find((l) => l.id === id).text);
  for (let i = 1; i < texts.length; i++) assert.notEqual(texts[i], texts[i - 1], "never the same line twice in a row");
  assert.ok(samples(T0, 600_000, 1000).some((t) => baristaLine(t) === null), "quiet most of the time");
});

test("the cat roams the floor, never inside the furniture, and never jumps", () => {
  let prev = catAt(T0);
  const poses = new Set();
  for (const t of samples(T0 + 100, 600_000, 100)) {
    const c = catAt(t);
    poses.add(c.pose);
    assert.equal(blocked(c.x, c.z, 0.3), false, `the cat at ${c.x.toFixed(2)},${c.z.toFixed(2)}`);
    assert.ok(Math.hypot(c.x - prev.x, c.z - prev.z) < 0.2, "walks");
    prev = c;
  }
  assert.deepEqual([...poses].sort(), ["sit", "walk"]);
});

test("ordering: a free spot in front of the espresso machine, not where you'd sit on a stool", () => {
  assert.equal(blocked(ORDER_SPOT.x, ORDER_SPOT.z, 0.72), false);
  assert.ok(ORDER_SPOT.z > co.z + co.d / 2, "in front of the counter");
  for (const s of layout.stools) assert.ok(Math.hypot(s.x - ORDER_SPOT.x, s.z - ORDER_SPOT.z) > ORDER_NEAR + 0.6, "away from the stools");
  assert.ok(CAT_PET_NEAR > 0);
});

test("there is always something to say", () => {
  assert.equal(new Set(BARISTA_PHRASES).size, BARISTA_PHRASES.length);
  assert.ok(BARISTA_PHRASES.length >= 20);
  assert.ok(ORDER_REPLIES.length >= 3 && PET_PHRASES.length >= 4);
});
