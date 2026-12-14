import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  fromChessCom,
  fromLichess,
  loadGames,
  LoadError,
  monthOf,
  type CcGame,
  type LiGame
} from './games'

// Shaped like real API answers (checked 2026-12-12), with made-up players.
const pgn = (moves: string, result = '*'): string =>
  `[Event "Live Chess"]\n[Site "Chess.com"]\n[Result "${result}"]\n\n${moves} ${result}`
const cc = (over: Partial<CcGame>): CcGame => ({
  url: 'https://www.chess.com/game/live/1',
  uuid: 'u1',
  pgn: pgn('1. e4 {[%clk 0:03:00]} 1... e5 {[%clk 0:02:59.1]} 2. Nf3 Nc6', '1-0'),
  rules: 'chess',
  rated: true,
  time_class: 'blitz',
  initial_setup: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
  end_time: 1_790_000_000,
  white: { username: 'Alice_K', rating: 1500, result: 'win' },
  black: { username: 'bob', rating: 1480, result: 'resigned' },
  ...over
})
const li = (over: Partial<LiGame>): LiGame => ({
  id: 'abcd1234',
  rated: true,
  variant: 'standard',
  speed: 'blitz',
  status: 'resign',
  createdAt: 1_790_000_000_000,
  lastMoveAt: 1_790_000_300_000,
  winner: 'black',
  moves: 'd4 d5 Bf4 c5',
  pgn: '[White "carol"]\n[Black "Alice_K"]\n[Result "0-1"]\n\n1. d4 d5 2. Bf4 c5 0-1\n',
  players: {
    white: { user: { name: 'carol' }, rating: 1700 },
    black: { user: { name: 'Alice_K' }, rating: 1650 }
  },
  ...over
})

afterEach(() => vi.unstubAllGlobals())

/** Stubs fetch with answers by URL; unknown URLs get 404. Returns the URLs asked, in order. */
function serve(answers: Record<string, unknown>, status: Record<string, number> = {}): string[] {
  const asked: string[] = []
  vi.stubGlobal('fetch', async (url: string) => {
    asked.push(url)
    const body = answers[url]
    return new Response(typeof body === 'string' ? body : JSON.stringify(body ?? {}), {
      status: status[url] ?? (body === undefined ? 404 : 200)
    })
  })
  return asked
}

describe('fromChessCom', () => {
  it('reads colour, opponent, result and moves', () => {
    expect(fromChessCom(cc({}), 'alice_k')).toEqual({
      id: 'u1',
      site: 'chess.com',
      url: 'https://www.chess.com/game/live/1',
      playedAt: 1_790_000_000_000,
      color: 'white',
      opponent: 'bob',
      opponentRating: 1480,
      rating: 1500,
      result: 'win',
      speed: 'blitz',
      moves: ['e4', 'e5', 'Nf3', 'Nc6'],
      pgn: cc({}).pgn
    })
    const asBlack = cc({
      white: { username: 'bob', result: 'agreed' },
      black: { username: 'Alice_K', result: 'agreed' }
    })
    expect(fromChessCom(asBlack, 'alice_k')).toMatchObject({ color: 'black', result: 'draw' })
    const lost = cc({ white: { username: 'Alice_K', result: 'checkmated' } })
    expect(fromChessCom(lost, 'alice_k')?.result).toBe('loss')
  })
  it('skips bullet, unrated, variants, set-up positions and unreadable games', () => {
    for (const g of [
      cc({ time_class: 'bullet' }),
      cc({ rated: false }),
      cc({ rules: 'chess960' }),
      cc({ initial_setup: '4k3/8/8/8/8/8/8/4K2R w K - 0 1' }),
      cc({ pgn: pgn('1. e4 e5 2. Ke3 Kd7') }), // illegal
      cc({ white: { username: 'someone', result: 'win' } }) // not the player's game
    ])
      expect(fromChessCom(g, 'alice_k')).toBeNull()
  })
})

