# French Defence (french.json): verification log

Scope: 15 lines and 197 notes. No line moves, ids, kinds or ECO codes were changed, and no note key was added or removed.

## Method
- **Engine:** Stockfish 19 (single-threaded WASM from the `stockfish` npm package), 64 MB hash.
  - Every note position was searched at depth 16 and again at depth 20: a free search, the book move (`searchmoves`) and each alt, plus the final position of each line.
  - Verdicts and flags below use depth 20. The alt claims that were rewritten were probed at depth 18.
- **Thresholds:**
  - A learner move is flagged if it is more than 0.7 worse than the engine's best.
  - Alt verdicts: good = within ~0.3, dubious = ~0.3-1.0, mistake = more than 1.0.
- **Structure:** a lint script mirrors the UI sentence split (`Comment.tsx`) and markup tokenizer. It checks:
  - exactly one bold phrase of 2-6 words, and at most one underline;
  - at most 3 sentences;
  - no sentence split right before a move;
  - hints that name the move or its target square.
- `npx vitest run src/renderer/src/data` was run after every patch: 301/301 passing at the end.

## Engine results
- No learner book move is more than 0.7 worse than best. The largest gaps at depth 20 are 0.36 (6...h6 in the Chatard) and 0.31 (8...Bc5 in the Steinitz).
- Line-end evals (White's view, depth 20):

  | Line | Eval |
  |---|---|
  | Advance a3 | +0.47 |
  | Advance Be2 | -0.13 |
  | Milner-Barry | -0.87 |
  | Poisoned Pawn | +0.61 |
  | Winawer 7.Nf3 | +0.20 |
  | Trap 10.Nf3?? | -5.77 |
  | Classical 4.Bg5 | +0.55 |
  | Chatard | +0.58 |
  | Steinitz | +0.44 |
  | Rubinstein | -0.02 |
  | Tarrasch 3...c5 | +0.12 |
  | Tarrasch 3...Nf6 | +0.35 |
  | Exchange | +0.07 |
  | KIA | -0.12 |
  | 2.Qe2 | -0.18 |

  All are normal French evals.
- All 31 alt verdicts already matched the depth-20 bands, so none were relabelled.

## Trap check: 10.Nf3?? Qxc3+ (Poisoned Pawn)
- 10.Nf3 is a real error. It drops from +0.59 (10.Ne2) to -5.84 at depth 20.
- 10...Qxc3+ forks the king and the a1 rook. Every reply loses the rook:
  - 11.Kd1 is best.
  - 11.Bd2 Qxa1+ also drops it.
  - 11.Nd2 Qxa1 also drops it.
- The line ends at -5.77 with Black a rook up for two pawns. **Verdict: verified, kept.**

## Changes
- **Markup:** bold rebuilt by hand on every note. Each why now has one 2-6 word key phrase, and SAN moves are kept out of markers.
  - Before, 26 notes had no bold.
  - About 30 bolds covered a whole sentence (7-12 words).
  - Two notes nested an underline inside bold, which the tokenizer cannot parse ("**hit __the d4 pawn__**", "**__the a1 rook__ hangs**").
- **Filler whys:** 141 whys rewritten, mostly to state a real idea. Examples:
  - "White develops." / "White castles." / "White recaptures." / "White takes." on about 40 White moves;
  - "Develops and **hits e5**." type notes.
- **Hints:** 39 rewritten because they gave the move away: "Castle." (x5), "Recapture with your queen/knight/e-pawn", "Trade knights", "Capture the doubled pawn", "Complete your fianchetto", "Take on d4 ..." / "Trade pawns on d4", "Occupy the center with your d-pawn", and others.
- **Factual fixes:**
  - **fr-win-nf3 9...Bd7:** said it "connects the rooks", but the king is still on e8. It now says it clears the back rank for long castling.
  - **fr-win-nf3 7...Qa5:** called a3 a "doubled pawn". Now it says "weak queenside pawns".
  - **fr-cls-bg5 9.Qd2:** said "connects the rooks" (Bf1 and Ke1 are still in the way). Removed.
  - **fr-adv-milner-barry 6.Bd3:** now explains the real point: the bishop blocks the queen's guard of d4.
  - **fr-exchange 4.Bd3:** no longer claims it "keeps the c8 bishop off f5", since Black plays ...Bf5 three moves later.
  - **fr-kia 6.Bg2 and fr-qe2 5.Bg2:** claimed the bishop x-rays d5 or backs up e4, but the f3 knight blocks the diagonal. Rewritten.
  - **fr-kia 9...Nd7:** "supports ...b4" was wrong (d7 does not reach b4). Rewritten.
- **Alt reasons:**
  - **fr-exchange 7...Bg4 (mistake):** the old text put "8.Bxh7+! Kxh7" mid-sentence, which the UI splits, and it overstated the result ("wrecks Black's king"). It now gives 8.Bxh7+ Kxh7 9.Ng5+ uncovering the queen on g4, with 10.Qxg4 a clean pawn (+1.2).
  - **fr-cls-bg5 7...c5 (dubious):** now concrete. 8.Nb5 O-O 9.Nc7 wins the exchange (+1.3).
  - **fr-cls-bg5 7...O-O (good):** the old text recommended "...f6 or ...f5" against the Greek gift. 9...f5 is 0.7 worse (+0.93), so it now says 9...f6 only, and 9...cxd4? 10.Bxh7+ is +1.1.
- **References:**
  - 15 line refs on explorer.lichess.ovh replaced with lichess.org/analysis/standard/<FEN of the line's final position>. The top-level 1.e4 e6 ref was replaced the same way.
  - Every line now carries its deepest existing Wikibooks Chess Opening Theory page, found with the Wikibooks API. They run from 5 plies (KIA) to 13 plies (Milner-Barry, Poisoned Pawn, Tarrasch 3...Nf6). Existing shallower Wikibooks refs were replaced.
  - Every line has 3-4 https refs.

## Flagged but kept
- **fr-cls-chatard 6...c5 [dubious]:** loss 0.26 at depth 16 but 0.55 at depth 20. Kept as dubious, since the depth-20 figure and the 7...Qxe7? 8.Nb5 trap both support it.
- **fr-adv-milner-barry 10...Qxe5 [dubious]:** loss 0.71. This is at the edge of the band, and the 11.Re1 Qb8 12.Nxd5 line in the text was confirmed (about equal).

## Not verified
- Move-order popularity and naming claims ("the main line", "the engine's and the masters' choice", "Euwe line", "Armenian line", "Fort Knox", "Morozevich") were not checked against a games database.
- The intro summary, ideas and example were reviewed. The example FEN is the final position of fr-adv-be2 and its caption is accurate, so they are unchanged.
- Wikibooks pages that exist only as redirects were counted as existing.
