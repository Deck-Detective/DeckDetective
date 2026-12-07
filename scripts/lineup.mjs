// Suspect Lineup: one card, and the commanders whose decks run it most. Builds the Endless pool and the daily schedule.
//
// How a puzzle is made:
//   1. Candidates. While build-commanders.mjs reads each commander's EDHREC page, every card on it is tallied with
//      tallyCommanderPage(). A card is a candidate when at least LINEUP.MIN_HOMES commanders run it in at least
//      LINEUP.HOME_SHARE of their decks with an EDHREC synergy of at least LINEUP.HOME_SYNERGY. Synergy is how much
//      more a commander plays the card than other decks of its colors do, so staples (Sol Ring, Arcane Signet,
//      Command Tower) never get there: they're in every deck, so their synergy is about zero everywhere.
//      Cards listed in scripts/lineup-ban.txt are never used.
//   2. Suspects. For the top LINEUP.FETCH candidates (by how many decks their "homes" have), the card's own EDHREC
//      page gives its "Top Commanders": every commander that runs it, with decks running it and that commander's
//      total decks. Commanders are ranked by share of their decks, counted as if each had LINEUP.PRIOR more decks
//      without the card. That keeps a 400-deck commander at 80% from outranking Lathril at 63%, without letting a
//      huge commander that only dabbles in the card (10%) in. Up to LINEUP.MAX suspects are kept, each with at least
//      LINEUP.MIN_WITH decks running the card and an adjusted share of at least LINEUP.FLOOR.
//   3. A card makes a puzzle with at least LINEUP.MIN suspects, the top one running it in at least LINEUP.TOP_SHARE
//      of its decks (so the card has a real home).
//
// Each scheduled day stores a frozen copy of its card and suspects, and days already in the schedule are never
// changed, so everyone gets the same puzzle even when the data is rebuilt. No card repeats within a year while
// there are unused ones left. Schedules from before this version (v1, built from High Lift cards) are replaced.
//
// Data written (in public/data/):  daily.json   lineup: { v: 2, daily: { day: entry }, history: [[day, card]] }
//                commanders.json  lineup: [entry, ...]  (the Endless pool)
//   entry: { card, slug (its EDHREC page), a: [[commander, EDHREC slug, decks running the card, % of that commander's decks], ...] },
//   suspects in ranked order.
//
// Run by build-commanders.mjs every week. Can also be run on its own from the repo folder to refill the daily
// schedule from the pool already in commanders.json, without fetching anything:  node scripts/lineup.mjs

import { readFile, writeFile } from "node:fs/promises";

export const LINEUP = {
  VERSION: 2,
  MIN_HOMES: 3, HOME_SHARE: 0.2, HOME_SYNERGY: 0.15, // candidate rule (step 1)
  FETCH: Number(process.env.LINEUP_FETCH || 700),     // card pages read per build (step 2)
  PRIOR: 500, MIN_WITH: 30, FLOOR: 0.08, MAX: 15,     // ranking suspects (step 2)
  MIN: 5, TOP_SHARE: 0.3,                             // a good puzzle (step 3)
  AHEAD: 60, NO_REPEAT_DAYS: 365,
};

