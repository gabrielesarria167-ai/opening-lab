# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

(An Electron desktop app for macOS, Windows and Linux. The interface is a web UI; it follows no native OS design language.)

## Users

Adult chess improvers, roughly 800 to 1800 rated, who study openings and want to see where their real games go wrong. Confirmed 2026-12-13.

## Product Purpose

OpeningLab teaches chess openings by explaining why each move is played. Users learn a line, drill it from memory, play it against an engine, and review the game afterwards. Success is a user who can play their openings from understanding, not rote memory, and who sees where their own games leave the book or go wrong.

## Positioning

Every move comes with a reason. The opening data is checked against the lichess opening list and verified with Stockfish (docs/VERIFICATION.md). The app runs locally with no account: the engine is on the user's computer.

## Operating Context

- Sections: Learn, Drill, Play, Game review, Explore, and My games: import of the user's public chess.com or lichess games for review, with results by period, favourite openings and where the user leaves the book, each game's accuracy, a trainer for the user's own mistakes, and lichess puzzles.
- Designed for a 1280×860 window (minimum 1000×700).
- Works offline, except the optional Gemini explanations and game import.
- Distributed as unsigned builds from GitHub Releases, with in-app updates.

## Capabilities and Constraints

- Engines: our own alpha-beta engine (levels 1-4) and Stockfish 19 lite (WASM, in a worker) for levels 5-7 and all analysis.
- Game review: Stockfish rates each of the player's moves (book, best, excellent, good, inaccuracy, mistake, blunder) and gives an accuracy.
- Gemini: optional, with the user's own API key, for reviews of games played in the app. Imported games are reviewed with Stockfish only (decided 2026-12-13).
- Imported games: rated standard chess from the initial position only, no bullet (decided 2026-12-13); up to the last 350 games per username (raised from 100, decided 2026-12-14); only OpeningLab's own accuracy is shown, never the site's (decided 2026-12-13). The last account's games are kept on this computer (decided 2026-12-13). Results use rolling periods (today, 7 days, 30 days) and a score where a draw counts half (decided 2026-12-14).
- Fix your mistakes: the newest 100 games are analysed in the background while the app is open (Stockfish depth 12, one position at a time); their mistakes and blunders are practised in rounds of 10, the newest game's first. A move the review rates good or better counts as found; a wrong move gets one more try, then the answer. A mistake is learned once found 3 times at the first try (decided 2026-12-14).
- Loading: the remembered account's games load once when the app opens and again on Refresh, not on each visit to My games; until a load answers, the kept games show (decided 2026-12-14).
- Puzzles: from lichess.org's open puzzle database, fetched without an account 30 at a time; up to 50 are kept on this computer, so some can be solved offline (decided 2026-12-13). Difficulty follows lichess's five bands, starting from the player's game rating (under 1000 easiest, 1400 easier, 1800 normal, 2100 harder, else hardest); 3 solved in a row go up a band, 2 missed in a row go down. A wrong move gets one more try, as in Fix your mistakes, and only a first-try solve counts; any checkmate solves (decided 2026-12-14).
- Where you leave the book: for each opening with 3 or more games, the user's move after which their games most often never come back to the book, when that happens in 2 or more games. In the 10 openings OpeningLab teaches (from either side) the book is OpeningLab's own lines, so the row links Drill this line; elsewhere it is the lichess opening list, and the row says Not taught here. A move that only changes the move order is not an exit (decided 2026-12-14).
- No accounts, no servers, no telemetry.

## Brand Commitments

- Name: OpeningLab. License: GPL-3.0-only.
- It borrows generic chess-site conventions (dark warm greys, green call to action, green and cream board) but never chess.com's name, logo, fonts, icons, pieces, sounds, feature names ("Game Review") or move-classification glyphs. See docs/DESIGN.md, "What not to copy".
- State plainly that OpeningLab is not affiliated with Chess.com or lichess.org wherever their data is used.

## Evidence on Hand

- Opening data: `src/renderer/src/data/openings/*.json`; verification method: `docs/VERIFICATION.md`.
- No user counts, testimonials, ratings or press exist. Do not invent them.

## Product Principles

1. Explain the why, never only the move.
2. Engine facts first, language second: any AI text explains Stockfish's lines and never invents its own.
3. Local and private by default: data stays on the user's computer unless they choose a feature that sends it, and the app says so.
4. Borrow conventions, never identity.

## Accessibility & Inclusion

WCAG AA contrast on every surface (checked in docs/DESIGN.md), a visible focus ring, meaning never carried by colour alone, and no motion under `prefers-reduced-motion`.
