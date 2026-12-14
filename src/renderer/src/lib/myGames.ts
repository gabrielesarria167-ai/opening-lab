// My games' account and its games. The remembered account's games are kept on this computer and
// load once when the app opens (App) and on Refresh, not on each visit (decided 2026-12-14).
import { useSyncExternalStore } from 'react'
import { loadGames, LoadError, MAX_GAMES, SITE_NAME, type ImportedGame, type Site } from './games'

export const SITES: Site[] = ['chess.com', 'lichess']

// The last site and the username used on each, kept on this computer.
export type Saved = { site: Site; names: Partial<Record<Site, string>> }
const STORE = 'openinglab.myGames'
export function recall(): Saved {
  try {
    const v = JSON.parse(localStorage.getItem(STORE) ?? '')
    const names: Saved['names'] = {}
    for (const s of SITES) if (typeof v?.names?.[s] === 'string') names[s] = v.names[s]
    return { site: SITES.includes(v?.site) ? v.site : 'chess.com', names }
  } catch {
    return { site: 'chess.com', names: {} } // first visit, or storage unavailable
  }
}
function remember(v: Saved): void {
  try {
    localStorage.setItem(STORE, JSON.stringify(v))
  } catch {
    /* storage unavailable: remembered for this session only */
  }
}

// The last account's games, kept on this computer (decided 2026-12-13); 350 games is about 1.1 MB.
type Kept = { v: 1; site: Site; name: string; games: ImportedGame[] }
const KEPT = 'openinglab.dashboard'
function kept(site: Site, name = ''): ImportedGame[] | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEPT) ?? '') as Kept
    const ok =
      v?.v === 1 &&
      v.site === site &&
      v.name.toLowerCase() === name.toLowerCase() &&
      Array.isArray(v.games) &&
      v.games.every((g) => Array.isArray(g?.moves) && typeof g.playedAt === 'number')
    return ok ? v.games : null
  } catch {
    return null // none kept yet, or storage unavailable
  }
}
function keep(site: Site, name: string, games: ImportedGame[]): void {
  try {
    localStorage.setItem(KEPT, JSON.stringify({ v: 1, site, name, games } satisfies Kept))
  } catch {
    /* storage full or unavailable: kept for this session only */
  }
}

export type MyGames = {
  site: Site
  /** whose games are listed */
  owner: string
  games: ImportedGame[] | null
  loading: boolean
  progress: string
  error: LoadError | null
  /** after a 429, both APIs ask for a minute's wait */
  cooldown: boolean
}
const saved = recall()
const first = kept(saved.site, saved.names[saved.site])
let state: MyGames = {
  site: saved.site,
  owner: first ? saved.names[saved.site]! : '',
  games: first,
  loading: false,
  progress: '',
  error: null,
  cooldown: false
}
const listeners = new Set<() => void>()
const set = (next: Partial<MyGames>): void => {
  state = { ...state, ...next }
  listeners.forEach((l) => l())
}
export const useMyGames = (): MyGames =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => state
  )

let ctrl: AbortController | null = null
let timer: number | undefined
/** Loads `who`'s games on `on`. A new search (`clear`) hides the listed games meanwhile; a refresh
 *  keeps them, and keeps them if it fails. */
export async function fetchMyGames(
  on: Site,
  who: string,
  names: Saved['names'],
  clear: boolean
): Promise<void> {
  ctrl?.abort()
  const c = (ctrl = new AbortController())
  remember({ site: on, names: { ...names, [on]: who } })
  set({ site: on, loading: true, progress: '', error: null, ...(clear && { games: null }) })
  try {
    const list = await loadGames(
      on,
      who,
      (n, month) =>
        c.signal.aborted ||
        set({
          progress: !month
            ? `Loading games from ${SITE_NAME[on]}…`
            : n
              ? `Loaded ${n} of ${MAX_GAMES} games, checking ${month}…`
              : `Checking ${month}…`
        }),
      c.signal
    )
    if (c.signal.aborted) return
    keep(on, who, list)
    set({ games: list, owner: who })
  } catch (e) {
    if (c.signal.aborted) return
    const err = e instanceof LoadError ? e : new LoadError('failed', 'Loading failed. Try again.')
    set({ error: err })
    if (err.kind === 'rate-limited') {
      set({ cooldown: true })
      clearTimeout(timer)
      timer = window.setTimeout(() => set({ cooldown: false }), 60_000)
    }
  } finally {
    if (!c.signal.aborted) set({ loading: false })
  }
}

let started = false
/** When the app opens: the remembered account's games, once. */
export function loadOnStart(): void {
  if (started) return
  started = true
  if (saved.names[saved.site])
    void fetchMyGames(saved.site, saved.names[saved.site]!, saved.names, false)
}

/** Another site: nothing is listed until its games are loaded. */
export function pickSite(s: Site, names: Saved['names']): void {
  ctrl?.abort()
  set({ site: s, games: null, loading: false, progress: '', error: null })
  remember({ site: s, names })
}
