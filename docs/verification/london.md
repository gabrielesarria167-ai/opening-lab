# London System (london.json): verification log

**Engine:** Stockfish 19 (full NNUE, single-threaded WASM), depth 16, with a few key positions re-checked at depth 18-20. Every note position was checked: engine best, the book move and each alt, plus line ends.

## Changes
- No book moves changed: no White move loses more than 0.7. The largest loss is 9.Ne5 in the ...Bd6 line (0.5 at depth 20, against 9.e4).
- london-bd6-ne5-f4: 9.Ne5 and 11.Qf3 notes now say honestly that the engine prefers 9.e4, and that the final position is about -0.4/-0.5 (Black is fine after ...Nf5).
- trap-h5-e5: the 3.e3? alt now states precisely that 4.Bxe5 f6 costs the bishop for a pawn or two. Confirmed: 4.dxe5 g5 5.Bg3 h4 is -4.4, and 4.Bxe5 f6 5.Bg3 h4 is -2.5. The 2...h5 bold moved to "trap the f4-bishop".
- trap-jobava-c7 5...Qxc7: note rewritten. ...Kd7 (losing only the rook) was the lesser evil, not the queen recapture.
- Alts relabelled (16): 2.e3 and 3.e3 (Colle) -> good; 4.dxc5 (twice) and 5.dxc5 -> good; 5.Be2 line Bd3 -> good; 6.Qc1 -> dubious, 6.Qc2 -> good; 7.Qxb6 -> dubious; 8.Qc1 (leaving the bishop hanging) -> mistake; 5.Qc1 and 5.b3 in the Poisoned Pawn line -> dubious; 6.Na4 and 7.Nc7+ -> mistake; 8.Ngf3 and 8.h3 in the Qb6-Qb3 line -> dubious. Each why now gives the concrete line.
- 4 hints rewritten that gave the move away ("Take the rook", "Take the queen", "Castle.", "Castle and finish your setup").
- 1 missing bold added (6...c4 in the 2.Nf3 line). The other bold phrases were checked and kept.
- 14 explorer.lichess.ovh refs replaced with lichess.org/analysis/standard/<FEN>.

## Flagged but kept
- mo-nf3-qc1 ends at about -0.1. This is intended: the line shows why the 2.Nf3 order gives White nothing against ...Qb6/...c4/...Bf5.
- Both traps are confirmed: 5...Qxb2? loses 4.2 and 4...e6?? loses 5.8. In the Poisoned Pawn line, 6...Nc6 is a second error (6...Na6 was best). After 7...Bf5?? (-1.7) the accelerated-order trap leaves White a piece for two pawns, about +2.
- The intro example (the end of the ...Bd6 line) is the typical Ne5/f4/Qf3 attacking setup. The caption describes plans, not an advantage, so it was kept.

## Not verified
- Popularity claims ("the most common move") were not checked against a games database.
