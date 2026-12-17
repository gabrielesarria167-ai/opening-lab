// Game review: rates a move from two Stockfish analyses (before and after it) and explains it in
// words from the engine's lines: what the reply wins or threatens, and what the best move did.
// Pure (no engine calls), so it can be unit tested.
import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js'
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

/** White-POV eval as "+0.4" or "M3" / "-M3". */
export const fmtEval = (cp: number): string =>
  isMate(cp)
    ? `${cp < 0 ? '-' : ''}M${mateIn(cp)}`
    : `${cp >= 0 ? '+' : ''}${(cp / 100).toFixed(1)}`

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

type Man = { square: Square; type: PieceSymbol; color: Color }
const other = (c: Color): Color => (c === 'w' ? 'b' : 'w')
const worth = (p: PieceSymbol): number => (p === 'k' ? 99 : VALUE[p])
const men = (g: Chess, col: Color): Man[] =>
  g
    .board()
    .flat()
    .filter((p): p is Man => !!p && p.color === col && p.type !== 'k')
const at = (g: Chess, sq: Square): string => `${NAME[g.get(sq)!.type]} on ${sq}`
const list = (g: Chess, sqs: Square[]): string => sqs.map((s) => at(g, s)).join(', ')

/** What `san` does from `fen`: captures, check, and the pieces it then attacks that are undefended
 *  or worth more than it; '' if nothing. */
function does(fen: string, san: string): string {
  const g = new Chess(fen)
  const m = g.move(san)
  const hit = men(g, other(m.color))
    .filter(
      (p) =>
        g.attackers(p.square, m.color).includes(m.to) &&
        (!g.attackers(p.square, p.color).length || worth(p.type) > worth(m.piece))
    )
    .map((p) => p.square)
  const parts = [
    m.captured && `captures the ${NAME[m.captured]} on ${m.to}`,
    g.inCheck() && 'gives check',
    hit.length > 0 && `attacks the ${list(g, hit)}`
  ].filter(Boolean)
  return parts.length ? `${numbered(fen, [san])} ${parts.join(', ')}.` : ''
}

/**
 * Exact facts for the coach about `san` played from `fen`, so the language model need not work out
 * what defends what: the pieces it leaves in danger (attacked and undefended, with the defence it
 * took away, or attacked by a cheaper piece), then what the opponent's answer `reply[0]` and the
 * better move `best[0]` capture, check or attack.
 */
export function boardFacts(fen: string, san: string, reply: string[], best: string[]): string {
  const before = new Chess(fen)
  const me = before.turn()
  const g = new Chess(fen)
  const mv = g.move(san)
  const move = numbered(fen, [san])
  const by = (p: Man): Square[] => g.attackers(p.square, other(me))
  const cheaper = (p: Man): Square[] => by(p).filter((sq) => worth(g.get(sq)!.type) < worth(p.type))
  const was = (p: Man): Square[] => (p.square === mv.to ? [] : before.attackers(p.square, me))
  const why = (p: Man): string =>
    g.attackers(p.square, me).length
      ? `attacked by the cheaper ${list(g, cheaper(p))}`
      : `attacked by the ${list(g, by(p))} and undefended${was(p).length ? `; before ${move} it was defended by the ${list(before, was(p))}` : ''}`
  const loose = men(g, me).filter(
    (p) => by(p).length > 0 && (!g.attackers(p.square, me).length || cheaper(p).length > 0)
  )
  const out: string[] = []
  if (loose.length)
    out.push(
      `After ${move}, in danger: ${loose.map((p) => `the ${at(g, p.square)} (${why(p)})`).join('; ')}.`
    )
  const answer = reply[0] && does(g.fen(), reply[0])
  if (answer) out.push(`The answer ${answer}`)
  const better = best[0] && best[0] !== san && does(fen, best[0])
  if (better) out.push(`The better move ${better}`)
  return out.join(' ')
}

/** "White: Kg1 Qd1 Rf1, pawns a2 b2. Black: …": the position in words, for the coach. */
export function pieceList(fen: string): string {
  const g = new Chess(fen)
  const side = (col: Color): string => {
    const all = g
      .board()
      .flat()
      .filter((p): p is Man => !!p && p.color === col)
    all.sort(
      (a, b) =>
        'kqrbnp'.indexOf(a.type) - 'kqrbnp'.indexOf(b.type) || a.square.localeCompare(b.square)
    )
    const big = all.filter((p) => p.type !== 'p').map((p) => p.type.toUpperCase() + p.square)
    const pawns = all.filter((p) => p.type === 'p').map((p) => p.square)
    return big.join(' ') + (pawns.length ? `, pawns ${pawns.join(' ')}` : '')
  }
  return `White: ${side('w')}. Black: ${side('b')}.`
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
