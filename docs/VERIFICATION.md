# How the opening data was verified

Every line in `src/renderer/src/data/openings/` went through two passes.

1. **Research.** Each line was checked against at least two sources: the Lichess masters explorer, Wikipedia and Wikibooks Chess Opening Theory, plus chess.com or 365chess where they had a page. Those sources are cited as `refs` on the line. The explanations are original wording.
2. **Chess-expert review.** A second agent replayed every line through Stockfish 19 at depth 16–22. Borderline cases were re-checked deeper.
   - **Book moves:** any move of the learner's side that is more than 0.7 pawns worse than best was fixed. Where one was kept, its explanation says what it costs.
   - **Traps:** every trap was confirmed to win material or mate.
   - **Alternative moves:** each verdict was matched to the engine. **good** means within about 0.3 pawns of best, **dubious** 0.3–1.0 worse, **mistake** more than 1.0 worse.
   - **Explanations and hints:** filler explanations were rewritten. Hints that gave the move away were replaced.

`src/renderer/src/data/openings.test.ts` enforces the rest on every `npm test`:
- every move is legal;
- every move has an explanation, and every learner move has a hint that doesn't name the move;
- no note is left unused (orphan);
- each line's ECO code matches the lichess [chess-openings](https://github.com/lichess-org/chess-openings) table (CC0);
- every line has at least 2 https references;
- the intro limits hold;
- for the Caro-Kann, every position lichess names as part of the Caro-Kann is reached by some line.

## Logs per opening

Each log lists the engine depth used, every change, the moves that were flagged but kept (with the reason), and what could not be verified.

| Opening | Log |
|---|---|
| Caro-Kann: main lines, Advance, 3.Nc3/3.Nd2 | [caro-kann-a.md](verification/caro-kann-a.md) |
| Caro-Kann: Exchange, Panov, Fantasy, sidelines | [caro-kann-b.md](verification/caro-kann-b.md) |
| Sicilian | [sicilian.md](verification/sicilian.md) |
| French | [french.md](verification/french.md) |
| Scandinavian | [scandinavian.md](verification/scandinavian.md) |
| Italian | [italian.md](verification/italian.md) |
| Ruy Lopez | [ruy-lopez.md](verification/ruy-lopez.md) |
| King's Gambit | [kings-gambit.md](verification/kings-gambit.md) |
| Queen's Gambit | [queens-gambit.md](verification/queens-gambit.md) |
| London System | [london.md](verification/london.md) |
| King's Indian | [kings-indian.md](verification/kings-indian.md) |

## Known limits

- **Popularity and history claims** were not checked against a game database: phrases like "the most popular move" or "X's favourite".
- **lichess.org/opening pages** refuse scripted requests, so refs point to the masters explorer or to an analysis board at the line's final position instead.
- **Rare trap lines** have few master games by nature, so they rest on Stockfish plus Wikipedia/Wikibooks.
