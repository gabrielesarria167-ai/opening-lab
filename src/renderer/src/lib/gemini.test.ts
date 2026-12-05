import { afterEach, describe, expect, it, vi } from 'vitest'
import { cachedGame, explainGame, prompt, type GameFacts } from './gemini'

// `tag` makes each test's game (and so its cache entry) distinct
const game = (tag = ''): GameFacts => ({
  game: `1.e4 g6 2.Qh5 gxh5${tag}`,
  opening: "King's Pawn Game",
  player: 'White',
  moves: [
    {
      ply: 0,
      fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
      move: '1.e4',
      verdict: 'Book',
      evalBefore: '+0.3',
      evalAfter: '+0.3',
      bestLine: '1.e4 e5',
      reply: '1...e5 2.Nf3',
      summary: "A book move: King's Pawn Game."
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
      summary: 'After 2...gxh5 3.d4, you lose a queen.'
    }
  ]
})

const reply = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
const answer = (text: string, extra: object[] = []): Response =>
  reply({ candidates: [{ content: { parts: [...extra, { text }] } }] })

afterEach(() => vi.unstubAllGlobals())

describe('gemini', () => {
  it('sends the whole game once, with every move grounded in the engine facts', () => {
    const p = prompt(game())
    expect(p.match(/Game: /g)).toHaveLength(1)
    for (const s of [
      'Game: 1.e4 g6 2.Qh5 gxh5',
      'The player is White',
      'Move id 0: 1.e4, rated Book.',
      'Move id 2: 2.Qh5, rated Blunder.',
      '+0.6 before, -8.9 after',
      '2.d4 Bg7 3.Nc3',
      '2...gxh5 3.d4'
    ])
      expect(p).toContain(s)
  })

  it('one request asks for JSON, maps answers to moves, and is cached', async () => {
    const fetch = vi.fn(async () =>
      answer(
        JSON.stringify([
          { ply: 0, explanation: ' A classical start. ' },
          { ply: 2, explanation: 'The queen is lost to 2...gxh5.' },
          { ply: 9, explanation: 'not a move we asked about' }
        ]),
        [{ text: 'thinking…', thought: true }]
      )
    )
    vi.stubGlobal('fetch', fetch)
    const g = game(' a')
    const want = { 0: 'A classical start.', 2: 'The queen is lost to 2...gxh5.' }
    // two callers at once (e.g. React running the effect twice) still send one request
    const [a, b] = await Promise.all([explainGame(g, 'KEY'), explainGame(g, 'KEY')])
    expect(a).toEqual(want)
    expect(b).toEqual(want)
    expect(cachedGame(g)).toEqual(want)
    expect(await explainGame(g, 'KEY')).toEqual(want)
    expect(fetch).toHaveBeenCalledTimes(1)

    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toMatch(/models\/gemini-[\w.-]+:generateContent$/)
    expect((init.headers as Record<string, string>)['x-goog-api-key']).toBe('KEY')
    const body = JSON.parse(init.body as string)
    expect(body.systemInstruction.parts[0].text).toContain('chess coach')
    expect(body.contents[0].parts[0].text).toBe(prompt(g))
    expect(body.generationConfig.responseMimeType).toBe('application/json')
    expect(body.generationConfig.responseJsonSchema.items.required).toEqual(['ply', 'explanation'])
  })

  it('turns failures into readable errors, and a failed game can be retried', async () => {
    vi.stubGlobal('fetch', async () =>
      reply({ error: { code: 400, message: 'API key not valid.' } }, 400)
    )
    await expect(explainGame(game(' b'), 'BAD')).rejects.toThrow('API key not valid.')
    vi.stubGlobal('fetch', async () => reply({ promptFeedback: { blockReason: 'SAFETY' } }))
    await expect(explainGame(game(' c'), 'KEY')).rejects.toThrow('SAFETY')
    vi.stubGlobal('fetch', async () => answer('not json'))
    await expect(explainGame(game(' d'), 'KEY')).rejects.toThrow('unexpected answer')

    // retry after the bad key: a new request goes out and succeeds
    vi.stubGlobal('fetch', async () => answer(JSON.stringify([{ ply: 2, explanation: 'Lost.' }])))
    expect(await explainGame(game(' b'), 'KEY')).toEqual({ 2: 'Lost.' })
  })
})
