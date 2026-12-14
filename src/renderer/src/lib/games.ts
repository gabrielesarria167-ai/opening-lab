// My games: a player's recent rated games from the chess.com or lichess public API, newest first.
// One request at a time, as both APIs ask. Bullet, unrated and variant games are skipped.
import { Chess } from 'chess.js'
import type { Side } from '../data/types'

export type Site = 'chess.com' | 'lichess'
export const SITE_NAME: Record<Site, string> = { 'chess.com': 'chess.com', lichess: 'lichess.org' }

export type ImportedGame = {
  id: string
  site: Site
  url: string
  /** when the game ended, epoch ms */
  playedAt: number
  /** the player's colour */
  color: Side
  opponent: string
  opponentRating?: number
  /** the player's own rating in this game: puzzles start near it */
  rating?: number
  result: 'win' | 'loss' | 'draw'
  /** blitz, rapid, classical, daily or correspondence */
  speed: string
  /** SAN from the initial position */
  moves: string[]
  pgn: string // the site's own PGN, headers included
}

export class LoadError extends Error {
  constructor(
    readonly kind: 'not-found' | 'rate-limited' | 'offline' | 'failed',
    message: string
  ) {
    super(message)
  }
}

const START = new Chess().fen()
const DRAWS = new Set([
  'agreed',
  'repetition',
  'stalemate',
  'insufficient',
  '50move',
  'timevsinsufficient'
])

type CcPlayer = { username: string; rating?: number; result: string }
export type CcGame = {
  url: string
  uuid?: string
  pgn?: string
  rules: string
  rated: boolean
  time_class: string
  initial_setup?: string
  end_time: number
  white: CcPlayer
  black: CcPlayer
}

/** A chess.com game as seen by `me` (lowercase), or null if it is skipped or unreadable. */
export function fromChessCom(g: CcGame, me: string): ImportedGame | null {
  if (g.rules !== 'chess' || !g.rated || g.time_class === 'bullet' || !g.pgn) return null
  if (g.initial_setup && g.initial_setup !== START) return null
  const color: Side | null =
    g.white.username.toLowerCase() === me
      ? 'white'
      : g.black.username.toLowerCase() === me
        ? 'black'
        : null
  if (!color) return null
  const [mine, theirs] = color === 'white' ? [g.white, g.black] : [g.black, g.white]
  const c = new Chess()
  try {
    c.loadPgn(g.pgn)
  } catch {
    return null
  }
  const moves = c.history()
  if (!moves.length) return null
  return {
    id: g.uuid ?? g.url,
    site: 'chess.com',
    url: g.url,
    playedAt: g.end_time * 1000,
    color,
    opponent: theirs.username,
    opponentRating: theirs.rating,
    rating: mine.rating,
    result: mine.result === 'win' ? 'win' : DRAWS.has(mine.result) ? 'draw' : 'loss',
    speed: g.time_class,
    moves,
    pgn: g.pgn
  }
}

type LiPlayer = { user?: { name: string }; rating?: number }
export type LiGame = {
  id: string
  rated: boolean
  variant: string
  speed: string
  status: string
  createdAt: number
  lastMoveAt?: number
  winner?: Side
  moves?: string
  pgn?: string
  initialFen?: string
  players: { white: LiPlayer; black: LiPlayer }
}

/** A lichess game as seen by `me` (lowercase), or null if it is skipped or unreadable. */
export function fromLichess(g: LiGame, me: string): ImportedGame | null {
  if (g.variant !== 'standard' || !g.rated || /bullet/i.test(g.speed) || g.initialFen) return null
  if (!g.moves || g.status === 'aborted' || g.status === 'noStart') return null
  const color: Side | null =
    g.players.white.user?.name.toLowerCase() === me
      ? 'white'
      : g.players.black.user?.name.toLowerCase() === me
        ? 'black'
        : null
  if (!color) return null
  const moves = g.moves.split(' ')
  // the review replays these moves and would throw on a bad one
  const c = new Chess()
  try {
    for (const m of moves) c.move(m)
  } catch {
    return null
  }
  const theirs = g.players[color === 'white' ? 'black' : 'white']
  const mine = g.players[color]
  return {
    id: g.id,
    site: 'lichess',
    url: `https://lichess.org/${g.id}`,
    playedAt: g.lastMoveAt ?? g.createdAt,
    color,
    opponent: theirs.user?.name ?? 'Anonymous',
    opponentRating: theirs.rating,
    rating: mine.rating,
    result: !g.winner ? 'draw' : g.winner === color ? 'win' : 'loss',
    speed: g.speed,
    moves,
    pgn: g.pgn ?? ''
  }
}

