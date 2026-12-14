// My games' dashboard parts: results by period, Fix your mistakes and Puzzles (Overview tab), and
// favourite openings and where you leave the book (Openings tab).
import { useEffect, useMemo, useState } from 'react'
import type { Side } from '../data/types'
import { familyFen, type Trace } from '../lib/book'
import { bookExits } from '../lib/exits'
import type { ImportedGame } from '../lib/games'
import { ANALYSED_GAMES, LEARNED, round, useMistakes, type Mistake } from '../lib/mistakes'
import { BANDS, nextPuzzle, solvedToday, startPuzzles, usePuzzles } from '../lib/puzzles'
import type { Go } from '../lib/route'
import { openingsBy, played, score, since, tally, type Period, type Tally } from '../lib/stats'
import Board from './Board'

const PERIODS: { p: Period; label: string; words: string }[] = [
  { p: 'today', label: 'Today', words: 'today' },
  { p: 'week', label: '7 days', words: 'in the last 7 days' },
  { p: 'month', label: '30 days', words: 'in the last 30 days' }
]
const pct = (x: number): string => `${Math.round(x * 100)}%`
const day = (ms: number): string =>
  new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
const NAME: Record<Side, string> = { white: 'White', black: 'Black' }

/** Won, drawn and lost as one bar; the numbers are given as text beside it. */
function Bar({ t, className = '' }: { t: Tally; className?: string }): React.JSX.Element {
  const n = played(t) || 1
  return (
    <div className={`flex h-2.5 rounded-full overflow-hidden bg-panel-2 ${className}`} aria-hidden>
      <span className="bg-good" style={{ width: `${(t.won / n) * 100}%` }} />
      <span className="bg-muted" style={{ width: `${(t.drawn / n) * 100}%` }} />
      <span className="bg-mistake" style={{ width: `${(t.lost / n) * 100}%` }} />
    </div>
  )
}

/** The record today, over 7 days or over 30 days (rolling), from the kept games, newest first. */
export function Results({
  games,
  capped
}: {
  games: ImportedGame[]
  /** the list stops at the import limit, so older games may be missing */
  capped: boolean
}): React.JSX.Element {
  const [period, setPeriod] = useState<Period>('week')
  const [now] = useState(Date.now) // shortcut: fixed while the tab is open; reopening it refreshes
  const from = since(period, now)
  const t = tally(games, from)
  const n = played(t)
  const oldest = games.at(-1)?.playedAt ?? from
  const words = PERIODS.find((x) => x.p === period)!.words
  return (
    <section className="card p-5" aria-labelledby="results">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 id="results" className="font-display text-xl">
          Results
        </h2>
        <fieldset>
          <legend className="sr-only">Period</legend>
          <div className="segmented">
            {PERIODS.map((x) => (
              <label key={x.p}>
                <input
                  type="radio"
                  name="period"
                  className="sr-only"
                  checked={period === x.p}
                  onChange={() => setPeriod(x.p)}
                />
                {x.label}
              </label>
            ))}
          </div>
        </fieldset>
      </div>
      {n ? (
        <div className="mt-4 flex flex-wrap items-center gap-x-8 gap-y-3">
          <p className="flex items-baseline gap-6">
            {(
              [
                [t.won, 'won', 'text-good'],
                [t.drawn, 'drawn', ''],
                [t.lost, 'lost', 'text-mistake']
              ] as const
            ).map(([k, w, color]) => (
              <span key={w}>
                <span className={`font-display font-extrabold text-3xl tabular-nums ${color}`}>
                  {k}
                </span>{' '}
                <span className="text-muted">{w}</span>
              </span>
            ))}
          </p>
          <div className="flex-1 min-w-48">
            <Bar t={t} />
            <p className="mt-2 text-sm">
              <b className="tabular-nums">{pct(score(t))}</b>{' '}
              <span className="text-muted">
                score over {n} {n === 1 ? 'game' : 'games'} · a draw counts ½
              </span>
            </p>
          </div>
        </div>
      ) : (
        <p className="mt-4 text-muted">No rated games {words}.</p>
      )}
      {capped && oldest > from && (
        <p className="mt-3 text-sm text-muted">
          Only your newest {games.length} games are kept, back to {day(oldest)}.
        </p>
      )}
    </section>
  )
}

