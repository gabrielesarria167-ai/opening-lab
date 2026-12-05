// Game review: rates a move from two Stockfish analyses (before and after it) and explains it in
// words from the engine's lines: what the reply wins or threatens, and what the best move did.
// Pure (no engine calls), so it can be unit tested.
import { Chess, type Color, type PieceSymbol } from 'chess.js'
import type { Analysis } from '../engine'

export type Verdict = 'book' | 'best' | 'excellent' | 'good' | 'inaccuracy' | 'mistake' | 'blunder'
export type Reviewed = { verdict: Verdict; text: string; accuracy: number; best?: string }

const MATE = 90000 // analyse() scores mate as ±(100000 - plies)
const isMate = (cp: number): boolean => Math.abs(cp) > MATE
const mateIn = (cp: number): number => Math.ceil((100000 - Math.abs(cp)) / 2)
/** Expected score (0..1) for `me` from a White-POV eval: lichess's win-chance curve. */
const expected = (cp: number, me: Color): number =>
  1 / (1 + Math.exp(-0.00368208 * (me === 'w' ? cp : -cp)))

const VALUE: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }
const NAME: Record<PieceSymbol, string> = {
  p: 'pawn',
  n: 'knight',
  b: 'bishop',
  r: 'rook',
  q: 'queen',
  k: 'king'
}
const COUNT = ['', 'a', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight']
const sum = (ps: PieceSymbol[]): number => ps.reduce((a, p) => a + VALUE[p], 0)

/** "a knight", "two pawns", "a rook and a pawn" */
export function pieces(list: PieceSymbol[]): string {
  const sorted = [...list].sort((a, b) => VALUE[b] - VALUE[a])
  const parts = [...new Set(sorted)].map((p) => {
    const n = sorted.filter((x) => x === p).length
    return `${COUNT[n] ?? n} ${NAME[p]}${n > 1 ? 's' : ''}`
  })
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0]
}

/** "12...Bxf3 13.gxf3 Qxd4" for `sans` played from `fen`. */
export function numbered(fen: string, sans: string[]): string {
  const [, turn, , , , full] = fen.split(' ')
  let n = Number(full)
  let white = turn === 'w'
  return sans
    .map((s, i) => {
      const t = white ? `${n}.${s}` : i === 0 ? `${n}...${s}` : s
      if (!white) n++
      white = !white
      return t
    })
    .join(' ')
}

/** Material `me` wins and loses along `line`: at least 4 plies, then on while captures continue. */
function material(
  fen: string,
  line: string[],
  me: Color
): { won: PieceSymbol[]; lost: PieceSymbol[]; played: string[]; net: number } {
  const c = new Chess(fen)
  const won: PieceSymbol[] = []
  const lost: PieceSymbol[] = []
  let i = 0
  for (; i < line.length && i < 12 && (i < 4 || line[i].includes('x')); i++) {
    const m = c.move(line[i])
    if (m.captured) (m.color === me ? won : lost).push(m.captured)
  }
  return { won, lost, played: line.slice(0, i), net: sum(won) - sum(lost) }
}

/** What `san` threatens, e.g. "gives check and attacks your queen on d8"; null if nothing. */
function threat(fen: string, san: string): string | null {
  const c = new Chess(fen)
  const m = c.move(san)
  // pieces the moved piece now attacks that are worth more than it, or undefended
  const hit = c
    .board()
    .flat()
    .filter(
      (p) =>
        !!p &&
        p.color !== m.color &&
        p.type !== 'k' &&
        c.attackers(p.square, m.color).includes(m.to) &&
        (VALUE[p.type] > VALUE[m.piece] || c.attackers(p.square, p.color).length === 0)
    )
    .map((p) => `${NAME[p!.type]} on ${p!.square}`)
  const parts = [
    c.isCheck() ? 'gives check' : '',
    hit.length ? `attacks your ${hit.join(' and your ')}` : ''
  ].filter(Boolean)
  return parts.length ? parts.join(' and ') : null
}

