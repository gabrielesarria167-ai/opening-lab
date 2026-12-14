import { describe, expect, it } from 'vitest'
import { getOpening } from '../data'
import { trace } from './book'
import { bookExits, exitPly } from './exits'
import type { ImportedGame } from './games'

const caroKann = getOpening('caro-kann')!
const italian = getOpening('italian')!
const ply = (moves: string, side: 'white' | 'black', o = caroKann): number =>
  exitPly(trace(moves.split(' ')), side, o)
let n = 0
const game = (moves: string, color: 'white' | 'black'): ImportedGame => ({
  id: `g${++n}`,
  site: 'lichess',
  url: '',
  playedAt: 0,
  color,
  opponent: 'x',
  result: 'draw',
  speed: 'rapid',
  moves: moves.split(' '),
  pgn: ''
})
const exits = (gs: ImportedGame[]): ReturnType<typeof bookExits> =>
  bookExits(
    gs,
    gs.map((g) => trace(g.moves))
  )

describe('where you leave the book', () => {
  it('is your move off our lines in an opening we teach', () => {
    expect(ply('e4 c6 d4 d5 e5 e6 Nf3 c5', 'black')).toBe(5) // 3...e6, not 3...Bf5
    expect(ply('e4 c6 d4 d5 e5 Bf5 a4 e6 a5 c5', 'black')).toBe(-1) // 4.a4: the opponent left first
  })
  it('is not a move order that comes back to the book', () => {
    // 2.Bc4 Nc6 3.Nf3 reaches our Italian after 3.Bc4; 5.Kf1 leaves it for good
    expect(ply('e4 e5 Bc4 Nc6 Nf3 Bc5 c3 Nf6 Kf1 d6 Ke1', 'white', italian)).toBe(8)
  })
  it('is the opening list elsewhere, and shows where it happens in 2 games or more', () => {
    const k = 'e4 c6 d4 d5 e5 e6 Nf3 c5 c3 Nc6'
    const gs = [game(k, 'black'), game(k, 'black'), game('e4 c6 d4 d5 e5 Bf5 Nf3 e6', 'black')]
    const v = 'e4 e5 Nc3 Nf6 Rb1 Nc6 Ra1 d5'
    gs.push(game(v, 'white'), game(v, 'white'), game(v, 'white'))
    gs.push(game('e4 e5 Nc3 Nf6 Nb1 d5', 'white')) // only once: not shown
    expect(exits(gs)).toMatchObject([
      { opening: 'Vienna Game', side: 'white', ply: 4, played: 'Rb1', count: 3, games: 4 },
      { opening: 'Caro-Kann Defense', side: 'black', ply: 5, played: 'e6', count: 2, games: 3 }
    ])
    const [vienna, ck] = exits(gs)
    expect(vienna.drill).toBeUndefined()
    expect(vienna.book.length).toBeGreaterThan(0)
    expect(ck.book[0]).toBe('Bf5')
    expect(caroKann.lines.find((l) => l.id === ck.drill?.lineId)?.moves).toMatch(
      /^e4 c6 d4 d5 e5 Bf5/
    )
  })
})