/** Favourite openings, White on the left and Black on the right. `families[i]` names games[i]'s. */
/** Fix your mistakes: the next round's first position, how many mistakes wait, and Practise. */
export function MistakesCard({
  games,
  onPractise
}: {
  games: ImportedGame[]
  onPractise: (round: Mistake[]) => void
}): React.JSX.Element {
  const kept = useMistakes()
  const [now] = useState(Date.now) // shortcut: "this week" is fixed while the page is open
  const all = kept?.mistakes ?? []
  const next = round(all, games)
  const waiting = all.filter((m) => m.found < LEARNED).length
  const learned = all.filter((m) => (m.learnedAt ?? 0) >= since('week', now)).length
  const total = Math.min(games.length, ANALYSED_GAMES)
  const last = total === 1 ? 'your last game' : `your last ${total} games`
  const done = Object.keys(kept?.accuracy ?? {}).length
  const first = next[0]
  const g = first && games.find((x) => x.id === first.game)
  const status = kept?.busy
    ? `Analysing ${last}: ${done} done, ${waiting} ${waiting === 1 ? 'mistake' : 'mistakes'} found so far.`
    : !all.length
      ? `No mistakes or blunders in ${last}.`
      : !waiting
        ? `All ${all.length} learned. Your next games will bring new ones.`
        : `${waiting} waiting, from ${last}${learned ? ` · ${learned} learned this week` : ''}`
  return (
    <section className="card p-4 flex gap-4 items-start" aria-labelledby="fix">
      {g ? (
        <Board fen={first.fen} orientation={g.color} size={128} />
      ) : (
        <div className="size-32 shrink-0 rounded-lg bg-panel-2" aria-hidden />
      )}
      <div className="min-w-0 space-y-2">
        <h2 id="fix" className="font-display text-xl">
          Fix your mistakes
        </h2>
        <p className="text-muted text-sm" role="status">
          {status}
        </p>
        <button
          className="btn btn-primary"
          disabled={!next.length}
          onClick={() => onPractise(next)}
        >
          Practise
        </button>
      </div>
    </section>
  )
}

/** Puzzles: the next lichess puzzle, the band, and today's count. Fetches puzzles when shown. */
export function PuzzlesCard({
  rating,
  onSolve
}: {
  rating?: number
  onSolve: () => void
}): React.JSX.Element {
  const s = usePuzzles()
  useEffect(() => {
    // the first band comes from the rating; games kept before ratings were read get it on refresh
    if (rating) void startPuzzles(rating)
  }, [rating])
  const p = nextPuzzle(s)
  const band = BANDS.find((b) => b.band === s?.band)
  const status = p
    ? `Band: ${band?.band}, about ${band?.about} · ${solvedToday(s)} solved today${s && s.inRow > 1 ? `, ${s.inRow} in a row` : ''}`
    : s?.error
      ? `${s.error} Puzzles need internet the first time.`
      : 'Fetching puzzles from lichess.org…'
  return (
    <section className="card p-4 flex gap-4 items-start" aria-labelledby="puzzles">
      {p ? (
        <Board
          fen={p.fen}
          orientation={p.fen.split(' ')[1] === 'w' ? 'white' : 'black'}
          size={128}
        />
      ) : (
        <div className="size-32 shrink-0 rounded-lg bg-panel-2" aria-hidden />
      )}
      <div className="min-w-0 space-y-2">
        <h2 id="puzzles" className="font-display text-xl">
          Puzzles
        </h2>
        <p className="text-muted text-sm" role="status">
          {status}
        </p>
        <button className="btn btn-secondary" disabled={!p} onClick={onSolve}>
          Solve puzzles
        </button>
      </div>
    </section>
  )
}

