// Where you leave the book (My games, Openings tab): your move after which the game never comes
// back to it, so another move order into the same position is not an exit. In the openings
// OpeningLab teaches, the book is our lines, so the exit can link a drill; in the others it is the
// lichess opening list (lib/book.ts).
import { Chess } from 'chess.js'
import book from 'virtual:eco'
import { getOpening, openings } from '../data'
import type { Opening, Side } from '../data/types'
import { bookMoves, familyOf, type Trace } from './book'
import type { ImportedGame } from './games'

export type Exit = {
  /** the taught opening's name, else the game's opening family */
  opening: string
  side: Side
  /** the ply of your move, from 0 */
  ply: number
  played: string
  /** the book's moves there, the main one first */
  book: string[]
  /** one of our lines that plays book[0] there */
  drill?: { id: string; lineId: string }
  /** games that left the book here, of `games` in this opening with this colour */
  count: number
  games: number
}

const BOOK = book.positions.length // positions from here on are only on our lines
// book positions a named line goes on from: where the book has not run out
const goesOn = new Set(book.rows.flatMap(([, , path]) => path.slice(0, -1)))
// opening id -> position -> lines through it, main lines first, with the move each plays there
type Step = { lineId: string; san?: string } // no san where the line ends
let lines: Map<string, Map<number, Step[]>> | undefined
function linesOf(id: string): Map<number, Step[]> {
  if (!lines) {
    lines = new Map()
    for (const [openingId, lineId, path] of book.lessons) {
      const moves = getOpening(openingId)!.lines.find((l) => l.id === lineId)!.moves
      const sans = moves.trim().split(/\s+/)
      const at = lines.get(openingId) ?? new Map<number, Step[]>()
      lines.set(openingId, at)
      path.forEach((p, i) => at.set(p, [...(at.get(p) ?? []), { lineId, san: sans[i] }]))
    }
  }
  return lines.get(id) ?? new Map()
}

/** The ply of your move that leaves the book for good, or -1 if the opponent's move did, the book
 *  ran out, or the game is still in it where the trace stops. */
export function exitPly({ path }: Trace, side: Side, o?: Opening): number {
  const at = o && linesOf(o.id)
  const i = path.findLastIndex((p) => p !== undefined && (at ? at.has(p) : p < BOOK))
  if (i < 0 || i + 1 >= path.length) return -1
  if (at ? !at.get(path[i]!)!.some((s) => s.san) : !goesOn.has(path[i]!)) return -1
  return i % 2 === (side === 'white' ? 0 : 1) ? i : -1
}

/** For each opening with at least `min` games, where you most often leave the book, if in at least
 *  2 games; most often first. `traces[i]` is games[i]'s. */
export function bookExits(games: ImportedGame[], traces: Trace[], min = 3): Exit[] {
  type Group = {
    o?: Opening
    opening: string
    side: Side
    games: number
    at: Map<string, number[]>
  }
  const groups = new Map<string, Group>()
  games.forEach((g, i) => {
    const name = traces[i].name
    if (!name) return
    // "Queen's Gambit Declined: ..." is taught as the Queen's Gambit
    const o = openings.find((o) => name.includes(o.name))
    const opening = o?.name ?? familyOf(name)
    const key = `${g.color} ${opening}`
    const group = groups.get(key) ?? { o, opening, side: g.color, games: 0, at: new Map() }
    groups.set(key, group)
    group.games++
    const ply = exitPly(traces[i], g.color, o)
    if (ply < 0) return
    const k = `${traces[i].path[ply]} ${g.moves[ply]}` // the same move from the same position
    group.at.set(k, [...(group.at.get(k) ?? []), i])
  })
  return [...groups.values()]
    .filter((g) => g.games >= min)
    .flatMap(({ o, opening, side, games: n, at }) => {
      const top = [...at.values()].sort((a, b) => b.length - a.length)[0]
      if (!top || top.length < 2) return []
      const g = games[top[0]]
      const ply = exitPly(traces[top[0]], side, o)
      const c = new Chess()
      for (const m of g.moves.slice(0, ply)) c.move(m)
      const steps =
        o &&
        linesOf(o.id)
          .get(traces[top[0]].path[ply]!)!
          .filter((s) => s.san)
      const exit: Exit = {
        opening,
        side,
        ply,
        played: g.moves[ply],
        // our lines' moves as chess.js writes them (with + and #)
        book: steps
          ? [...new Set(steps.map((s) => new Chess(c.fen()).move(s.san!).san))]
          : bookMoves(c.fen()),
        drill: steps && { id: o.id, lineId: steps[0].lineId },
        count: top.length,
        games: n
      }
      return [exit]
    })
    .sort((a, b) => b.count - a.count || b.games - a.games)
}