describe('fromLichess', () => {
  it('reads colour, opponent, result and moves', () => {
    expect(fromLichess(li({}), 'alice_k')).toEqual({
      id: 'abcd1234',
      site: 'lichess',
      url: 'https://lichess.org/abcd1234',
      playedAt: 1_790_000_300_000,
      color: 'black',
      opponent: 'carol',
      opponentRating: 1700,
      rating: 1650,
      result: 'win',
      speed: 'blitz',
      moves: ['d4', 'd5', 'Bf4', 'c5'],
      pgn: li({}).pgn
    })
    expect(fromLichess(li({ winner: undefined, status: 'draw' }), 'alice_k')?.result).toBe('draw')
    expect(fromLichess(li({ winner: 'white' }), 'alice_k')?.result).toBe('loss')
  })
  it('skips variants, bullet, aborted and unreadable games', () => {
    for (const g of [
      li({ variant: 'fromPosition', initialFen: '4k3/8/8/8/8/8/8/4K2R w K - 0 1' }),
      li({ speed: 'bullet' }),
      li({ speed: 'ultraBullet' }),
      li({ status: 'aborted', moves: 'e4' }),
      li({ moves: 'e4 e5 Ke3' }) // illegal
    ])
      expect(fromLichess(g, 'alice_k')).toBeNull()
  })
})

describe('loadGames', () => {
  const base = 'https://api.chess.com/pub/player/alice_k/games/'
  it('chess.com: reads months newest first and stops at max', async () => {
    const asked = serve({
      [`${base}archives`]: { archives: [`${base}2026/10`, `${base}2026/11`, `${base}2026/12`] },
      [`${base}2026/12`]: {
        games: [cc({ uuid: 'a', end_time: 3 }), cc({ uuid: 'bullet', time_class: 'bullet' })]
      },
      [`${base}2026/11`]: {
        games: [cc({ uuid: 'b', end_time: 1 }), cc({ uuid: 'c', end_time: 2 })]
      }
    })
    const months: (string | undefined)[] = []
    const games = await loadGames('chess.com', 'Alice_K', (_n, m) => months.push(m), undefined, 2)
    expect(games.map((g) => g.id)).toEqual(['a', 'c'])
    expect(asked).toEqual([`${base}archives`, `${base}2026/12`, `${base}2026/11`]) // name lowercased, October never fetched
    expect(months).toEqual(['December 2026', 'November 2026'])
  })
  it('lichess: one ndjson request for rated non-bullet games', async () => {
    const url =
      'https://lichess.org/api/games/user/alice_k?max=350&rated=true&perfType=blitz,rapid,classical,correspondence&pgnInJson=true'
    const lines = [
      li({ id: 'old', lastMoveAt: 1 }),
      li({ id: 'new', lastMoveAt: 2 }),
      li({ speed: 'bullet' })
    ]
    serve({ [url]: lines.map((l) => JSON.stringify(l)).join('\n') + '\n{broken\n' })
    expect((await loadGames('lichess', 'Alice_K')).map((g) => g.id)).toEqual(['new', 'old'])
  })
  it('turns 404, 429 and network failures into readable errors', async () => {
    serve({}, {})
    await expect(loadGames('chess.com', 'nobody')).rejects.toMatchObject({
      kind: 'not-found',
      message: 'No chess.com player named nobody. Check the spelling.'
    })
    serve({ [`${base}archives`]: {} }, { [`${base}archives`]: 429 })
    await expect(loadGames('chess.com', 'alice_k')).rejects.toMatchObject({ kind: 'rate-limited' })
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')))
    const e = await loadGames('lichess', 'alice_k').catch((x) => x)
    expect(e).toBeInstanceOf(LoadError)
    expect(e.message).toBe("Can't reach lichess.org. Check your connection.")
  })
})

it('monthOf names an archive month', () => {
  expect(monthOf('https://api.chess.com/pub/player/x/games/2026/01')).toBe('January 2026')
})
