import { Chess } from 'chess.js'
import { ArrowLeft, ArrowRight, Target } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { analyse } from '../engine'
import type { ImportedGame } from '../lib/games'
import { explainMiss, getKey, type Said } from '../lib/gemini'
import { found as record, LEARNED, type Mistake } from '../lib/mistakes'
import { boardFacts, fmtEval, numbered, reviewMove } from '../lib/review'
import Board, { type Move } from './Board'
import Cat, { type Mood } from './Cat'
import Comment, { type CommentKind } from './Comment'

type Outcome = {
  kind: CommentKind
  title: string
  body: string
  done: boolean
  ok: boolean
  mood?: Mood
}
const day = (t: number): string =>
  new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })

/** Fix your mistakes: each position of `round` is one the player got wrong in a game; a move the
 *  review would rate good or better finds it. */
export default function Trainer({
  round,
  games,
  onBack
}: {
  round: Mistake[]
  games: ImportedGame[]
  onBack: () => void
}): React.JSX.Element {
  const [i, setI] = useState(0)
  const [tries, setTries] = useState(0)
  const [tried, setTried] = useState<{ fen: string; from: string; to: string } | null>(null)
  const [checking, setChecking] = useState(false)
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const [found, setFound] = useState(0)
  // The Cat's explanation after the final miss
  const [said, setSaid] = useState<Said | null>(null)
  const [writing, setWriting] = useState(false)
  const [note, setNote] = useState('')
  const tok = useRef(0)

  const m = round[i] as Mistake | undefined
  const g = games.find((x) => x.id === m?.game)
  // the opponent's move that led here, for the board's highlight
  const before = useMemo(() => {
    if (!g || !m || m.ply === 0) return null
    const c = new Chess()
    g.moves.slice(0, m.ply - 1).forEach((x) => c.move(x))
    return c.move(g.moves[m.ply - 1])
  }, [g, m])

  if (!m || !g)
    return (
      <div className="max-w-xl mx-auto card p-6 space-y-4">
        <Comment
          kind="good"
          title={`Round done: ${found} of ${round.length} found`}
          body={`A mistake is learned once it has been found ${LEARNED} times. Missed ones come back in the next round.`}
        />
        <button className="btn btn-primary" onClick={onBack}>
          <ArrowLeft size={20} aria-hidden="true" />
          Back to my games
        </button>
      </div>
    )

  const side = g.color
  const me = side === 'white' ? 'w' : 'b'
  const played = numbered(m.fen, [m.played])

  const onMove = async (mv: Move): Promise<void> => {
    const c = new Chess(m.fen)
    let san: string
    try {
      san = c.move(mv).san
    } catch {
      return
    }
    const t = ++tok.current
    setTried({ fen: c.fen(), from: mv.from, to: mv.to })
    setChecking(true)
    setOutcome(null)
    try {
      const a0 = await analyse(m.fen)
      const a1 = await analyse(c.fen())
      const r = reviewMove(m.fen, san, a0, a1)
      if (t !== tok.current) return
      const ok = r.verdict === 'best' || r.verdict === 'excellent' || r.verdict === 'good'
      const move = numbered(m.fen, [san])
      if (ok) {
        if (tries === 0) {
          record(m)
          setFound((n) => n + 1)
        }
        const times = m.found + (tries === 0 ? 1 : 0)
        setOutcome({
          kind: 'good',
          title: `Found · ${move}`,
          body: `${r.verdict === 'best' ? "The engine's top choice." : `Good too. The engine's choice was ${numbered(m.fen, [r.best!])}.`} ${tries ? 'It counts when found at the first try.' : times >= LEARNED ? `Learned: found ${LEARNED} times.` : `Found ${times} of ${LEARNED} times.`}`,
          done: true,
          ok: true,
          mood: 'approving'
        })
      } else if (tries === 0) {
        // one more try before the answer (decided 2026-12-14)
        setTries(tries + 1)
        setOutcome({
          kind: 'dubious',
          title: `Not ${move}`,
          body: "That doesn't fix it. One more try.",
          done: false,
          ok: false,
          mood: 'skeptical'
        })
        setTimeout(() => t === tok.current && setTried(null), 1200)
      } else {
        setOutcome({
          kind: 'mistake',
          title: `Not this time · ${move}`,
          body: r.text,
          done: true,
          ok: false,
          mood: r.verdict === 'blunder' ? 'stern' : 'unimpressed'
        })
        // The Cat explains the miss: one Gemini request per position and move, kept
        const key = getKey()
        if (key) {
          setWriting(true)
          explainMiss(
            {
              setting: `Fix your mistakes: a position from the player's own game, where they played ${played}, ${m.verdict === 'blunder' ? 'a blunder' : 'a mistake'}.`,
              game: numbered(new Chess().fen(), g.moves.slice(0, m.ply)),
              player: side === 'white' ? 'White' : 'Black',
              fen: m.fen,
              tried: move,
              evalAfter: fmtEval(a1.cp),
              refutation: numbered(c.fen(), a1.pv.slice(0, 6)),
              better: numbered(m.fen, a0.pv.slice(0, 6)),
              evalBetter: fmtEval(a0.cp),
              board: boardFacts(m.fen, san, a1.pv, a0.pv)
            },
            key
          )
            .then((x) => t === tok.current && setSaid(x))
            .catch((e) => t === tok.current && setNote(e instanceof Error ? e.message : String(e)))
            .finally(() => t === tok.current && setWriting(false))
        }
      }
    } catch {
      if (t === tok.current)
        setOutcome({
          kind: 'engine',
          title: 'Engine error',
          body: 'Try the move again.',
          done: false,
          ok: false
        })
    } finally {
      if (t === tok.current) setChecking(false)
    }
  }

  const next = (): void => {
    tok.current++
    setI(i + 1)
    setTries(0)
    setTried(null)
    setOutcome(null)
    setSaid(null)
    setWriting(false)
    setNote('')
  }
  const answer = outcome?.done && !outcome.ok ? new Chess(m.fen).move(m.best) : null

  return (
    <div className="max-w-6xl mx-auto grid gap-6 grid-cols-[minmax(0,1fr)_360px]">
      <div className="flex flex-col items-start">
        <Board
          fen={answer ? m.fen : (tried?.fen ?? m.fen)}
          orientation={side}
          movable={checking || outcome?.done || tried ? null : me}
          lastMove={answer ? null : tried ? tried : before}
          arrows={answer ? [{ from: answer.from, to: answer.to, color: '#81b64c' }] : []}
          onMove={(mv) => void onMove(mv)}
        />
      </div>
      <div className="space-y-4 overflow-auto max-h-[calc(100vh-5rem)]">
        <div>
          <h1 className="font-display text-3xl">Fix your mistakes</h1>
          <p className="text-muted text-sm">
            Position {i + 1} of {round.length} · against {g.opponent}, {day(g.playedAt)}
          </p>
        </div>
        <div className={`card p-4 ${outcome ? '' : 'has-cat'}`} aria-live="polite">
          {!outcome && <Cat mood={checking ? 'thinking' : 'attentive'} />}
          <p className="font-bold flex items-center gap-2">
            <Target size={18} aria-hidden="true" className="text-accent" />
            <span>
              You played <span className="rt-san">{played}</span>,{' '}
              {m.verdict === 'blunder' ? 'a blunder' : 'a mistake'}.
            </span>
          </p>
          <p className="text-muted mt-1">
            Find a better move for {side === 'white' ? 'White' : 'Black'}.
            {m.found > 0 && ` Found ${m.found} of ${LEARNED} times so far.`}
          </p>
        </div>
        {checking && <Comment role="status" kind="engine" title="Checking with the engine…" />}
        {outcome && (
          <Comment
            role="status"
            kind={outcome.kind}
            title={outcome.title}
            body={said?.short ?? outcome.body}
            more={said?.more}
            cat={writing ? 'thinking' : outcome.mood}
            foot={writing ? 'The Cat is thinking…' : note || undefined}
          />
        )}
        {answer && (
          <p className="text-sm text-muted">
            The green arrow shows the engine&apos;s move, {numbered(m.fen, [m.best])}.
          </p>
        )}
        <div className="flex gap-2 flex-wrap">
          {outcome?.done && (
            <button className="btn btn-primary" onClick={next} autoFocus>
              {i + 1 < round.length ? 'Next position' : 'Finish round'}
              <ArrowRight size={20} aria-hidden="true" />
            </button>
          )}
          <button className="btn btn-secondary" onClick={onBack}>
            <ArrowLeft size={18} aria-hidden="true" />
            Back to my games
          </button>
        </div>
      </div>
    </div>
  )
}