export function Openings({
  games,
  families,
  traces,
  go
}: {
  games: ImportedGame[]
  families: (string | undefined)[]
  traces: Trace[]
  go: Go
}): React.JSX.Element {
  const exits = useMemo(() => bookExits(games, traces), [games, traces])
  return (
    <div className="space-y-3">
      <div className="grid items-start gap-4 lg:grid-cols-2">
        {(['white', 'black'] as const).map((side) => (
          <SideOpenings key={side} side={side} games={games} families={families} />
        ))}
      </div>
      <section className="card overflow-hidden" aria-labelledby="exits">
        <h2 id="exits" className="px-5 pt-5 pb-3 font-display text-xl">
          Where you leave the book
        </h2>
        {exits.length ? (
          <ul className="divide-y divide-border border-t border-border">
            {exits.map((e) => {
              const dots = e.side === 'black' ? '...' : ''
              const theirs = e.book.slice(0, 2).map((m) => dots + m)
              return (
                <li key={`${e.side} ${e.opening}`} className="flex items-center gap-4 px-5 py-3">
                  <div className="min-w-0 flex-1">
                    <p>
                      <span className="font-bold">{e.opening}</span>{' '}
                      <span className="text-sm text-muted">as {NAME[e.side]}</span>
                    </p>
                    <p className="text-sm text-muted">
                      Move {Math.floor(e.ply / 2) + 1}: you play {dots + e.played}, the book plays{' '}
                      {theirs.join(' or ')} · {e.count} of {e.games} games
                    </p>
                  </div>
                  {e.drill ? (
                    <button
                      className="btn btn-secondary shrink-0"
                      aria-label={`Drill this line: ${e.opening} as ${NAME[e.side]}`}
                      onClick={() =>
                        go({
                          name: 'drill',
                          id: e.drill!.id,
                          scope: { kind: 'line', lineId: e.drill!.lineId },
                          side: e.side
                        })
                      }
                    >
                      Drill this line
                    </button>
                  ) : (
                    <span className="shrink-0 text-sm text-muted">Not taught here</span>
                  )}
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="px-5 pb-5 text-muted">
            No move of yours leaves the book in 2 or more games of the same opening yet.
          </p>
        )}
      </section>
      <p className="text-sm text-muted">
        Openings with 3 or more games, from your newest {games.length}.
      </p>
    </div>
  )
}

function SideOpenings({
  side,
  games,
  families
}: {
  side: Side
  games: ImportedGame[]
  families: (string | undefined)[]
}): React.JSX.Element {
  const rows = openingsBy(games, families, side)
  const fav = rows[0]
  const fen = fav && familyFen(fav.family)
  const id = `openings-${side}`
  return (
    <section className="space-y-4" aria-labelledby={id}>
      {fav && (
        <div className="card p-5 flex items-center gap-5">
          {fen && <Board fen={fen} orientation={side} size={128} />}
          <div className="flex-1 min-w-0">
            <p className="text-xs font-extrabold uppercase tracking-wider text-muted">
              Favourite as {NAME[side]}
            </p>
            <p className="mt-1 truncate font-display text-xl font-extrabold" title={fav.family}>
              {fav.family}
            </p>
            <p className="mt-1 text-sm text-muted">
              {played(fav.tally)} games · <span className="text-good">{fav.tally.won} won</span> ·{' '}
              {fav.tally.drawn} drawn · <span className="text-mistake">{fav.tally.lost} lost</span>
            </p>
            <Bar t={fav.tally} className="mt-3" />
            <p className="mt-2">
              <span className="font-display text-2xl font-extrabold tabular-nums">
                {pct(score(fav.tally))}
              </span>{' '}
              <span className="text-sm text-muted">score</span>
            </p>
          </div>
        </div>
      )}
      <div className="card p-5">
        <h2 id={id} className="mb-3 font-display text-xl">
          Your {NAME[side]} openings
        </h2>
        {rows.length ? (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-muted">
                <th className="pb-2 font-semibold">Opening</th>
                <th className="pb-2 text-right font-semibold">Games</th>
                <th className="pb-2 pl-4 font-semibold">Record</th>
                <th className="pb-2 text-right font-semibold">Score</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.family} className="border-t border-border">
                  <td className="py-2.5 pr-3 font-bold">{r.family}</td>
                  <td className="py-2.5 text-right tabular-nums">{played(r.tally)}</td>
                  <td className="w-28 py-2.5 pl-4">
                    <Bar t={r.tally} />
                    <span className="sr-only">
                      {r.tally.won} won, {r.tally.drawn} drawn, {r.tally.lost} lost
                    </span>
                  </td>
                  <td className="py-2.5 pl-3 text-right font-bold tabular-nums">
                    {pct(score(r.tally))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="text-muted">No opening played 3 times as {NAME[side]} yet.</p>
        )}
      </div>
    </section>
  )
}
