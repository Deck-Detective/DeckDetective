// Deck Detective Worker: serves the site's static files and the two small API routes for
// "How everyone did" (anonymous daily results stored in the D1 database bound as DB).
//
//   POST /api/result   body {"day": 5, "outcome": 2, "player": "<32 hex characters>"}
//        Records one finished daily case (outcome 0–5 = clues open when solved, 6 = lost) and returns the day's totals.
//        Only today's case is accepted (yesterday too, for players finishing just after midnight),
//        and each player ID counts once per day.
//   GET  /api/stats?day=5
//        Totals for one daily case.
//   POST /api/vote     body {"day": 5, "m": 3, "side": 1, "player": "<32 hex characters>"}
//        Records one Command Decision daily pick (matchup m = 0–9, side 0 = left commander, 1 = right) and returns
//        that day's counts. Same rules: only today's matchups (and yesterday's), each player counts once per matchup.
//   GET  /api/votes?day=5
//        Counts for one day's matchups: {"day": 5, "votes": [[left, right], ...10]}.
// Every other request goes to the static files.

const EPOCH = Date.UTC(2026, 11, 1); // case #1 = 1 December 2026, same as the game

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/result" && request.method === "POST") return record(request, env);
    if (url.pathname === "/api/stats" && request.method === "GET") return stats(url, env);
    if (url.pathname === "/api/vote" && request.method === "POST") return vote(request, env);
    if (url.pathname === "/api/votes" && request.method === "GET") return votes(url, env);
    if (url.pathname.startsWith("/api/")) return json({ error: "not found" }, 404);
    return env.ASSETS.fetch(request);
  },
};

function easternDay(date = new Date()) {
  const p = {};
  new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" })
    .formatToParts(date).forEach((x) => (p[x.type] = x.value));
  return Math.round((Date.UTC(+p.year, +p.month - 1, +p.day) - EPOCH) / 864e5);
}

async function record(request, env) {
  if (!env.DB) return json({ error: "not configured" }, 503);
  let body;
  try { body = await request.json(); } catch { return json({ error: "bad request" }, 400); }
  const day = Number(body?.day), outcome = Number(body?.outcome), player = String(body?.player || "");
  const today = easternDay();
  if (!Number.isInteger(day) || day < today - 1 || day > today) return json({ error: "only today's case counts" }, 400);
  if (!Number.isInteger(outcome) || outcome < 0 || outcome > 6) return json({ error: "bad outcome" }, 400);
  if (!/^[0-9a-f]{32}$/.test(player)) return json({ error: "bad player" }, 400);

  const first = await env.DB.prepare("INSERT OR IGNORE INTO submissions (day, player) VALUES (?, ?)").bind(day, player).run();
  if (first.meta.changes === 1) {
    await env.DB.prepare(
      "INSERT INTO results (day, outcome, n) VALUES (?, ?, 1) ON CONFLICT(day, outcome) DO UPDATE SET n = n + 1"
    ).bind(day, outcome).run();
  }
  return json(await totals(env.DB, day));
}

async function stats(url, env) {
  if (!env.DB) return json({ error: "not configured" }, 503);
  const day = Number(url.searchParams.get("day"));
  if (!Number.isInteger(day) || day < 0 || day > 100000) return json({ error: "bad day" }, 400);
  return json(await totals(env.DB, day), 200, "public, max-age=60");
}

async function totals(db, day) {
  const { results } = await db.prepare("SELECT outcome, n FROM results WHERE day = ?").bind(day).run();
  const dist = [0, 0, 0, 0, 0, 0, 0];
  for (const r of results || []) if (r.outcome >= 0 && r.outcome <= 6) dist[r.outcome] = r.n;
  return { day, total: dist.reduce((a, b) => a + b, 0), dist };
}

// ---- Command Decision votes ----
const PAIRS = 10;
async function vote(request, env) {
  if (!env.DB) return json({ error: "not configured" }, 503);
  let body;
  try { body = await request.json(); } catch { return json({ error: "bad request" }, 400); }
  const day = Number(body?.day), m = Number(body?.m), side = Number(body?.side), player = String(body?.player || "");
  const today = easternDay();
  if (!Number.isInteger(day) || day < today - 1 || day > today) return json({ error: "only today's matchups count" }, 400);
  if (!Number.isInteger(m) || m < 0 || m >= PAIRS) return json({ error: "bad matchup" }, 400);
  if (side !== 0 && side !== 1) return json({ error: "bad side" }, 400);
  if (!/^[0-9a-f]{32}$/.test(player)) return json({ error: "bad player" }, 400);
  const first = await env.DB.prepare("INSERT OR IGNORE INTO vote_submissions (day, matchup, player) VALUES (?, ?, ?)").bind(day, m, player).run();
  if (first.meta.changes === 1) {
    await env.DB.prepare(
      "INSERT INTO votes (day, matchup, side, n) VALUES (?, ?, ?, 1) ON CONFLICT(day, matchup, side) DO UPDATE SET n = n + 1"
    ).bind(day, m, side).run();
  }
  return json(await voteTotals(env.DB, day));
}

async function votes(url, env) {
  if (!env.DB) return json({ error: "not configured" }, 503);
  const day = Number(url.searchParams.get("day"));
  if (!Number.isInteger(day) || day < 0 || day > 100000) return json({ error: "bad day" }, 400);
  return json(await voteTotals(env.DB, day), 200, "public, max-age=30");
}

async function voteTotals(db, day) {
  const { results } = await db.prepare("SELECT matchup, side, n FROM votes WHERE day = ?").bind(day).run();
  const v = Array.from({ length: PAIRS }, () => [0, 0]);
  for (const r of results || []) if (r.matchup >= 0 && r.matchup < PAIRS && (r.side === 0 || r.side === 1)) v[r.matchup][r.side] = r.n;
  return { day, votes: v };
}

function json(body, status = 200, cache = "no-store") {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": cache },
  });
}
