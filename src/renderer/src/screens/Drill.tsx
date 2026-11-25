import { Chess } from 'chess.js'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { getOpening } from '../data'
import type { Line } from '../data/types'
import {
  BLUNDER_PAWNS,
  classify,
  fenAfter,
  isSideMove,
  lineMoves,
  loadProgress,
  nextHint,
  noteAt,
  pawnsLost,
  pickLine,
  progressKey,
  saveProgress,
  squaresOf,
  updateProgress,
  type HintLevel,
  type Progress
} from '../drill/drill'
import { evalCp, stopEngines } from '../engine'
import { parseArrows } from '../lib/tree'
import type { Go, Route } from '../lib/route'
import Board, { type Move } from '../components/Board'
import MoveList from '../components/MoveList'
import Plans from '../components/Plans'

type Feedback = { tone: 'good' | 'dubious' | 'mistake' | 'info'; text: string }
const toneClass = {
  good: 'feedback-good',
  dubious: 'feedback-dubious',
  mistake: 'feedback-mistake',
  info: 'panel'
}
// Feedback starts with a word so the verdict never depends on color alone (DESIGN.md, Live text).
const verdictWord = { good: 'Good move', dubious: 'Dubious', mistake: 'Mistake' }
const OPPONENT_DELAY = 650

