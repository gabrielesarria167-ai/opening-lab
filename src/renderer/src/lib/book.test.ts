import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { getOpening } from '../data'
import { fenAfter, lineMoves } from '../drill/drill'
import { familyFen, familyOf, recognize, trace } from './book'

const r = (moves: string): ReturnType<typeof recognize> =>
  recognize(moves.split(' ').filter(Boolean))
const names = (moves: string): string[] => r(moves).possible.map((p) => p.name)

describe('opening recognition', () => {
  it('lists the openings that 1.d4 can still become', () => {
    expect(r('d4').opening).toEqual({ eco: 'A40', name: "Queen's Pawn Game" })
    expect(names('d4')).toEqual(
      expect.arrayContaining(["Queen's Gambit Declined", 'London System', "King's Indian Defense"])
    )
    // only through its own move order: the French needs 1.e4 first
    expect(names('d4')).not.toContain('French Defense')
    expect(names('')).toContain('French Defense')
  })

  it('narrows as moves are played, down to variations', () => {
    expect(names('d4 d5 c4').length).toBeLessThan(names('d4').length)
    expect(names('d4 d5 c4')).toContain("Queen's Gambit Accepted")
    expect(names('e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3')).toContain(
      'Sicilian Defense: Najdorf Variation'
    )
    expect(names('e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6')).toContain(
      'Sicilian Defense: Dragon Variation, Yugoslav Attack'
    )
  })

  it('links the openings we have a lesson for, and lists them first', () => {
    const lesson = (moves: string, name: string): string | undefined =>
      r(moves).possible.find((p) => p.name === name)?.lesson?.openingId
    expect(lesson('d4', "Queen's Gambit Declined")).toBe('queens-gambit')
    expect(lesson('d4', 'London System')).toBe('london')
    expect(lesson('e4 c5', 'Sicilian Defense: Najdorf Variation')).toBe('sicilian')
    expect(lesson('d4', 'Dutch Defense')).toBeUndefined()
    const possible = r('d4').possible
    const n = possible.filter((p) => p.lesson).length
    expect(possible.slice(0, n).every((p) => p.lesson)).toBe(true)
  })

  it('opens the lesson at the current position, also after a transposition', () => {
    const epd = (fen: string): string => fen.split(' ').slice(0, 4).join(' ')
    for (const moves of ['d4 d5 c4 e6', 'Nf3 d5 d4', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3']) {
      const m = moves.split(' ')
      const lessons = r(moves).possible.flatMap((p) => (p.lesson ? [p.lesson] : []))
      expect(lessons.length).toBeGreaterThan(0)
      for (const { openingId, lineId, ply } of lessons) {
        const line = getOpening(openingId)!.lines.find((l) => l.id === lineId)!
        expect(epd(fenAfter(lineMoves(line), ply)), `${lineId} @${ply}`).toBe(
          epd(fenAfter(m, m.length))
        )
      }
    }
  })

  it('recognizes transpositions', () => {
    expect(r('Nf3 d5 d4')).toEqual(r('d4 d5 Nf3'))
    expect(r('Nf3 d5 d4').opening?.name).toBe("Queen's Pawn Game: Zukertort Variation")
  })

  it('stops when no book moves are left, keeping the last name', () => {
    const mellon = 'e4 e5 Qh5 Nc6 Bc4 Nh6 d3 g6 Qf3 f6 Ne2 d5'
    const name = "King's Pawn Game: Wayward Queen Attack, Mellon Gambit"
    expect(r(mellon)).toEqual({ opening: { eco: 'C20', name }, inBook: true, possible: [] })
    expect(r(`${mellon} exd5`)).toEqual({
      opening: { eco: 'C20', name },
      inBook: false,
      possible: []
    })
  })
})

describe('trace', () => {
  const ruy = ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5']
  const kings = ['Ke7', 'Ke2', 'Ke8', 'Ke1'] // back where they were, without castling: out of book
  it('names a game like recognize', () => {
    const game = [...ruy, ...kings]
    expect(trace(game).name).toBeDefined()
    expect(trace(game).name).toBe(recognize(game).opening?.name)
    expect(trace([])).toEqual({ name: undefined, path: [0] })
  })
  it('stops replaying after 8 plies off the book and our lines', () => {
    const t = trace([...ruy, ...kings, ...kings, 'Zz9'])
    expect(t.name).toBe(recognize(ruy).opening?.name)
    expect(t.path).toHaveLength(1 + ruy.length + 8)
  })
})

describe('opening families', () => {
  it('names the family and finds its first position', () => {
    expect(familyOf('Sicilian Defense: Najdorf Variation, English Attack')).toBe('Sicilian Defense')
    const c = new Chess()
    c.move('e4')
    c.move('c6')
    const epd = (f?: string): string | undefined => f?.split(' ').slice(0, 4).join(' ')
    expect(epd(familyFen('Caro-Kann Defense'))).toBe(epd(c.fen()))
    expect(familyFen('No Such Opening')).toBeUndefined()
  })
})
