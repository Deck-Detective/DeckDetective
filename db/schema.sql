-- Cloudflare D1 tables for the database named "deckdetective" (see README → "How everyone did").
-- Every statement uses IF NOT EXISTS, so running the whole file again is safe and never clears counts.
-- results / submissions: anonymous daily results for "How everyone did", and which player IDs have sent one.
CREATE TABLE IF NOT EXISTS results (day INTEGER NOT NULL, outcome INTEGER NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, outcome));
CREATE TABLE IF NOT EXISTS submissions (day INTEGER NOT NULL, player TEXT NOT NULL, PRIMARY KEY (day, player));
-- Command Decision daily votes (added December 2026): one running count per matchup side, and who has voted.
CREATE TABLE IF NOT EXISTS votes (day INTEGER NOT NULL, matchup INTEGER NOT NULL, side INTEGER NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, matchup, side));
CREATE TABLE IF NOT EXISTS vote_submissions (day INTEGER NOT NULL, matchup INTEGER NOT NULL, player TEXT NOT NULL, PRIMARY KEY (day, matchup, player));
