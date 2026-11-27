# Ruy Lopez (ruy-lopez.json): verification log

## Method
- **Engine:** Stockfish 19 lite NNUE (single-threaded WASM from the `stockfish` npm package), 64 MB hash.
- **First pass, depth 18:** every note position was checked. For each one the engine's best move, the book move and each alt were searched (with `searchmoves`), plus the final position of every line.
- **Second pass, depth 22:** every flag was searched again: a learner move more than 0.4 worse than best, or an alt verdict outside the bands (good ≤ 0.3, dubious 0.4–1.0, mistake ≥ 1.0 or tactically losing).
- **References:** every non-lichess link was fetched (HTTP 200). Wikibooks pages were confirmed through the MediaWiki API.

## Lines checked
All 18 lines (243 notes): breyer, chigorin, zaitsev, marshall, anti-marshall-a4, anti-marshall-h3, berlin-endgame, anti-berlin, exchange, open, tarrasch-trap, schliemann, classical, steinitz-trap, bird, cozio, noahs-ark, fishing-pole. No move sequence or line id was changed.

## Engine flags and what was done
**Learner moves**
- tarrasch-trap 11.Nd4: the only learner move over 0.4. It is 0.50 worse than 11.Nbd2 at d18 and 0.39 at d22 (-0.15 vs +0.24). It is the trap-setting move, so it was kept, and the note now says it is objectively not best (...Nxe5! leaves Black fine).
- No main-line learner move is more than 0.4 from the engine's best.

**Opponent moves**
- 11...Qd7?? (tarrasch-trap), 7...O-O? (steinitz-trap) and 4...Ng4 (fishing-pole) are the intended errors, and their notes already say so.

**Alt verdicts changed**
- 5.Nxe5 (exchange): mistake -> dubious (-0.55 vs -0.07).
- 7.Qxd4 (exchange): good -> dubious (-0.43 vs 0.00).
- 6.Re1 (open): dubious -> good (+0.19 vs +0.46). The text now gives the ...Nc5 Bxc6 dxc6 Nxe5 line.
- 9.Qd3 (classical): good -> dubious (-0.19 vs +0.52). The old text called it "the most popular move"; it now explains ...g5 Bg3 Nh5.
- 5.d4 (fishing-pole): good -> dubious (+1.10 vs +1.85).
- 6.hxg4 (fishing-pole): the text now says "about four pawns" (-4.05).

**Alt verdicts kept after the deeper pass**
- 5.Qe2 (0.31), 8.h3 (0.17), 8.a4 (0.07) and 9.d4 in the Marshall (0.24) are all within the `good` band at d22.

**Statements corrected after checking the tactic**
- schliemann 6.O-O: ...Nxe4 is refuted by Qe2! (-2.6), not by "Qd5 or Re1 tricks".
- steinitz-trap 6.O-O: ...Nxe4 Nxe4 d5 fails to Bxc6 (-5.5).
- classical 5.O-O: ...Nxe4 is not refuted (only 0.25 worse for Black). The note no longer calls e4 protected; it says Qe2 gives White active play.

## Traps verified
| Line | Final position | Eval |
|---|---|---|
| tarrasch-trap | 13.Rxe4: White is a piece up | +5.2 (d18) |
| steinitz-trap | 11.Nxe5: White is a clean pawn up | +1.95 (d22) |
| fishing-pole | 8.Na4: White avoided the bait, and Black's knight and h-pawn are misplaced | +1.9 (d18) |

- steinitz-trap: the follow-up ...Bxe4? Nxe4 Nxe4 Nd3 was checked; it leaves Black worse (-2.7), as the note says.
- fishing-pole: the trap is Black's. The line shows how to avoid it. White ends clearly better (+1.9) but has not won material; the trap itself (6.hxg4??) is verified at -4.05.

## Text fixes
- Bold was backfilled on the 52 notes that had none.
- Six bold phrases were too long or a single word, and were shortened to 2–6 words.
- Thin whys were rewritten: "Black castles too.", "White castles too.", "Forced recapture.", "Recaptures with the bishop.", "Prepares castling.", "Recaptures centrally.", "Blocks with the bishop.", and others.
- About 15 hints were rewritten because they gave the move away. Examples: "Grab Black's central pawn with your knight", "Recapture with your rook", "Protect your e-pawn with a pawn", "Push your d-pawn...", "Advance your f-pawn...", "Develop your queen's knight...".
- The unverified "Kasparov used it to beat Short in 1993" (8.a4) was removed.
- The garbled fishing-pole 6.d3 note ("cover h2 squares") was rewritten.

## References and intro
- 19 explorer.lichess.ovh links were replaced with lichess.org/analysis/standard/<FEN> at each line's final position.
- A Wikibooks Opening Theory page was added to 16 lines and to the opening refs.
- Every line now has 3–4 https refs.
- The example (Breyer after 15.a4) checks out at +0.44 for White, Black to move. The caption now bolds the plan, a4 opening a second front.

## Not verified
- Popularity and history claims were not checked against a database: "the main move by far", "most popular", "Kramnik made it famous", "Karpov's favourite".
