// Results and favourite openings from a player's imported games (My games). Pure, so it can be
// unit tested.
import type { Side } from '../data/types'
import type { ImportedGame } from './games'

export type Tally = { won: number; drawn: number; lost: number }
export const played = (t: Tally): number => t.won + t.drawn + t.lost
/** Points over games, a draw counting half (decided 2026-12-14): 0..1, 0 with no games. */
export const score = (t: Tally): number => (played(t) ? (t.won + t.drawn / 2) / played(t) : 0)

export type Period = 'today' | 'week' | 'month'
/** Start of a rolling period (decided 2026-12-14): local midnight, or 7 or 30 days back. */
export function since(p: Period, now: number): number {
  if (p !== 'today') return now - (p === 'week' ? 7 : 30) * 86_400_000
  const d = new Date(now)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

const KEY = { win: 'won', draw: 'drawn', loss: 'lost' } as const
const count = (games: Pick<ImportedGame, 'result'>[]): Tally => {
  const t = { won: 0, drawn: 0, lost: 0 }
  for (const g of games) t[KEY[g.result]]++
  return t
}

/** The record of the games played at or after `from` (epoch ms). */
export const tally = (games: ImportedGame[], from: number): Tally =>
  count(games.filter((g) => g.playedAt >= from))

export type OpeningRow = { family: string; tally: Tally }
/**
 * Opening families played at least `min` times with `color`, most played first, then best score.
 * `families[i]` is games[i]'s family, undefined when the opening is unknown.
 */
export function openingsBy(
  games: ImportedGame[],
  families: (string | undefined)[],
  color: Side,
  min = 3,
  max = 8
): OpeningRow[] {
  const by = new Map<string, ImportedGame[]>()
  games.forEach((g, i) => {
    const f = families[i]
    if (f && g.color === color) by.set(f, [...(by.get(f) ?? []), g])
  })
  return [...by]
    .filter(([, gs]) => gs.length >= min)
    .map(([family, gs]) => ({ family, tally: count(gs) }))
    .sort((a, b) => played(b.tally) - played(a.tally) || score(b.tally) - score(a.tally))
    .slice(0, max)
}