async function get(
  url: string,
  site: Site,
  name: string,
  signal?: AbortSignal,
  accept?: string
): Promise<Response> {
  let res: Response
  try {
    res = await fetch(url, { signal, headers: accept ? { Accept: accept } : undefined })
  } catch (e) {
    if (signal?.aborted) throw e
    throw new LoadError('offline', `Can't reach ${SITE_NAME[site]}. Check your connection.`)
  }
  if (res.status === 404)
    throw new LoadError(
      'not-found',
      `No ${SITE_NAME[site]} player named ${name}. Check the spelling.`
    )
  if (res.status === 429)
    throw new LoadError(
      'rate-limited',
      `${SITE_NAME[site]} asked us to slow down. Try again in a minute.`
    )
  if (!res.ok)
    throw new LoadError(
      'failed',
      `${SITE_NAME[site]} answered with an error (HTTP ${res.status}). Try again later.`
    )
  return res
}

const json = async <T>(res: Response, site: Site): Promise<T> => {
  try {
    return (await res.json()) as T
  } catch {
    throw new LoadError('failed', `${SITE_NAME[site]} sent an answer OpeningLab can't read.`)
  }
}

/** "November 2026" from a chess.com archive URL ending in /2026/11. */
export function monthOf(url: string): string {
  const [y, m] = url.split('/').slice(-2).map(Number)
  return new Date(Date.UTC(y, m - 1)).toLocaleString('en-GB', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC'
  })
}

/** How many of the newest games are imported (raised from 100 on 2026-12-14, so that the 30-day
 *  results cover an active player's month). */
export const MAX_GAMES = 350

/**
 * Up to `max` of `name`'s rated standard games, newest first. `onProgress(found, month)` reports
 * progress; chess.com is read month by month, newest first. Throws LoadError with a readable message.
 */
export async function loadGames(
  site: Site,
  name: string,
  onProgress?: (found: number, month?: string) => void,
  signal?: AbortSignal,
  max = MAX_GAMES
): Promise<ImportedGame[]> {
  const me = name.toLowerCase()
  if (site === 'lichess') {
    onProgress?.(0)
    const res = await get(
      `https://lichess.org/api/games/user/${encodeURIComponent(me)}?max=${max}&rated=true&perfType=blitz,rapid,classical,correspondence&pgnInJson=true`,
      site,
      name,
      signal,
      'application/x-ndjson'
    )
    const games: ImportedGame[] = []
    for (const line of (await res.text()).split('\n')) {
      if (!line.trim()) continue
      try {
        const g = fromLichess(JSON.parse(line), me)
        if (g) games.push(g)
      } catch {
        /* an unreadable game is skipped */
      }
    }
    return games.sort((a, b) => b.playedAt - a.playedAt).slice(0, max)
  }

  // chess.com answers a mixed-case name with a redirect, so ask in lowercase
  const base = `https://api.chess.com/pub/player/${encodeURIComponent(me)}/games/`
  const { archives = [] } = await json<{ archives?: string[] }>(
    await get(`${base}archives`, site, name, signal),
    site
  )
  const games: ImportedGame[] = []
  for (const month of archives.filter((u) => u.startsWith(base)).reverse()) {
    onProgress?.(games.length, monthOf(month))
    const { games: list = [] } = await json<{ games?: CcGame[] }>(
      await get(month, site, name, signal),
      site
    )
    for (const raw of [...list].sort((a, b) => b.end_time - a.end_time)) {
      const g = fromChessCom(raw, me)
      if (g) games.push(g)
      if (games.length === max) return games
    }
  }
  return games
}
