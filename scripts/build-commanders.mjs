// Builds the data for Deck Detective:
// Writes two files into public/data/, the folder the site serves its data from:
//   commanders.json  the most-played commanders (Scryfall's EDHREC order), each with its top 10 EDHREC
//                    "High Lift Cards". Large; the game only loads it for Infinite mode.
//   daily.json       the daily schedules (Deck Detective, Suspect Lineup and Command Decision). Small, so the daily case loads fast.
//   Suspect Lineup's Endless pool is stored in commanders.json too ("lineup"); see scripts/lineup.mjs.
//
// Each commander entry:
//   n      name                      s      EDHREC page slug
//   set    set code of its first printing (e.g. "cmr")
//   year   year of its first printing
//   rarity rarity of its first printing: common / uncommon / rare / mythic (or special / bonus)
//   rank   Scryfall's EDHREC popularity rank (1 = most played)
//   decks  number of EDHREC decks with this commander
//   pos    position in this list, by decks (1 = the commander the most decks are built around)
//   ci     color identity, e.g. "UG" ("" for colorless), used by the game's color filter
//   c      High Lift cards: [name, % of decks, lift]
//   t      top EDHREC tags: [tag, % of decks] (Command Decision)
//
// Run:  node scripts/build-commanders.mjs          (Node 18+, no packages)
// On GitHub it runs every Monday at 08:00 UTC from .github/workflows/build-commanders.yml (or by hand from the
// Actions tab), and the workflow commits public/data/ only when something changed.
// Options (environment variables): COUNT=2000  MIN_DECKS=100  DAILY_TOP=500  DAILY_AHEAD=60
//
// It also keeps the daily schedule: one commander per day (midnight Eastern), DAILY_AHEAD days ahead,
// drawn from the DAILY_TOP most-played commanders with no repeat within a year. Two variety rules apply:
// the same color identity never comes back within 3 days, and no more than 2 days in a row have the same
// number of colors (two mono-color days in a row is fine, three is not). Past days, today and tomorrow are
// never changed, so every player sees the same daily even when the list is rebuilt. Days further ahead are
// only swapped out if they break a variety rule (this fixes schedules made before the rules existed).
// Takes roughly 25–30 minutes for 2000 commanders plus the Suspect Lineup card pages, because it waits between
// requests to be polite to EDHREC.

import { readFile, writeFile } from "node:fs/promises";
import { buildLineup, buildPool, tallyCommanderPage, LINEUP } from "./lineup.mjs";
import { buildDecision, tagsFromPage, DAILY as DECISION } from "./decision.mjs";

const TARGET = Number(process.env.COUNT || 2000);
const MIN_DECKS = Number(process.env.MIN_DECKS || 100); // skip commanders with too few decks for a meaningful list
// Paths are relative to the repo folder, which is where the script is run from (also by the GitHub Action).
const OUT = "public/data/commanders.json";
const DAILY_OUT = "public/data/daily.json";
const DAILY_TOP = Number(process.env.DAILY_TOP || 500);
const DAILY_AHEAD = Number(process.env.DAILY_AHEAD || 60);
const NO_REPEAT_DAYS = 365;
const CI_GAP = 3;         // the same color identity can't appear again within this many days
const MAX_SAME_COUNT = 2; // most days in a row allowed with the same number of colors
const EPOCH = Date.UTC(2026, 11, 1); // daily case #1 = 1 December 2026 (must match index.html)
const HEADERS = { "User-Agent": "DeckDetective/1.0 (+https://deckdetective.com)", Accept: "application/json" };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// "Yuriko, the Tiger's Shadow" -> "yuriko-the-tigers-shadow" (EDHREC's URL style)
const slug = (name) =>
  name.split(" // ")[0].normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "").trim().replace(/[\s-]+/g, "-");

// Same rounding the game shows: whole numbers from 10 up, one decimal below.
const round = (x) => (x >= 10 ? Math.round(x) : Math.round(x * 10) / 10);

async function getJSON(url, tries = 3) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(url, { headers: HEADERS });
      if (r.status === 404) return null;
      if (r.status === 429 || r.status >= 500) throw new Error("HTTP " + r.status);
      if (!r.ok) return null;
      return await r.json();
    } catch (e) {
      if (i >= tries) throw e;
      await sleep(3000 * i);
    }
  }
}

// Commanders from most to least played, 175 per Scryfall page.
// prefer:oldest makes Scryfall return each card's first printing, so set/year/rarity are the originals.
async function* candidates() {
  let url = "https://api.scryfall.com/cards/search?order=edhrec&unique=cards&q=" +
    encodeURIComponent("is:commander game:paper -t:background prefer:oldest");
  while (url) {
    const page = await getJSON(url);
    if (!page) return;
    for (const c of page.data) yield c;
    url = page.has_more ? page.next_page : null;
    await sleep(150);
  }
}

