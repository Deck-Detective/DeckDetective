// Builds commanders.json for Deck Detective: the most-played commanders (Scryfall's EDHREC order)
// with each one's top 10 EDHREC "High Lift Cards".
//
// Run:  node scripts/build-commanders.mjs          (Node 18+, no packages)
// Options (environment variables): COUNT=2000  MIN_DECKS=100
// Takes roughly 15–20 minutes for 2000 commanders, because it waits between requests to be polite to EDHREC.

import { writeFile } from "node:fs/promises";

const TARGET = Number(process.env.COUNT || 2000);
const MIN_DECKS = Number(process.env.MIN_DECKS || 100); // skip commanders with too few decks for a meaningful list
const OUT = "commanders.json";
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
async function* candidates() {
  let url = "https://api.scryfall.com/cards/search?order=edhrec&unique=cards&q=" +
    encodeURIComponent("is:commander game:paper -t:background");
  while (url) {
    const page = await getJSON(url);
    if (!page) return;
    for (const c of page.data) yield c.name;
    url = page.has_more ? page.next_page : null;
    await sleep(150);
  }
}

const commanders = [];
let skipped = 0;

for await (const name of candidates()) {
  if (commanders.length >= TARGET) break;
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
    c: cards.map((c) => [c.name, round((c.num_decks / c.potential_decks) * 100), round(c.lift)]),
  });
  if (commanders.length % 50 === 0) console.log(`${commanders.length} commanders so far (${skipped} skipped)`);
}

// Never replace a good file with a broken run.
if (commanders.length < 25) {
  console.error(`Only got ${commanders.length} commanders — leaving ${OUT} unchanged.`);
  process.exit(1);
}

await writeFile(OUT, JSON.stringify({ updated: new Date().toISOString(), commanders }));
console.log(`Wrote ${commanders.length} commanders to ${OUT} (${skipped} skipped).`);
