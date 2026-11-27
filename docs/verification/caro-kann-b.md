# Caro-Kann part B (caro-kann.part-b.json): verification log

Scope: 71 lines and 610 notes. They cover the Exchange Variation (incl. Bulla), the Panov-Botvinnik, the Fantasy, other White 3rd moves (3.Be3, 3.Bd3, 3.Nf3), Black's 2nd-move alternatives (Masi, Massachusetts, De Bruycker), the Two Knights and every White 2nd-move sideline. caro-kann.json was not touched, and no note key was added (keys, line ids, moves, kinds and ECO codes are unchanged).

## Method
- **Engine:** Stockfish 19 lite NNUE (single-threaded WASM, from node_modules), run as 7 parallel processes.
  - For every note position: a free search at depth 16, the book move (`searchmoves`) and each alt.
  - Line-final positions at depth 16.
  - 26 borderline or contested positions re-checked at depth 20.
- **Thresholds:**
  - Book move flagged if more than 0.7 worse than the engine's best.
  - Alt verdicts: good = within ~0.3, dubious = ~0.4-1.0, mistake = ~1.0 or more (or tactically losing).
- **Tactics:** traps and key tactical claims replayed with chess.js (e.g. that 9.Kd2 Qe3 is mate in the battery trap, and that Re8 is mate in the Czerniak trap).
- **Practical claims:** "White scores well"-type claims checked against the lichess masters database (explorer.lichess.ovh/masters). The lichess player database now needs authentication, so it was not used.
- **References:**
  - Wikipedia section anchors read from the MediaWiki API.
  - Existence of every Wikibooks page confirmed with the Wikibooks API.
  - chess.com pages confirmed by HTTP status (200; a 302 means the page does not exist).
- **Structure:** a script mirrors the UI's sentence split and markup parser. It checks:
  - at most 3 sentences, and exactly one bold phrase of 2-6 words;
  - no marker spanning a sentence break, and no SAN move inside markers;
  - no "?"/"!" annotation that would split a sentence mid-move;
  - hints never contain the move or its destination square.
- `npx vitest run src/renderer/src/data` was run after every patch: 301/301 passing at the end.

## Lines checked
All 71 lines, every ply:
- **Exchange:** rubinstein-qd7/qc8/na5/qxb7, qc7-ne2, qc7-h3, g6, 4nf3, 4bf4, 4c3, bulla, trap-d4.
- **Panov:** bb4, be7, carlsbad, czerniak, czerniak-kingwalk, trap-qd2, trap-mate, reifir, herzog, mieses, c5, g6, fianchetto-gambit, gunderam, 4nc6-bd6, 4nc6-bg4.
- **Fantasy:** e6, g6, qb6, trap-battery, maroczy-gambit, bg4.
- **Other White 3rd moves:** 3be3-mieses-gambit, 3bd3, 3bd3-landau, 3nf3-ulysses, 3nf3-ulysses-trap.
- **Black 2nd-move alternatives:** alt-masi, alt-massachusetts, alt-debruycker, alt-debruycker-bxa6.
- **Two Knights:** mindeno-exchange, mindeno-retreat, dxe4-qe2, hector.
- **2.Nc3 sidelines:** goldman, st-patrick, scorpion-horus.
- **2.Nf3 lines:** nc3, e5, apocalypse, endgame, dinic.
- **Breyer:** e5, stein.
- **2.c4:** modern, pseudo-scandi, open, van-weersel, toikkanen.
- **Other White 2nd moves:** 2bc4-hillbilly, 2bc4-schaeffer, 2b3-euwe, 2b4-double-gambit, 2b4-polish, 2g4-spike, 2ne2, 2qf3, 2qh5.

## Engine flags and what was done
### Black book moves more than 0.7 worse than best
Only three, all intended. No book move was changed.
- **3bd3-landau 3...Nf6:** loses 1.5 (best 3...dxe4). This is a coverage line, and the note already called it a mistake; the eval was corrected from +1.4 to +1.5.
- **alt-massachusetts 2...f5:** loses 2.4 (+2.9 for White). This is a coverage line labelled "a bad move"; the evals were corrected from +2.6 to +2.9 and +2.8.
- **3nf3-ulysses-trap 7...Kxe6:** +6.9 for Black, against +8.6 for 7...Bxe6. Both win easily; the alt now says Bxe6 is even stronger.