const commanders = [];
const tally = new Map(); // every card seen on a commander page, for Suspect Lineup (scripts/lineup.mjs)
let skipped = 0;

for await (const card of candidates()) {
  if (commanders.length >= TARGET) break;
  const name = card.name;
  const s = slug(name);
  let page;
  try {
    page = await getJSON(`https://json.edhrec.com/pages/commanders/${s}.json`);
  } catch (e) {
    console.warn(`✗ ${name}: ${e.message}`);
    skipped++;
    continue;
  } finally {
    await sleep(300);
  }
  if (page) tallyCommanderPage(tally, page);
  const list = page?.container?.json_dict?.cardlists?.find((l) => l.tag === "highliftcards");
  const cards = (list?.cardviews || []).filter((c) => c.lift && c.potential_decks).slice(0, 10);
  const decks = cards[0]?.potential_decks || 0;
  if (cards.length < 10 || decks < MIN_DECKS) {
    skipped++;
    continue;
  }
  commanders.push({
    n: name,
    s,
    set: card.set,
    year: card.released_at ? Number(card.released_at.slice(0, 4)) : null,
    rarity: card.rarity,
    rank: card.edhrec_rank ?? null,
    ci: "WUBRG".split("").filter((x) => (card.color_identity || []).includes(x)).join(""),
    decks,
    c: cards.map((c) => [c.name, round((c.num_decks / c.potential_decks) * 100), round(c.lift)]),
    t: tagsFromPage(page, decks), // top EDHREC tags [[tag, % of decks]], for Command Decision
  });
  if (commanders.length % 50 === 0) console.log(`${commanders.length} commanders so far (${skipped} skipped)`);
}

// Never replace a good file with a broken run.
if (commanders.length < 25) {
  console.error(`Only got ${commanders.length} commanders — leaving ${OUT} unchanged.`);
  process.exit(1);
}

// Most-played first, by how many decks are built around each commander. Scryfall's "edhrec" order (used above to
// find the candidates) is a card's rank across every deck it's in, including as one of the 99, which puts staples
// like Ragavan near the top even though few decks use them as their commander.
commanders.sort((a, b) => (b.decks || 0) - (a.decks || 0));
commanders.forEach((c, i) => (c.pos = i + 1));

// ---- Daily schedule ----
// Today's date in America/New_York, as a day number counted from EPOCH.
function easternDay(date = new Date()) {
  const p = {};
  new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" })
    .formatToParts(date).forEach((x) => (p[x.type] = x.value));
  return Math.round((Date.UTC(+p.year, +p.month - 1, +p.day) - EPOCH) / 864e5);
}
// The schedule lives in daily.json, with a copy in commanders.json. Merge both, so a day scheduled in either
// is kept even if one file was not committed last time.
const prev = { daily: {}, history: [] };
for (const file of [OUT, DAILY_OUT]) {
  try {
    const j = JSON.parse(await readFile(file, "utf8"));
    Object.assign(prev.daily, j.daily || {});
    for (const h of j.history || []) if (!prev.history.some(([d]) => d === h[0])) prev.history.push(h);
  } catch {}
}
const today = easternDay();
const daily = {};
for (const [d, entry] of Object.entries(prev.daily || {})) if (entry?.n) daily[d] = entry; // keep every scheduled day, past ones too (the game's past-cases picker uses them), untouched
const history = (prev.history || []).filter(([d]) => d >= today - NO_REPEAT_DAYS);
for (const [d, e] of Object.entries(daily)) if (!history.some(([hd]) => hd === +d)) history.push([+d, e.n]);
const used = new Set(history.map(([, n]) => n));
const top = commanders.slice(0, DAILY_TOP);
let bag = top.filter((c) => !used.has(c.n));
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
shuffle(bag);

// Color identity of a scheduled entry. Days scheduled before entries carried "ci" are looked up by name.
// Unknown (null) never counts as a clash.
const ciByName = new Map(commanders.map((c) => [c.n, c.ci]));
const ciOf = (e) => (!e ? null : e.ci ?? ciByName.get(e.n) ?? null);
for (const e of Object.values(daily)) if (e.ci == null && ciOf(e) != null) e.ci = ciOf(e); // record it (the cards are untouched)
// Popularity is refreshed every week on every scheduled day (the bonus question's answer); the cards stay frozen.
// Players' saved bonus answers keep their own right/wrong mark, so this never changes anyone's stars.
const nowByName = new Map(commanders.map((c) => [c.n, c]));
for (const e of Object.values(daily)) {
  const c = nowByName.get(e.n);
  if (c) Object.assign(e, { pos: c.pos, decks: c.decks }); else delete e.pos;
}
const topNames = new Set(top.map((c) => c.n));

