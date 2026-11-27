# Queen's Gambit (queens-gambit.json): verification log

**Engine:** Stockfish 19 (full NNUE, single-threaded WASM from the `stockfish` npm package), depth 16, 64 MB hash. Every note position was checked: engine best, the book move and each alt (with `searchmoves`), plus the final position of each line.

## Changes
- trap-qga-b5: 8.Qf3 replaced by 8.Qa6 (engine +5.5 vs +3.8). Qf3 kept as an alt (`mistake`, still winning). Line name now marks 3...b5?! and 4...c6?.
- trap-qga-b5: 3...b5 is called "dubious", not "a mistake" (engine loss 0.73). 6...Nc6 no longer claims the other moves are "even worse" (6...a6 is about the same).
- qga-e4: 9.Qxb7 note and the White plan said White is "a pawn up". Material is level after Qxb7, so both were rewritten. 8...Qd7 now says Black gives the pawn back.
- slav-main 14.Qe3: removed the false claim that the queen eyes the b4 bishop.
- qgd-lasker 14.Bd3: removed "...c5 could hit it" (only ...b5 attacks c4).
- qgd-orthodox 13.Qc2: rewritten (the queen doubles on the c-file and stops ...e4). The old text said it "prepares to recapture with the e-pawn", which it does not.
- Alts relabelled (22): Tartakower e3, Bg3 -> good; Lasker bxc3, Rxc3 -> good; Orthodox bxc3 -> good, dxe5 -> dubious; Exchange O-O-O -> dubious; Exchange-Bf5 Nge2 -> dubious; QGA 9.exd4 -> dubious (9...Nxd4 wins a pawn); QGA-e4 4.d5 -> mistake, 5.Qxd4 -> dubious; Slav 5.e4 -> dubious; Albin 3.e3, 9.h4 -> dubious; Chigorin exf3 -> dubious, 9.Bxc3 -> mistake (...exd4 forks c3/e3); Baltic 3.Nc3, 3.Nf3, 6.f3 -> dubious; Marshall 3.Nc3, 3.Nf3 -> dubious; QGA trap 6.b3 -> mistake. Each now gives the concrete reason.
- Bold backfilled on all 271 notes, with a few `__underline__` marks on key squares and targets. 28 thin whys ("Black castles.", "The pawn is back.", "White recaptures.") were rewritten to state a real idea.
- 18 hints rewritten because they gave the move away ("Castle your king", "Win back the pawn with your bishop", "Complete the fianchetto", "Push your d-pawn past...", "Take back the piece", ...).
- 18 explorer.lichess.ovh refs replaced with lichess.org/analysis/standard/<FEN>.

## Flagged but kept
- 13.Qc2 in the Orthodox line (loss 0.24 vs 13.Bb3) and 9.Qa4 in the Albin line (0.14 vs 9.b4): both within tolerance. They are mainstream book moves, and the engine choices are listed as `good` alts.
- Albin line ends at +1.4 for White, the Chigorin and Baltic lines at about +0.6: these favour the learner, so they were kept.

## Not verified
- Opening-explorer popularity claims ("the most common move", "very common") were not checked against a database; only engine evals were.
