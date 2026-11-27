# Sicilian Defense (sicilian.json): verification log

Scope: all 27 lines and 370 notes (side black). No book move, line, note key, kind or ECO code was changed. Only the text, the markup, the alt verdicts, the references and the intro caption were edited.

## Method
- **Engine:** Stockfish 19.0.1 (full NNUE, single-threaded WASM, from node_modules), 4 parallel processes.
  - For every note position, at depth 16 and again at depth 20: a free search, the book move (`searchmoves`) and each alt. Line-final positions were checked at both depths.
  - About 25 borderline or contested positions were probed at depth 18-23.
- **Thresholds:**
  - Book move flagged when it is more than 0.7 worse than best.
  - Alt verdicts: good = within ~0.3 (up to 0.4 accepted when the two depths disagree), dubious = ~0.3-1.0, mistake = more than 1.0.
- **Tactics:** the trap and tactic sequences in the notes were replayed with chess.js:
  - the Siberian ...Qh2# and the Sozin Kh8?? Qxg7# are real mates;
  - also replayed: the Magnus Smith trap, the Gothenburg line, the Polugaevsky, the Poisoned Pawn, the Dragon 6...Ng4? 7.Bb5+, and the Sveshnikov 9...Qxf6 trap;
  - the Tal Gambit pin (...exd5 is illegal after 7.Qe2) was checked the same way.
- **Practical claims:** "most played" and "scores better" claims were checked against the lichess masters database (explorer.lichess.ovh/masters).
- **Variation names:** checked against reference/lichess (Bird Variation, Gurgenidze, Siberian Variation, Tartakower Line and others).
- **References:**
  - Wikibooks page existence checked with the Wikibooks API (Wikibooks titles drop the "+" of a check).
  - Wikipedia and 365chess URLs checked by HTTP status: all 200.
- **Structure:** a lint script mirrors Comment.tsx's sentence split and tokenize.ts. It checks:
  - exactly one bold phrase of 2-6 words and at most one underline;
  - at most 3 sentences, and no marker that spans a sentence break;
  - no "!"/"?" annotation followed by a capital, which would split a sentence mid-move;
  - hints that name the move or its square, or use words like castle, recapture or fianchetto.
- `npx vitest run src/renderer/src/data` was run after every patch: 301/301 passing at the end.

## Changes
### Alt verdicts (6)
- naj-bg5 5...a6, alt 5...e6 (Scheveningen): good -> dubious. It loses 0.41 (d16) and 0.51 (d20); the why now says 6.g4 and gives the cost.
- naj-bg5 6...e6, alt 6...e5: dubious -> mistake. Loss 1.09 (d16), 0.99 (d20), and +1.36 against +0.28 at d23.
- naj-bg5 13...O-O, alt 13...Nc5: good -> dubious. Loss 0.77 / 0.48. It also scores worse in master games (White 64% against 56%).
- naj-english 11...b5, alt 11...Nb6: good -> dubious. Loss 0.59 / 0.63. "Also a main line" was false: 57 master games, against 7,361 for ...b5.
- naj-sozin 8...Be7, alt 8...b4: good -> dubious. Loss 0.65 / 0.63.
- dragon-yug-ooo 9...d5, alt 9...Nxd4: good -> dubious. Loss 0.54 / 0.57.

### Factual fixes
- naj-bg5 8.Qf3: removed "eyes the a8 rook along the long diagonal", because e4 blocks it. Now: the diagonal opens once the e-pawn advances.
- naj-bg5 5...a6, alt e5: Stockfish's line is 6.Bb5+ Nbd7 7.Nf5, not a forced bishop trade.
- naj-bg5 6...e6, alt e5: added the cost (about +1.3).
- naj-bg5 8...Qc7, alt Nbd7: replaced the garbled transposition sentence.
- naj-sozin 8...b4 alt: 9...Nxe4 was presented as a playable pawn grab. It is +2.0 for White after 10.Re1, so it is now called poisoned.
- naj-sozin 11...Kh8 alt: removed the wrong reason "the g7 pawn is pinned", since the king is on h8. Mate comes because the h6 bishop protects the queen.
- naj-f3 9.Qd2: "White connects the rooks" was false, because the king and the f1 bishop are still home. Now: prepares long castling.
- dragon-yug-bc4 9...Bd7: "Connects the rooks" was false, because the queen on d8 sits between them. Now: clears c8 so ...Rc8 comes with tempo.
- dragon-yug-bc4 13...Rc5: "guards g5 and h5 from the side" was false while the e5 knight blocks the rank. Corrected.
- dragon-yug-bc4 14...Re8: removed "the engine's first choice", which does not hold at d16 or d20. The idea is restated: ...Bh8 is possible without dropping the exchange.
- dragon-yug-bc4 14...Re8, alt b5: now says it is the most played move and Stockfish rates it about equal (masters: 303 games for b5, 209 for Re8).
- dragon-yug-bc4 6...Bg7, alt Ng4: "7.Bb5+! Bd7" split the sentence in the UI, so the "!" was dropped.
- dragon-yug-ooo 12.Bd4: "12.Nxd5?" was too harsh, because Stockfish rates 12.Nxd5 cxd5 13.Qxd5 at +0.2, about the same as 12.Bd4. Now described as playable.
- dragon-classical 10...Qc8: "Connects the rooks" was false. Now: clears d8 for a rook.
- svesh-bxf6 9...gxf6, alt Qxf6: the quoted trap (11.c4 b4? 12.Qa4) only works if Black helps. The refutation is now 11.Bxb5! axb5 12.Nxb5 (about +2).
- svesh-bxf6 6...d6, alt a6: "7.Nd6+! Bxd6" split the sentence, so the "!" was dropped.
- svesh-bxf6 8...b5, alt Be6: "Bird/Lasker line" became "Bird Variation", the lichess name.
- svesh-7nd5 8...Nb8: "avoids blocking the f-pawn" became "does not block the f8 bishop", which is what ...Ne7 would do.
- svesh-nf5 7.exd5: "7.Bg5 d4 is another try, but it is not dangerous" was wrong, because it is about -3.5 for White.
- anti-morra 5...d6: removed "takes d6 away from White's pieces".
- anti-morra 6...e6, alt Nf6: "7...dxe5?? loses" was false (about +0.6 only), and "Ng4! The" split the sentence. Rewritten.
- anti-tal-gambit 7.Qe2: "...exd5 is met with a check" was wrong, because the e6 pawn is pinned and ...exd5 is illegal.
- trap-siberian 6...Qc7: the note now states the cost (about 0.7 worse than 6...a6).
- dragon-yug-bc4 5...g6, dragon-yug-bc4 11...Ne5 (and its alt Nxd4), dragon-yug-ooo 15...h6, and the 5...g6 alt at 5...a6: each now states its engine cost (see below).
- svesh-bxf6 6.Ndb5: replaced the circular "It is the main reason most players use 6.Ndb5".
- Intro caption: "...b3 against c1" became "...b3 to open lines toward c1".

