// The player's mistakes and blunders from their newest games: the games are analysed in the
// background while the app is open, one position at a time, and the results are kept on this
// computer for the last account only, like the games themselves.
import { useSyncExternalStore } from 'react'
import { analyseGame, type Slip } from './analysis'
import type { ImportedGame, Site } from './games'

/** Mistakes come from this many of the newest games (decided 2026-12-14). */
export const ANALYSED_GAMES = 100
/** A mistake is learned once it has been found this many times (decided 2026-12-14). */
export const LEARNED = 3

export type Mistake = Slip & { game: string; found: number; learnedAt?: number }
type Kept = {
  v: 1
  site: Site
  name: string
  /** accuracy of each analysed game, by game id */
  accuracy: Record<string, number>
  mistakes: Mistake[]
}
export type Mistakes = Kept & { busy: boolean }

const KEY = 'openinglab.mistakes'
const same = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase()

function load(): Mistakes | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '') as Kept
    const ok =
      v?.v === 1 &&
      typeof v.accuracy === 'object' &&
      Array.isArray(v.mistakes) &&
      v.mistakes.every((m) => typeof m?.fen === 'string' && typeof m.found === 'number')
    return ok ? { ...v, busy: false } : null
  } catch {
    return null // none kept yet, or storage unavailable
  }
}

let state = load()
const listeners = new Set<() => void>()
function set(next: Mistakes): void {
  state = next
  listeners.forEach((l) => l())
}
function save(): void {
  if (!state) return
  const { v, site, name, accuracy, mistakes } = state
  try {
    localStorage.setItem(KEY, JSON.stringify({ v, site, name, accuracy, mistakes } satisfies Kept))
  } catch {
    /* storage full or unavailable: kept for this session only */
  }
}

/** The kept analysis, or null; re-renders when a game is analysed or a mistake practised. */
export const useMistakes = (): Mistakes | null =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => state
  )

let queue: ImportedGame[] = [] // the current account's newest games, newest first
let running = false
const failed = new Set<string>() // games the engine failed on twice: tried again next session

/** Analyses `name`'s newest games that are not analysed yet, newest first. Another account's
 *  analysis is dropped, and so is that of games no longer among the newest. */
export function analyseInBackground(site: Site, name: string, games: ImportedGame[]): void {
  queue = games.slice(0, ANALYSED_GAMES)
  const ids = new Set(queue.map((g) => g.id))
  const mine = state && state.site === site && same(state.name, name) ? state : null
  set({
    v: 1,
    site,
    name,
    accuracy: Object.fromEntries(
      Object.entries(mine?.accuracy ?? {}).filter(([id]) => ids.has(id))
    ),
    mistakes: (mine?.mistakes ?? []).filter((m) => ids.has(m.game)),
    busy: true
  })
  save()
  if (!running) void run()
}

async function run(): Promise<void> {
  running = true
  for (;;) {
    const g = queue.find((g) => !(g.id in state!.accuracy) && !failed.has(g.id))
    if (!g) break
    const gone = (): boolean => !queue.includes(g) // a new account or a newer list
    // a dead engine worker is recreated on the next call, so one retry
    const r = await analyseGame(g.moves, g.color, gone)
      .catch(() => analyseGame(g.moves, g.color, gone))
      .catch(() => (failed.add(g.id), null))
    if (!r || gone()) continue
    const found = r.slips.map((s): Mistake => ({ ...s, game: g.id, found: 0 }))
    set({
      ...state!,
      accuracy: { ...state!.accuracy, [g.id]: r.accuracy },
      mistakes: [...state!.mistakes, ...found]
    })
    save()
  }
  running = false
  if (state) set({ ...state, busy: false })
}

/** Records that mistake `m` was found at the first try. */
export function found(m: Mistake): void {
  if (!state) return
  const mistakes = state.mistakes.map((x) =>
    x.game === m.game && x.ply === m.ply
      ? { ...x, found: x.found + 1, learnedAt: x.found + 1 === LEARNED ? Date.now() : x.learnedAt }
      : x
  )
  set({ ...state, mistakes })
  save()
}

/** Mistakes per round of practice (decided 2026-12-14). */
export const ROUND = 10

/** The next round: unlearned mistakes, the newest game's first, in move order (decided
 *  2026-12-14). A round repeats until its mistakes are learned, so a missed one comes back. */
export function round(mistakes: Mistake[], games: ImportedGame[], size = ROUND): Mistake[] {
  const when = new Map(games.map((g) => [g.id, g.playedAt]))
  return mistakes
    .filter((m) => m.found < LEARNED)
    .sort((a, b) => (when.get(b.game) ?? 0) - (when.get(a.game) ?? 0) || a.ply - b.ply)
    .slice(0, size)
}