export default function Drill({
  route,
  go
}: {
  route: Extract<Route, { name: 'drill' }>
  go: Go
}): React.JSX.Element {
  const o = getOpening(route.id)
  const side = route.side
  const pool = useMemo<Line[]>(() => {
    if (!o) return []
    const s = route.scope
    return s.kind === 'line'
      ? o.lines.filter((l) => l.id === s.lineId)
      : s.kind === 'group'
        ? o.lines.filter((l) => l.group === s.group)
        : o.lines
  }, [o, route.scope])

  const [progress, setProgress] = useState<Progress>(loadProgress) // state, so the x/3 count re-renders after saving
  const [line, setLine] = useState<Line | undefined>(() =>
    o && pool.length ? pickLine(o, pool, progress, Math.random) : undefined
  )
  const [ply, setPly] = useState(0)
  const [hint, setHint] = useState<HintLevel>(0)
  const [hinted, setHinted] = useState(false)
  const [mistakes, setMistakes] = useState<{ ply: number; san: string }[]>([])
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [attempt, setAttempt] = useState<{ fen: string; from: string; to: string } | null>(null)
  const [thinking, setThinking] = useState(false)
  const [runId, setRunId] = useState(0)
  const tok = useRef(0) // bumped on every reset/move so late async results are ignored
  const saved = useRef(-1)

  const moves = useMemo(() => (line ? lineMoves(line) : []), [line])
  const done = !!line && ply >= moves.length
  const myTurn = !done && isSideMove(ply, side)
  const note = o && line && ply < moves.length ? noteAt(o, moves, ply) : undefined
  const lastNote = o && ply > 0 ? noteAt(o, moves, ply - 1) : undefined
  const clean = !hinted && mistakes.length === 0

  const start = useCallback((l: Line) => {
    tok.current++
    setLine(l)
    setPly(0)
    setHint(0)
    setHinted(false)
    setMistakes([])
    setFeedback(null)
    setAttempt(null)
    setThinking(false)
    setRunId((r) => r + 1)
  }, [])

  useEffect(() => () => stopEngines(), [])

  // opponent's book reply
  useEffect(() => {
    if (!line || done || myTurn) return
    const t = setTimeout(() => {
      setPly((p) => p + 1)
      setHint(0)
    }, OPPONENT_DELAY)
    return () => clearTimeout(t)
  }, [line, done, myTurn, ply])

  // record the finished run once
  useEffect(() => {
    if (!o || !line || !done || saved.current === runId) return
    saved.current = runId
    const p = updateProgress(progress, progressKey(o.id, line.id), clean)
    saveProgress(p)
    setProgress(p)
  }, [o, line, done, runId, clean, progress])

  if (!o || !line) return <p>Nothing to drill here.</p>

  const retryLater = (ms: number): void => {
    const t = tok.current
    setTimeout(() => tok.current === t && setAttempt(null), ms)
  }

  const onMove = async (m: Move): Promise<void> => {
    const fenNow = fenAfter(moves, ply)
    const c = new Chess(fenNow)
    let san: string
    try {
      san = c.move(m).san
    } catch {
      return
    }
    const cls = classify(o, line, ply, san, pool)
    if (cls.kind === 'book') {
      // Keep the why of the learner's own move on screen after the opponent replies.
      setFeedback({ tone: 'good', text: `Book move: ${san}. ${note?.why ?? ''}`.trim() })
      setHint(0)
      setPly(ply + 1)
      return
    }
    const t = ++tok.current
    setAttempt({ fen: c.fen(), from: m.from, to: m.to })
    if (cls.kind === 'alt') {
      const good = cls.alt.verdict === 'good'
      if (!good) setMistakes((x) => [...x, { ply, san }])
      setFeedback({
        tone: cls.alt.verdict,
        text: `${verdictWord[cls.alt.verdict]}: ${san}. ${cls.alt.why}${good ? ' Playable — but this drill is about the book move.' : ''}`
      })
      retryLater(1600)
    } else if (cls.kind === 'other-line') {
      setFeedback({
        tone: 'info',
        text: `That's also book (${cls.line.name}) — but this drill follows another line. Try again.`
      })
      retryLater(1600)
    } else {
      setMistakes((x) => [...x, { ply, san }])
      setThinking(true)
      setFeedback(null)
      let fb: Feedback
      try {
        const [book, user] = await Promise.all([evalCp(fenAfter(moves, ply + 1)), evalCp(c.fen())])
        const lost = pawnsLost(book, user, side)
        fb =
          lost >= BLUNDER_PAWNS
            ? {
                tone: 'mistake',
                text: `Mistake: ${san} is not the book move. This loses about ${lost.toFixed(1)} pawns compared with the book move.`
              }
            : {
                tone: 'dubious',
                text: `Not book: the engine thinks ${san} is OK, but it's not this line's move.`
              }
      } catch {
        fb = {
          tone: 'dubious',
          text: `Not book: ${san} is not the book move for this line. Think about what the position needs.`
        }
      }
      if (tok.current !== t) return
      setThinking(false)
      setFeedback(fb)
      setAttempt(null)
    }
  }

  const book = myTurn ? squaresOf(moves, ply, moves[ply]) : null
  const lastSq = attempt ?? (ply > 0 ? squaresOf(moves, ply - 1, moves[ply - 1]) : null)
  const locked = !myTurn || !!attempt || thinking
  const next = (): void => start(pickLine(o, pool, progress, Math.random, line.id))

  return (
    <div className="max-w-6xl mx-auto">
      <button
        className="btn btn-ghost mb-2"
        onClick={() => go({ name: 'opening', id: o.id, side })}
      >
        ← {o.name}
      </button>
      <div className="grid gap-6 grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex flex-col items-start">
          <Board
            fen={attempt?.fen ?? fenAfter(moves, ply)}
            orientation={side}
            movable={locked ? null : side === 'white' ? 'w' : 'b'}
            lastMove={lastSq}
            marks={book && hint >= 2 ? { [book.from]: 'var(--sq-hint)' } : {}}
            arrows={
              book && hint >= 3
                ? [{ ...book, color: '#81b64c' }]
                : done
                  ? parseArrows(lastNote?.arrows)
                  : []
            }
            onMove={(m) => void onMove(m)}
          />
        </div>
        <div className="space-y-4 overflow-auto max-h-[calc(100vh-5rem)]">
          <div>
            <h1 className="font-display text-3xl">
              {route.scope.kind === 'opening' ? o.name : line.group}
            </h1>
            <p className="text-muted text-sm">
              {/* line names often spell out the moves, so reveal them only once the line is done */}
              {done && <>Line: {line.name} · </>}
              You play <span className="capitalize">{side}</span>.
            </p>
          </div>

          {!done && (
            <div className="card p-4 min-h-24" aria-live="polite">
              {myTurn ? (
                <>
                  <p className="font-bold">Your move. What does the position ask for?</p>
                  {hint >= 1 && note?.hint && <p className="mt-2 text-muted">Idea: {note.hint}</p>}
                  {hint >= 2 && <p className="mt-2 text-muted">The highlighted piece moves.</p>}
                  {hint >= 3 && (
                    <p className="mt-2">
                      Book move: <b>{moves[ply]}</b>
                    </p>
                  )}
                  <button
                    className="btn btn-secondary mt-3"
                    disabled={locked || hint >= 3}
                    onClick={() => {
                      setHint(nextHint(hint, note))
                      setHinted(true)
                    }}
                  >
                    Hint {hint === 0 ? '' : `(${hint}/3)`}
                  </button>
                </>
              ) : (
                <p className="text-muted">Opponent is thinking…</p>
              )}
            </div>
          )}

          {thinking && (
            <div className="panel p-3 text-muted" role="status">
              Checking your move with the engine…
            </div>
          )}
          {feedback && (
            <div className={`${toneClass[feedback.tone]} p-3`} role="status">
              {feedback.text}
            </div>
          )}

          {lastNote && ply > 0 && !attempt && !isSideMove(ply - 1, side) && (
            <div className="panel p-3">
              <h2 className="font-display text-base mb-1">Why {moves[ply - 1]}?</h2>
              <p>{lastNote.why}</p>
            </div>
          )}

          {done && (
            <div className="card p-4 space-y-3">
              <h2 className={`font-display text-xl ${clean ? 'text-good' : 'text-dubious'}`}>
                {clean ? 'Clean run!' : 'Line complete'}
              </h2>
              <p className="text-sm text-muted">
                {clean
                  ? 'No hints, no mistakes.'
                  : 'Not clean this time. A clean run needs no hints and no mistakes.'}{' '}
                Mastered after 3 clean runs (
                {Math.min(3, progress[progressKey(o.id, line.id)]?.clean ?? 0)}/3).
              </p>
              {mistakes.length > 0 && (
                <ul className="text-sm list-disc pl-5">
                  {mistakes.map((m, i) => (
                    <li key={i}>
                      Move {Math.floor(m.ply / 2) + 1}: you played {m.san}, book is {moves[m.ply]}
                    </li>
                  ))}
                </ul>
              )}
              <Plans line={line} side={side} />
              <div className="flex gap-2 flex-wrap">
                {route.scope.kind !== 'line' && (
                  <button className="btn btn-primary" onClick={next}>
                    Next line
                  </button>
                )}
                <button
                  className={`btn ${route.scope.kind === 'line' ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => start(line)}
                >
                  Retry
                </button>
                <button
                  className="btn btn-ghost"
                  onClick={() => go({ name: 'play', id: o.id, lineId: line.id, side })}
                >
                  Play from here
                </button>
              </div>
            </div>
          )}

          {ply > 0 && <MoveList moves={moves.slice(0, ply)} current={ply} />}
        </div>
      </div>
    </div>
  )
}
