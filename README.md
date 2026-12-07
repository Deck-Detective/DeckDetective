# Deck Detective

![AI-DECLARATION: auto](https://img.shields.io/badge/䷼%20AI--DECLARATION-auto-ede9fe?labelColor=ede9fe)

Daily guessing games for Magic: The Gathering Commander players, built on EDHREC data.

- **Deck Detective** (the home page): you're shown a commander's ten highest-lift cards and have to name the commander.
- **Suspect Lineup** (`lineup.html`): you're shown one card and have to name as many as you can of the commanders whose decks run it most.
- **Command Decision** (`decision.html`): you're shown two commanders at a time and pick the one you'd rather build. It learns your taste and recommends commanders to build.

The menu button left of the title opens a drawer that switches between the games. Each entry shows whether you've finished that game's daily today. When you finish a round, **Up next** suggests something else to play: first any daily you haven't done today, then modes you haven't tried, then the other game.

## How to play

1. **Study the evidence.** Each of the ten cards shows its **lift**: how many times more often it appears in this commander's decks than you'd expect from its overall popularity. A card with 44x lift is a strong clue.
2. **Make a guess.** Search any commander, check its card, then submit.
3. **Use the clues.** Every wrong guess, or pressing **Next clue**, opens the next clue:
   1. Color identity
   2. Mana cost
   3. Set · Year of its first printing (e.g. `LCC · 2023`)
   4. Type line
   5. Rules text (with the name blanked out)
   6. Card details. If this one opens, the case goes cold and you lose. On the last clue the button becomes **Give up** and asks for a second tap, so a stray tap can't end the round.

On a keyboard: `/` search, `N` next hint, `←` `→` past cases, `I` Infinite, `S` Survival, `D` Daily.

### Modes

- **Daily**: one commander for everyone, changing at midnight US Eastern time. You get one try, your progress is saved if you reload, and you can copy a spoiler-free result to share.
- **Past cases**: in Daily mode, the case picker (or the ‹ › buttons) lets you play any earlier daily. Your progress on each is saved, and each case has its own link, like `#case-3`. Past cases don't count toward daily stats or streaks.
- **Infinite**: random commanders, as many as you like, at three difficulties: **Easy** (the 250 most-played commanders), **Normal** (the top 1,000) and **Hard** (the full list). You can also limit it to an exact color identity, like mono-green or Simic. Today's daily never comes up here, so it can't be spoiled. Link straight to it with `#infinite`.
- **Survival**: keep solving random commanders until you lose one, then share how long your run was. It uses the same difficulty and color settings as Infinite and has its own stats (current run, best run). Link: `#survival`.

Finished dailies can be shared with a spoiler-free result and a link to the case; on phones this opens the share menu.

After a daily there's a short **Bonus round**: three multiple-choice questions about the commander (how popular it is on EDHREC, its current price, and its original rarity). The matching rows in Card details stay hidden until each question is answered, and the score is added to the shared result as stars.

A daily solved on its own day gets a gold ★ in the case picker and on the profile. Past cases solved later get a plain ✓.

### Suspect Lineup

You get one card, plus a lineup of up to 15 hidden suspects: the commanders whose EDHREC decks run that card most, by share of their decks. Each hidden suspect shows that share, so you know how strong the link is. Name commanders one at a time. A right name reveals that suspect with its share and number of decks. A wrong name is a miss. The lineup closes after **three misses**, when you've found everyone, or when you press **I'm done** (it asks for a second tap). Then every suspect is revealed, each linking to its EDHREC page.

- **Daily**: one card for everyone, changing at midnight US Eastern. Your progress is saved, past lineups stay playable from the picker (`#lineup-6` links to lineup #6), and only lineups played on their own day count toward stats. The shared result shows how many you found, without naming them.
- **Endless**: random cards, as many as you like (`lineup.html#endless`). Today's daily card never comes up here.

How cards and suspects are chosen is described under **Data** below. On the keyboard: `/` search, `←` `→` past lineups, `D` Daily, `E` Endless.

### Command Decision

Two commanders sit side by side, each with its art, colors and top three EDHREC tags. Pick the one you'd rather build (tap it, or press `←` / `→`), or **Skip** when you don't know either. Every pick feeds one long-running **taste profile**: a score for each color, color identity and tag. The winner's go up and the loser's go down, anything the two share doesn't move, and older picks fade (halving about every 45 days) so the profile follows your current taste. The profile is saved with your progress and synced when signed in.

- **Daily**: the same ten matchups for everyone, new at midnight US Eastern, chosen by the build script from the 300 most-played commanders (contrasting themes, similar popularity, a spread of color identities, no commander twice within 30 days). After each pick you see what share of players picked the same commander (see [Community results](#community-results)). Past dailies stay playable (`#decide-6`), but only picks made on the day are votes. Once a day is over, picks that matched the majority count toward *Voice of the people*, the others toward *Contrarian*.
- **Free play** (`decision.html#free`): endless matchups from the full commander list, chosen to learn the most from each pick. A new profile starts with pairs that have nothing in common; after that, a good fit for your profile faces a near-miss that differs only in colors or only in theme. About one pair in five is a random wildcard, every 15 picks your two favorites from the session meet in a final, commanders you've seen recently don't come back, and ones you've passed on three times only return as wildcards. **See my results** shows your profile in words, your champion (the commander you've picked over the most others) and five commanders to build, at least two of which you haven't been shown, never ones you keep passing on.

On the keyboard: `←` `→` pick, `S` skip, `D` Daily, `F` Free play. The profile page has a Command Decision section with your taste, champion and recommendations, and a **Start over** button that clears the taste profile.

### Profile and achievements

The **profile page** (`profile.html`, opened from **Profile** in the header, your name once signed in, or by tapping your stats) has everything about your play in one place:

- Your name and account status, and totals across all modes (cases solved, daily streak, best Survival run, achievements).
- **Achievements**: 34 tiered sets with Bronze, Silver, Gold and Platinum targets (for example *Sharp eye*: solve 1 / 10 / 50 / 200 cases with no clues open, or *Photographic memory*: find 3 / 5 / 8 / 12 suspects in one lineup), 16 for Deck Detective (by mode, plus "any mode"), nine for Suspect Lineup and nine for Command Decision, plus 11 secret ones that stay hidden until earned. In Infinite and Survival, rounds with a color filter are practice and earn no achievements, and Easy only counts toward the Infinite and Survival sets (not the "any mode" ones, color identities or secrets); the game says so under the settings. The Daily always counts. Every achievement is worth points toward an **achievement score**: a tier is worth 10 / 25 / 50 / 100 points (Bronze to Platinum), times 2 for sets marked Hard and 3 for Very hard; secrets are worth 10 to 75 points each, and color identities 10 to 25 depending on how many colors they have. The profile shows the score, the maximum, and the points on every card and game.
- **Color identities**: a collection of all 32 color identities (the five colors and colorless, the 10 guilds, the 10 three-color groups such as Esper and Temur, the five four-color groups and five-color). Each one is collected by solving a commander of that identity in Deck Detective. Each shows its progress toward the next tier. A message pops up in the game when you reach a new tier.
- A stats section for each mode of each game: played, win rate, streaks and a clues-used chart (runs for Survival; share of suspects found for Suspect Lineup), and for the dailies the last 30 days, each linking to that day.
- Account settings when signed in: profile name, sync status, sign out and delete account.

The profile is private. There are no public profiles or leaderboards.

After a daily, **How everyone did** shows how many players finished that case, how many solved it, and how many clues they needed (see [Community results](#community-results)).

Stats (played, win rate, streak, best) are kept separately for each mode, in the player's browser storage with a cookie as backup.

**Accounts are optional.** Players can sign in with Discord, Google or Twitch (no passwords) to sync their stats, achievements and past cases across devices, and set a profile name. Without an account the game works exactly the same, and nothing leaves the browser except the anonymous daily result described below. See `privacy.html`, linked in the footer, for the full details, and [Accounts](#accounts) for setup.

## How it works

The site is plain static files with no build step: the game pages, the profile page, one shared script and two stylesheets. The only server code is a small Cloudflare Worker for the optional community results and votes. Everything the site serves lives in `public/`; the rest of the repo builds the data, sets up the databases or documents things.

```
public/           the website, served as-is
  index.html, lineup.html, decision.html, profile.html, privacy.html
  css/            site.css, table.css
  js/             core.js
  data/           commanders.json, daily.json (written by the weekly build)
  icons/          favicon.svg, favicon-32.png, apple-touch-icon.png
worker/           the Worker: /api routes for results and votes
scripts/          the weekly data build
db/               database setup: schema.sql (Cloudflare D1), supabase.sql (accounts)
design/           source artwork, not served
.github/          the weekly GitHub Action
wrangler.jsonc    Cloudflare config
```

| File | What it is |
|---|---|
| `public/index.html` | Deck Detective, the home page: its markup and game logic. |
| `public/lineup.html` | Suspect Lineup: its markup and game logic. |
| `public/decision.html` | Command Decision: its markup and game logic (the taste profile itself is in `js/core.js`). |
| `public/profile.html` | The profile page: today's dailies, your numbers, achievements and score, per-mode stats and account settings. |
| `public/privacy.html` | The privacy page: what's stored in the browser, what's sent to the server, and the outside services used. |
| `public/js/core.js` | Shared by every page: saved progress, dates, the lists of games and modes, achievements and points, the games menu, "Up next", Scryfall helpers, the commander search box, the card viewer, and accounts. |
| `public/css/site.css` | Shared base styles and components for every page. |
| `public/css/table.css` | The site's look, loaded after `site.css`: colors, type, the game layout (case panel and playmat, with one mat color per mode) and the menu drawer. |
| `public/data/daily.json` | The daily schedules for all three games (small, so the dailies load fast). Generated by the build script. |
| `public/data/commanders.json` | The full commander list, only downloaded for Infinite, Survival, Endless and Free play. Generated by the build script. |
| `public/icons/` | Site icons: a simplified favicon for browser tabs, and the full icon for home screens. |
| `scripts/build-commanders.mjs` | Builds `public/data/commanders.json` and `public/data/daily.json` from Scryfall and EDHREC. Run it from the repo folder. |
| `scripts/lineup.mjs` | Builds Suspect Lineup's puzzles (the Endless pool, stored in `commanders.json`) and its daily schedule. Run by the build script, or on its own with `node scripts/lineup.mjs` to refill the schedule from the current pool without fetching anything. |
| `scripts/decision.mjs` | Builds Command Decision's daily matchups, and reads each commander's top EDHREC tags. Run by the build script. |
| `scripts/lineup-ban.txt` | Cards that never appear in Suspect Lineup, one per line. Add any card that feels unfair; it's gone from the next build. |
| `worker/index.js` | The Worker: answers `/api/result` and `/api/stats` (anonymous daily results), `/api/vote` and `/api/votes` (Command Decision's daily votes), and hands every other request to the files in `public/`. |
| `wrangler.jsonc` | Cloudflare config: the Worker, the site folder (`public/`), and the D1 database binding. |
| `db/schema.sql` | Database tables for those results and votes (Cloudflare D1). |
| `db/supabase.sql` | Database setup for accounts (Supabase). |
| `.github/workflows/build-commanders.yml` | Runs the build every Monday and commits the result. |
| `design/app-icon.png`, `design/app-icon.svg` | The full 1024×1024 app icon (used for the Discord sign-in app), and its source. |
| `design/social-preview.png`, `design/social-preview.svg` | The 1280×640 social preview (the image shown when the repo is linked), and its source. |

### Data

- **Commander list.** The build script walks Scryfall's commanders in EDHREC popularity order and fetches each one's EDHREC page data. It keeps the top 10 "High Lift Cards" plus the first printing's set, year and rarity. Commanders with fewer than 10 High Lift cards or too few decks are skipped. The default list is the 2,000 most-played commanders.
- **Daily schedule.** The script also keeps a schedule 60 days ahead, with one commander per day picked from the 500 most-played and no repeats within a year. Two rules keep the colors varied: the same color identity never comes back within 3 days, and no more than 2 days in a row have the same number of colors (so never three mono-color dailies in a row, or three two-color ones, and so on). Each scheduled day stores a frozen copy of that commander's data. Past days, today and tomorrow are never changed, so every player gets the same daily even when the list updates. Days further ahead are only swapped if they break one of the color rules.
- **Suspect Lineup.** While reading the commander pages, the script notes every card that at least 3 commanders run in 20%+ of their decks with a clear EDHREC synergy (they play it much more than other decks of their colors). That keeps staples like Sol Ring out, since they're in every deck, and `scripts/lineup-ban.txt` catches anything that slips through. For the top candidates it then reads the card's own EDHREC page, whose "Top Commanders" list has every commander that runs it. Suspects are ranked by share of their decks, counted as if each commander had 500 more decks without the card: a 400-deck commander at 80% still makes the lineup but can't top a 36,000-deck commander at 63%, and a huge commander that only plays the card in 10% of its decks stays out. Up to 15 suspects are kept (at least 30 decks running the card each), and a card needs at least 5 suspects, with the top one running it in 30%+ of its decks. The good cards form the Endless pool (in `commanders.json` under `lineup`); one per day is scheduled 60 days ahead in `daily.json` under `lineup`, frozen like the main daily, with no repeats within a year.
- **Command Decision.** Each commander's top five EDHREC tags (with the share of its decks that carry each) are saved in `commanders.json` as `t`; they come with the commander pages the script already reads. The daily matchups (ten a day, frozen like the other dailies) are scheduled 14 days ahead in `daily.json` under `decision`, and the last 30 days are kept for the archive, so the file stays small.
- **In the browser.** The game loads the small `daily.json` and looks up today's date in US Eastern time to find the daily. Card images, search, hints and card details come live from the [Scryfall API](https://scryfall.com/docs/api). The full `commanders.json` is only downloaded when you open Infinite. If the data can't be loaded (for example when you open `index.html` straight from disk), the game falls back to a small built-in list of 25 commanders.

### Weekly update

The GitHub Action runs every Monday at 8:00 AM UTC (3:00 AM EST, or 4:00 AM while daylight saving time is in effect). You can also start it by hand from the **Actions** tab with **Run workflow**. It takes about 25–30 minutes because it waits between requests to be polite to EDHREC. When the list changes, it commits the new `commanders.json` and `daily.json`, and the site redeploys from that commit.

## Running it locally

The pages fetch their data, so serve the `public` folder rather than opening the files directly:

```sh
# from the repo folder, either:
python -m http.server 8000 --directory public
npx serve public
```

Then open <http://localhost:8000>.

To rebuild the commander list yourself (Node 18 or newer, no packages needed):

```sh
node scripts/build-commanders.mjs
```

Options are set with environment variables:

| Variable | Default | Meaning |
|---|---|---|
| `COUNT` | `2000` | How many commanders to include |
| `MIN_DECKS` | `100` | Skip commanders with fewer EDHREC decks than this |
| `DAILY_TOP` | `500` | Daily commanders are picked from this many most-played |
| `DAILY_AHEAD` | `60` | How many days ahead the daily schedule is filled |

If a run collects fewer than 25 commanders, the script exits without touching the existing file.

## Community results

"How everyone did" uses a Cloudflare D1 database through the Worker in `worker/index.js`. The game works without it, and the panel just stays hidden until it's set up.

1. In the Cloudflare dashboard, create a D1 database (for example `deckdetective`).
2. Open the database's console and run the contents of `db/schema.sql` (two statements; if the console only runs one at a time, run each line separately). It creates two tables:
   - `results` counts players per daily case and outcome (`day` is the case number minus 1; `outcome` 0–5 is the number of clues open when solved, 6 is lost).
   - `submissions` holds one row per player ID per day, so each browser is only counted once.
   - `votes` counts Command Decision daily picks per day, matchup (0–9) and side (0 = left, 1 = right).
   - `vote_submissions` holds one row per player ID per matchup per day, so each browser votes once on each matchup.

   Already set up before Command Decision existed? Run just the two `votes` lines from `db/schema.sql` in the console.
3. Put the database's name and ID (from its overview page) in the `d1_databases` section of `wrangler.jsonc`, with the binding name `DB`.
4. Push. The next deploy connects the database. (The dashboard's Bindings page can't add bindings to a Worker that only has static files; the config file is what adds them.)

How it counts:

- When a player finishes **today's** daily, the game sends the outcome (solved with 0–5 clues, or lost) once. Past cases played later aren't counted.
- Each pick in **today's** Command Decision matchups is sent once (skips aren't), and the answer is that day's vote counts, which the game shows as "61% picked …".
- Each browser gets a random ID, stored with its stats, so the same player is only counted once per day. The ID isn't linked to anything else, and no names, IP addresses or other personal data are stored.
- A determined person could still inflate these numbers. It's meant as a friendly snapshot.

## Accounts

Sign-in and synced progress use [Supabase](https://supabase.com). Until `SB_URL` and `SB_KEY` are filled in near the top of the accounts part of `public/js/core.js`, there's no sign-in and the site never contacts Supabase. The Supabase library is loaded from jsDelivr, and only for players who sign in.

### Setup

1. **Database.** In the Supabase dashboard, open **SQL Editor**, paste in all of `db/supabase.sql` and run it. It creates:
   - `profiles`: one row per player with their profile name (optional) and a copy of their saved progress. Players can only read and change their own row.
   - `delete_account`, the function behind **Delete account**.
   - `guard_identity_link`, a safeguard for **Ways to sign in**: it refuses to add a sign-in to an existing account when the provider hasn't verified that sign-in's email and it differs from the account's email.
   It also removes the leaderboard tables and functions from earlier versions, if they're there.
2. **Site address.** Under **Authentication → URL Configuration**, set the **Site URL** to the game's address (for example `https://deckdetective.com`), and add the same address with a trailing slash to **Redirect URLs**. Add `http://localhost:8000/` as well if you want to test sign-in locally.
3. **Discord.**
   1. In Supabase, open **Authentication → Sign In / Providers → Discord** and copy the **Callback URL** (it looks like `https://<project-ref>.supabase.co/auth/v1/callback`).
   2. At [discord.com/developers/applications](https://discord.com/developers/applications), create a **New Application** (its name and icon are what players see). Under **OAuth2**, add the callback URL as a redirect and save. Copy the **Client ID** and reset/copy the **Client Secret**.
   3. Back in Supabase, turn Discord on and paste in the Client ID and Client Secret.
4. **Google.**
   1. In the [Google Cloud console](https://console.cloud.google.com/), create a project and set up the OAuth consent screen (Google Auth Platform): app name, support email, the game's domain, and the privacy page (`https://<your domain>/privacy.html`) as the privacy policy. Add your domain and `<project-ref>.supabase.co` as authorized domains. Choose **External**, and publish the app (rather than leaving it in testing) so anyone can sign in. The game only asks for the basic email and profile scopes.
   2. Create an OAuth client of type **Web application**. Add the game's address under authorized JavaScript origins and the Supabase callback URL under authorized redirect URIs. Copy the Client ID and Client Secret.
   3. In Supabase, open **Sign In / Providers → Google**, turn it on and paste them in.
   4. Optional: verify the app's branding (Google Auth Platform → **Branding** → **Verify Branding**; the domain must be verified in Google Search Console first). Then Google's sign-in screen shows "Deck Detective" instead of the Supabase address.
5. **Twitch.**
   1. At [dev.twitch.tv/console](https://dev.twitch.tv/console), register an application (its name is what players see). Add the Supabase callback URL as an OAuth redirect URL, set the category to Website Integration, and copy the **Client ID** and a new **Client Secret**.
   2. In Supabase, open **Sign In / Providers → Twitch**, turn it on and paste them in.
6. **Turn it on in the game.** From **Project Settings** in Supabase, copy the **Project URL** and the **publishable key** (starts with `sb_publishable_`). Put them in `SB_URL` and `SB_KEY` in `public/js/core.js` and push. Both are designed to be public. Never put the secret key (or the old `service_role` key) in the site.

Client secrets only go into the Supabase dashboard. They never go in this repo.

### How it works

- **Sign-in** sends the player to Discord, Google or Twitch and back (the PKCE flow). It always returns to the game's address, the one allowed in Supabase. If sign-in started on the profile page, the game forwards the player back there.
- **Syncing.** On sign-in and on each page load, the site fetches the account's copy, merges it with what's on the device and saves the result in both places. It syncs again after every finished game. Merging never throws anything away: case progress keeps the finished (or furthest along) version, stats keep the copy with more games played, achievement counters keep the higher number, and earned achievements are combined.
- **Ways to sign in** (Profile → Account): players can add the other provider to their account, or remove one as long as another remains. This uses Supabase's manual linking, so turn on **Allow manual linking** under **Authentication → Sign In / Providers**. Signing in with a different provider that has the same verified email links to the same account automatically.
- **Deleting an account** (Profile → Account) removes the account and its synced copy. Progress on the device stays.
- **Names** must be 3–20 characters (letters, numbers, spaces, `.`, `_`, `-`). They're only shown to the player themselves.

## Adding a game mode or achievement

Every page reads the same lists in `public/js/core.js`:

- **Games.** Each entry in `GAMES` (id, name, blurb, page and its daily mode) appears in the games menu on every page. A new game is a new page that loads `css/site.css`, `css/table.css` and `js/core.js`, includes `<nav class="side" id="side">` next to its `<main>`, and calls `drawNav("its id")`. `dailyDone()` tells the menu and "Up next" whether its daily is finished.
- **Modes.** Each entry in `MODES` has an id, the game it belongs to, a name, a short blurb, a link, a `kind` and a `stats()` function that returns its saved record. The profile page builds a section for every entry, grouped by game: `"classic"` modes (solve or lose each case) get played, win rate, streaks and a clues-used chart; `"run"` modes (keep going until you lose, like Survival) get current run, best run, runs and solved; `"score"` modes (find as many answers as you can, like Suspect Lineup) get played, share found, perfect rounds and a chart of how much was found. `"pick"` modes (Command Decision) get their own section: daily plays and how often you sided with the crowd, or your picks, taste, champion and recommendations. A new mode needs its save record added to `cleanSave` (and to `mergeSaves` for syncing), an entry in `MODES`, and its game logic and tab on its game's page. "Up next" picks it up automatically.
- **Achievements.** Each tiered set in `ACH` has a name, a group (the heading it's shown under), four targets, a `metric()` that returns a number that only goes up, and a `goal(n)` sentence. Secrets in `SECRETS` are one-off flags set in `noteResult()`. Earned tiers are stored in `S.ach`, so new sets are awarded automatically (and retroactively, where the numbers already exist) the next time someone plays or opens their profile.

## Deployment

The site runs as a Cloudflare Worker named `deckdetective`, connected to this repository with Workers Builds. Deploys use `wrangler.jsonc`: the `public/` folder is served as static files, and the Worker only runs for `/api/*`. There's no build step; the deploy command is `npx wrangler deploy`. Every push to `main`, including the weekly Action's commit, redeploys automatically.

## AI disclosure

This project was built with substantial AI assistance. See [AI-DECLARATION.md](AI-DECLARATION.md) for what was done by the author and what by AI.

## License

The code in this repository is released under the [MIT License](LICENSE). That covers the game's own code only. Card names, images and other Magic: The Gathering material belong to Wizards of the Coast, and card data comes from EDHREC and Scryfall under their own terms.

## Credits

- High Lift card data from [EDHREC](https://edhrec.com).
- Card search, images and details from the [Scryfall API](https://scryfall.com/docs/api).

Deck Detective is unofficial Fan Content permitted under the [Fan Content Policy](https://company.wizards.com/en/legal/fancontentpolicy). Not approved/endorsed by Wizards. Portions of the materials used are property of Wizards of the Coast. ©Wizards of the Coast LLC.
