// The café's "hoje estou..." chalkboard: one line per person (what they are working on today), shown
// to everyone in the café and gone at midnight, Brasília time. The rules here are pure, so the tests
// can import them; installToday (below) puts them in the room.
//
// Whose line it is: the account when logged in, else the browser's random key (worker/index.js keeps it
// on the socket and never sends it on); only a hash of the key is stored. A guest who logs in keeps one
// line: their key's line becomes the account's.
//
// Storage (the room's): "today:<AAAA-MM-DD>" { [owner]: { id, name, color, text, at, n?, tag } }
//   id: a public hash of the owner (for the admin's ✕); tag: the IP's tag (never the IP), for the
//   per-network limit. The daily cron deletes the days before today.
import { cleanLines } from "./notes.js";
import { cleanChat, hasLink } from "./moderation.js";

export const TODAY_MAX = 80; // characters in a line
export const TODAY_LINES = 60; // lines on one day's board
export const TODAY_PER_IP = 3; // lines one network can hold on a day's board
const BRASILIA = -3 * 3600_000; // UTC-3, no daylight saving since 2019
const PLAYER_KEY = /^[a-z0-9-]{16,64}$/i; // as worker/index.js accepts it on hello

export const todayKey = (now) => "today:" + new Date(now + BRASILIA).toISOString().slice(0, 10);

// what goes on the board: { text } ("" takes your line off) or { error }
export function cleanToday(raw) {
  const text = cleanLines(raw, TODAY_MAX, 1);
  if (!text) return { text: "" };
  if (hasLink(text)) return { error: "links are not allowed on the board" };
  const clean = cleanChat(text, TODAY_MAX);
  return clean === null ? { error: "message blocked" } : { text: clean };
}

const hex = async (s) =>
  [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, "0")).join("");

// everyone a player's line can belong to: [where a new line goes, ...the others that are also theirs]
export async function todayOwners({ acct, key } = {}) {
  const a = Number.isSafeInteger(acct) && acct >= 0 ? "a:" + acct : null;
  const k = typeof key === "string" && PLAYER_KEY.test(key) ? "k:" + (await hex("today|" + key)).slice(0, 24) : null;
  return [a, k].filter(Boolean);
}
export const lineId = async (owner) => (await hex("today-id|" + owner)).slice(0, 10);

// a day's board with one write applied: { day } or { error }
export function writeToday(day, { owners, id, name, color, n, tag, text, now }) {
  const [owner, ...others] = owners;
  const next = { ...day };
  for (const o of others) delete next[o];
  if (!text) {
    delete next[owner];
    return { day: next };
  }
  if (!next[owner]) {
    if (Object.values(next).filter((l) => l.tag === tag).length >= TODAY_PER_IP) return { error: "this network already has 3 lines on today's board" };
    if (Object.keys(next).length >= TODAY_LINES) return { error: "the board is full for today" };
  }
  next[owner] = { id, name, color: color || "", text, at: now, ...(Number.isSafeInteger(n) && n >= 0 && { n }), tag };
  return { day: next };
}

export function removeToday(day, id) {
  return Object.fromEntries(Object.entries(day || {}).filter(([, l]) => l.id !== id));
}
export function forgetToday(day, owners) {
  return Object.fromEntries(Object.entries(day || {}).filter(([o]) => !owners.includes(o)));
}

// the lines as a browser sees them: newest first, no owner or tag; "mine" on the asker's
export function todayLines(day, owners = []) {
  return Object.entries(day || {})
    .sort(([, a], [, b]) => b.at - a.at)
    .map(([o, l]) => ({ id: l.id, name: l.name, color: l.color, text: l.text, at: l.at, ...(l.n != null && { n: l.n }), ...(owners.includes(o) && { mine: true }) }));
}
