import { test } from "node:test";
import assert from "node:assert/strict";
import { QUESTIONS, QUESTION_MS, questionFor } from "../src/cafe-questions.js";

const at = (w) => w * QUESTION_MS + 1234; // somewhere inside window w

test("40 questions, each one a non-empty, distinct question", () => {
  assert.equal(QUESTIONS.length, 40);
  assert.equal(new Set(QUESTIONS).size, QUESTIONS.length);
  for (const q of QUESTIONS) assert.match(q, /\?$/);
  assert.equal(QUESTION_MS, 15 * 60_000);
});

test("one table, one window: the same question for everyone", () => {
  assert.equal(questionFor(1, at(100)), questionFor(1, at(100) + 60_000));
});

test("the next window brings another question", () => {
  for (let w = 0; w < 200; w++) assert.notEqual(questionFor(0, at(w)), questionFor(0, at(w + 1)), `window ${w}`);
});

test("the three tables never show the same question at once", () => {
  for (let w = 0; w < 200; w++) assert.equal(new Set([0, 1, 2].map((t) => questionFor(t, at(w)))).size, 3, `window ${w}`);
});

test("every question comes round before one repeats", () => {
  const seen = new Set();
  for (let w = 0; w < QUESTIONS.length; w++) seen.add(questionFor(0, at(w)));
  assert.equal(seen.size, QUESTIONS.length);
});
