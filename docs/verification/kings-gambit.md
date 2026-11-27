# King's Gambit (kings-gambit.json): verification log

## Method
- **Engine:** Stockfish 19 lite NNUE (single-threaded WASM from the `stockfish` npm package), 64 MB hash.
- **First pass, depth 18:** every note position was checked. For each one the engine's best move, the book move and each alt were searched (with `searchmoves`), plus the final position of every line.
- **Second pass, depth 20–22:** every flag was searched again: a learner move more than 0.4 worse than best, or an alt verdict outside the bands (good ≤ 0.3, dubious 0.4–1.0, mistake ≥ 1.0 or tactically losing).
- **References:** every non-lichess link was fetched (HTTP 200). Wikibooks pages were confirmed through the MediaWiki API.

## Lines checked
All 15 lines (166 notes): kieseritzky, philidor, muzio, fischer, modern, cunningham, becker, bishops-gambit, bishops-qh4, kgd-classical, kgd-d6, falkbeer, nimzowitsch, schallopp-trap, g5-overextension.

## Engine flags and what was done
**Learner moves**
- 2.f4: 0.9 worse than 2.Nf3 (Black about +0.5 after it). This is the gambit itself. The note already says it is objectively risky.
- 4.Bc4 after 3...g5 (shared by philidor and muzio): 0.86 worse than 4.h4 at d22 (-1.34). The note now says it is objectively dubious and that the engine gives Black over a pawn.
- **philidor 7.c3: 1.09 worse (d18) and 0.72 worse (d22) than 7.Nc3. The line was changed to end with 7.Nc3** (-0.47), and the line id was kept. c3 and O-O are now `dubious` alts. The White plan and the eval it quotes were updated.
- fischer 9.g3: 0.75 worse at d18, 0.57 at d22 against 9.e5. Kept as the standard plan, and the note now mentions that the engine prefers the e5 break.
- kgd-d6 3.Nf3: 0.67–0.71 worse than 3.d3. The gap comes from 3...exf4, which transposes into the Fischer Defence, the gambit's own objective cost. Kept, and the note says so.

**Opponent moves**
- kieseritzky 9...Qxh4: 0.76 worse than 9...O-O. The note now says castling first was stronger.
- The KGD sidelines 2...d6 and 3...Nc6 are objectively inferior for Black. That is fine for the learner, and no claim contradicted it.

**Alt verdicts changed**
- 3.Nc3 (Keres/Mason): dubious -> good (-0.60 vs -0.68).
- 4.Nc3 (Quaade): dubious -> good (-0.56 vs -0.48).
- 12.Bb3 (kieseritzky): good -> mistake (-1.18 vs -0.05).
- 5.Ne5 (Salvio): dubious -> good (-1.48 vs -1.38).
- 5.d4 (muzio): good -> dubious (-1.76 vs -1.38). The old text called it "the engine's choice", which was false.
- 6.Ng5 (fischer): mistake -> good (-0.97 vs -0.82). The 6.Ng1 note no longer claims the knight is simply trapped on g5.
- 4.d4 (bishops-gambit): good -> mistake (-1.65 vs -0.29, because ...Nxe4).
- 4.Ke2 (bishops-qh4): dubious -> mistake (-1.91 vs -0.54).
- 4.g3 (bishops-qh4): the text now says "almost seven pawns" (-6.9).
- 4.Nc3 (falkbeer): good -> dubious (-0.14 vs +0.45).
- nimzowitsch 7.dxc6: the text said the engine prefers 7.Bc4. In fact they are equal (-0.21 vs -0.25), and the text was corrected.

**Eval claims corrected in the plans**
- fischer: -0.8 -> about half a pawn.
- modern: "small White edge" -> about equal (+0.07).
- bishops-gambit: "about equal" -> about -0.5.
- kgd-classical: "almost a pawn" -> over half a pawn (+0.63).

## Traps verified
| Line | Final position | Eval |
|---|---|---|
| schallopp-trap | 9.Qxh5: White has a knight for a pawn | +2.9 (d18) |
| g5-overextension | 10.Bxh6: material is level after ...Bxh4+, but Black's king is wide open | +3.1 (d20) |

g5-overextension wins on the attack, not on material. The final note now says so plainly: Black can win back a pawn with ...Bxh4+, and the engine still gives White about +3.

## Text fixes
- 49 notes had no bold or a bold phrase that was too long; all were fixed, and every note now has one bold key phrase. Five `__underline__` targets were added.
- Thin whys were rewritten: "Trades.", "Black takes.", "Black exchanges.", "Black castles.", "Blocks the check.", "Recaptures with the queen.", and others.
- About 40 hints were rewritten because they gave the move away. Examples: "Castle so that...", "Take the centre with your d-pawn", "Recapture with your knight", "Develop your queen's knight", "Retreat your knight to its starting square", "Attack the f4-pawn with your g-pawn".
- Unverifiable claims were removed: "Johner beat Alekhine with it", "the most common reply today", "it scores very well for White".
- schallopp-trap: the result is a piece for a pawn, not a clean piece. Both the note and the plan were corrected.

## References and intro
- 16 explorer.lichess.ovh links were replaced with lichess.org/analysis/standard/<FEN> at each line's final position.
- A Wikibooks Opening Theory page was added to 14 lines and to the opening refs.
- Every line now has at least 3 https refs.
- The example (Modern Defence, +0.1 for White) checks out. The caption now bolds the plan, Nc3 with tempo.

## Not verified
- Historical claims, such as "Spielmann tried it" (Falkbeer g4), were not checked against game databases.
