import { beforeEach, describe, expect, it, vi } from 'vitest'

const store = vi.hoisted(() => {
  const m = new Map<string, string>()
  globalThis.localStorage = {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v)
  } as Storage
  return m
})
type Mod = typeof import('./puzzles')
type Puzzle = import('./puzzles').Puzzle
const fresh = async (): Promise<Mod> => {
  vi.resetModules()
  return import('./puzzles')
}

// lichess puzzle SKKa4 (the puzzle database is public domain): mate in 2 for Black
const raw = (
  id = 'SKKa4',
  solution = ['d8d4', 'g1f1', 'd4f2']
): Parameters<Mod['toPuzzle']>[0] => ({
  game: {
    pgn: 'e4 e6 Nc3 d5 f4 Nc6 Nf3 dxe4 Nxe4 Nf6 Nf2 Bc5 g3 O-O Bg2 Bxf2+ Kxf2 Ng4+ Kg1 Nd4 h3 Nxf3+ Bxf3'
  },
  puzzle: { id, rating: 1186, solution }
})
const answer = (
  n: number,
  from = 0
): { ok: boolean; status: number; json: () => Promise<unknown> } => ({
  ok: true,
  status: 200,
  json: async () => ({ puzzles: Array.from({ length: n }, (_, i) => raw(`p${from + i}`)) })
})

beforeEach(() => {
  store.clear()
  vi.unstubAllGlobals()
})

describe('a lichess puzzle', () => {
  it("starts at the solver's turn, after the move that set it up", async () => {
    const { toPuzzle } = await fresh()
    const p = toPuzzle(raw(), 'easier')!
    expect(p).toMatchObject({ id: 'SKKa4', rating: 1186, band: 'easier', last: ['g2', 'f3'] })
    expect(p.fen.split(' ')[1]).toBe('b')
  })
  it('is skipped when its solution does not replay', async () => {
    const { toPuzzle } = await fresh()
    expect(toPuzzle(raw('x', ['d8d4', 'a1a8']), 'easier')).toBeNull()
    expect(toPuzzle({ puzzle: { id: 'y' } }, 'easier')).toBeNull()
  })
})

describe('puzzle bands', () => {
  it('start from the game rating', async () => {
    const { bandFor } = await fresh()
    expect([800, 1200, 1500, 1900, 2300].map((r) => bandFor(r))).toEqual([
      'easiest',
      'easier',
      'normal',
      'harder',
      'hardest'
    ])
  })

  it('fetch the band 30 at a time and keep at most 50, the current band first', async () => {
    const fetch = vi.fn().mockResolvedValueOnce(answer(30)).mockResolvedValueOnce(answer(30, 30))
    vi.stubGlobal('fetch', fetch)
    const m = await fresh()
    await m.startPuzzles(800)
    expect(fetch.mock.calls[0][0]).toContain('nb=30&difficulty=easiest')
    await m.startPuzzles() // 30 kept: enough
    expect(fetch).toHaveBeenCalledTimes(1)
    const kept = (): { band: string; queue: Puzzle[]; solved: number } =>
      JSON.parse(store.get('openinglab.puzzles')!)
    // 3 solved in a row: one band up, and the new band is fetched
    for (let i = 0; i < 3; i++) m.finish(kept().queue[0], true)
    await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(2))
    await vi.waitFor(() => expect(kept().queue).toHaveLength(50))
    expect(kept()).toMatchObject({ band: 'easier', solved: 3 })
    expect(fetch.mock.calls[1][0]).toContain('difficulty=easier')
    expect(kept().queue[0].id).toBe('p30') // the current band first
  })

  it('go down after 2 missed in a row; a failed fetch waits a minute', async () => {
    const fetch = vi.fn().mockRejectedValue(new TypeError('offline'))
    vi.stubGlobal('fetch', fetch)
    const m = await fresh()
    await m.startPuzzles(1500)
    await m.startPuzzles()
    expect(fetch).toHaveBeenCalledTimes(1)
    const p = m.toPuzzle(raw(), 'normal')!
    expect(m.finish(p, false)).toBeNull()
    expect(m.finish(p, false)).toBe('down')
    const kept = JSON.parse(store.get('openinglab.puzzles')!)
    expect(kept).toMatchObject({ band: 'easier', missed: 0, inRow: 0, solved: 0 })
  })
})
