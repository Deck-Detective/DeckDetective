// Suspect Lineup: the daily schedule of cards, built from the commander list in commanders.json.
//
// Each commander in the list has its 10 highest-lift cards. Turned around, that gives every card the list of
// commanders it's high-lift evidence for: the "suspects". A card makes a good puzzle when it has between
// LINEUP.MIN and LINEUP.MAX suspects, and at least LINEUP.MIN_TOP of them are among the LINEUP.TOP most-played
// commanders (so it's findable). The game uses the same rules for Endless mode (js/core.js, LINEUP_RULES).
//
// Like the main daily, each scheduled day stores a frozen copy of its card and suspects, and days already in
// the schedule are never changed, so everyone gets the same puzzle even when the list is rebuilt.
// No card repeats within a year while there are unused ones left.
//
// Used by build-commanders.mjs every week. Can also be run on its own from the repo folder, to (re)fill the
// schedule from the current commanders.json without fetching anything:  node scripts/lineup.mjs

import { readFile, writeFile } from "node:fs/promises";

export const LINEUP = { MIN: 4, MAX: 12, TOP: 500, MIN_TOP: 2, AHEAD: 60, NO_REPEAT_DAYS: 365 };

// card name -> suspects [{ n, s, lift, pct, pos }], highest lift first
export function lineupIndex(commanders) {
  const idx = new Map();
  commanders.forEach((c, i) => {
    for (const [card, pct, lift] of c.c) {
      if (!idx.has(card)) idx.set(card, []);
      idx.get(card).push({ n: c.n, s: c.s, lift, pct, pos: c.pos || i + 1 });
    }
  });
  for (const v of idx.values()) v.sort((a, b) => b.lift - a.lift || a.pos - b.pos);
  return idx;
}
export const goodPuzzle = (suspects) =>
  suspects.length >= LINEUP.MIN && suspects.length <= LINEUP.MAX && suspects.filter((x) => x.pos <= LINEUP.TOP).length >= LINEUP.MIN_TOP;

const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// prev: { daily: { day: entry }, history: [[day, card]] } from the last run. Returns the updated schedule.
// entry: { card, a: [[commander, slug, lift, % of decks], ...] } with the suspects highest lift first.
export function buildLineup(commanders, prev, today) {
  const idx = lineupIndex(commanders);
  const daily = { ...(prev && prev.daily) };
  const history = ((prev && prev.history) || []).filter(([d]) => d >= today - LINEUP.NO_REPEAT_DAYS);
  for (const [d, e] of Object.entries(daily)) if (!history.some(([hd]) => hd === +d)) history.push([+d, e.card]);
  const used = new Set(history.map(([, n]) => n));
  const all = [...idx.entries()].filter(([, v]) => goodPuzzle(v)).map(([card]) => card);
  let bag = shuffle(all.filter((c) => !used.has(c)));
  let added = 0;
  for (let d = today; d <= today + LINEUP.AHEAD; d++) {
    if (daily[d]) continue;
    if (!bag.length) bag = shuffle(all.filter((c) => c !== (daily[d - 1] && daily[d - 1].card))); // every card used: allow repeats
    const card = bag.pop();
    daily[d] = { card, a: idx.get(card).map((x) => [x.n, x.s, x.lift, x.pct]) };
    history.push([d, card]);
    added++;
  }
  history.sort((a, b) => a[0] - b[0]);
  return { daily, history, added, pool: all.length };
}

// ---- run on its own: node scripts/lineup.mjs ----
if (process.argv[1] && /lineup\.mjs$/.test(process.argv[1].replace(/\\/g, "/"))) {
  const EPOCH = Date.UTC(2026, 11, 1);
  const p = {};
  new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" })
    .formatToParts(new Date()).forEach((x) => (p[x.type] = x.value));
  const today = Math.round((Date.UTC(+p.year, +p.month - 1, +p.day) - EPOCH) / 864e5);
  const { commanders } = JSON.parse(await readFile("commanders.json", "utf8"));
  const dj = JSON.parse(await readFile("daily.json", "utf8"));
  const L = buildLineup(commanders, dj.lineup, today);
  dj.lineup = { daily: L.daily, history: L.history };
  await writeFile("daily.json", JSON.stringify(dj));
  console.log(`Suspect Lineup: ${L.added} new days from ${L.pool} suitable cards, covered through day ${today + LINEUP.AHEAD}.`);
}
