import { afterEach, describe, expect, it, vi } from 'vitest'

const store = vi.hoisted(() => {
  const m = new Map<string, string>()
  globalThis.localStorage = {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k)
  } as Storage
  return m
})
import {
  backAt,
  cachedGame,
  explainGame,
  explainMiss,
  movesOk,
  prompt,
  type GameFacts,
  type MissFacts
} from './gemini'

// `tag` makes each test's game (and so its kept answer) distinct
const game = (tag = ''): GameFacts => ({
  game: `1.e4 g6 2.Qh5 gxh5${tag}`,
  opening: "King's Pawn Game",
  player: 'White',
  moves: [
    {
      ply: 0,
      fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
      move: '1.e4',
      verdict: 'Best',
      evalBefore: '+0.3',
      evalAfter: '+0.3',
      bestLine: '1.e4 e5',
      reply: '1...e5 2.Nf3',
      summary: "The engine's top choice.",
      board: ''
    },
    {
      ply: 2,
      fen: 'rnbqkbnr/pppppp1p/6p1/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2',
      move: '2.Qh5',
      verdict: 'Blunder',
      evalBefore: '+0.6',
      evalAfter: '-8.9',
      bestLine: '2.d4 Bg7 3.Nc3',
      reply: '2...gxh5 3.d4',
      summary: 'After 2...gxh5 3.d4, you lose a queen.',
      board: 'After 2.Qh5, in danger: the queen on h5 (attacked by the pawn on g6 and undefended).'
    }
  ]
})
const miss = (tag = ''): MissFacts => ({
  setting: `A lichess puzzle rated 1500${tag}.`,
  player: 'White',
  fen: '6k1/1p6/2p5/8/8/8/2Q5/2R3K1 w - - 0 1',
  tried: '1.Qxc6',
  evalAfter: '-6.0',
  refutation: '1...bxc6 2.Rxc6',
  better: '1.Qc4+ Kh8',
  evalBetter: '+3.0',
  board: 'After 1.Qxc6, in danger: the queen on c6 (attacked by the cheaper pawn on b7).'
})

const reply = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
const answer = (json: unknown, extra: object[] = []): Response =>
  reply({ candidates: [{ content: { parts: [...extra, { text: JSON.stringify(json) }] } }] })

afterEach(() => vi.unstubAllGlobals())

