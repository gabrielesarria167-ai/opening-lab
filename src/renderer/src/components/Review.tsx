import { Chess } from 'chess.js'
import { ArrowLeft } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { analyse, type Analysis } from '../engine'
import { isSideMove } from '../drill/drill'
import { bookNames, positions, rate } from '../lib/analysis'
import { recognize } from '../lib/book'
import { accuracyOf, boardFacts, fmtEval, numbered, type Verdict } from '../lib/review'
import type { Side } from '../data/types'
import type { GameFacts, Said } from '../lib/gemini'
import type { Mood } from './Cat'
import Board from './Board'
import Comment, { type CommentKind } from './Comment'
import GeminiExplain from './GeminiExplain'
import MoveList from './MoveList'
import PlyNav from './PlyNav'

const META: Record<
  Verdict,
  { label: string; is: string; kind: CommentKind; color: string; mood: Mood }
> = {
  book: {
    label: 'Book',
    is: 'a book move',
    kind: 'book',
    color: 'text-[color:var(--book)]',
    mood: 'approving'
  },
  best: { label: 'Best', is: 'the best move', kind: 'good', color: 'text-good', mood: 'impressed' },
  excellent: {
    label: 'Excellent',
    is: 'excellent',
    kind: 'good',
    color: 'text-good',
    mood: 'approving'
  },
  good: { label: 'Good', is: 'good', kind: 'good', color: 'text-good', mood: 'approving' },
  inaccuracy: {
    label: 'Inaccuracy',
    is: 'an inaccuracy',
    kind: 'dubious',
    color: 'text-dubious',
    mood: 'skeptical'
  },
  mistake: {
    label: 'Mistake',
    is: 'a mistake',
    kind: 'mistake',
    color: 'text-mistake',
    mood: 'unimpressed'
  },
  blunder: {
    label: 'Blunder',
    is: 'a blunder',
    kind: 'mistake',
    color: 'text-mistake',
    mood: 'stern'
  }
}
const GLYPH: Partial<Record<Verdict, string>> = { inaccuracy: '?!', mistake: '?', blunder: '??' }

/** Post-game review: Stockfish analyses every position from `from` on and rates `color`'s moves,
 *  and The Cat explains them with Gemini. `imported` marks a game from chess.com or lichess (My
 *  games): the opponent by name. */
