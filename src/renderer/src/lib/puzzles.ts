// Challenge puzzles from lichess.org's open puzzle database, fetched without an account 30 at a
// time and kept on this computer (up to 50), so a few can be solved offline. The difficulty moves
// in lichess's five bands: 3 solved in a row go up one, 2 missed in a row go down one.
import { Chess } from 'chess.js'
import { useSyncExternalStore } from 'react'

export type Band = 'easiest' | 'easier' | 'normal' | 'harder' | 'hardest'
/** Median puzzle rating of each band, measured on 30 puzzles each (2026-12-14). */
export const BANDS: { band: Band; about: number }[] = [
  { band: 'easiest', about: 900 },
  { band: 'easier', about: 1050 },
  { band: 'normal', about: 1500 },
  { band: 'harder', about: 1850 },
  { band: 'hardest', about: 2150 }
]
const KEEP = 50
const BATCH = 30

/** A puzzle at the solver's turn: `last` is the opponent's move that set it up, `solution` the
 *  moves from here in UCI, the solver's first. */
export type Puzzle = {
  id: string
  rating: number
  band: Band
  fen: string
  last: [string, string]
  solution: string[]
}
type Kept = {
  v: 1
  band: Band
  queue: Puzzle[]
  /** solved in a row, and missed in a row */
  inRow: number
  missed: number
  /** local date (YYYY-MM-DD) and puzzles solved that day */
  day: string
  solved: number
}
export type Puzzles = Kept & { loading: boolean; error: string }

type Raw = {
  game?: { pgn?: string }
  puzzle?: { id?: string; rating?: number; solution?: string[] }
}
/** A lichess puzzle as the trainer plays it; null if it doesn't replay. */
export function toPuzzle(raw: Raw, band: Band): Puzzle | null {
  const { id, rating, solution } = raw.puzzle ?? {}
  const pgn = raw.game?.pgn?.trim()
  if (!id || typeof rating !== 'number' || !solution?.length || !pgn) return null
  try {
    const c = new Chess()
    for (const m of pgn.split(/\s+/)) c.move(m)
    const last = c.history({ verbose: true }).at(-1)
    if (!last) return null
    const fen = c.fen()
    for (const u of solution) c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })
    return { id, rating, band, fen, last: [last.from, last.to], solution }
  } catch {
    return null // an illegal move: skipped
  }
}

/** The starting band for a player's game rating. */
export const bandFor = (rating = 1500): Band =>
  rating < 1000
    ? 'easiest'
    : rating < 1400
      ? 'easier'
      : rating < 1800
        ? 'normal'
        : rating < 2100
          ? 'harder'
          : 'hardest'

const KEY = 'openinglab.puzzles'
const today = (): string => new Date().toLocaleDateString('sv') // YYYY-MM-DD, local

function load(): Puzzles | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '') as Kept
    const ok =
      v?.v === 1 &&
      BANDS.some((b) => b.band === v.band) &&
      Array.isArray(v.queue) &&
      v.queue.every((p) => typeof p?.fen === 'string' && Array.isArray(p.solution))
    return ok ? { ...v, loading: false, error: '' } : null
  } catch {
    return null // none kept yet, or storage unavailable
  }
}

let state = load()
const listeners = new Set<() => void>()
function set(next: Puzzles): void {
  state = next
  listeners.forEach((l) => l())
  const { v, band, queue, inRow, missed, day, solved } = next
  try {
    localStorage.setItem(
      KEY,
      JSON.stringify({ v, band, queue, inRow, missed, day, solved } satisfies Kept)
    )
  } catch {
    /* storage full or unavailable: kept for this session only */
  }
}

/** The kept puzzles and progress, or null before the first start. */
export const usePuzzles = (): Puzzles | null =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => state
  )

/** Puzzles solved today. */
export const solvedToday = (s: Puzzles | null): number => (s?.day === today() ? s.solved : 0)

/** The next puzzle: the current band's first, or any kept one when none of that band is left. */
export const nextPuzzle = (s: Puzzles | null): Puzzle | undefined =>
  s?.queue.find((p) => p.band === s.band) ?? s?.queue[0]

let failedAt = 0 // a failed fetch waits a minute before the next try, as lichess asks after a 429

/** Starts puzzles at the band for `rating` the first time, and keeps enough of the current band. */
export async function startPuzzles(rating?: number): Promise<void> {
  if (!state)
    set({
      v: 1,
      band: bandFor(rating),
      queue: [],
      inRow: 0,
      missed: 0,
      day: today(),
      solved: 0,
      loading: false,
      error: ''
    })
  const s = state!
  if (s.loading || s.queue.filter((p) => p.band === s.band).length >= 5) return
  if (Date.now() - failedAt < 60_000) return
  const band = s.band
  set({ ...s, loading: true, error: '' })
  try {
    const res = await fetch(
      `https://lichess.org/api/puzzle/batch/mix?nb=${BATCH}&difficulty=${band}`
    )
    if (!res.ok)
      throw new Error(
        res.status === 429
          ? 'lichess.org asked us to slow down.'
          : `lichess.org answered HTTP ${res.status}.`
      )
    const { puzzles = [] } = (await res.json()) as { puzzles?: Raw[] }
    const fresh = puzzles.flatMap((r) => toPuzzle(r, band) ?? [])
    const kept = new Set(state!.queue.map((p) => p.id))
    const mine = state!.queue.filter((p) => p.band === state!.band)
    const others = state!.queue.filter((p) => p.band !== state!.band)
    // the current band first; other bands' puzzles go first when over the limit
    const queue = [...mine, ...fresh.filter((p) => !kept.has(p.id)), ...others].slice(0, KEEP)
    set({ ...state!, queue, loading: false })
  } catch (e) {
    failedAt = Date.now()
    const why = e instanceof TypeError ? "Can't reach lichess.org." : (e as Error).message
    set({ ...state!, loading: false, error: why })
  }
}

/** Records puzzle `p` as solved at the first try, or not, and moves the band; returns the move. */
export function finish(p: Puzzle, solved: boolean): 'up' | 'down' | null {
  if (!state) return null
  const s = state
  const fresh = s.day === today()
  const inRow = solved ? s.inRow + 1 : 0
  const missed = solved ? 0 : s.missed + 1
  const i = BANDS.findIndex((b) => b.band === s.band)
  const move =
    solved && inRow % 3 === 0 && i < BANDS.length - 1 ? 1 : missed === 2 && i > 0 ? -1 : 0
  set({
    ...s,
    queue: s.queue.filter((x) => x.id !== p.id),
    band: BANDS[i + move].band,
    inRow,
    missed: move < 0 ? 0 : missed,
    day: today(),
    solved: (fresh ? s.solved : 0) + (solved ? 1 : 0)
  })
  void startPuzzles()
  return move > 0 ? 'up' : move < 0 ? 'down' : null
}