describe('gemini', () => {
  it('sends the whole game once, with every move grounded in the engine and board facts', () => {
    const p = prompt(game())
    expect(p.match(/Game: /g)).toHaveLength(1)
    for (const s of [
      'Game: 1.e4 g6 2.Qh5 gxh5',
      'The player is White',
      'Move id 2: 2.Qh5, rated Blunder.',
      'White: Ke1 Qd1', // the position in words
      '+0.6 before, -8.9 after',
      '2.d4 Bg7 3.Nc3',
      '2...gxh5 3.d4',
      'Board facts: After 2.Qh5, in danger: the queen on h5',
      'Board facts: none'
    ])
      expect(p).toContain(s)
  })

  it('one request asks for JSON, maps answers to moves, drops invented moves, and is kept', async () => {
    const fetch = vi.fn(async () =>
      answer(
        [
          { id: 0, short: ' A classical start. ', more: 'Remember: centre first.' },
          { id: 2, short: 'The queen is lost to 2...gxh5.', more: 'After 3.Qxh7 too.' }, // 3.Qxh7: invented
          { id: 9, short: 'not a move we asked about', more: '' }
        ],
        [{ text: 'thinking…', thought: true }]
      )
    )
    vi.stubGlobal('fetch', fetch)
    const g = game(' a')
    const want = { 0: { short: 'A classical start.', more: 'Remember: centre first.' } }
    // two callers at once (e.g. React running the effect twice) still send one request
    const [a, b] = await Promise.all([explainGame(g, 'KEY'), explainGame(g, 'KEY')])
    expect(a).toEqual(want)
    expect(b).toEqual(want)
    expect(cachedGame(g)).toEqual(want)
    expect(await explainGame(g, 'KEY')).toEqual(want)
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(store.get('openinglab.cat')).toContain('A classical start.') // kept across restarts

    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toMatch(/models\/gemini-[\w.-]+:generateContent$/)
    expect((init.headers as Record<string, string>)['x-goog-api-key']).toBe('KEY')
    const body = JSON.parse(init.body as string)
    expect(body.systemInstruction.parts[0].text).toContain('You are The Cat')
    expect(body.contents[0].parts[0].text).toBe(prompt(g))
    expect(body.generationConfig.responseMimeType).toBe('application/json')
    expect(body.generationConfig.responseJsonSchema.items.required).toEqual(['id', 'short', 'more'])
  })

  it('explains a missed position once; an answer naming a move outside the facts is dropped', async () => {
    const said = {
      short: 'The pawn on b7 takes the queen after 1...bxc6.',
      more: 'Remember: look.'
    }
    const fetch = vi.fn(async () => answer(said))
    vi.stubGlobal('fetch', fetch)
    expect(await explainMiss(miss(' a'), 'KEY')).toEqual(said)
    expect(await explainMiss(miss(' a'), 'KEY')).toEqual(said)
    expect(fetch).toHaveBeenCalledTimes(1)
    vi.stubGlobal('fetch', async () => answer({ short: 'Play 1.Rc5 instead.', more: '' }))
    expect(await explainMiss(miss(' b'), 'KEY')).toBeNull()
  })

  it('turns failures into readable errors, and a failed game can be retried', async () => {
    vi.stubGlobal('fetch', async () =>
      reply({ error: { code: 400, message: 'API key not valid.' } }, 400)
    )
    await expect(explainGame(game(' b'), 'BAD')).rejects.toThrow('API key not valid.')
    vi.stubGlobal('fetch', async () => reply({ promptFeedback: { blockReason: 'SAFETY' } }))
    await expect(explainGame(game(' c'), 'KEY')).rejects.toThrow('SAFETY')
    vi.stubGlobal('fetch', async () => answer('not a list'))
    await expect(explainGame(game(' d'), 'KEY')).rejects.toThrow('unexpected answer')
    const quota = 'Quota exceeded: Generate content requests per day limit exceeded on Free Tier.'
    vi.stubGlobal('fetch', async () => reply({ error: { code: 429, message: quota } }, 429))
    await expect(explainMiss(miss(' c'), 'KEY')).rejects.toThrow(/used up\. The Cat is back after/)

    // retry after the bad key: a new request goes out and succeeds
    vi.stubGlobal('fetch', async () => answer([{ id: 2, short: 'Lost to 2...gxh5.', more: '' }]))
    expect(await explainGame(game(' b'), 'KEY')).toEqual({
      2: { short: 'Lost to 2...gxh5.', more: '' }
    })
  })

  it('checks moves against the lines: numbered ones at their number, squares pass', () => {
    const lines = ['1.e4 c6 2.f4 d5', '6...Nbd7 7.Nge2 Nc5', '7.Qe2 Nbd7']
    expect(
      movesOk('After 7.Qe2 the pawn on e5 hangs; 6...Nbd7 heads for c5, then Nc5.', lines)
    ).toBe(true)
    expect(movesOk('Not 7.Qh5.', lines)).toBe(false) // not in the lines
    expect(movesOk('Bb5 pins.', lines)).toBe(false)
    expect(movesOk('7...Qe2', lines)).toBe(false) // in the lines, but White's move
  })

  it('says when the free requests are back: the next midnight in California, in local time', () => {
    const at = (iso: string): string =>
      new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    expect(backAt(new Date('2026-12-17T07:45:00Z'))).toBe(at('2026-12-17T08:00:00Z'))
    expect(backAt(new Date('2026-12-17T08:30:00Z'))).toBe(at('2026-12-18T08:00:00Z'))
  })
})
