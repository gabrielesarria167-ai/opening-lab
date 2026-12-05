import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { accuracyOf, numbered, pieces, reviewMove } from './review'

const fen = (moves: string): string => {
  const c = new Chess()
  for (const m of moves.split(' ').filter(Boolean)) c.move(m)
  return c.fen()
}
const MATE_IN_1 = 100000 - 1 // analyse(): mate = ±(100000 - plies)

describe('review helpers', () => {
  it('numbers lines and names material', () => {
    expect(numbered(fen('e4'), ['e5', 'Nf3', 'Nc6'])).toBe('1...e5 2.Nf3 Nc6')
    expect(numbered(fen(''), ['e4', 'e5'])).toBe('1.e4 e5')
    expect(pieces(['p', 'n', 'p'])).toBe('a knight and two pawns')
    expect(pieces(['q'])).toBe('a queen')
  })
})

describe('reviewMove', () => {
  it('blunder: hangs the queen', () => {
    const r = reviewMove(
      fen('e4 e5 Nf3'),
      'Qg5',
      { cp: 30, pv: ['Nc6', 'Bb5'] },
      { cp: 900, pv: ['Nxg5', 'd6', 'Nf3'] }
    )
    expect(r.verdict).toBe('blunder')
    expect(r.text).toContain('After 3.Nxg5 d6 4.Nf3, you lose a queen.')
    expect(r.text).toContain('Better was 2...Nc6 3.Bb5.')
    expect(r.accuracy).toBeLessThan(20)
  })

  it('blunder: allows mate', () => {
    const r = reviewMove(
      fen('e4 e5 Qh5 Nc6 Bc4'),
      'Nf6',
      { cp: 40, pv: ['g6', 'Qf3', 'Nf6'] },
      { cp: MATE_IN_1, pv: ['Qxf7#'] }
    )
    expect(r.verdict).toBe('blunder')
    expect(r.text).toContain('This allows mate in 1: 4.Qxf7#.')
    expect(r.text).toContain('Better was 3...g6 4.Qf3 Nf6.')
  })

  it('names the threat of the reply (a fork)', () => {
    const r = reviewMove(
      fen('e4 e5 Nf3 Nc6 Bc4 Nd4'),
      'Nxe5',
      { cp: 20, pv: ['Nxd4', 'exd4'] },
      { cp: -150, pv: ['Qg5', 'Nxf7', 'Qxg2'] }
    )
    expect(r.verdict).toBe('mistake')
    expect(r.text).toContain(
      'Black answers 4...Qg5, which attacks your knight on e5 and your pawn on g2.'
    )
  })

  it('missed win: says what the best move wins', () => {
    const r = reviewMove(
      fen('e4 e5 Nf3 Qg5'),
      'd4',
      { cp: 900, pv: ['Nxg5', 'd6', 'Nf3'] },
      { cp: 60, pv: ['Qxg2', 'Rg1', 'Qh3'] }
    )
    expect(r.verdict).toBe('blunder')
    expect(r.text).toContain('Better was 3.Nxg5 d6 4.Nf3, winning a queen.')
  })

  it('best move that wins material; book; checkmate; accuracy', () => {
    const best = reviewMove(
      fen('e4 e5 Nf3 Qg5'),
      'Nxg5',
      { cp: 900, pv: ['Nxg5', 'd6', 'Nf3'] },
      { cp: 900, pv: ['d6', 'Nf3'] }
    )
    expect(best).toMatchObject({
      verdict: 'best',
      text: "The engine's top choice. It wins a queen."
    })
    expect(best.accuracy).toBeCloseTo(100, 0)
    const book = reviewMove(
      fen(''),
      'e4',
      { cp: 30, pv: ['e4'] },
      { cp: 30, pv: ['e5'] },
      "King's Pawn Game"
    )
    expect(book).toMatchObject({ verdict: 'book', text: "A book move: King's Pawn Game." })
    const mate = reviewMove(
      fen('e4 e5 Qh5 Nc6 Bc4 Nf6'),
      'Qxf7#',
      { cp: MATE_IN_1, pv: ['Qxf7#'] },
      { cp: 100000, pv: [] }
    )
    expect(mate).toMatchObject({ verdict: 'best', text: 'Checkmate.' })
    expect(accuracyOf([best, mate])).toBeCloseTo(100, 0)
  })
})
