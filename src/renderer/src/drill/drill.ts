// Pure drill logic (no React). Positions are derived from SAN paths through a line.
import { Chess } from 'chess.js'
import type { Alt, Line, Note, Opening, Side } from '../data/types'

export const MASTERY_RUNS = 3
export const BLUNDER_PAWNS = 0.5

export type Progress = Record<string, { clean: number; runs: number }>
export const progressKey = (openingId: string, lineId: string): string => `${openingId}/${lineId}`

export const lineMoves = (line: Line): string[] => line.moves.trim().split(/\s+/).filter(Boolean)
export const pathKey = (moves: string[], upTo: number): string => moves.slice(0, upTo).join(' ')
export const noteAt = (o: Opening, moves: string[], ply: number): Note | undefined =>
  o.notes[pathKey(moves, ply + 1)]

/** Is the move at index `ply` (0-based) played by `side`? */
export const isSideMove = (ply: number, side: Side): boolean =>
  (ply % 2 === 0) === (side === 'white')

export function fenAfter(moves: string[], n: number): string {
  const c = new Chess()
  for (const m of moves.slice(0, n)) c.move(m)
  return c.fen()
}

/** from/to squares of `san` played after the first `ply` moves. */
export function squaresOf(
  moves: string[],
  ply: number,
  san: string
): { from: string; to: string } | null {
  try {
    const c = new Chess(fenAfter(moves, ply))
    const m = c.move(san)
    return { from: m.from, to: m.to }
  } catch {
    return null
  }
}

export type Classified =
  | { kind: 'book' }
  | { kind: 'alt'; alt: Alt }
  | { kind: 'other-line'; line: Line }
  | { kind: 'unknown' }

/**
 * Classify the learner's move `san` at index `ply` of `line`.
 * Order: the book move, then another line of `pool` that plays it here (a stronger signal than an
 * alt note), then a listed alt, else unknown.
 */
export function classify(
  o: Opening,
  line: Line,
  ply: number,
  san: string,
  pool: Line[] = [line]
): Classified {
  const moves = lineMoves(line)
  if (moves[ply] === san) return { kind: 'book' }
  const prefix = pathKey(moves, ply)
  const other = pool.find((l) => {
    const m = lineMoves(l)
    return l.id !== line.id && m[ply] === san && pathKey(m, ply) === prefix
  })
  if (other) return { kind: 'other-line', line: other }
  const alt = noteAt(o, moves, ply)?.alts?.find((a) => a.san === san)
  if (alt) return { kind: 'alt', alt }
  return { kind: 'unknown' }
}

/** Hint levels: 0 none, 1 idea text, 2 from-square, 3 full move. Skips 1 when no hint text. */
export type HintLevel = 0 | 1 | 2 | 3
export function nextHint(level: HintLevel, note?: Note): HintLevel {
  if (level >= 3) return 3
  if (level === 0 && !note?.hint) return 2
  return (level + 1) as HintLevel
}

export const isMastered = (p: Progress, key: string): boolean =>
  (p[key]?.clean ?? 0) >= MASTERY_RUNS

/** Weighted pick favouring lines that are not mastered yet. rng returns [0,1). */
export function pickLine(
  o: Opening,
  lines: Line[],
  p: Progress,
  rng: () => number,
  excludeId?: string
): Line {
  const pool = lines.length > 1 && excludeId ? lines.filter((l) => l.id !== excludeId) : lines
  const w = pool.map((l) => {
    const k = progressKey(o.id, l.id)
    return isMastered(p, k) ? 1 : 3 + MASTERY_RUNS - (p[k]?.clean ?? 0)
  })
  let r = rng() * w.reduce((a, b) => a + b, 0)
  for (let i = 0; i < pool.length; i++) {
    r -= w[i]
    if (r < 0) return pool[i]
  }
  return pool[pool.length - 1]
}

export function updateProgress(p: Progress, key: string, clean: boolean): Progress {
  const cur = p[key] ?? { clean: 0, runs: 0 }
  return { ...p, [key]: { clean: cur.clean + (clean ? 1 : 0), runs: cur.runs + 1 } }
}

export const masteredCount = (o: Opening, p: Progress): number =>
  o.lines.filter((l) => isMastered(p, progressKey(o.id, l.id))).length

/** Pawns lost by the learner relative to the book move; evals are White-POV centipawns. */
export const pawnsLost = (bookCp: number, userCp: number, side: Side): number =>
  ((bookCp - userCp) * (side === 'white' ? 1 : -1)) / 100

const MATE = 90000 // evalCp scores mate as ±(100000 - plies)
/** Why a non-book move is worse than the book move, or null if the engine finds it about as good. */
export function engineVerdict(bookCp: number, userCp: number, side: Side): string | null {
  const s = side === 'white' ? 1 : -1
  if (userCp * s < -MATE) return 'This allows a forced mate.'
  if (bookCp * s > MATE && userCp * s < MATE)
    return 'This misses a forced mate that the book move has.'
  const lost = pawnsLost(bookCp, userCp, side)
  return lost >= BLUNDER_PAWNS
    ? `This loses about ${lost.toFixed(1)} pawns compared with the book move.`
    : null
}

const STORE = 'openinglab.progress.v1'
export function loadProgress(): Progress {
  try {
    return JSON.parse(localStorage.getItem(STORE) ?? '{}') as Progress
  } catch {
    return {}
  }
}
export function saveProgress(p: Progress): void {
  try {
    localStorage.setItem(STORE, JSON.stringify(p))
  } catch {
    /* storage unavailable: progress is session-only */
  }
}

/** Other lines' book moves at index `n` after the same first n moves as `line`, one per distinct move. */
export function alternativesAt(o: Opening, line: Line, n: number): { san: string; line: Line }[] {
  const moves = lineMoves(line)
  const prefix = pathKey(moves, n)
  const out = new Map<string, Line>()
  for (const l of o.lines) {
    const m = lineMoves(l)
    if (m[n] && m[n] !== moves[n] && pathKey(m, n) === prefix && !out.has(m[n])) out.set(m[n], l)
  }
  return [...out].map(([san, l]) => ({ san, line: l }))
}
