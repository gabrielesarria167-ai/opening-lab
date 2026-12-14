// Names the opening from the moves played and lists the openings still ahead, until the book runs out.
// Positions are compared, not move orders, so transpositions count. The data is the lichess opening
// list, prepared at build time by eco() in electron.vite.config.ts.
import { Chess } from 'chess.js'
import book from 'virtual:eco'

export type Recognition = {
  /** deepest named position the game has reached */
  opening?: { eco: string; name: string }
  /** the current position is on some book line */
  inBook: boolean
  /** openings whose line goes on past this position, grouped where they first differ; `lesson` is
   *  one of our lines that reaches it, and `ply` where that line is closest to the current position */
  possible: {
    name: string
    count: number
    lesson?: { openingId: string; lineId: string; ply: number }
  }[]
}

const epd = (fen: string): string => fen.split(' ').slice(0, 4).join(' ')
const ids = new Map(book.positions.map((p, i) => [p, i]))
const ours = new Map(book.extra.map((p, k) => [p, book.positions.length + k])) // only on our lines
const named = new Map(book.rows.map((r) => [r[2].at(-1)!, r]))
// book position -> our lines through it, main lines first
type Lesson = { openingId: string; lineId: string; path: number[] }
const lessonsAt = new Map<number, Lesson[]>()
for (const [openingId, lineId, path] of book.lessons)
  for (const p of new Set(path))
    lessonsAt.set(p, [...(lessonsAt.get(p) ?? []), { openingId, lineId, path }])
// "Sicilian Defense: Najdorf Variation, English Attack" <-> ["Sicilian Defense", "Najdorf Variation", "English Attack"]
const split = (name: string): string[] => name.split(/: |, /)
const join = ([family, ...rest]: string[]): string =>
  [family, rest.join(', ')].filter(Boolean).join(': ')

export function recognize(moves: string[]): Recognition {
  const c = new Chess()
  let opening: Recognition['opening']
  let here = ids.get(epd(c.fen()))
  const been = new Set([here]) // the book positions the game went through
  for (const m of moves) {
    c.move(m)
    here = ids.get(epd(c.fen()))
    been.add(here)
    const r = here === undefined ? undefined : named.get(here)
    if (r) opening = { eco: r[0], name: r[1] }
  }
  const ahead = book.rows
    .filter(([, , path]) => here !== undefined && path.includes(here) && path.at(-1) !== here)
    .map(([, name, path]) => ({ parts: split(name), end: path.at(-1)!, depth: path.length }))

  // group one level below what a name shares with the current one: in the QGD, its variations;
  // other openings by family. A group's lesson is a line through the current position if there is
  // one, at the position named exactly like the group, else at its shallowest named position.
  const cur = opening ? split(opening.name) : []
  type Group = Recognition['possible'][number] & { rank: number }
  const group = (key: (n: string[]) => string): Map<string, Group> => {
    const groups = new Map<string, Group>()
    for (const { parts, end, depth } of ahead) {
      const name = key(parts)
      const g = groups.get(name) ?? { name, count: 0, rank: Infinity }
      g.count++
      const ls = lessonsAt.get(end) ?? []
      const l = ls.find((x) => x.path.includes(here!)) ?? ls[0]
      const rank = (l?.path.includes(here!) ? 0 : 1e6) + (join(parts) === name ? 0 : 1000) + depth
      if (l && rank < g.rank) {
        const ply = l.path.findLastIndex((p) => been.has(p))
        Object.assign(g, { lesson: { openingId: l.openingId, lineId: l.lineId, ply }, rank })
      }
      groups.set(name, g)
    }
    return groups
  }
  let groups = group((n) => {
    let i = 0
    while (i < n.length && n[i] === cur[i]) i++
    return join(n.slice(0, i + 1))
  })
  if (groups.size === 1) groups = group(join) // one group says little: list the full names
  const possible = [...groups.values()]
    .map(({ name, count, lesson }) => ({ name, count, lesson }))
    // the ones you can learn here first, then the most lines
    .sort((a, b) => +!!b.lesson - +!!a.lesson || b.count - a.count || a.name.localeCompare(b.name))
  return { opening, inBook: here !== undefined, possible }
}

/** A game's opening, as recognize() names it, and `path[i]`, the position after i moves: a book
 *  position (< book.positions.length), one only on our lines (see virtual:eco), or undefined. The
 *  replay stops once the game has been 8 plies off both (on 239 real games the names were the same
 *  from 6). shortcut: a later transposition back is missed; replay further if a game is misnamed. */
export type Trace = { name?: string; path: (number | undefined)[] }
export function trace(moves: string[]): Trace {
  const c = new Chess()
  const path: Trace['path'] = [ids.get(epd(c.fen()))]
  let name: string | undefined
  let out = 0 // plies in a row off the book and our lines
  for (const m of moves) {
    const k = epd(c.move(m).after)
    const here = ids.get(k) ?? ours.get(k)
    path.push(here)
    name = (here !== undefined && named.get(here)?.[1]) || name
    out = here === undefined ? out + 1 : 0
    if (out === 8) break
  }
  return { name, path }
}

let through: Map<number, number> | undefined // book position -> named lines through it
/** The book's moves from this position, the ones most named lines go through first. */
export function bookMoves(fen: string): string[] {
  if (!through) {
    through = new Map()
    for (const [, , path] of book.rows)
      for (const p of new Set(path)) through.set(p, (through.get(p) ?? 0) + 1)
  }
  const lines = (after: string): number => through!.get(ids.get(epd(after))!) ?? 0
  return new Chess(fen)
    .moves({ verbose: true })
    .filter((m) => ids.has(epd(m.after)))
    .sort((a, b) => lines(b.after) - lines(a.after))
    .map((m) => m.san)
}

/** "Sicilian Defense: Najdorf Variation" -> "Sicilian Defense" */
export const familyOf = (name: string): string => split(name)[0]

/** FEN of an opening family's first named position, e.g. after 1.e4 c6 for "Caro-Kann Defense". */
export function familyFen(family: string): string | undefined {
  let first: (typeof book.rows)[number] | undefined
  for (const r of book.rows)
    if (familyOf(r[1]) === family && (!first || r[2].length < first[2].length)) first = r
  return first && `${book.positions[first[2].at(-1)!]} 0 1` // positions are EPD
}