const BASICS = ["Plains", "Island", "Swamp", "Mountain", "Forest", "Wastes"];
export async function loadBanList(file = new URL("./lineup-ban.txt", import.meta.url)) {
  const ban = new Set(BASICS.flatMap((b) => [b, "Snow-Covered " + b]).map((x) => x.toLowerCase()));
  try {
    for (const line of (await readFile(file, "utf8")).split(/\r?\n/)) {
      const t = line.replace(/#.*/, "").trim();
      if (t) ban.add(t.toLowerCase());
    }
  } catch {}
  return ban;
}

// Step 1: call once per commander page. tally: Map card name -> { slug, homes, homeDecks }
export function tallyCommanderPage(tally, page) {
  const seen = new Set();
  for (const list of page?.container?.json_dict?.cardlists || []) {
    for (const c of list.cardviews || []) {
      if (!c?.name || seen.has(c.name) || !c.potential_decks) continue;
      seen.add(c.name);
      const share = c.num_decks / c.potential_decks;
      let t = tally.get(c.name);
      if (!t) tally.set(c.name, (t = { slug: c.sanitized || c.slug, homes: 0, homeDecks: 0 }));
      if (share >= LINEUP.HOME_SHARE && (c.synergy ?? 0) >= LINEUP.HOME_SYNERGY) {
        t.homes++;
        t.homeDecks += c.num_decks;
      }
    }
  }
}

export function candidates(tally, ban) {
  return [...tally.entries()]
    .filter(([n, t]) => t.homes >= LINEUP.MIN_HOMES && t.slug && !ban.has(n.toLowerCase()) && !ban.has(n.split(" // ")[0].toLowerCase()))
    .sort((a, b) => b[1].homeDecks - a[1].homeDecks)
    .map(([card, t]) => ({ card, slug: t.slug }));
}

const pct = (x) => { const p = x * 100; return p >= 10 ? Math.round(p) : Math.round(p * 10) / 10; };

// Step 2 and 3: a card's EDHREC page -> a puzzle entry, or null if it doesn't make a good one.
export function puzzleFromCardPage(card, page, slug) {
  const list = page?.container?.json_dict?.cardlists?.find((l) => l.tag === "topcommanders");
  const rows = (list?.cardviews || [])
    .filter((c) => c?.name && c.potential_decks && c.num_decks >= LINEUP.MIN_WITH)
    .map((c) => ({ n: c.name, s: c.sanitized || c.slug, with: c.num_decks, share: c.num_decks / c.potential_decks, adj: c.num_decks / (c.potential_decks + LINEUP.PRIOR) }))
    .filter((r) => r.adj >= LINEUP.FLOOR)
    .sort((a, b) => b.adj - a.adj)
    .slice(0, LINEUP.MAX);
  if (rows.length < LINEUP.MIN || Math.max(...rows.map((r) => r.share)) < LINEUP.TOP_SHARE) return null;
  return { card, ...(slug ? { slug } : {}), a: rows.map((r) => [r.n, r.s, r.with, pct(r.share)]) };
}

// Fetch card pages for the candidates and return the pool of good puzzles.
export async function buildPool(tally, { getJSON, sleep, log = console.log }) {
  const ban = await loadBanList();
  const list = candidates(tally, ban).slice(0, LINEUP.FETCH);
  log(`Suspect Lineup: ${list.length} candidate cards to check.`);
  const pool = [];
  for (const [i, c] of list.entries()) {
    try {
      const page = await getJSON(`https://json.edhrec.com/pages/cards/${c.slug}.json`);
      const p = page && puzzleFromCardPage(c.card, page, c.slug);
      if (p) pool.push(p);
    } catch (e) {
      log(`✗ ${c.card}: ${e.message}`);
    } finally {
      await sleep(300);
    }
    if ((i + 1) % 100 === 0) log(`  ${i + 1} checked, ${pool.length} good puzzles so far`);
  }
  return pool;
}

const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// prev: the lineup object from daily.json. Returns { v, daily, history, added, wiped }.
// first: the first day to fill when starting over (day 0 = 1 December 2026), so past days get puzzles too.
export function buildLineup(pool, prev, today, first = 0) {
  const fresh = !prev || prev.v !== LINEUP.VERSION;
  const daily = fresh ? {} : { ...prev.daily };
  const history = fresh ? [] : (prev.history || []).filter(([d]) => d >= today - LINEUP.NO_REPEAT_DAYS);
  for (const [d, e] of Object.entries(daily)) if (!history.some(([hd]) => hd === +d)) history.push([+d, e.card]);
  if (!pool.length) return { v: LINEUP.VERSION, daily, history, added: 0, wiped: false, empty: true };
  const used = new Set(history.map(([, n]) => n));
  const top = (e) => e && e.a[0] && e.a[0][0];
  let bag = shuffle(pool.filter((p) => !used.has(p.card)));
  let added = 0;
  for (let d = fresh ? Math.min(first, today) : today; d <= today + LINEUP.AHEAD; d++) {
    if (daily[d]) continue;
    if (!bag.length) bag = shuffle(pool.filter((p) => p.card !== daily[d - 1]?.card)); // every card used: allow repeats
    // avoid two days in a row whose top suspect is the same commander
    let i = bag.length - 1;
    while (i > 0 && top(bag[i]) === top(daily[d - 1])) i--;
    const e = bag.splice(i, 1)[0];
    daily[d] = { card: e.card, ...(e.slug ? { slug: e.slug } : {}), a: e.a };
    history.push([d, e.card]);
    added++;
  }
  history.sort((a, b) => a[0] - b[0]);
  return { v: LINEUP.VERSION, daily, history, added, wiped: fresh };
}

// ---- run on its own: node scripts/lineup.mjs ----
// Reads and writes public/data/ relative to the repo folder, so run it from there. Prints how many days were added.
if (process.argv[1] && /lineup\.mjs$/.test(process.argv[1].replace(/\\/g, "/"))) {
  const EPOCH = Date.UTC(2026, 11, 1);
  const p = {};
  new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" })
    .formatToParts(new Date()).forEach((x) => (p[x.type] = x.value));
  const today = Math.round((Date.UTC(+p.year, +p.month - 1, +p.day) - EPOCH) / 864e5);
  const CJ = "public/data/commanders.json", DJ = "public/data/daily.json";
  const cj = JSON.parse(await readFile(CJ, "utf8"));
  const dj = JSON.parse(await readFile(DJ, "utf8"));
  const pool = Array.isArray(cj.lineup) ? cj.lineup : [];
  if (!pool.length) { console.error("commanders.json has no Suspect Lineup pool yet. Run node scripts/build-commanders.mjs first."); process.exit(1); }
  const L = buildLineup(pool, dj.lineup, today);
  dj.lineup = { v: L.v, daily: L.daily, history: L.history };
  await writeFile(DJ, JSON.stringify(dj));
  console.log(`Suspect Lineup: ${L.added} new days from ${pool.length} puzzles${L.wiped ? " (old schedule replaced)" : ""}, covered through day ${today + LINEUP.AHEAD}.`);
}
