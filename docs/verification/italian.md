# Italian Game (italian.json): verification log

## Method
- **Engine:** Stockfish 19 lite NNUE (single-threaded WASM from the `stockfish` npm package), 64 MB hash.
- **First pass, depth 18:** every note position was checked. For each one the engine's best move, the book move and each alt were searched (with `searchmoves`), plus the final position of every line.
- **Second pass, depth 22:** every flag was searched again: a learner move more than 0.4 worse than best, or an alt verdict outside the bands (good ≤ 0.3, dubious 0.4–1.0, mistake ≥ 1.0 or tactically losing).
- **References:** every non-lichess link was fetched (HTTP 200). Wikibooks pages were confirmed through the MediaWiki API.

## Lines checked
All 19 lines (256 notes): gp-main, gp-nxe4, moller, greco-trap, bxf2-trick, pianissimo, pianissimo-d5, evans-mieses, evans-d6, evans-declined, two-knights-main, two-knights-d3, fried-liver, lolli, traxler, hungarian, blackburne-shilling, legal-trap, fried-liver-kg8. No move sequence or line id was changed.

## Engine flags and what was done
**Learner moves**
- moller 7.Nc3: 0.45 worse than 7.Bd2 (d18). It is a known gambit, and the note now says plainly that it is objectively dubious.
- two-knights-main 9.Nf3: 0.47 worse than 9.Nh3 (d18). The note now says the engine slightly prefers Nh3.
- blackburne-shilling 5.c3: 0.84 worse than 5.O-O at d18 and 0.68 at d22 (+0.50 vs +1.18), so it is under the 0.7 threshold at depth. The move was kept, and the note now says castling first is slightly better.

**Opponent moves**
- moller 13...h6: flagged at d18 (1.03), but only 0.21 worse than 13...O-O at d22. Kept as the main-line defence, and the note mentions castling.
- 5...Bb6 (bxf2-trick): about 0.8 worse than 5...exd4. The note now calls it objectively dubious.
- 4...Bc5 (Traxler): about 0.9 worse than 4...d5. The note now calls it objectively dubious.
- lolli 9...Ke6: the old note implied it was forced. It loses outright (about -6), so the note now gives 9...Bf6 as the tougher defence.

**Alt verdicts changed**
- 6.O-O at move 6 (gp-main) stays `dubious`: it is 0.46 worse at d22.
- 4.d4 (gp-main) stays `dubious` (0.36 worse at d22), and the text now says the engine slightly prefers Black.
- 9.e5 (gp-main): dubious -> mistake (1.1 worse).
- 10.Qb3 (greco-trap): good -> mistake. It is +0.67 against +2.38 for 10.Ba3.
- 9.a3 (fried-liver): dubious -> mistake. It is -1.36 against +0.57 for 9.O-O.
- 4.c3 (hungarian): good -> dubious (0.43 worse).
- 4.c3 (blackburne-shilling): good -> dubious (0.67 worse).
- 5.Ng5 (gp-main): the eval quoted in the text was corrected from -0.7 to about -0.5.

## Traps verified
| Line | Final position | Eval |
|---|---|---|
| greco-trap | Qxe7# | mate on the board |
| legal-trap | Nd5# | mate on the board |
| fried-liver-kg8 | Qxe6# | mate on the board |
| bxf2-trick | 9.Qxe4: White has a knight for a pawn | +4.5 (d18) |
| blackburne-shilling | 8.Qxc5: White is a clean pawn up and Black can't castle | +3.3 (d18) |

## Text fixes
- Bold was backfilled on all 256 notes, with an `__underline__` on key targets in about 10 of them.
- Thin or filler whys were rewritten ("Black castles too.", "Forced.", "A forced block.", "Blocks the check.").
- Wrong statements fixed:
  - 7.Bd2 does not keep e4 covered: ...Nxe4 is possible, and the note now says so.
  - The e-file in gp-main is fully open, not half-open.
  - bxf2-trick: Black has one pawn for the piece, not two. The White plan was corrected too.
  - evans-d6: at the end material is level and the engine calls it equal, not "a small White edge".
  - gp-nxe4 13.Qa3: the f3-knight is already on e5, so the follow-up is now O-O, Nc3 and Re1.
  - lolli: unverifiable attributions were removed ("Fischer rated it", "Kaufman's choice", "Trent's recommendation").
- 12 hints were rewritten because they gave the move or the square away: Nxf7 "on f7", Qxd5+ "Recapture with check", Nc3 "develop your queen's knight", Nxd3 "recapture with the knight", c4 and a5 "advance your c- or rook's pawn", dxe6 "capture with a pawn".
- Sentences starting with "...move" or a lowercase move (which the UI can't split) were rephrased.

## References and intro
- 20 explorer.lichess.ovh links were replaced with lichess.org/analysis/standard/<FEN> at each line's final position.
- A Wikibooks Opening Theory page (the deepest existing page along the line) was added to 18 lines and to the opening refs.
- Every line now has 3–4 https refs.
- The example position checks out (engine +0.1 for White, Black to move). The caption was rewritten to name the plan (Nf5 and a prepared d4), along with Black's freeing ...d5.

## Not verified
- Popularity claims ("most popular move in master games", "almost every master does") were not checked against a database.
- The freeCodeCamp and Chess.com blog refs load (HTTP 200), but their content was not reviewed.
