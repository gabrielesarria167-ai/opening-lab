# OpeningLab

A desktop app that teaches chess openings by explaining why each move is played.

## Features

- **Learn**: step through each line with a reason for every move, plans for both sides, and the traps.
- **Drill**: play the moves from memory. Hints give the idea, never the move.
- **Play**: play games against an engine. Levels 1-4 use our own alpha-beta engine, levels 5-7 use Stockfish 19 (WASM).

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
