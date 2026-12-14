import { describe, expect, it } from 'vitest'
import type { ImportedGame } from './games'
import { openingsBy, score, since, tally } from './stats'

const DAY = 86_400_000
const g = (o: Partial<ImportedGame>): ImportedGame => ({
  id: String(Math.random()),
  site: 'chess.com',
  url: '',
  playedAt: 0,
  color: 'white',
  opponent: 'x',
  result: 'win',
  speed: 'rapid',
  moves: ['e4'],
  pgn: '',
  ...o
})

describe('results', () => {
  it('scores a draw as half a win', () => {
    expect(score({ won: 14, drawn: 2, lost: 9 })).toBeCloseTo(0.6)
    expect(score({ won: 0, drawn: 0, lost: 0 })).toBe(0)
  })

  it('counts today from local midnight and the week and month as rolling days', () => {
    const now = new Date(2026, 11, 14, 15, 30).getTime()
    expect(since('today', now)).toBe(new Date(2026, 11, 14).getTime())
    expect(since('week', now)).toBe(now - 7 * DAY)
    expect(since('month', now)).toBe(now - 30 * DAY)
  })

  it('tallies only the games since the start', () => {
    const games = [
      g({ playedAt: 10 * DAY, result: 'win' }),
      g({ playedAt: 9 * DAY, result: 'draw' }),
      g({ playedAt: 2 * DAY, result: 'loss' })
    ]
    expect(tally(games, 5 * DAY)).toEqual({ won: 1, drawn: 1, lost: 0 })
    expect(tally(games, 0)).toEqual({ won: 1, drawn: 1, lost: 1 })
  })
})

describe('favourite openings', () => {
  it('keeps one colour, needs 3 games, sorts by games then score, skips unknown openings', () => {
    const games = [
      ...['win', 'loss', 'loss'].map((r) => g({ result: r as ImportedGame['result'] })), // Italian 1/3
      ...['win', 'win', 'draw'].map((r) => g({ result: r as ImportedGame['result'] })), // London 2.5/3
      ...['win', 'win', 'win', 'loss'].map((r) => g({ result: r as ImportedGame['result'] })), // Ruy 3/4
      g({ color: 'black' }),
      g({ color: 'black' }),
      g({ color: 'black' }), // Caro-Kann, but as Black
      g({}),
      g({}),
      g({}) // unknown opening
    ]
    const fams = [
      ...Array(3).fill('Italian Game'),
      ...Array(3).fill('London System'),
      ...Array(4).fill('Ruy Lopez'),
      ...Array(3).fill('Caro-Kann Defense'),
      undefined,
      undefined,
      undefined
    ]
    expect(openingsBy(games, fams, 'white').map((r) => r.family)).toEqual([
      'Ruy Lopez',
      'London System',
      'Italian Game'
    ])
    expect(openingsBy(games, fams, 'black')[0]).toEqual({
      family: 'Caro-Kann Defense',
      tally: { won: 3, drawn: 0, lost: 0 }
    })
    expect(openingsBy(games, fams, 'white', 4)).toHaveLength(1)
    expect(openingsBy(games, fams, 'white', 3, 2)).toHaveLength(2)
  })
})