### Black book moves 0.4-0.7 worse
These were kept, and the text now says so honestly:
- **panov-reifir 6...Qb6:** 0.6, "objectively dubious (about +0.7)".
- **tk-mindeno-retreat 4...Bh5:** 0.4-0.6, "Stockfish prefers the trade on f3 by about 0.4".
- **alt-masi 2...Nf6:** 0.6, dubious (+1.1).
- **alt-debruycker 2...Na6:** 0.6, slow (+1.0).
- **c4-pseudo-scandi 4...Qxd5:** 0.6 at d16, 0.1 at d20.
- **fantasy-qb6 7...Bc5:** 0.3 at d20; ...Nf6 is marked as the engine's slight preference.
- **panov-fianchetto-gambit:** 6...Bg7 itself is equal (d20). The drift to +0.8 comes from 8...Nbd7 and 9...Nb6, where Stockfish prefers ...Na6-c7 and ...a6. The note now says this, and the alt Na6 is marked as the engine's choice.

### White book moves losing more than 1.0
These were checked against the text:
- **Intended blunders in traps:**
  - Czerniak 11.Qd2?? (-5.5) and 12.cxb7?? (mate).
  - Battery 8.Nb3?? (-8.5).
  - Ulysses 6.Nxf7? and 7.Bxe6+ (-4 to -8).
- **Gambits and sidelines:**
  - Mieses Gambit 3.Be3 (-0.65).
  - Schaeffer 5.Qe5 (1.1 worse than 5.Qh4); the note now calls it a dubious sortie.
  - Double Gambit 3.b5 (-1.8); the note now says so.

### Alt verdicts relabelled (31)
**dubious -> good:**
- Exchange: 5...e6 and 6...e6 (Rubinstein); 7...Qb6 (three notes); 7...e6 (Qc7-h3); 9...f6 (g6 line); 5...f6 (4.Bf4).
- Panov: 6...Qa5 (Czerniak; within 0.15 at d20).
- Black alternatives: 3...Ng8 (Masi); 4...d5 (De Bruycker).
- Two Knights: 8...Qd6 (retreat line; d20 slightly prefers it to the book 8...Rc8); 4...Bf5 (2...dxe4 line).
- 2.Nf3 and 2.c4 lines: 3...c5 (2.Nf3 e5); 5...g6 (Accelerated Panov gambit); 5...Qa5 (Pseudo-Scandinavian).

**good -> dubious:**
- Panov: 14...exd5 (Mieses endgame, +0.8).
- Two Knights: 4...Bh5 (alt on the exchange line).
- Accelerated Panov: 4...Nf6 (Van Weersel).
- Spike: 4...e5.

**good -> mistake:**
- Fantasy: 6...dxe4 (3...g6 line, +1.4).
- 3rd moves: 3...Nf6 (Mieses Gambit, +0.9 vs -0.5); 3...Bg4 (Ulysses, 1.05 at d20).
- Hillbilly: 3...Nf6 (Schaeffer, 1.3).
- Double Gambit: 3...cxb5 (1.5).

**dubious -> mistake:**
- 3...Nf6 (3.Bd3, the Landau entry).
- 4...e5 (Ulysses, 1.6).
- 3...Ne4 (Masi, knight trapped, +5).

**mistake -> dubious:**
- 9...Bxf3 (Panov 4...Nc6, +1.2, a pawn for some play).
- 6...Bb4+ (Maróczy Gambit; the trap is ...dxc3?? later, not the check).
- 3...Nf6 (Massachusetts, only 0.2-0.4 worse than regaining the pawn).

Where the old why had a wrong claim, it was rewritten too. Example: 8...a6? in the retreat line wrongly gave "Nxe7+", but the knight capture there is not check.

### Other factual fixes
- **Exchange:**
  - Exchange trap: 6.O-O "a mistake" became "an inaccuracy that drops d4". The engine gives -0.4 with best play (Qg3), and the final position after the passive Qd1 is -0.75.
  - 6.Ne2 (Qc7 line): the claim "...Bg4 without any pin" was false (Bg4 does pin Ne2 to the queen). It was rewritten around keeping the f-pawn free.
  - 7...Bd7: the claim that it "supports a central break" was replaced.
