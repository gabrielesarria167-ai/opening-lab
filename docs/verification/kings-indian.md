# King's Indian Defence (kings-indian.json): verification log

**Engine:** Stockfish 19 (full NNUE, single-threaded WASM), depth 16 for every note position (best move, book move, each alt, line ends). Borderline or surprising results were re-checked at depth 18-20.

## Changes
- kid-fianchetto: 9...Qb6 replaced by 9...exd4 10.Nxd4 Re8. After 9...Qb6, 10.c5! dxc5 11.dxe5 Ne8 12.e6 is +1.3 at depth 20; the line now ends at +0.8. Qb6 is kept as a `dubious` alt that names 10.c5!. The line name and plans were updated.
- Averbakh 6...e5 (in kid-averbakh and kid-pitfall-averbakh): `mistake` -> `dubious`. At depth 18, 7.dxe5 dxe5 8.Qxd8 Rxd8 9.Nd5 Nxd5 10.Bxd8 wins the exchange for a pawn or two (+1.1, a loss of about 0.75). The old text said it "loses material" via c7/f6, which was imprecise.
- Sämisch 6...e5: kept, but the note now states the cost honestly: the engine prefers 6...c5 (+0.3 against +0.9 at depth 20).
- Sämisch 8...Qh4+ alt: rewritten with the verified line. 9.g3! Nxg3? 10.Qf2! Nxf1 11.Qxh4 leaves Black two bishops and two pawns for the queen (+1.3), while 10.Bf2? would be -2.1.
- Trap 9.Qc2?: confirmed (loss 1.3; the line ends at -1.2). The note now says why: the queen left d1, so d4 is undefended. The parenthetical 9.Re1? claim was corrected: it fails to 9...Nxe4 10.Nxe4 Rxe4, not to ...Bxd4.
- Alts relabelled (14): 4...d5 -> mistake (5.cxd5 and Black cannot recapture); 12...a5 (Mar del Plata) -> dubious; Exchange 9...Rf8, 9...c6, 9...Nbd7 -> dubious; trap 9...c5 -> mistake; Sämisch 9...f4 -> dubious; Four Pawns 6...Na6, 7...b5 -> dubious; Averbakh 6...e5 (twice), 7...b5 -> dubious; vs-London 7...Be6, 8...Qxb3 -> dubious. Each now gives the concrete reason.
- Bold moved off opening names ("The Bayonet Attack", "The Sämisch", "The Makogonov", ...) onto the actual idea in 17 notes. 9 bare "Black/White castles." or "White recaptures." notes were rewritten with a real idea and one bold phrase each. 38 whys were rewritten in total.
- 12 hints rewritten because they gave the move away ("Castle your king", "Complete your fianchetto", "Recapture with your pawn", "Capture White's advanced pawn", ...).
- 14 explorer.lichess.ovh refs replaced with lichess.org/analysis/standard/<FEN>.

## Flagged but kept
- Gligoric 7...Ng4 alts (7...exd4, 7...Na6, 7...c6) showed losses of 0.46-0.53 at depth 16. At depth 18 all four moves are within 0.22 of the best (7...Qe8), so they stay `good`.
- Sämisch 6...Nc6 and 6...a6 alts showed 0.47 at depth 16 but only 0.27 and 0.15 at depth 20, so they stay `good`.
- Engines typically give White +0.5 to +0.8 in main-line KID positions. Mar del Plata (+0.7), Makogonov (+0.7), Sämisch (+0.7) and Fianchetto (+0.8) end in that range. No learner move in them loses more than 0.7 at the deeper checks.

## Not verified
- Popularity claims ("the most common", "the old main line") were not checked against a games database.
