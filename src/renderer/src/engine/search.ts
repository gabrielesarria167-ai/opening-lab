import { Chess } from 'chess.js'
import { evaluate } from './evaluate'

export interface SearchOpts {
  depth: number
  timeMs: number
  /** Centipawns: pick randomly among root moves within this margin of the best. */
  randomness?: number
  /** Quiescence search at the leaves (default true). */
  quiescence?: boolean
}
export interface SearchResult {
  san: string
  score: number
  depth: number
}

// chess.js's public API builds SAN for every move (very slow), so the search uses its
// internal generator and make/undo. Pinned to chess.js 1.x; engine.test.ts guards it.
interface IMove {
  from: number // 0x88 square
  to: number
  piece: string
  captured?: string
  promotion?: string
}
interface Internals {
  _moves(o?: { legal?: boolean }): IMove[]
  _makeMove(m: IMove): void
  _undoMove(): unknown
}

const MATE = 100000
const INF = 1_000_000
const VAL: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 10 }
class Timeout extends Error {}

const key = (m: IMove): number =>
  m.from * 128 + m.to + ('nbrq'.indexOf(m.promotion ?? '') + 2) * 16384
const sqName = (s: number): string => 'abcdefgh'[s & 7] + (8 - (s >> 4))
const mvvLva = (m: IMove): number =>
  (m.captured ? 100 * VAL[m.captured] - VAL[m.piece] : 0) +
  (m.promotion ? 800 + VAL[m.promotion] : 0)

/** Score is in centipawns from the side to move's point of view (mate = ±(100000 - plies)). */
export function search(fen: string, opts: SearchOpts): SearchResult {
  const chess = new Chess(fen)
  const x = chess as unknown as Internals
  const useQ = opts.quiescence ?? true
  const margin = opts.randomness ?? 0
  const deadline = Date.now() + opts.timeMs
  let nodes = 0
  const tick = (): void => {
    if ((++nodes & 127) === 0 && Date.now() > deadline) throw new Timeout()
  }
  let prevPv: number[] = []
  // pv[ply] holds the principal variation (move keys) found from that ply.
  const pv: number[][] = []

  const order = (moves: IMove[], ply: number): IMove[] => {
    const pvKey = prevPv[ply]
    return moves.sort(
      (a, b) =>
        (pvKey === undefined ? 0 : (key(b) === pvKey ? 1 : 0) - (key(a) === pvKey ? 1 : 0)) * 1e6 ||
        mvvLva(b) - mvvLva(a)
    )
  }

  const quiesce = (alpha: number, beta: number): number => {
    tick()
    const stand = evaluate(chess)
    if (stand >= beta) return stand
    if (stand > alpha) alpha = stand
    const caps = x._moves().filter((m) => m.captured || m.promotion)
    caps.sort((a, b) => mvvLva(b) - mvvLva(a))
    for (const m of caps) {
      x._makeMove(m)
      const s = -quiesce(-beta, -alpha)
      x._undoMove()
      if (s >= beta) return s
      if (s > alpha) alpha = s
    }
    return alpha
  }

  const negamax = (depth: number, ply: number, alpha: number, beta: number): number => {
    tick()
    pv[ply] = []
    const moves = x._moves()
    if (moves.length === 0) return chess.isCheck() ? -(MATE - ply) : 0
    if (chess.isInsufficientMaterial()) return 0
    if (depth <= 0) return useQ ? quiesce(alpha, beta) : evaluate(chess)
    let best = -INF
    for (const m of order(moves, ply)) {
      x._makeMove(m)
      const s = -negamax(depth - 1, ply + 1, -beta, -alpha)
      x._undoMove()
      if (s > best) {
        best = s
        if (s > alpha) {
          alpha = s
          pv[ply] = [key(m), ...(pv[ply + 1] ?? [])]
        }
      }
      if (alpha >= beta) break
    }
    return best
  }

  const root = x._moves()
  const sanOf = (m: IMove): string =>
    chess
      .moves({ verbose: true })
      .find(
        (v) => v.from === sqName(m.from) && v.to === sqName(m.to) && v.promotion === m.promotion
      )!.san
  if (root.length === 0) return { san: '', score: chess.isCheck() ? -MATE : 0, depth: 0 }
  let result: SearchResult = { san: sanOf(root[0]), score: 0, depth: 0 }
  if (root.length === 1) return { ...result, depth: 1 }

  for (let d = 1; d <= opts.depth; d++) {
    try {
      const scored: { m: IMove; s: number }[] = []
      let alpha = -INF
      for (const m of order([...root], 0)) {
        x._makeMove(m)
        // With randomness every root move needs an exact score, so keep the window open.
        const s = -negamax(d - 1, 1, -INF, margin ? INF : -alpha)
        x._undoMove()
        scored.push({ m, s })
        if (s > alpha) {
          alpha = s
          pv[0] = [key(m), ...(pv[1] ?? [])]
        }
      }
      const top = Math.max(...scored.map((e) => e.s))
      const pool = scored.filter((e) => e.s >= top - margin)
      const pick = margin
        ? pool[Math.floor(Math.random() * pool.length)]
        : scored.find((e) => e.s === top)!
      result = { san: sanOf(pick.m), score: pick.s, depth: d }
      prevPv = pv[0] ?? []
      if (Math.abs(top) > MATE - 1000 && !margin) break // forced mate found
    } catch (e) {
      if (e instanceof Timeout) break
      throw e
    }
  }
  return result
}