const winsPhrase = (x: { won: PieceSymbol[]; lost: PieceSymbol[] }): string =>
  `${pieces(x.won)}${x.lost.length ? ` for ${pieces(x.lost)}` : ''}`

/**
 * Rate `san`, played from `fen`. `before` is the analysis of `fen`, `after` of the position after
 * the move. `book` is set when the move stays in the opening book: the opening's name, or ''.
 */
export function reviewMove(
  fen: string,
  san: string,
  before: Analysis,
  after: Analysis,
  book?: string
): Reviewed {
  const c = new Chess(fen)
  const me = c.turn()
  const s = me === 'w' ? 1 : -1
  const opp = me === 'w' ? 'Black' : 'White'
  const castled = c.getCastlingRights(me)
  c.move(san)
  const loss = Math.max(0, expected(before.cp, me) - expected(after.cp, me))
  const accuracy = Math.min(100, Math.max(0, 103.1668 * Math.exp(-4.354 * loss) - 3.1669))
  const best = before.pv[0]
  if (c.isCheckmate()) return { verdict: 'best', text: 'Checkmate.', accuracy: 100, best }
  if (book !== undefined)
    return {
      verdict: 'book',
      text: book ? `A book move: ${book}.` : 'A book move.',
      accuracy,
      best
    }

  const verdict: Verdict =
    san === best
      ? 'best'
      : loss < 0.02
        ? 'excellent'
        : loss < 0.05
          ? 'good'
          : loss < 0.1
            ? 'inaccuracy'
            : loss < 0.2
              ? 'mistake'
              : 'blunder'
  const mine = material(fen, [san, ...after.pv], me)
  const text: string[] = []

  if (verdict === 'best' || verdict === 'excellent' || verdict === 'good') {
    if (verdict === 'best') text.push("The engine's top choice.")
    else if (best) text.push(`The engine slightly prefers ${numbered(fen, [best])}.`)
    if (s * after.cp > MATE) text.push(`It leads to mate in ${mateIn(after.cp)}.`)
    else if (mine.net > 0) text.push(`It wins ${winsPhrase(mine)}.`)
    return { verdict, text: text.join(' '), accuracy, best }
  }

  // what goes wrong
  const after1 = c.fen()
  const reply = after.pv[0]
  const t = reply ? threat(after1, reply) : null
  if (s * after.cp < -MATE)
    text.push(`This allows mate in ${mateIn(after.cp)}: ${numbered(after1, after.pv)}.`)
  else if (mine.net < 0)
    text.push(
      `After ${numbered(after1, mine.played.slice(1))}, you ${mine.won.length ? `win ${pieces(mine.won)} but ` : ''}lose ${pieces(mine.lost)}.`
    )
  else if (reply && t) text.push(`${opp} answers ${numbered(after1, [reply])}, which ${t}.`)
  else if (reply && !isMate(before.cp) && !isMate(after.cp))
    text.push(
      `${opp} answers ${numbered(after1, after.pv.slice(0, 2))} and your position is about ${((s * (before.cp - after.cp)) / 100).toFixed(1)} pawns worse.`
    )
  const rights = new Chess(after1).getCastlingRights(me)
  if (!san.startsWith('O-O') && ((castled.k && !rights.k) || (castled.q && !rights.q)))
    text.push('It also gives up castling rights.')

  // what was better
  if (s * before.cp > MATE && !(s * after.cp > MATE))
    text.push(`You had mate in ${mateIn(before.cp)}: ${numbered(fen, before.pv)}.`)
  else if (best) {
    const b = material(fen, before.pv, me)
    const gain = b.net > Math.max(0, mine.net) && b.won.length ? `, winning ${winsPhrase(b)}` : ''
    text.push(`Better was ${numbered(fen, before.pv.slice(0, 4))}${gain}.`)
  }
  return { verdict, text: text.join(' '), accuracy, best }
}

/** Average accuracy (0..100) of the reviewed moves. */
export const accuracyOf = (rs: Reviewed[]): number =>
  rs.length ? rs.reduce((a, r) => a + r.accuracy, 0) / rs.length : 100
