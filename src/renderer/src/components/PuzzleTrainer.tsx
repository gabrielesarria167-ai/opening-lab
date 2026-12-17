import { Chess, type Move as Played } from 'chess.js'
import { ArrowLeft, ArrowRight, ExternalLink, Target } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { analyse } from '../engine'
import { explainMiss, getKey, type Said } from '../lib/gemini'
import { BANDS, finish, nextPuzzle, usePuzzles, solvedToday, type Puzzle } from '../lib/puzzles'
import { boardFacts, fmtEval, numbered } from '../lib/review'
import Board, { type Move } from './Board'
import Cat, { type Mood } from './Cat'
import Comment, { type CommentKind } from './Comment'

type Outcome = {
  kind: CommentKind
  title: string
  body: string
  done: boolean
  ok?: boolean
  mood: Mood
  /** the band change, kept when The Cat's text replaces the body */
  band?: string
}
const play = (c: Chess, uci: string): Played =>
  c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
const turn = (fen: string): 'white' | 'black' => (fen.split(' ')[1] === 'w' ? 'white' : 'black')

/** Puzzles: lichess puzzles one after another; a wrong move gets one more try (as in Fix your
 *  mistakes), then the solution. Only a first-try solve counts toward the band. */
export default function PuzzleTrainer({ onBack }: { onBack: () => void }): React.JSX.Element {
  const s = usePuzzles()
  const [p, setP] = useState(() => nextPuzzle(s))
  const [fen, setFen] = useState(p?.fen ?? '')
  const [last, setLast] = useState(p?.last)
  const [k, setK] = useState(0) // the solver's next move in p.solution
  const [tries, setTries] = useState(0)
  const [tried, setTried] = useState<{ fen: string; from: string; to: string } | null>(null)
  const [replying, setReplying] = useState(false)
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  // The Cat's explanation after the final miss
  const [said, setSaid] = useState<Said | null>(null)
  const [writing, setWriting] = useState(false)
  const [note, setNote] = useState('')
  const tok = useRef(0)
  useEffect(() => () => void tok.current++, []) // no reply after leaving

  const start = (q: Puzzle | undefined): void => {
    tok.current++
    setP(q)
    setFen(q?.fen ?? '')
    setLast(q?.last)
    setK(0)
    setTries(0)
    setTried(null)
    setReplying(false)
    setOutcome(null)
    setSaid(null)
    setWriting(false)
    setNote('')
  }
  const band = BANDS.find((b) => b.band === s?.band)
  const moved = (m: 'up' | 'down' | null): string => {
    if (!m) return ''
    const i = BANDS.findIndex((b) => b.band === s?.band) + (m === 'up' ? 1 : -1)
    return m === 'up'
      ? ` 3 in a row: the next puzzles are harder (${BANDS[i].band}, about ${BANDS[i].about}).`
      : ` 2 missed in a row: the next puzzles are easier (${BANDS[i].band}, about ${BANDS[i].about}).`
  }

  if (!p)
    return (
      <div className="max-w-xl mx-auto card p-6 space-y-4">
        <Comment
          role="status"
          kind={s?.error ? 'dubious' : 'info'}
          title={s?.error ? s.error : 'Fetching puzzles from lichess.org…'}
          body={s?.error ? 'Puzzles need internet the first time. Try again in a minute.' : ''}
        />
        <div className="flex gap-2 flex-wrap">
          <button
            className="btn btn-primary"
            disabled={!nextPuzzle(s)}
            onClick={() => start(nextPuzzle(s))}
          >
            Next puzzle
            <ArrowRight size={20} aria-hidden="true" />
          </button>
          <button className="btn btn-secondary" onClick={onBack}>
            <ArrowLeft size={18} aria-hidden="true" />
            Back to my games
          </button>
        </div>
      </div>
    )

  const side = turn(p.fen)
  const onMove = (mv: Move): void => {
    const want = p.solution[k]
    const c = new Chess(fen)
    let m: Played
    try {
      m = c.move(mv)
    } catch {
      return
    }
    // the board always promotes to a queen: the right squares take the solution's piece
    if (want.length === 5 && m.from + m.to === want.slice(0, 4) && m.promotion !== want[4]) {
      c.undo()
      m = play(c, want)
    }
    const ok = m.from + m.to + (m.promotion ?? '') === want || c.isCheckmate() // any mate solves
    const t = ++tok.current
    const move = numbered(fen, [m.san])
    if (!ok && tries === 0) {
      setTries(1)
      setTried({ fen: c.fen(), from: m.from, to: m.to })
      setOutcome({
        kind: 'dubious',
        title: `Not ${move}`,
        body: "That's not it. One more try.",
        done: false,
        mood: 'skeptical'
      })
      setTimeout(() => t === tok.current && setTried(null), 1200)
      return
    }
    if (!ok) {
      const line: string[] = []
      const r = new Chess(fen)
      for (const u of p.solution.slice(k)) line.push(play(r, u).san)
      setTried(null)
      setOutcome({
        kind: 'mistake',
        title: 'Not this time',
        body: `The solution: ${numbered(fen, line)}.`,
        band: moved(finish(p, false)),
        done: true,
        ok: false,
        mood: r.isCheckmate() ? 'stern' : 'unimpressed' // a missed mate
      })
      // The Cat explains the miss: Stockfish's answer to the move, then one Gemini request, kept
      const key = getKey()
      if (key) {
        setWriting(true)
        const at = fen
        const after = c.fen()
        ;(async () => {
          const a0 = await analyse(at)
          const a1 = await analyse(after)
          return explainMiss(
            {
              setting: `A lichess puzzle rated ${p.rating}.`,
              player: side === 'white' ? 'White' : 'Black',
              fen: at,
              tried: move,
              evalAfter: fmtEval(a1.cp),
              refutation: numbered(after, a1.pv.slice(0, 6)),
              better: numbered(at, line),
              evalBetter: fmtEval(a0.cp),
              board: boardFacts(at, m.san, a1.pv, line)
            },
            key
          )
        })()
          .then((x) => t === tok.current && setSaid(x))
          .catch((e) => t === tok.current && setNote(e instanceof Error ? e.message : String(e)))
          .finally(() => t === tok.current && setWriting(false))
      }
      return
    }
    setTried(null)
    setFen(c.fen())
    setLast([m.from, m.to])
    if (c.isCheckmate() || k + 1 >= p.solution.length) {
      const first = tries === 0
      setOutcome({
        kind: 'good',
        title: first ? `Solved · ${move}` : `Solved at the second try · ${move}`,
        body: `${first ? 'Well found.' : 'Only a first-try solve counts toward the band.'}${moved(finish(p, first))}`,
        done: true,
        ok: true,
        mood: first ? 'impressed' : 'approving'
      })
      return
    }
    setOutcome({
      kind: 'good',
      title: `Best move · ${move}`,
      body: 'Keep going.',
      done: false,
      mood: 'approving'
    })
    setReplying(true)
    setTimeout(() => {
      if (t !== tok.current) return
      const r = play(c, p.solution[k + 1])
      setFen(c.fen())
      setLast([r.from, r.to])
      setK(k + 2)
      setReplying(false)
    }, 500)
  }

  const want = p.solution[k]
  const answer = outcome?.done && !outcome.ok
  return (
    <div className="max-w-6xl mx-auto grid gap-6 grid-cols-[minmax(0,1fr)_360px]">
      <div className="flex flex-col items-start">
        <Board
          fen={tried?.fen ?? fen}
          orientation={side}
          movable={outcome?.done || tried || replying ? null : side === 'white' ? 'w' : 'b'}
          lastMove={tried ?? (last ? { from: last[0], to: last[1] } : null)}
          arrows={
            answer ? [{ from: want.slice(0, 2), to: want.slice(2, 4), color: '#81b64c' }] : []
          }
          onMove={onMove}
        />
      </div>
      <div className="space-y-4 overflow-auto max-h-[calc(100vh-5rem)]">
        <div>
          <h1 className="font-display text-3xl">Puzzles</h1>
          <p className="text-muted text-sm">
            Band: {band?.band}, about {band?.about} · {solvedToday(s)} solved today
            {s && s.inRow > 1 && `, ${s.inRow} in a row`}
          </p>
        </div>
        <div className={`card p-4 ${outcome ? '' : 'has-cat'}`} aria-live="polite">
          {!outcome && <Cat mood="attentive" />}
          <p className="font-bold flex items-center gap-2">
            <Target size={18} aria-hidden="true" className="text-accent" />
            <span>Find the best move for {side === 'white' ? 'White' : 'Black'}.</span>
          </p>
          <p className="text-muted mt-1">
            Puzzle rated {p.rating}.{' '}
            <a
              className="text-accent underline inline-flex items-center gap-1"
              href={`https://lichess.org/training/${p.id}`}
              target="_blank"
              rel="noreferrer"
            >
              Open on lichess.org
              <ExternalLink size={14} aria-hidden="true" />
            </a>
          </p>
        </div>
        {outcome && (
          <Comment
            role="status"
            kind={outcome.kind}
            title={outcome.title}
            body={(said?.short ?? outcome.body) + (outcome.band ?? '')}
            more={said?.more}
            cat={writing ? 'thinking' : outcome.mood}
            foot={writing ? 'The Cat is thinking…' : note || undefined}
          />
        )}
        <div className="flex gap-2 flex-wrap">
          {outcome?.done && (
            <button className="btn btn-primary" onClick={() => start(nextPuzzle(s))} autoFocus>
              Next puzzle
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
