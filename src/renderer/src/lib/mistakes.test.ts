import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Slip } from './analysis'
import type { ImportedGame } from './games'
import type { Mistake, Mistakes } from './mistakes'

type Kept = Omit<Mistakes, 'busy'>

const store = vi.hoisted(() => {
  const m = new Map<string, string>()
  globalThis.localStorage = {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v)
  } as Storage
  return m
})
const analyseGame = vi.hoisted(() => vi.fn())
vi.mock('./analysis', () => ({ analyseGame }))
const { analyseInBackground, found, round, LEARNED } = await import('./mistakes')

const game = (id: string): ImportedGame =>
  ({ id, color: 'white', moves: ['e4'], playedAt: 0, result: 'win' }) as ImportedGame
const slip = (ply: number): Slip => ({
  ply,
  fen: 'f',
  played: 'a',
  best: 'b',
  verdict: 'mistake' as const,
  accuracy: 40,
  text: ''
})
const kept = (): Kept => JSON.parse(store.get('openinglab.mistakes')!)
const settle = (): Promise<void> =>
  vi.waitFor(() =>
    expect(analyseGame.mock.results.every((r) => r.type !== 'incomplete')).toBe(true)
  )

beforeEach(() => {
  analyseGame.mockReset()
  analyseGame.mockImplementation(async () => ({ accuracy: 80, slips: [slip(2)] }))
})

describe('background analysis', () => {
  it('analyses the newest 100 games, newest first, and keeps the results', async () => {
    const games = Array.from({ length: 102 }, (_, i) => game(`g${i}`))
    analyseInBackground('chess.com', 'Alice', games)
    await vi.waitFor(() => expect(Object.keys(kept().accuracy)).toHaveLength(100))
    expect(analyseGame).toHaveBeenCalledTimes(100)
    expect(analyseGame.mock.calls[0][0]).toBe(games[0].moves)
    expect(kept().accuracy.g101).toBeUndefined()
    expect(kept().mistakes[0]).toMatchObject({ game: 'g0', ply: 2, found: 0 })
  })

  it('analyses only new games, and drops games no longer among the newest', async () => {
    analyseInBackground('chess.com', 'alice', [
      game('new'),
      ...Array.from({ length: 99 }, (_, i) => game(`g${i}`))
    ])
    await vi.waitFor(() => expect(kept().accuracy.new).toBe(80))
    await settle()
    expect(analyseGame).toHaveBeenCalledTimes(1) // the name matches without case
    expect(kept().accuracy.g99).toBeUndefined()
    expect(kept().mistakes.some((m) => m.game === 'g99')).toBe(false)
  })

  it('counts a mistake learned after it is found 3 times', () => {
    const m = kept().mistakes[0]
    for (let i = 0; i < LEARNED; i++) found(kept().mistakes[0])
    expect(kept().mistakes[0]).toMatchObject({ game: m.game, ply: m.ply, found: 3 })
    expect(kept().mistakes[0].learnedAt).toBeGreaterThan(0)
  })

  it('starts over for another account, and skips a game the engine fails on twice', async () => {
    analyseGame.mockImplementation(async (moves: string[]) => {
      if (moves[0] === 'd4') throw new Error('worker died')
      return { accuracy: 70, slips: [] }
    })
    analyseInBackground('lichess', 'bob', [{ ...game('bad'), moves: ['d4'] }, game('ok')])
    await vi.waitFor(() => expect(kept().accuracy).toEqual({ ok: 70 }))
    await settle()
    expect(kept()).toMatchObject({ site: 'lichess', name: 'bob', mistakes: [] })
    expect(analyseGame).toHaveBeenCalledTimes(3)
  })
})

describe('a round', () => {
  const at = (id: string, playedAt: number): ImportedGame => ({ ...game(id), playedAt })
  const m = (g: string, ply: number, accuracy: number, found = 0): Mistake => ({
    ...slip(ply),
    accuracy,
    game: g,
    found
  })
  const games = [at('new', 3), at('mid', 2), at('old', 1)]
  const all = [
    m('old', 8, 5),
    m('new', 40, 30),
    m('mid', 30, 10),
    m('new', 12, 45),
    m('mid', 9, 20, LEARNED)
  ]
  const key = (r: Mistake[]): string[] => r.map((x) => `${x.game}${x.ply}`)

  it('leaves learned mistakes out and keeps to the size', () => {
    expect(round(all, games, 3)).toHaveLength(3)
    expect(key(round(all, games))).not.toContain('mid9')
  })
  it("puts the newest game's mistakes first, in move order", () => {
    expect(key(round(all, games))).toEqual(['new12', 'new40', 'mid30', 'old8'])
  })
})
