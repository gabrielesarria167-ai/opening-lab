// A game's analysis, shared by the review and the background queue: Stockfish at depth 12 on every
// position, a verdict per player move, the game's accuracy, and its mistakes and blunders.
import { Chess } from 'chess.js'
import { analyse, type Analysis } from '../engine'
import type { Side } from '../data/types'
import { isSideMove } from '../drill/drill'
import { recognize } from './book'
import { accuracyOf, reviewMove, type Reviewed } from './review'

/** The position before each move, and the one after the last. */
export function positions(moves: string[]): string[] {
  const c = new Chess()
  const out = [c.fen()]
  for (const m of moves) out.push(c.move(m).after)
  return out
}

/** The opening name per ply while the game is in book ('' if in book but unnamed). */
export function bookNames(moves: string[]): string[] {
  const out: string[] = []
  for (let i = 0; i < moves.length; i++) {
    const r = recognize(moves.slice(0, i + 1))
    if (!r.inBook) break
    out[i] = r.opening?.name ?? ''
  }
  return out
}

/** Verdicts for `color`'s moves from ply `from` on, wherever both analyses are known. */
export function rate(
  fens: string[],
  moves: string[],
  color: Side,
  analyses: Record<number, Analysis>,
  book: string[],
  from = 0
): Record<number, Reviewed> {
  const out: Record<number, Reviewed> = {}
  for (let i = from; i < moves.length; i++)
    if (isSideMove(i, color) && analyses[i] && analyses[i + 1])
      out[i] = reviewMove(fens[i], moves[i], analyses[i], analyses[i + 1], book[i])
  return out
}

/** A mistake or blunder from one of the player's games, to be found again. */
export type Slip = {
  ply: number
  fen: string
  played: string
  best: string
  verdict: 'mistake' | 'blunder'
  /** the move's accuracy, 0..100: lower was worse */
  accuracy: number
  /** what went wrong and what was better, as the review says it */
  text: string
}

/** Analyses a whole game; `stop()` is checked between positions. Positions are not kept in the
 *  engine's cache: a hundred games would add about 6,500. */
export async function analyseGame(
  moves: string[],
  color: Side,
  stop: () => boolean = () => false
): Promise<{ accuracy: number; slips: Slip[] } | null> {
  const fens = positions(moves)
  const analyses: Record<number, Analysis> = {}
  for (let i = 0; i < fens.length; i++) {
    if (stop()) return null
    analyses[i] = await analyse(fens[i], 12, false)
  }
  const rated = rate(fens, moves, color, analyses, bookNames(moves))
  const slips = Object.entries(rated).flatMap(([k, r]): Slip[] =>
    (r.verdict === 'mistake' || r.verdict === 'blunder') && r.best
      ? [
          {
            ply: +k,
            fen: fens[+k],
            played: moves[+k],
            best: r.best,
            verdict: r.verdict,
            accuracy: Math.round(r.accuracy),
            text: r.text
          }
        ]
      : []
  )
  return { accuracy: accuracyOf(Object.values(rated)), slips }
}