export default function Review({
  moves,
  color,
  from,
  onBack,
  imported
}: {
  moves: string[]
  color: Side
  from: number
  onBack: () => void
  imported?: { opponent: string; site: string; url: string }
}): React.JSX.Element {
  const fens = useMemo(() => positions(moves), [moves])
  const [analyses, setAnalyses] = useState<Record<number, Analysis>>({})
  const [failed, setFailed] = useState(false)
  const [ply, setPly] = useState(from)
  const [explanations, setExplanations] = useState<Record<number, Said>>({})
  const [writing, setWriting] = useState(false)

  useEffect(() => {
    let stale = false
    ;(async () => {
      for (let i = from; i < fens.length && !stale; i++) {
        const a = await analyse(fens[i])
        if (!stale) setAnalyses((prev) => ({ ...prev, [i]: a }))
      }
    })().catch(() => !stale && setFailed(true))
    return () => {
      stale = true
    }
  }, [fens, from])

  const book = useMemo(() => bookNames(moves), [moves])
  const reviews = useMemo(
    () => rate(fens, moves, color, analyses, book, from),
    [from, moves, color, analyses, fens, book]
  )

  const analysed = Object.keys(analyses).length
  const done = analysed === fens.length - from

  // everything Gemini needs to explain the player's moves, once the analysis is complete
  const facts = useMemo((): GameFacts | null => {
    if (!done) return null
    return {
      game: numbered(fens[0], moves),
      opening: recognize(moves).opening?.name,
      player: color === 'white' ? 'White' : 'Black',
      // book moves get no explanation
      moves: Object.entries(reviews)
        .filter(([, r]) => r.verdict !== 'book')
        .map(([k, r]) => {
          const i = +k
          return {
            ply: i,
            fen: fens[i],
            move: numbered(fens[i], [moves[i]]),
            verdict: META[r.verdict].label,
            evalBefore: fmtEval(analyses[i].cp),
            evalAfter: fmtEval(analyses[i + 1].cp),
            bestLine: numbered(fens[i], analyses[i].pv.slice(0, 6)),
            reply: numbered(fens[i + 1], analyses[i + 1].pv.slice(0, 6)),
            summary: r.text,
            board: boardFacts(fens[i], moves[i], analyses[i + 1].pv, analyses[i].pv)
          }
        })
    }
  }, [done, fens, moves, color, reviews, analyses])
  const rs = Object.values(reviews)
  const counts = rs.reduce<Partial<Record<Verdict, number>>>(
    (a, r) => ({ ...a, [r.verdict]: (a[r.verdict] ?? 0) + 1 }),
    {}
  )
  const marks: Record<number, React.ReactNode> = {}
  for (const [k, { verdict }] of Object.entries(reviews))
    if (GLYPH[verdict])
      marks[+k] = <span className={`ml-0.5 ${META[verdict].color}`}>{GLYPH[verdict]}</span>

  const i = ply - 1 // the move that led to the shown position
  const r = reviews[i]
  const game = new Chess(fens[Math.max(0, i)])
  const last = i >= 0 ? game.move(moves[i]) : null
  const bestSq =
    r?.best && r.verdict !== 'best' && r.verdict !== 'book' ? new Chess(fens[i]).move(r.best) : null
  const evalNow = analyses[ply]

  return (
    <div className="max-w-6xl mx-auto grid gap-6 grid-cols-[minmax(0,1fr)_360px]">
      <div className="flex flex-col items-start gap-3">
        <Board
          fen={fens[ply]}
          orientation={color}
          lastMove={last}
          arrows={bestSq ? [{ from: bestSq.from, to: bestSq.to, color: '#81b64c' }] : []}
        />
        <PlyNav ply={ply} max={moves.length} setPly={setPly} />
      </div>
      <div className="space-y-4 overflow-auto max-h-[calc(100vh-5rem)]">
        <h1 className="font-display text-3xl">Game review</h1>
        {imported && (
          <p className="text-muted">
            Against {imported.opponent} ·{' '}
            <a
              className="text-accent underline"
              href={imported.url}
              target="_blank"
              rel="noreferrer"
            >
              Open on {imported.site}
            </a>
          </p>
        )}
        <div className="card p-4 space-y-2">
          {failed ? (
            <p className="feedback-mistake p-3">Engine error: the analysis stopped.</p>
          ) : done ? (
            <p className="font-bold">
              {imported ? 'OpeningLab accuracy' : 'Accuracy'} {accuracyOf(rs).toFixed(0)}%
            </p>
          ) : (
            <p className="text-muted" role="status">
              Analyzing… {analysed} / {fens.length - from} positions
            </p>
          )}
          <ul className="grid grid-cols-2 gap-x-4 text-sm" aria-label="Move ratings">
            {(Object.keys(META) as Verdict[])
              .filter((v) => counts[v])
              .map((v) => (
                <li key={v} className="flex justify-between">
                  <span className={META[v].color}>{META[v].label}</span>
                  <span>{counts[v]}</span>
                </li>
              ))}
          </ul>
          <GeminiExplain facts={facts} onExplained={setExplanations} onWriting={setWriting} />
        </div>
        <div aria-live="polite">
          {i < from ? (
            <Comment
              kind="info"
              title="Step through your game"
              body="Press → to go move by move. Your mistakes are marked in the move list."
            />
          ) : r ? (
            <Comment
              kind={META[r.verdict].kind}
              title={`${numbered(fens[i], [moves[i]])} is ${META[r.verdict].is}`}
              body={explanations[i]?.short ?? r.text}
              more={explanations[i]?.more}
              cat={writing && r.verdict !== 'book' ? 'thinking' : META[r.verdict].mood}
              foot={writing && r.verdict !== 'book' ? 'The Cat is thinking…' : undefined}
            />
          ) : isSideMove(i, color) ? (
            <p className="text-muted">Analyzing this move…</p>
          ) : (
            <Comment
              kind="opponent"
              title={`${numbered(fens[i], [moves[i]])} (${imported?.opponent ?? 'engine'})`}
            />
          )}
          {evalNow && <p className="text-sm text-muted mt-2">Evaluation: {fmtEval(evalNow.cp)}</p>}
        </div>
        <MoveList moves={moves} current={ply} onSelect={setPly} marks={marks} />
        <button className="btn btn-secondary" onClick={onBack}>
          <ArrowLeft size={18} aria-hidden="true" />
          {imported ? 'Back to my games' : 'Back to game'}
        </button>
      </div>
    </div>
  )
}