### Markup and teaching text
- **Bold:**
  - added by hand to the 84 notes that had none (the other 12 got bold through a rewrite);
  - moved onto the key idea in 57 notes where the automatic pass had bolded a filler word such as "Develops", "center" or "fork", or a phrase of 7 or more words.
- **Rewrites:**
  - 48 whys rewritten, including filler such as "Black castles; the kingside is where Black will expand";
  - 17 alt whys rewritten.
- **Hints:** 70 rewritten. Examples of hints that gave the move away: "Castle.", "Complete your fianchetto.", "Recapture with the queen", "Accept the offered pawn.", "Retreat the knight to its home square" and "Push your f-pawn".
- **Result:** every note has exactly one bold phrase of 2-6 words and at most one underline. No why has more than 3 sentences, and no annotation splits a sentence mid-move.

### References
- Replaced 28 explorer.lichess.ovh URLs (27 lines plus the intro) with `https://lichess.org/analysis/standard/<FEN>`. Each FEN is checked against the line's final position, and the explorer's king-takes-rook castling encoding was converted first.
- **Wikibooks:**
  - added the deepest existing page to 19 lines;
  - replaced a shallower page in 5 lines (svesh-bxf6, svesh-nd5, anti-tal-gambit, anti-wing, trap-wing-qe5);
  - the existing page was already the deepest in 3 lines (svesh-nf5, svesh-nb3, anti-grandprix).
- Every line now has at least 3 https refs.

## Flagged but kept
- **trap-siberian 6...Qc7:** 0.74 (d16) and 0.73 (d20) worse than 6...a6. It is the defining move of the Siberian Variation, and the trap cannot exist without it. The why says it is a practical choice that costs about 0.7.
- **dragon-yug-bc4 11...Ne5:** 0.52 (d16), 0.61 (d20) worse than 11...Nxd4. It is under the threshold and is the Soltis main line (1,664 master games against 615). Both the note and the alt say so.
- **dragon-yug-ooo 15...h6:** 0.40 (d16), 0.53 (d20), 0.50 (d22) worse than 15...h5. It is the most played move by far (340 master games, against 76 for ...Nf4 and 67 for ...h5), so it was kept and the note gives the engine's preference.
  - The line ends at +0.96 (d20) / +1.07 (d16): the only non-trap line that ends near +1.
  - White also scores well in practice here (64% in the masters database).
- **5...g6 (the Dragon):** 0.39 worse than 5...a6 at both depths. The note says so. The matching alt at 5...a6 stays good, because 0.39 is borderline and it is our own repertoire move.
- **Borderline alts kept as good (0.3-0.4 at one depth only):**
  - svesh-bxf6 12...Bg7: 0.27 / 0.40.
  - anti-morra 3...Nf6: 0.31 / 0.34.
  - anti-morra 6...Nf6: 0.29 / 0.35.
  - anti-tal-gambit 3...Qxd5: 0.10 / 0.32.
  - naj-sozin 7...Be7: 0.13 / 0.35.
- **anti-morra 9...O-O kept as dubious:** 0.76 (d16), 1.03 (d20), 0.78 (d23).
- **Line ends:**
  - All other lines end between -0.4 and +0.7 at d20.
  - trap-siberian ends at -4.9 and trap-wing-qe5 at -6.0. Both opponent errors are real: 9.h3 drops 5.3 and 5.axb4 drops 5.3, and the punishment wins the queen for two knights and a whole rook respectively.

## Not verified
- What Wikibooks and 365chess pages actually say: only that they exist was checked.
- Soft claims such as "the most reliable defense", "solid" or "sharp", beyond the masters-database checks listed above.
- The lichess player database, which needs authentication. Only masters data was used.
- The `plans` texts were read and linted, but not engine-checked move by move.
