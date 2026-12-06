// Command Decision: the daily schedule of matchups (two commanders each; players pick the one they'd rather build).
//
// Each day has DAILY.PAIRS matchups, the same for everyone, chosen from the DAILY.TOP most-played commanders that have
// at least three EDHREC tags:
//   - the two commanders in a matchup share none of their top three tags (contrasting themes),
//   - and are similarly popular (the more popular one has at most DAILY.RANK_RATIO times the other's popularity rank),
//   - no color identity appears more than DAILY.MAX_PER_ID times in one day,
//   - and no commander is in the Daily twice within DAILY.NO_REPEAT_DAYS days.
// When the rules can't fill a day they're relaxed one at a time, so a day is never left short.
//
// Each scheduled day stores a frozen copy of its commanders, and days already in the schedule never change, so
// everyone gets the same matchups even when the data is rebuilt. The schedule runs DAILY.AHEAD days ahead and keeps
// DAILY.KEEP past days for the archive (kept short so daily.json stays small).
//
// Data written:  daily.json  decision: { v: 1, daily: { day: [[A, B], ...] } }
//   A, B: [name, EDHREC slug, color identity (WUBRG letters, "" = colorless), [[tag, % of decks], ...top 5], decks]
// The free-play pool is commanders.json itself: every commander has its top tags in "t".

export const DAILY = { PAIRS: 10, TOP: 300, RANK_RATIO: 3, MAX_PER_ID: 2, NO_REPEAT_DAYS: 30, AHEAD: 14, KEEP: 30, VERSION: 1 };

const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const freeze = (c) => [c.n, c.s, c.ci || "", c.t, c.decks];
const top3 = (c) => c.t.slice(0, 3).map((x) => x[0]);

function pairsForDay(eligible, banned) {
  // rules, from strict to relaxed
  const levels = [
    { ratio: DAILY.RANK_RATIO, perId: DAILY.MAX_PER_ID, tags: true },
    { ratio: DAILY.RANK_RATIO * 2, perId: DAILY.MAX_PER_ID, tags: true },
    { ratio: Infinity, perId: DAILY.MAX_PER_ID + 1, tags: true },
    { ratio: Infinity, perId: Infinity, tags: false },
  ];
  for (const L of levels) {
    for (let attempt = 0; attempt < 30; attempt++) {
      const used = new Set(banned), perId = {}, pairs = [];
      const pool = shuffle(eligible.filter((c) => !used.has(c.s)));
      for (const a of pool) {
        if (pairs.length >= DAILY.PAIRS) break;
        if (used.has(a.s) || (perId[a.ci] || 0) >= L.perId) continue;
        const ta = top3(a);
        const b = pool.find((c) => c !== a && !used.has(c.s) && (perId[c.ci] || 0) + (c.ci === a.ci ? 1 : 0) < L.perId &&
          Math.max(a.rank, c.rank) / Math.max(1, Math.min(a.rank, c.rank)) <= L.ratio &&
          (!L.tags || !top3(c).some((t) => ta.includes(t))));
        if (!b) continue;
        used.add(a.s); used.add(b.s);
        perId[a.ci] = (perId[a.ci] || 0) + 1; perId[b.ci] = (perId[b.ci] || 0) + 1;
        pairs.push(Math.random() < 0.5 ? [a, b] : [b, a]);
      }
      if (pairs.length === DAILY.PAIRS) return pairs;
    }
  }
  return null;
}

// commanders: the list from build-commanders.mjs (needs n, s, ci, rank, decks, t). prev: decision object from daily.json.
export function buildDecision(commanders, prev, today) {
  const daily = {};
  if (prev && prev.v === DAILY.VERSION) for (const [d, e] of Object.entries(prev.daily || {})) if (+d >= today - DAILY.KEEP) daily[d] = e;
  const eligible = commanders
    .filter((c) => c.rank && Array.isArray(c.t) && c.t.length >= 3)
    .sort((a, b) => a.rank - b.rank)
    .slice(0, DAILY.TOP);
  let added = 0;
  if (eligible.length >= DAILY.PAIRS * 2 + 10) {
    for (let d = today; d <= today + DAILY.AHEAD; d++) {
      if (daily[d]) continue;
      const banned = new Set();
      for (const [k, e] of Object.entries(daily)) if (Math.abs(+k - d) < DAILY.NO_REPEAT_DAYS) for (const p of e) for (const c of p) banned.add(c[1]);
      const pairs = pairsForDay(eligible, banned) || pairsForDay(eligible, new Set());
      if (!pairs) break;
      daily[d] = pairs.map(([a, b]) => [freeze(a), freeze(b)]);
      added++;
    }
  }
  return { v: DAILY.VERSION, daily, added };
}

// EDHREC commander page -> its top tags as [[tag, % of decks], ...], most common first.
export function tagsFromPage(page, decks, n = 5) {
  const list = page?.panels?.taglinks || page?.tag_counts || [];
  return list
    .filter((x) => x && x.value && x.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, n)
    .map((x) => [x.value, decks ? Math.round((x.count / decks) * 1000) / 10 : 0]);
}
