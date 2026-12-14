import { Copy, Import } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { MistakesCard, Openings, PuzzlesCard, Results } from '../components/Dashboard'
import PuzzleTrainer from '../components/PuzzleTrainer'
import Review from '../components/Review'
import Trainer from '../components/Trainer'
import type { Go } from '../lib/route'
import { familyOf, trace } from '../lib/book'
import { analyseInBackground, useMistakes, type Mistake } from '../lib/mistakes'
import {
  loadGames,
  LoadError,
  MAX_GAMES,
  SITE_NAME,
  type ImportedGame,
  type Site
} from '../lib/games'

const SITES: Site[] = ['chess.com', 'lichess']
const COPY = [1, 10, 50] // how many of the latest games the PGN buttons copy
const RESULT = {
  win: { label: 'Won', color: 'text-good' },
  loss: { label: 'Lost', color: 'text-mistake' },
  draw: { label: 'Draw', color: 'text-muted' }
} as const
const day = (ms: number): string =>
  new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

// The last site and the username used on each, kept on this computer.
type Saved = { site: Site; names: Partial<Record<Site, string>> }
const STORE = 'openinglab.myGames'
function recall(): Saved {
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

/** My games: a player's recent rated games from chess.com or lichess; one opens in the review. */
export default function Games({ go }: { go: Go }): React.JSX.Element {
  const [saved] = useState(recall)
  const [site, setSite] = useState<Site>(saved.site)
  const [names, setNames] = useState(saved.names)
  const name = names[site] ?? ''
  const [games, setGames] = useState(() => kept(saved.site, saved.names[saved.site]))
  const [owner, setOwner] = useState(() => (games ? saved.names[saved.site]! : '')) // whose games are listed
  const [view, setView] = useState<'overview' | 'openings'>('overview')
  const [progress, setProgress] = useState('')
  const [loading, setLoading] = useState(() => !!saved.names[saved.site]) // see the effect below
  const [error, setError] = useState<LoadError | null>(null)
  const [cooldown, setCooldown] = useState(false) // after a 429, both APIs ask for a minute's wait
  const [open, setOpen] = useState<ImportedGame | null>(null)
  // a round of mistakes, fixed when it starts, or puzzles
  const [training, setTraining] = useState<Mistake[] | 'puzzles' | null>(null)
  const [copied, setCopied] = useState('') // outcome of the last PGN copy
  const ctrl = useRef<AbortController | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const opened = useRef<{ row: HTMLElement; top: number } | null>(null)

  // state is set only after the first await, so the visit effect can call it
  const fetchGames = async (on: Site, who: string): Promise<void> => {
    ctrl.current?.abort()
    const c = (ctrl.current = new AbortController())
    remember({ site: on, names: { ...names, [on]: who } })
    try {
      const list = await loadGames(
        on,
        who,
        (n, month) =>
          c.signal.aborted ||
          setProgress(
            !month
              ? `Loading games from ${SITE_NAME[on]}…`
              : n
                ? `Loaded ${n} of ${MAX_GAMES} games, checking ${month}…`
                : `Checking ${month}…`
          ),
        c.signal
      )
      if (c.signal.aborted) return
      setGames(list)
      setOwner(who)
      keep(on, who, list)
    } catch (e) {
      if (c.signal.aborted) return
      const err = e instanceof LoadError ? e : new LoadError('failed', 'Loading failed. Try again.')
      setError(err)
      if (err.kind === 'rate-limited') {
        setCooldown(true)
        clearTimeout(timer.current)
        timer.current = window.setTimeout(() => setCooldown(false), 60_000)
      }
    } finally {
      if (!c.signal.aborted) setLoading(false)
    }
  }
  const load = (on: Site, who: string): void => {
    setGames(null)
    setCopied('')
    setError(null)
    setLoading(true)
    setProgress('')
    void fetchGames(on, who)
  }

  // a remembered player's kept games show at once and are refreshed on each visit
  useEffect(() => {
    if (saved.names[saved.site]) void fetchGames(saved.site, saved.names[saved.site]!)
    return () => {
      ctrl.current?.abort()
      clearTimeout(timer.current)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per visit
  }, [])

  // the newest games are analysed in the background, for the trainer and each game's accuracy
  useEffect(() => {
    if (games?.length) analyseInBackground(games[0].site, owner, games)
  }, [games, owner])
  const accuracy = useMistakes()?.accuracy ?? {}

  const pick = (s: Site): void => {
    ctrl.current?.abort()
    setSite(s)
    setGames(null)
    setCopied('')
    setError(null)
    setLoading(false)
    setProgress('')
    remember({ site: s, names })
  }

  // back from a review: the same scroll position, focus on the game that was opened
  useEffect(() => {
    const o = opened.current
    if (open || !o) return
    const main = o.row.closest('main')
    if (main) main.scrollTop = o.top
    o.row.focus({ preventScroll: true })
  }, [open])
  const show = (g: ImportedGame, row: HTMLElement): void => {
    const main = row.closest('main')
    opened.current = { row, top: main?.scrollTop ?? 0 }
    if (main) main.scrollTop = 0
    setOpen(g)
  }

  // the latest n games, newest first, separated by a blank line as in any PGN file
  const copy = async (list: ImportedGame[], n: number): Promise<void> => {
    try {
      await navigator.clipboard.writeText(
        list
          .slice(0, n)
          .map((g) => `${g.pgn.trim()}\n`)
          .join('\n')
      )
      setCopied(`Copied ${n === 1 ? 'the latest game' : `the latest ${n} games`} as PGN.`)
    } catch {
      setCopied("Couldn't copy to the clipboard.")
    }
  }

  const traces = useMemo(() => games?.map((g) => trace(g.moves)) ?? [], [games])
  const families = useMemo(() => traces.map((t) => t.name && familyOf(t.name)), [traces])
  const has = !!games && games.length > 0 // the tabs and dashboard need games
  const status = loading
    ? progress
    : !games || error
      ? ''
      : games.length
        ? `${games.length} rated ${games.length === 1 ? 'game' : 'games'} of ${owner}, newest first.`
        : `${owner} has no rated games to review.${site === 'chess.com' ? ' chess.com can take up to a day to list new games.' : ''}`

  return (
    <>
      {open && (
        <Review
          key={open.id}
          moves={open.moves}
          color={open.color}
          from={0}
          onBack={() => setOpen(null)}
          imported={{ opponent: open.opponent, site: SITE_NAME[open.site], url: open.url }}
        />
      )}
      {training === 'puzzles' ? (
        <PuzzleTrainer onBack={() => setTraining(null)} />
      ) : (
        training &&
        games && <Trainer round={training} games={games} onBack={() => setTraining(null)} />
      )}
      <div className="max-w-5xl mx-auto space-y-4" hidden={!!open || !!training}>
        <div>
          <h1 className="font-display text-3xl mb-1">My games</h1>
          <p className="text-muted">
            {has
              ? `${owner} on ${SITE_NAME[site]} · ${games.length} ${games.length === 1 ? 'game' : 'games'} kept on this computer`
              : 'Load your recent games and see where each one went wrong.'}
          </p>
        </div>
        {has && (
          <fieldset>
            <legend className="sr-only">View</legend>
            <div className="segmented">
              {(
                [
                  ['overview', 'Overview'],
                  ['openings', 'Openings']
                ] as const
              ).map(([v, label]) => (
                <label key={v}>
                  <input
                    type="radio"
                    name="view"
                    className="sr-only"
                    checked={view === v}
                    onChange={() => setView(v)}
                  />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
        )}
        {has && view === 'openings' ? (
          <Openings games={games} families={families} traces={traces} go={go} />
        ) : (
          <>
            {has && <Results games={games} capped={games.length >= MAX_GAMES} />}
            {has && (
              <div className="grid gap-4 lg:grid-cols-2">
                <MistakesCard
                  games={games}
                  onPractise={(r) => {
                    document.querySelector('main')?.scrollTo(0, 0)
                    setTraining(r)
                  }}
                />
                <PuzzlesCard
                  rating={games.find((g) => g.rating)?.rating}
                  onSolve={() => {
                    document.querySelector('main')?.scrollTo(0, 0)
                    setTraining('puzzles')
                  }}
                />
              </div>
            )}
            {has && <h2 className="font-display text-xl pt-4">Game reviews</h2>}
            <form
              className="card p-4 flex flex-wrap items-end gap-4"
              onSubmit={(e) => {
                e.preventDefault()
                load(site, name.trim())
              }}
            >
              <fieldset>
                <legend className="text-sm text-muted mb-1.5">Site</legend>
                <div className="segmented">
                  {SITES.map((s) => (
                    <label key={s}>
                      <input
                        type="radio"
                        name="site"
                        className="sr-only"
                        checked={site === s}
                        onChange={() => pick(s)}
                      />
                      {SITE_NAME[s]}
                    </label>
                  ))}
                </div>
              </fieldset>
              <div className="flex-1 min-w-48">
                <label htmlFor="games-username" className="block text-sm text-muted mb-1.5">
                  Username
                </label>
                <input
                  id="games-username"
                  className="field w-full"
                  value={name}
                  onChange={(e) => setNames({ ...names, [site]: e.target.value })}
                  autoComplete="off"
                  spellCheck={false}
                  autoFocus={!name}
                />
              </div>
              <button className="btn btn-primary" disabled={!name.trim() || loading || cooldown}>
                <Import size={20} aria-hidden="true" />
                {loading
                  ? 'Loading…'
                  : error && error.kind !== 'not-found'
                    ? 'Try again'
                    : 'Load games'}
              </button>
            </form>

            <div>
              <p role="status" className="text-sm text-muted">
                {status}
                {status && copied && ` ${copied}`}
              </p>
              {games && games.length > 0 && (
                <div
                  role="group"
                  aria-labelledby="copy-pgn"
                  className="mt-2 flex items-center gap-2"
                >
                  <span id="copy-pgn" className="flex items-center gap-1.5 text-sm text-muted mr-1">
                    <Copy size={16} aria-hidden="true" />
                    Copy PGN
                  </span>
                  {/* a short list gets one button for all of it, not 10 and 50 that copy the same */}
                  {COPY.filter((_, i) => i === 0 || games.length > COPY[i - 1]).map((n) => {
                    const k = Math.min(n, games.length)
                    return (
                      <button
                        key={n}
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => void copy(games, k)}
                      >
                        {k === 1 ? 'Latest game' : `Latest ${k}`}
                      </button>
                    )
                  })}
                </div>
              )}
              {error && (
                <p role="alert" className="feedback-dubious p-3">
                  {error.message}
                </p>
              )}
            </div>

            {games && games.length > 0 && (
              <ul
                className="card divide-y divide-border overflow-hidden"
                aria-label={`Games of ${owner}`}
              >
                {games.map((g, k) => {
                  const r = RESULT[g.result]
                  const side = g.color === 'white' ? 'White' : 'Black'
                  const opening = traces[k]?.name
                  const rating = g.opponentRating ? ` (${g.opponentRating})` : ''
                  const acc = g.id in accuracy ? `${Math.round(accuracy[g.id])}%` : ''
                  return (
                    <li key={g.id}>
                      <button
                        className="list-row grid grid-cols-[4.5rem_minmax(0,1fr)_minmax(0,1.4fr)_7.5rem_5rem_6.5rem] items-center gap-4 px-4 py-3"
                        onClick={(e) => show(g, e.currentTarget)}
                        aria-label={`${r.label} against ${g.opponent}${rating} as ${side}, ${opening ?? 'unknown opening'}${acc && `, ${acc} accuracy`}, ${g.speed}, ${day(g.playedAt)}`}
                      >
                        <span className={`font-display font-extrabold ${r.color}`}>{r.label}</span>
                        <span className="min-w-0">
                          <span className="block truncate font-bold" title={g.opponent}>
                            {g.opponent}
                          </span>
                          <span className="block text-sm text-muted tabular-nums">
                            {g.opponentRating ? `${g.opponentRating} · ` : ''}as {side}
                          </span>
                        </span>
                        <span className="truncate text-sm" title={opening}>
                          {opening ?? <span className="text-muted">Unknown opening</span>}
                        </span>
                        <span className="text-sm text-muted">
                          {acc && (
                            <>
                              <span className="font-bold text-text tabular-nums">{acc}</span>{' '}
                              accuracy
                            </>
                          )}
                        </span>
                        <span className="text-sm text-muted capitalize">{g.speed}</span>
                        <span className="text-sm text-muted text-right tabular-nums">
                          {day(g.playedAt)}
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </>
        )}

        <p className="text-xs text-muted max-w-prose">
          Rated games only: bullet and variants are skipped. Games are read from each site&apos;s
          public API; the last account&apos;s games and their analysis are kept on this computer.
          OpeningLab is not affiliated with Chess.com or lichess.org.
        </p>
      </div>
    </>
  )
}
