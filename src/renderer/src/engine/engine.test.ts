import { describe, it, expect } from 'vitest'
import { Chess } from 'chess.js'
import { search } from './search'
import { evaluate } from './evaluate'

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
const FENS = [
  START,
  'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3',
  'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/2N2N2/PPPP1PPP/R1BQK2R w KQkq - 6 5',
  'r2q1rk1/ppp2ppp/2np1n2/2b1p1B1/2B1P1b1/2NP1N2/PPP2PPP/R2Q1RK1 w - - 0 8',
  'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1',
  '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1',
  'r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1',
  'rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8',
  '4k3/8/8/8/8/8/4P3/4K3 b - - 0 1',
  'r1bq1rk1/pp2ppbp/2np1np1/8/3NP3/2N1BP2/PPPQ2PP/R3KB1R b KQ - 2 9'
]
const CONFIGS = [
  { depth: 1, timeMs: 500, randomness: 150, quiescence: false },
  { depth: 2, timeMs: 1000, quiescence: false },
  { depth: 3, timeMs: 1500 },
  { depth: 4, timeMs: 2000 }
]

describe('search', { timeout: 60000 }, () => {
  it('finds a back-rank mate in 1', () => {
    expect(search('6k1/5ppp/8/8/8/8/8/R3K3 w - - 0 1', { depth: 2, timeMs: 1000 }).san).toBe('Ra8#')
  })
  it('takes a hanging queen', () => {
    expect(search('4k3/8/8/3q4/8/8/8/3RK3 w - - 0 1', { depth: 2, timeMs: 1000 }).san).toBe('Rxd5')
  })
  it('does not hang its own queen', () => {
    // Qxd5 wins a pawn but exd5 wins the queen
    for (const depth of [2, 3]) {
      expect(search('4k3/8/4p3/3p4/3Q4/8/8/4K3 w - - 0 1', { depth, timeMs: 1000 }).san).not.toBe(
        'Qxd5'
      )
    }
  })
  it.each(CONFIGS)('returns legal moves on varied positions %o', (cfg) => {
    for (const fen of FENS) {
      const san = search(fen, cfg).san
      expect(new Chess(fen).moves()).toContain(san)
    }
  })
  it('respects timeMs', () => {
    const t = Date.now()
    const r = search(FENS[4], { depth: 20, timeMs: 1000 })
    expect(Date.now() - t).toBeLessThan(3000) // loose: shared CI runners are slow; a missing cap would run for minutes
    expect(r.depth).toBeGreaterThanOrEqual(1)
  })
  it('handles a single legal move and promotion', () => {
    expect(search('7k/8/8/8/8/8/1q6/K7 w - - 0 1', { depth: 3, timeMs: 500 }).san).toBe('Kxb2')
    expect(search('7k/P7/8/8/8/8/8/K7 w - - 0 1', { depth: 1, timeMs: 500 }).san).toMatch(/^a8=Q/)
  })
})

function mirror(fen: string): string {
  const [pos, turn, castle, , half, full] = fen.split(' ')
  const flip = (s: string): string => (s === s.toUpperCase() ? s.toLowerCase() : s.toUpperCase())
  const p = pos
    .split('/')
    .reverse()
    .map((r) => [...r].map(flip).join(''))
    .join('/')
  const c =
    castle === '-'
      ? '-'
      : [...castle]
          .map(flip)
          .sort((a, b) => 'KQkq'.indexOf(a) - 'KQkq'.indexOf(b))
          .join('')
  return `${p} ${turn === 'w' ? 'b' : 'w'} ${c} - ${half} ${full}`
}

describe('evaluate', () => {
  it('a color-mirrored position scores the same for its side to move', () => {
    for (const fen of FENS) {
      // evaluate is side-to-move relative, so a mirrored position (colors and turn swapped) is equal
      expect(evaluate(new Chess(mirror(fen)))).toBe(evaluate(new Chess(fen)))
    }
  })
  it('negates when the same position is seen from the other side', () => {
    const a = new Chess('4k3/8/8/8/8/8/4P3/3QK3 w - - 0 1')
    const b = new Chess('4k3/8/8/8/8/8/4P3/3QK3 b - - 0 1')
    expect(evaluate(a)).toBe(-evaluate(b))
  })
})
