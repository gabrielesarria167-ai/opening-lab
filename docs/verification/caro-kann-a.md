# Caro-Kann part A (caro-kann.json): verification log

Scope: 56 lines and 580 notes. They cover the trunk (1.e4 c6 2.d4 d5), 3.Nc3 and 3.Nd2 with every 4th-move system (Classical, Karpov, 4...Nf6, Finnish, Gurgenidze, Campomanes, the 4th-move gambits), and the Advance Variation.
- caro-kann.part-b.json was not touched, and no note key was added.
- Line ids, move sequences, kinds and ECO codes are unchanged.

## Method
- **Engine:** Stockfish 19 lite NNUE (single-threaded WASM from `node_modules/stockfish`), 64 MB hash, run as 7 parallel processes.
- **First pass, depth 18:** every Black (learner) position was checked, 297 positions and 883 searches in total. Each one got:
  - a free search;
  - a `searchmoves` search of the book move;
  - a `searchmoves` search of every alt;
  - plus the final position of every line.
- **Second pass, depth 22:** everything flagged was searched again:
  - every book move more than 0.5 worse than the engine's best;
  - every alt whose verdict fell outside the bands: good ≤ 0.3, dubious ≈ 0.4–1.0, mistake ≈ 1.0 or more (or tactically losing).
  - The depth-22 numbers decide the borderline cases.
- **Traps:** every ply of the 5 trap lines (and of the 5.Bd3, 5.Qe2, Alekhine Gambit and 9.Nxe6 lines) was evaluated at depth 20. Key tactical claims were replayed with chess.js and probed with the engine, for example:
  - 9...Nd7?? 10.Nxf7 Kxf7 11.Qh5+ Kf6 12.Qg6# in the Martian Gambit;
  - 8...O-O? 9.Nxe6 in the Karpov Modern;
  - 5...Qb6? 6.dxc5 Qxc5 7.b4 in the Botvinnik-Carls.
