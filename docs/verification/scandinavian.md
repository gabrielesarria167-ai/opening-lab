# Scandinavian Defense (scandinavian.json): verification log

Scope: 15 lines. There were 157 notes before; there are 163 now.
- One line, trap-sc-icelandic, got new moves from move 7 on.
- That rework added 13 note keys and dropped 7 orphaned ones.
- Line ids, kinds and ECO codes are unchanged.

## Method
- **Engine:** Stockfish 19 (single-threaded WASM from the `stockfish` npm package), 64 MB hash.
  - Every note position was searched at depth 16 and at depth 20: a free search, the book move (`searchmoves`) and each alt, plus each line's final position.
  - Borderline cases and both trap lines were re-checked at depth 22-24.
- **Thresholds:**
  - A learner move is flagged if it is more than 0.7 worse than the engine's best.
  - Alt verdicts: good = within ~0.3, dubious = ~0.3-1.0, mistake = more than 1.0.
- **Structure:** a lint script mirrors the UI sentence split (`Comment.tsx`) and markup tokenizer. It checks:
  - exactly one bold phrase of 2-6 words, and at most one underline;
  - at most 3 sentences;
  - no split right before a move;
  - hints that name the move or its target square.
- `npx vitest run src/renderer/src/data` was run after every patch: 301/301 passing at the end.

## Trap check: Icelandic Gambit, old line 10.O-O-O? Nxd4 (reworked)
The old line was 5.d4 Bb4+ 6.Bd2 Qe7 7.Qe2 Bxd2+ 8.Nxd2 Nc6 9.Ngf3 O-O-O 10.O-O-O? Nxd4.

The final blow does hold up:
- 10.O-O-O drops from 0.00 (10.d5) to -2.0.
- 11.Nxd4 Rxd4 12.Qe5 Rhd8 13.Be2 Ng4 wins material against the pinned d2 knight.

But the route there teaches a bad move:
- 7.Qe2 is already a serious mistake. It is -0.67 at depth 20, against +0.40 for 7.Be2.
- The book reply 7...Bxd2+ throws that away: -0.12 at depth 20 and -0.33 at depth 24.
- 7...Nc6! is much stronger: -2.3 at depth 20 and -2.5 to -3.1 at depth 24.
- So the learner's 7th move was 1.5-2.7 pawns worse than best.

**New line:** 7.Qe2? Nc6! 8.Nc3? Nxd4! 9.Qd1 O-O-O 10.Nf3 Bxc3 11.bxc3 Nc2+ 12.Qxc2 Bf5+ 13.Kd1 Bxc2+.
- Every Black move is the engine's choice or within about 0.6 of it, at evals of -8.
- White's errors are real:
  - 7.Qe2 costs about 1.1;
  - 8.Nc3 drops from about -1 (8.Nf3) to -7.5;
  - 8.Nf3 O-O-O 9.d5 was White's only way to stay in the game.
- After 8...Nxd4 the queen has one square:
  - 9.Qd3 loses to ...Bxc4, which is a discovered check;
  - 9.Qe3 and 9.Qe5 lose to ...Nc2+.
- 11...Nc2+ deflects the queen; the only other reply, 12.Ke2, is met by ...Bxc4 mate. Then 12...Bf5+ is a discovered check from the e7 queen that also hits c2.
- Black wins the queen for a knight and bishop. The end eval is -7.95.
- 7...Bxd2+ is kept as an alt labelled mistake.
- The new line name is "Icelandic Gambit: 7.Qe2? Nc6! 8.Nc3? Nxd4".

## Trap check: Leonhardt 5.Nb5, avoid 6...c6 (kind sideline)
- The trap is real. 6...c6 swings the eval from -1.45 to +1.4, a loss of 2.87, so it stays labelled mistake.
- The old text overstated it: "Black loses the queen".
  - 7.Bxf7+ Kxf7? 8.Qh5+ g6 9.Nd6+ does win the queen.
  - But 7...Kd8 avoids that, and White is then about +1.5.
- The alt text now says exactly this. The name's "6...c6??" became "6...c6?".

## Changes
- **Moves:** trap-sc-icelandic reworked from move 7 as described above. Its plans were rewritten.
- **Alts relabelled (3):**
  - sc-2nc3 2...dxe4: good -> dubious (loss 0.54 at depth 20).
  - sc-2nf3 3...Nf6: good -> dubious (loss 0.60). The old text warned against "the sharp 4.d3 gambit", which is actually -1.8 for White, so that warning was removed.
  - sc-leonhardt 5...Qa5: good -> dubious (loss 0.43 at depth 16, 0.17 at depth 20, 0.37 at depth 23). The old reason "keeps the pin on c3" was false, because the d2 pawn blocks the diagonal. The new reason: 6.Rb5 Qa6 gains White more time.
