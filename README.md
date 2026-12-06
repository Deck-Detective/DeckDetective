# Deck Detective

![AI-DECLARATION: auto](https://img.shields.io/badge/䷼%20AI--DECLARATION-auto-ede9fe?labelColor=ede9fe)

A daily guessing game for Magic: The Gathering Commander players. You're shown the ten cards that turn up far more often in one commander's decks than anywhere else, and you have to name the commander.

## How to play

1. **Study the evidence.** Each of the ten cards shows its **lift**: how many times more often it appears in this commander's decks than you'd expect from its overall popularity. A card with 44x lift is a strong clue.
2. **Make a guess.** Search any commander, check its card, then submit.
3. **Use the clues.** Every wrong guess, or pressing **Next hint**, opens the next clue:
   1. Color identity
   2. Mana cost
   3. Set · Year of its first printing (e.g. `LCC · 2023`)
   4. Type line
   5. Rules text (with the name blanked out)
   6. Card details. If this one opens, the case is closed and you lose. On the last clue the button becomes **Give up** and asks for a second tap, so a stray tap can't end the round.

On a keyboard: `/` search, `N` next hint, `←` `→` past cases, `I` Infinite, `S` Survival, `D` Daily.

### Modes

- **Daily**: one commander for everyone, changing at midnight US Eastern time. You get one try, your progress is saved if you reload, and you can copy a spoiler-free result to share.
- **Past cases**: in Daily mode, the case picker (or the ‹ › buttons) lets you play any earlier daily. Your progress on each is saved, and each case has its own link, like `#case-3`. Past cases don't count toward daily stats or streaks.
- **Infinite**: random commanders, as many as you like, at three difficulties: **Easy** (the 250 most-played commanders), **Normal** (the top 1,000) and **Hard** (the full list). You can also limit it to an exact color identity, like mono-green or Simic. Today's daily never comes up here, so it can't be spoiled. Link straight to it with `#infinite`.
- **Survival**: keep solving random commanders until you lose one, then share how long your run was. It uses the same difficulty and color settings as Infinite and has its own stats (current run, best run). Link: `#survival`.

Finished dailies can be shared with a spoiler-free result and a link to the case; on phones this opens the share menu.

After a daily there's a short **Bonus round**: three multiple-choice questions about the commander (how popular it is on EDHREC, its current price, and its original rarity). The matching rows in Card details stay hidden until each question is answered, and the score is added to the shared result as stars.

A daily solved on its own day gets a gold ★ in the case picker and on the profile. Past cases solved later get a plain ✓.

### Profile and achievements

The **profile page** (`profile.html`, opened from **Profile** in the header, your name once signed in, or by tapping your stats) has everything about your play in one place:

- Your name and account status, and totals across all modes (cases solved, daily streak, best Survival run, achievements).
- **Achievements**: 14 tiered sets with Bronze, Silver, Gold and Platinum targets (for example *Sharp eye*: solve 1 / 10 / 50 / 200 cases with no clues open), plus 5 secret ones that stay hidden until earned. Each shows its progress toward the next tier. A message pops up in the game when you reach a new tier.
- A stats section for each game mode: played, win rate, streaks and a clues-used chart (or runs for Survival), and for Daily the last 30 cases, each linking to that case.
- Account settings when signed in: profile name, sync status, sign out and delete account.

The profile is private. There are no public profiles or leaderboards.

After a daily, **How everyone did** shows how many players finished that case, how many solved it, and how many clues they needed (see [Community results](#community-results)).

Stats (played, win rate, streak, best) are kept separately for each mode, in the player's browser storage with a cookie as backup.

**Accounts are optional.** Players can sign in with Discord or Google (no passwords) to sync their stats, achievements and past cases across devices, and set a profile name. Without an account the game works exactly the same, and nothing leaves the browser except the anonymous daily result described below. See `privacy.html`, linked in the footer, for the full details, and [Accounts](#accounts) for setup.

## How it works

The site is plain static files with no build step: the game page, the profile page, one shared script and one shared stylesheet. The only server code is a small Cloudflare Worker for the optional community results.

| File | What it is |
|---|---|
| `index.html` | The game: its markup and the game logic. |
| `profile.html` | The profile page: overview, achievements, per-mode stats and account settings. |
| `js/core.js` | Shared by both pages: saved progress, dates, the list of game modes, achievements, and sign-in and sync. |
| `css/site.css` | Shared styles for both pages. |
| `privacy.html` | The privacy page: what's stored in the browser, what's sent to the server, and the outside services used. |
| `daily.json` | The daily schedule (small, so the daily loads fast). Generated by the build script. |
| `commanders.json` | The full commander list, only downloaded for Infinite. Generated by the build script. |
| `scripts/build-commanders.mjs` | Builds `commanders.json` and `daily.json` from Scryfall and EDHREC. |
| `worker/index.js` | The Worker: answers `/api/result` and `/api/stats` (anonymous daily results) and hands every other request to the site's files. |
| `wrangler.jsonc` | Cloudflare config: the Worker, the site files, and the D1 database binding. |
| `.assetsignore` | Repo files that aren't published as part of the site. |
| `schema.sql` | Database tables for those results (Cloudflare D1). |
| `supabase.sql` | Database setup for accounts (Supabase). |
| `.github/workflows/build-commanders.yml` | Runs the build every Monday and commits the result. |
| `favicon.svg`, `favicon-32.png`, `apple-touch-icon.png` | Site icons: a simplified favicon for browser tabs, and the full icon for home screens. |
| `app-icon.png`, `app-icon.svg` | The full 1024×1024 app icon (used for the Discord sign-in app), and its source. |

### Data

- **Commander list.** The build script walks Scryfall's commanders in EDHREC popularity order and fetches each one's EDHREC page data. It keeps the top 10 "High Lift Cards" plus the first printing's set, year and rarity. Commanders with fewer than 10 High Lift cards or too few decks are skipped. The default list is the 2,000 most-played commanders.
- **Daily schedule.** The script also keeps a schedule 60 days ahead, with one commander per day picked from the 500 most-played and no repeats within a year. Two rules keep the colors varied: the same color identity never comes back within 3 days, and no more than 2 days in a row have the same number of colors (so never three mono-color dailies in a row, or three two-color ones, and so on). Each scheduled day stores a frozen copy of that commander's data. Past days, today and tomorrow are never changed, so every player gets the same daily even when the list updates. Days further ahead are only swapped if they break one of the color rules.
- **In the browser.** The game loads the small `daily.json` and looks up today's date in US Eastern time to find the daily. Card images, search, hints and card details come live from the [Scryfall API](https://scryfall.com/docs/api). The full `commanders.json` is only downloaded when you open Infinite. If the data can't be loaded (for example when you open `index.html` straight from disk), the game falls back to a small built-in list of 25 commanders.

### Weekly update

The GitHub Action runs every Monday at 8:00 AM UTC (3:00 AM EST, or 4:00 AM while daylight saving time is in effect). You can also start it by hand from the **Actions** tab with **Run workflow**. It takes about 15–20 minutes because it waits between requests to be polite to EDHREC. When the list changes, it commits the new `commanders.json` and `daily.json`, and the site redeploys from that commit.

## Running it locally

The page fetches `commanders.json`, so serve the folder rather than opening the file directly:

```sh
# from the repo folder, either:
python -m http.server 8000
npx serve .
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
2. Open the database's console and run the contents of `schema.sql` (two statements; if the console only runs one at a time, run each line separately). It creates two tables:
   - `results` counts players per daily case and outcome (`day` is the case number minus 1; `outcome` 0–5 is the number of clues open when solved, 6 is lost).
   - `submissions` holds one row per player ID per day, so each browser is only counted once.
3. Put the database's name and ID (from its overview page) in the `d1_databases` section of `wrangler.jsonc`, with the binding name `DB`.
4. Push. The next deploy connects the database. (The dashboard's Bindings page can't add bindings to a Worker that only has static files; the config file is what adds them.)

How it counts:

- When a player finishes **today's** daily, the game sends the outcome (solved with 0–5 clues, or lost) once. Past cases played later aren't counted.
- Each browser gets a random ID, stored with its stats, so the same player is only counted once per day. The ID isn't linked to anything else, and no names, IP addresses or other personal data are stored.
- A determined person could still inflate these numbers. It's meant as a friendly snapshot.

## Accounts

Sign-in and synced progress use [Supabase](https://supabase.com). Until `SB_URL` and `SB_KEY` are filled in near the top of the accounts part of `js/core.js`, there's no sign-in and the site never contacts Supabase. The Supabase library is loaded from jsDelivr, and only for players who sign in.

### Setup

1. **Database.** In the Supabase dashboard, open **SQL Editor**, paste in all of `supabase.sql` and run it. It creates:
   - `profiles`: one row per player with their profile name (optional) and a copy of their saved progress. Players can only read and change their own row.
   - `delete_account`, the function behind **Delete account**.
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
5. **Turn it on in the game.** From **Project Settings** in Supabase, copy the **Project URL** and the **publishable key** (starts with `sb_publishable_`). Put them in `SB_URL` and `SB_KEY` in `js/core.js` and push. Both are designed to be public. Never put the secret key (or the old `service_role` key) in the site.

Client secrets only go into the Supabase dashboard. They never go in this repo.

### How it works

- **Sign-in** sends the player to Discord or Google and back (the PKCE flow). It always returns to the game's address, the one allowed in Supabase. If sign-in started on the profile page, the game forwards the player back there.
- **Syncing.** On sign-in and on each page load, the site fetches the account's copy, merges it with what's on the device and saves the result in both places. It syncs again after every finished game. Merging never throws anything away: case progress keeps the finished (or furthest along) version, stats keep the copy with more games played, achievement counters keep the higher number, and earned achievements are combined.
- **Deleting an account** (Profile → Account) removes the account and its synced copy. Progress on the device stays.
- **Names** must be 3–20 characters (letters, numbers, spaces, `.`, `_`, `-`). They're only shown to the player themselves.

## Adding a game mode or achievement

Both pages read the same lists in `js/core.js`:

- **Modes.** Each entry in `MODES` has an id, a name, a short blurb, a link, a `kind` and a `stats()` function that returns its saved record. The profile page builds a section for every entry: `"classic"` modes (solve or lose each case) get played, win rate, streaks and a clues-used chart; `"run"` modes (keep going until you lose, like Survival) get current run, best run, runs and solved. A new mode needs its save record added to `cleanSave` (and to `mergeSaves` for syncing), an entry in `MODES`, and its game logic and a button in `index.html`.
- **Achievements.** Each tiered set in `ACH` has a name, a group (the heading it's shown under), four targets, a `metric()` that returns a number that only goes up, and a `goal(n)` sentence. Secrets in `SECRETS` are one-off flags set in `noteResult()`. Earned tiers are stored in `S.ach`, so new sets are awarded automatically (and retroactively, where the numbers already exist) the next time someone plays or opens their profile.

## Deployment

The site runs as a Cloudflare Worker named `deckdetective`, connected to this repository with Workers Builds. Deploys use `wrangler.jsonc`: the repo root is served as static files (minus what `.assetsignore` lists), and the Worker only runs for `/api/*`. There's no build step; the deploy command is `npx wrangler deploy`. Every push to `main`, including the weekly Action's commit, redeploys automatically.

## AI disclosure

This project was built with substantial AI assistance. See [AI-DECLARATION.md](AI-DECLARATION.md) for what was done by the author and what by AI.

## License

The code in this repository is released under the [MIT License](LICENSE). That covers the game's own code only. Card names, images and other Magic: The Gathering material belong to Wizards of the Coast, and card data comes from EDHREC and Scryfall under their own terms.

## Credits

- High Lift card data from [EDHREC](https://edhrec.com).
- Card search, images and details from the [Scryfall API](https://scryfall.com/docs/api).

Deck Detective is unofficial Fan Content permitted under the [Fan Content Policy](https://company.wizards.com/en/legal/fancontentpolicy). Not approved/endorsed by Wizards. Portions of the materials used are property of Wizards of the Coast. ©Wizards of the Coast LLC.