- **Structure:** a lint script mirrors the UI's `splitSentences` and the RichText markup parser. It checks:
  - at most 3 sentences per `why`;
  - exactly one `**bold**` phrase of 2–6 words;
  - no marker nested inside another (nested markup doesn't render) and no marker around a bare move or square;
  - no "!"/"??" annotation directly before a capital letter (that would split a sentence in the middle of a move);
  - no hint containing the move (the test checks this) or its destination square.
- `npx vitest run src/renderer/src/data` was run after every patch: **301/301 passing** at the end, including "reaches every lichess-named position".

## Lines checked
All 56 lines, every ply:
- **Classical:** lobron, seirawan, bf4, spassky-qc7, 6nf3, 6bc4, 6bc4-trap, 6n1e2, flohr, maroczy, 5nc5, 5bd3, martian.
- **Karpov:** modern-qc7, modern-nf6, nxe6-sac, ivanchuk, smyslov, tiviakov, 5nf3, kasparov, 5bd3, 5qe2.
- **4...Nf6:** tartakower, perlis, forgacs, forgacs-trap, bronstein-larsen, alekhine-gambit, alien.
- **Other 3.Nc3 lines:** finnish, gurgenidze-system, gurgenidze-counter, campomanes, rasa-studier, rasa-studier-trap, von-hennig.
- **3.Nd2:** nd2-classical, edinburgh.
- **Advance:** short-c4, short-bb5, short-c3, short-c3-trap, vdw, dreyev, tal, 4c4, be3, be3-qxb2, bd3, bayonet, bronstein, prins, botvinnik-carls, bc-nc6, bc-c3.

## Engine flags and what was done
**Book moves (Black) more than 0.5 worse than best.** All are coverage-forced lines, and every note now gives the eval honestly.

| Line | Move | d18 loss | d22 loss | Action |
|---|---|---|---|---|
| campomanes | 3...Nf6 | 0.92 | 0.94 (+1.26) | Note already said "Black is clearly worse", now quotes about +1.2 |
| gurgenidze-counter | 3...b5 | 0.84 | 0.67 (+0.96) | Note says dubious, now quotes about +1 |
| gurgenidze-system | 3...g6 | 0.73 | 0.56 (+0.83) | Note says offbeat, now quotes about +0.8 |
| martian | 8...Bf7 | 0.79 | 0.03 | False alarm at depth: Bf7 and Bxd3 are equal (about -1.0). Kept; the Bxd3 alt was raised to good |
| bronstein-larsen | 5...gxf6 | 0.58 | 0.58 (+0.80) | Note now says about +0.8, riskier than ...exf6 |
| dreyev | 4...Qb6 | 0.65 | 0.57 (+0.74) | Note now says about +0.7, a little worse than 4...e6 |
| karpov-ivanchuk | 7...Bd6 | 0.56 | 0.35 | Under the threshold. The 7...h6 alt now says it is Stockfish's choice |
| karpov-5qe2 | 8...e6 | 0.56 | 0.54 | Under the threshold. The 8...Qd5 alt now says it is Stockfish's choice |

No book move was replaced.

**Alt verdicts changed (47).** Losses are at d22 where re-checked.
- **Hanging pieces the old text missed** (Qxg4 on an open d1-g4 diagonal), dubious -> mistake:
  - 4...Bg4 (Classical/Karpov);
  - 5...Bg4;
  - 3...Bg4 in the Advance.
- **Other alts raised to mistake:**
  - 1...f6 (1.07);
  - 2...e5 (1.52);
  - 16...c5 (1.47) and 16...Qc7 (1.27) in the Lobron;
  - 10...Nd5 in 6.N1e2 (2.18);
  - 7...e6 in the Flohr (0.87, +0.97);
  - 6...h5 in the Maróczy (1.22);
  - 6...Qb4+ in 5.Bd3 (1.66);
  - 9...Nd7 in the Martian (mate after Nxf7);
  - 7...Bg4 in the Tiviakov (2.77, Bxf7+ and Ne5+);
  - 7...Kg6 (2.78), 9...Qe7 (1.31) and 11...Qe7 (1.72) in the Alien Gambit;
  - 5...e6 in Be3-Qxb2 (1.23, misses a free pawn).
- **Raised to dubious (0.4–0.9):**
  - 3...g6 at the trunk;
  - 15...c5;
  - 10...Nd5 (6.Bc4);
  - 9...Nbd7 (6.N1e2);
  - 5...Bxe4 and 5...e6 (5.Bd3);
  - 6...Qd5 (5.Bd3);
  - 6...Nf6 (Martian);
  - 10...Kf8 (9.Nxe6);
  - 6...Nh6 and 6...Nd5, and 8...Qc7 (Ivanchuk);
  - 7...e6 (Tiviakov);
  - 5...e6 (5.Qe2);
  - 4...e5 (Rasa-Studier);
  - 9...Qe5 (Rasa trap);
  - 6...e6 (von Hennig);
  - 8...Bxf3 (Edinburgh, 0.94, kept at dubious since d18 gave 0.78);
  - 4...Qb6 (Van der Wiel);
  - 8...Qa6 (Tal);
  - 7...fxe6 (Bayonet).
- **Lowered:**
  - 7...h6 in the Karpov Modern and the 5.Bd3 line, mistake -> dubious. It loses 0.38–0.71 (about +0.8). The Deep Blue–Kasparov reference stays, and the text says it is very hard to defend.
  - Dubious -> good: 14...Qa6 and 15...b5 (11.Bf4 line); 5...h6 (Karpov 5.Ng5, -0.07, but the text warns about the Ne6 trap); 12...c5 (Karpov Modern ...Nf6); 6...exf6 (Tiviakov, -0.01); 6...Qb6 (Short 6.Be3, Stockfish's choice); 8...Bxd3 (Martian).
  - 5...b6 Qc8, 9...e6 Nxe4 and 10...g6 Nbd7 were briefly marked dubious at d18. They were set back to good after d22 (losses of 0.31, 0.28 and 0.18).
- **Still borderline, kept:** 8...Bxd3 (Martian) is good. It loses 0.44 at d18, but at d22 it is the engine's best. 8...Bxf3 (Edinburgh) is dubious at 0.94.

**Text errors fixed:**
- 7...Nb6 / 8...h6 (Smyslov): the old reason for why ...h6 becomes safe was wrong. Now: the c8-bishop guards e6 once d7 is vacated.
- 10.Qf3 (6.Bc4): it doesn't eye b7, because the c6 pawn blocks the diagonal.
- 9.Qxf3 (Karpov 5.Nf3): it doesn't eye b7 or f7.
- 13...Bb7 (Karpov Modern): the diagonal opens only after ...c5.
- 12...Bb4 (Short c3): the c3 knight is not pinned, because White has castled.
- 9.Bb5 (Short): it does not "double Black's pawns".
- 3.Nd2: there is no "...Bb4 pin" in the Caro-Kann.
- 9...Qb6 (Botvinnik-Carls 4.c3): the dxc5 claim was impossible.
- 12.Bd2 (11.Bf4 line): the c-pawn claim was wrong.
- **Unsupported claims removed:** "masters score well/badly" and "most popular / equally popular", in about 15 places, replaced by the idea behind the move.

## Traps verified (White POV, depth 20)
| Trap | Eval before the blunder | After the blunder | End of line |
|---|---|---|---|
| 6.Bc4 ... 10.O-O? Bxf4 | 0.00 (9...Qc7) | -5.87 | -6.17 (piece up) |
| Forgacs 7.Be3?? Qb4+ | +0.26 | -5.49 | -5.29 (piece up) |
| Rasa-Studier 7.O-O? Qxd4+ | -0.67 | -1.32 | -1.39 (two pawns up) |
| Short c3 11.Bd3? Nfxd4 | 0.00 | -1.48 | -1.58 (clean pawn up) |
| 4.Be3 Qb6 5.Nc3?! Qxb2 6.Na4? Qxc2 | +0.11 | -0.83 / -2.30 | -2.31 (two pawns up) |

Related sidelines:
- 9.Nxe6?! in the Karpov Modern ends at -1.69.
- The 5.Bd3 gambit ends at -0.16.
- 5.Qe2 is equal after the safe 5...Ndf6.
- In the Alekhine Gambit, ...Nbd7?? is mate after Nd6# while e7 is pinned (verified twice).

## Teaching and emphasis
- **Notes:**
  - 379 of 580 `why` texts were rewritten or edited.
  - All 317 notes without markers got exactly one `**bold**` key phrase.
  - 16 existing bold phrases outside 2–6 words were fixed, including a bare `...Bxc5`.
  - 33 notes now underline a key target or weakness.
  - Thin White notes ("White castles.", "White develops.") now say what the move prepares or attacks.
- **Hints:** 6 were changed, 3 of them because they named the destination square (11...Qa5+, 7...cxd4 Short c3, 5...cxd4 Botvinnik-Carls). The 5.Bd3 and Alekhine Gambit queen-retreat hints had said "its original square", and the 10...Ke7 hint described the exact square; both gave the move away.
- **Alt texts:** 86 were rewritten without changing the verdict, mostly filler such as "Also played." or "Solid.".
- **Intro:**
  - Summary 136 chars; ideas 43/57/63 chars.
  - The example FEN equals the end of the Lobron line (legal). Stockfish d22 gives +0.41 with PV 17.Ne5 Qe4, matching the plan.
  - The caption now names the plan: "...Qe4 to trade queens, then ...c5".

## References
- All 57 `explorer.lichess.ovh` links were replaced by `https://lichess.org/analysis/standard/<FEN>` at each line's final position (opening level: after 1.e4 c6).
- All 365Chess links were removed. Every one of them redirects to a single generic Caro-Kann guide (a made-up B99 URL lands on a Sicilian page), so titles like "B17 Steinitz Variation" were misleading.
- Each line now has 3 refs:
  - the lichess analysis board;
  - the deepest Wikibooks Chess_Opening_Theory page on its path. 41 pages were confirmed to exist through the MediaWiki API on 2026-11-27; pages that don't exist, such as 3...g6, 3...b5, 4.f3 and 5.Nc5, fall back to the nearest existing parent;
  - Wikipedia: Caro–Kann Defence.
- The Karpov Modern, 9.Nxe6 and 5.Bd3 lines also cite Wikipedia's Deep Blue versus Garry Kasparov page.

## Still unverified
- Plans (`plans.white` / `plans.black`) were read for obvious errors but not engine-tested move by move.
- Wikibooks pages were confirmed to exist; their content was not reviewed. The lichess analysis URLs follow the documented format but were not opened in a browser.
- Practical or historical claims rest on general knowledge, not a database query: the Deep Blue–Kasparov 1997 move order, "the main line", "the traditional main line" and similar names. The lichess explorer API was not queried.
- Engine numbers are single-threaded lite-NNUE at depth 18–22. Alts in the 0.3–0.4 and 0.9–1.0 bands (such as 13...Bd6 in the 11.Bf4 line, 7...h6 in the Karpov Modern and 8...Bxf3 in the Edinburgh) could change category at higher depth.