- **Factual fixes:**
  - **3...Qa5:** "pins the c3 knight to the king" was not yet true, since the d2 pawn still blocks. Now: "becomes pinned once d4 is played". The hint was also fixed.
  - **Leonhardt:** 4...Qxb4, 7...c6 and the plans said White's compensation is "not enough" and "a clean extra pawn". Stockfish rates the position after 5.Rb1 as equal (0.00 to +0.07), so all three now say so.
  - **sc-mod-c4 4...Nb6:** claimed the knight "can never be kicked by a pawn", but c4-c5 kicks it. Removed.
  - **sc-portuguese 4.f3:** said it "supports e4", but there is no e4 pawn. Now: it takes e4 and g4 from Black's pieces.
  - **sc-mod-gipslis 8...Be7:** the 9.d5 reply now follows the engine (9...exd5 10.cxd5 Bxf3 11.Bxf3 Ne5).
  - **trap-sc-leonhardt 5.Nb5:** "threatens Nc7+" corrected to the fork on c7.
  - **sc-qa5-c6 8...Qd8:** the d5 knight is attacked four times, not three.
  - **Example caption:** "Bb4 pinning c3" changed to "Bb4 hitting c3". The king is on c1 in that position, so c3 is not pinned.
  - **sc-icelandic:** the honest engine cost is now stated: about +0.5 to +0.9 for White at 3...e6, and +0.9 at the line's end. 5...Nc6 notes that 5...Qe7 is about 0.5 better.
- **Markup:** bold rebuilt by hand on every note, with one 2-6 word key phrase and no SAN inside markers. The 12 notes that had no bold are fixed, and so are the long auto-bolded sentences ("**White offers the Blackmar-Diemer Gambit by transposition**" and similar).
- **Whys:** 98 rewritten. Most were filler on White moves ("White develops.", "White castles.", "White takes."). The rest were thin Black notes ("Develops and **controls d4**.").
- **Hints:** 34 rewritten because they gave the move away:
  - "Castle." / "Castle on the side that puts a rook on the d-file";
  - "Recapture with your bishop";
  - "Complete your fianchetto";
  - "Accept the gambit pawn" / "Capture the pawn on e4";
  - "Push your d-pawn to kick the knight";
  - "Win the pawn back with your knight";
  - "Trade your bishop for White's knight";
  - and others.
- **References:**
  - 15 line refs on explorer.lichess.ovh replaced with lichess.org/analysis/standard/<FEN of the line's final position>. The top-level 1.e4 d5 ref was replaced the same way.
  - Each line now has its deepest existing Wikibooks Chess Opening Theory page, from the Wikibooks API. They run from 3 plies (2.e5, 2.Nc3) to 11 plies (Leonhardt trap), and replace the generic 1...d5 page where a deeper one exists.
  - Every line has 3 https refs.

## Flagged but kept
- **Learner moves 0.4-0.65 worse than best (all under the 0.7 limit):**
  - 4...Bf5 in the Portuguese (0.51 vs 4...Bd7). It is the standard main line.
  - 5...Nc6 in the Icelandic (0.51 vs 5...Qe7). The note says so.
  - 1...d5 itself (0.40).
  - 11...Nc2+ in the new trap (0.64 vs 11...Bg4+, at -8; Nc2+ is the clearer, forcing win).
- **5...Bg4 [good]** in sc-qa5-bf5: loss 0.27 at depth 16 and 0.33 at depth 20. Borderline, kept as good.
- **4...Nb4 (Kiel) [dubious]:** loss 0.96 at depth 16, 1.05 at depth 20 and 0.75 at depth 23. Kept as dubious; the text cites +1.5 after 5.a3.
- **Line ends favouring White by +0.7 to +0.9** (sc-qa5-c6, sc-qd6, sc-qd8, sc-mod-c4, sc-icelandic): this is the normal Scandinavian and gambit price at depth 20. The gambit lines say it.

## Not verified
- Popularity and naming claims were not checked against a games database:
  - "by far the most common reply";
  - "the engine's and the masters' choice";
  - "Patzer Variation";
  - "Dunst Opening by transposition".
- No published source was found for the reworked Icelandic trap. It rests on engine analysis alone (depth 18-24 on each move).
- Wikibooks pages that exist only as redirects were counted as existing.