// How many variety rules putting identity `ci` on day d would break. With both=false only earlier days count
// (used to find days that break the rules); with both=true later days count too (used to choose a commander).
function clashes(d, ci, both) {
  if (ci == null) return 0;
  let n = 0;
  for (let k = 1; k <= CI_GAP; k++) {
    if (ciOf(daily[d - k]) === ci) n++;
    if (both && ciOf(daily[d + k]) === ci) n++;
  }
  let run = 1;
  for (let o = d - 1; ciOf(daily[o])?.length === ci.length; o--) run++;
  if (both) for (let o = d + 1; ciOf(daily[o])?.length === ci.length; o++) run++;
  return n + Math.max(0, run - MAX_SAME_COUNT);
}
// Take the first commander in the bag that breaks no rule on day d (or, if none does, the one that breaks fewest).
function pick(d) {
  if (!bag.length) bag = shuffle(top.filter((c) => c.n !== daily[d - 1]?.n && c.n !== daily[d + 1]?.n)); // pool exhausted: allow repeats, never back-to-back
  let best = -1, bestN = Infinity;
  for (let i = bag.length - 1; i >= 0 && bestN > 0; i--) {
    const n = clashes(d, bag[i].ci, true);
    if (n < bestN) { best = i; bestN = n; }
  }
  return bag.splice(best, 1)[0];
}

// Days after tomorrow that nobody has played yet: swap out any that break a rule, or that are no longer among the
// DAILY_TOP most-played (for example after the list order changed, or a commander's popularity dropped).
let swapped = 0;
const lastDay = Math.max(today, ...Object.keys(daily).map(Number));
for (let d = today + 2; d <= lastDay; d++) {
  const old = daily[d];
  const offList = old && !topNames.has(old.n);
  if (!old || (!offList && clashes(d, ciOf(old), false) === 0)) continue;
  const c = pick(d);
  if (!c) break;
  if (!offList && clashes(d, c.ci, true) >= clashes(d, ciOf(old), true)) { bag.push(c); continue; } // no better option
  daily[d] = c;
  const h = history.find(([hd]) => hd === d);
  if (h) h[1] = c.n; else history.push([d, c.n]);
  const back = top.find((t) => t.n === old.n);
  if (back) bag.unshift(back); // free it up again
  swapped++;
}

let added = 0;
for (let d = today; d <= today + DAILY_AHEAD; d++) {
  if (daily[d]) continue;
  const c = pick(d);
  daily[d] = c; // a frozen copy: later rebuilds can't change a scheduled day's cards
  history.push([d, c.n]);
  added++;
}
history.sort((a, b) => a[0] - b[0]);

// ---- Suspect Lineup (see scripts/lineup.mjs): the Endless pool goes in commanders.json, the schedule in daily.json ----
let prevLineup = null, prevPool = [];
try { prevLineup = JSON.parse(await readFile(DAILY_OUT, "utf8")).lineup || null; } catch {}
try { const j = JSON.parse(await readFile(OUT, "utf8")); if (Array.isArray(j.lineup)) prevPool = j.lineup; } catch {}
let pool = await buildPool(tally, { getJSON, sleep });
if (pool.length < Number(process.env.LINEUP_MIN_POOL || 30)) {
  console.warn(`Suspect Lineup: only ${pool.length} good puzzles this time — keeping last week's pool of ${prevPool.length}.`);
  pool = prevPool;
}
const L = buildLineup(pool, prevLineup, today);
const lineupOut = L.empty && prevLineup ? prevLineup : { v: L.v, daily: L.daily, history: L.history };

// ---- Command Decision (see scripts/decision.mjs): the daily matchups go in daily.json ----
let prevDecision = null;
try { prevDecision = JSON.parse(await readFile(DAILY_OUT, "utf8")).decision || null; } catch {}
const D = buildDecision(commanders, prevDecision, today);

const updated = new Date().toISOString();
// commanders.json keeps a copy of the schedule too, so copies of the game cached before daily.json existed still work.
await writeFile(OUT, JSON.stringify({ updated, count: commanders.length, epoch: "2026-12-01", daily, history, commanders, lineup: pool }));
await writeFile(DAILY_OUT, JSON.stringify({ updated, epoch: "2026-12-01", count: commanders.length, daily, history, lineup: lineupOut, decision: { v: D.v, daily: D.daily } }));
console.log(`Wrote ${commanders.length} commanders to ${OUT} (${skipped} skipped) and the schedule to ${DAILY_OUT}: ${added} new days, ${swapped} future days swapped (variety, or no longer in the top ${DAILY_TOP}), covered through day ${today + DAILY_AHEAD}. Suspect Lineup: ${pool.length} puzzles in the Endless pool, ${L.added} new days${L.wiped ? " (old schedule replaced)" : ""}, through day ${today + LINEUP.AHEAD}. Command Decision: ${D.added} new days, through day ${today + DECISION.AHEAD}.`);
