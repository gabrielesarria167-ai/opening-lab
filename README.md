# OpeningLab

A desktop app that teaches chess openings by explaining why each move is played.

## Features

- **Learn**: step through each line with a reason for every move, plans for both sides, and the traps.
- **Drill**: play the moves from memory. Hints give the idea, never the move.
- **Play**: play games against an engine. Levels 1-4 use our own alpha-beta engine, levels 5-7 use Stockfish 19 (WASM).
  As you play, the opening is named (from the lichess opening list, transpositions included) with the openings it can still become, until no book moves are left.
- **Game review**: after a game, Stockfish rates each of your moves (book, best, excellent, good, inaccuracy, mistake, blunder), gives your accuracy, and explains each move: what the reply wins or threatens, and what the best move was.
  Optionally, **The Cat**, a black, yellow-eyed cat peeking over each verdict, explains your moves in two sentences, with more behind Tell me more. Google's Gemini writes them from the engine's lines and exact board facts, and an answer that names a move outside them is dropped. Paste your own [Gemini API key](https://aistudio.google.com/apikey) in the review. It stays on your computer; each game you review is sent to Google in one request, and the answers are kept so nothing is sent twice (Gemini's free tier allows 20 requests a day).
- **My games**: type a chess.com or lichess username to list the last 350 rated games (bullet and variants are skipped), then open one for the same Stockfish review, or copy the latest 1, 10 or 50 as PGN. The last account's games are kept on your computer and load again when the app opens or when you press Refresh: Overview shows your results for today, 7 or 30 days, and Openings your favourite openings as White and as Black with their score, and where your games most often leave the book, with a drill of the line when OpeningLab teaches it. Your newest 100 games are analysed in the background, which gives each game its accuracy and feeds **Fix your mistakes**: rounds of 10 positions where you went wrong, until you find the better move 3 times. **Puzzles** come from lichess.org's open puzzle database, no account needed, and get harder as you solve 3 in a row. Games are read from each site's public API and stay on your computer. With a Gemini key, The Cat also explains these games, and each position you miss twice in Fix your mistakes or Puzzles, one request each.
  The accuracy is OpeningLab's own (Stockfish 19 lite, depth 12), so it won't match the number chess.com or lichess shows. OpeningLab is not affiliated with Chess.com or lichess.org.
- **Explore**: a free board where you play both sides; the opening is named as you go.

## Openings

Caro-Kann (complete coverage), Sicilian, French, Scandinavian, Italian, Ruy Lopez, King's Gambit, Queen's Gambit, London System, King's Indian.

## Download

Get it from the [download page](https://gabrielesarria167-ai.github.io/opening-lab/) or the [Releases](https://github.com/gabrielesarria167-ai/opening-lab/releases) page.

| Platform | File |
|---|---|
| macOS, Apple silicon | `OpeningLab-mac-arm64.dmg` |
| macOS, Intel | `OpeningLab-mac-x64.dmg` |
| Windows | `OpeningLab-win-x64.exe` |
| Linux | `OpeningLab-linux-x86_64.AppImage` |

Updates: on Windows and Linux the app downloads new versions itself and installs them when you quit (or right away with **Update**). On macOS a **Download** button fetches the new `.dmg`, since unsigned Mac apps can't update themselves.

Builds are unsigned:

- **macOS**: open the app once; when macOS blocks it, go to System Settings → Privacy & Security → Open Anyway. Or run `xattr -cr /Applications/OpeningLab.app`.
- **Windows**: SmartScreen, More info, Run anyway.
- **Linux**: `chmod +x OpeningLab-linux-x86_64.AppImage`. Ubuntu 22.04+ needs `libfuse2` (`libfuse2t64` on 24.04). If it exits with a sandbox error on Ubuntu 24.04+, run it with `--no-sandbox`.

## Development

```sh
npm install
npm run dev
npm test
npm run build:mac   # or build:win / build:linux
```

## Project layout

- `src/main`: Electron main process, serves the app and the Stockfish files over `app://`.
- `src/renderer/src/data/openings/*.json`: opening data, checked by `openings.test.ts` against the lichess TSVs in `reference/lichess/`. How every line was verified: [docs/VERIFICATION.md](docs/VERIFICATION.md).
- `src/renderer/src/engine`: our engine (`search.ts`, `evaluate.ts`) and the Stockfish wrapper (`stockfish.ts`).
- `docs/`: GitHub Pages download page (and the design brief).

## Adding or extending an opening

The contract is in `src/renderer/src/data/types.ts`. Add a JSON file in `data/openings/`:

- An `Opening` has `id`, `name`, `eco`, `side`, a short intro (`summary` of at most 160 characters, up to 3 `ideas`, and an `example` middlegame position with a caption), `refs`, `lines` and `notes`.
- Text fields may use `**bold**` for the key idea and `__underline__` for a key square; moves and squares are highlighted automatically.
- Each `Line` has an `id`, `name`, `group`, `kind` (`main`, `sideline` or `trap`), `eco`, `moves` (SAN, space separated, no move numbers) and `refs`.
- `notes` maps a SAN path (`"e4 c6 d4 d5"`) to a `Note`: `why`, an optional `hint` (the idea, not the move), `alts` (other moves with a verdict of good, dubious or mistake, and why) and `arrows`.
- To extend an opening from another file, use a partial file with the same `id` that adds `lines` and `notes`.

Run `npm test`: it checks that the moves are legal and that the ECO codes and names match the lichess data.

## Credits and licenses

Copyright (C) OpeningLab contributors. Licensed under the [GPL-3.0](LICENSE).

- [Stockfish](https://stockfishchess.org/) 19 via the `stockfish` npm package (GPL-3.0).
- Opening data from [lichess-org/chess-openings](https://github.com/lichess-org/chess-openings) (CC0).
- Board pieces from [react-chessboard](https://github.com/Clariity/react-chessboard) defaults.
- [Figtree](https://github.com/erikdkennedy/figtree) font (OFL).