- **Fantasy:**
  - Fantasy battery trap: 9.Kd2 is mate (...Qe3#), not just "hunted".
  - 3...Qb6 line, 7...Bc5: "retreating it walks into ...Bf2+" was too broad. 8.Nf3 is playable (-0.4); only Nb3/Nde2 lose. 8.Bc4? Bxd4 was confirmed at -3.9.
  - Fantasy ...Bg4 line: 6...Nf6? is now about +3 (was +2.6). The Maróczy Gambit 5...exd4 is about +0.6 (was +0.8).
- **Other groups:**
  - Scorpion-Horus 5...Nf6: removed "blocks the pin on the d-file" (there is no pin).
  - Two Knights retreat line: 8...Rc8 is no longer "the only reliable move". The ...e6/...f6 explanations were corrected (...f6 frees f7 as the bishop's retreat).
  - Panov carlsbad 10.Bxe7: replaced "White trades bishops." with the reason.
- **Annotation splits:** "8.Qxb7?? Qxb7", "6.f3?! Nd6", "...Bxf3? Bxc6+", "...cxd5? Nxd5" and "...fxe6?? Qh5+" made the UI split a sentence mid-move. All five were reworded.

### Teaching and markup
- 490 of 610 whys changed:
  - 260 only gained markers (the wording was already sound);
  - 230 were rewritten: filler such as "White castles." / "Development." / "Forced.", wrong claims, and over-long or badly split sentences.
- Every why now has exactly one bold phrase of 2-6 words, with no SAN inside it. 15 notes also carry an underlined target or weakness.
- 68 hints were rewritten because they gave the move away ("Castle.", "Recapture with the c-pawn.", "Finish the fianchetto.", "Challenge e4 with your d-pawn.", "Trade queens." and similar). 38 alt texts were rewritten.

### References (all 71 lines)
- All 70 explorer.lichess.ovh refs were replaced with `https://lichess.org/analysis/standard/<final FEN>`, titled "Lichess analysis board (opening explorer): <line name>".
- The wrong Wikipedia anchors (#Exchange_Variation, #Apocalypse_Attack, ...) now point to real sections (#Main_line:_4.Bd3, #Panov–Botvinnik_Attack:_4.c4, #2.Nf3, ...). A Wikipedia section ref was added wherever the article covers the line.
- The deepest Wikibooks page that exists along each line's moves was added. Examples: the full Mieses endgame page; 10...Qxd6 for the Rubinstein main line.
- **Bulla Attack:** the refs went from explorer + broken anchor to:
  - the Wikipedia Exchange section;
  - the Wikibooks 3...cxd5 page;
  - the chess.com Exchange Variation page (chess.com has no Bulla page; it redirects);
  - the analysis board.
- Every line now has 3-5 https refs.

## Traps verified (final position, Stockfish d16, White's point of view)
- **ck-panov-trap-qd2** (11.Qd2?? Qxa1+): -5.3. Black is up the exchange and a pawn after 13...bxc6 (material count verified).
- **ck-panov-trap-mate** (12.cxb7?? Re8#): checkmate confirmed with chess.js; every flight square is covered as the note describes.
- **ck-fantasy-trap-battery** (8.Nb3?? Bf2+ 9.Ke2 Bg4+): -7.7. The alternative 9.Kd2 is mate in one (...Qe3#).
- **ck-3nf3-ulysses-trap** (6.Nxf7? Kxf7 7.Bxe6+ Kxe6): -6.9 at the end (7...Bxe6 is even -8.6).
- **ck-ex-trap-d4** (6.O-O? Bxf3 7.Qxf3 Nxd4): -0.75. This trap wins a clean pawn rather than the game. The line is honest about it: 6.O-O alone costs about 0.2-0.4, and the passive 8.Qd1 costs another 0.2.
- **Czerniak king walk (not a trap line):** the perpetual is confirmed at 0.00.

## Practical-score claims (lichess masters database)
All confirmed:
- 7...Be7 in the Maróczy Gambit: 82% for White (n=19).
- Two Knights 8...Qxd4: White 43% (n=82).
- 2.Nf3 e5 3...Bf5: 66%, against 49% for 3...Bg4.
- Endgame Variation:
  - 3...dxe4: 63%, against 52% for 3...g6.
  - 5...Bg4: 71%.
- 2.c4 e5: 61%.
- Pseudo-Scandinavian 4...Qxd5: 68%.
- Fianchetto Gambit 6...Bg7: 55%, against 47% for 6...Nxd5; this is now stated in the note.
- Toikkanen 3...d4: 10% for White, but only 5 games; the note now says so.

## Still unverified
- **Attributions:** "Graham Burgess: sound" (Goldman) and "promoted by Simon Williams" (3.Bb3 gambit) are taken from the Wikipedia article. The primary sources were not checked.
- **Popularity claims** ("the most popular move", "the main move") were not checked against game counts.
- **Lichess analysis links:** lichess.org returns 403 to scripted requests, so these URLs were not fetched. They follow the documented `/analysis/standard/<FEN>` format, with each FEN generated by chess.js from the line.
- **Engine depth:** depth 16 (20 for re-checks) with the lite NNUE. Evaluations within ~0.15 of each other were treated as equal, and verdicts near a threshold could flip at higher depth: Scorpion-Horus 3...g6 (0.27-0.48, kept good), Toikkanen 3...Bf5 (0.17-0.56, kept good), Fantasy 5...exd4 alt (0.27-0.39, kept dubious).
- Alt `why` texts carry no bold markers, which matches caro-kann.json. Only note whys were given the bold phrase.
