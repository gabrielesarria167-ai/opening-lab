import { useEffect, useState } from 'react'
import { getOpening } from '../data'
import type { Line } from '../data/types'
import { alternativesAt, fenAfter, isSideMove, lineMoves, noteAt, squaresOf } from '../drill/drill'
import { parseArrows } from '../lib/tree'
import type { Go, Route } from '../lib/route'
import Board from '../components/Board'
import { Dumbbell, Swords } from 'lucide-react'
import MoveList from '../components/MoveList'
import Comment from '../components/Comment'
import Plans from '../components/Plans'
import Refs from '../components/Refs'

export default function Learn({
  route,
  go
}: {
  route: Extract<Route, { name: 'learn' }>
  go: Go
}): React.JSX.Element {
  const o = getOpening(route.id)
  const [lineId, setLineId] = useState(route.lineId)
  const line = o?.lines.find((l) => l.id === lineId)
  const moves = line ? lineMoves(line) : []
  const [ply, setPly] = useState(route.ply ?? 0)
  const max = moves.length

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'ArrowRight') setPly((p) => Math.min(max, p + 1))
      else if (e.key === 'ArrowLeft') setPly((p) => Math.max(0, p - 1))
      else if (e.key === 'Home') setPly(0)
      else if (e.key === 'End') setPly(max)
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [max])

  if (!o || !line) return <p>Line not found.</p>
  const note = ply > 0 ? noteAt(o, moves, ply - 1) : undefined
  const last = ply > 0 ? squaresOf(moves, ply - 1, moves[ply - 1]) : null
  const arrows = parseArrows(note?.arrows)
  const switchTo = (l: Line, at: number): void => {
    setLineId(l.id)
    setPly(at)
  }
  const next = alternativesAt(o, line, ply)
  const instead = ply > 0 ? alternativesAt(o, line, ply - 1) : []

  return (
    <div className="max-w-6xl mx-auto">
      <button
        className="btn btn-ghost mb-2"
        onClick={() => go({ name: 'opening', id: o.id, side: route.side })}
      >
        ← {o.name}
      </button>
      <div className="grid gap-6 grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex flex-col items-start gap-3">
          <Board
            fen={fenAfter(moves, ply)}
            orientation={route.side}
            lastMove={last}
            arrows={arrows}
          />
          <div className="flex gap-2 items-center">
            <button
              className="btn btn-secondary"
              onClick={() => setPly(0)}
              disabled={ply === 0}
              aria-label="Start"
            >
              ⏮
            </button>
            <button
              className="btn btn-secondary"
              onClick={() => setPly(ply - 1)}
              disabled={ply === 0}
              aria-label="Previous move"
            >
              ←
            </button>
            <button
              className="btn btn-primary"
              onClick={() => setPly(ply + 1)}
              disabled={ply === max}
              aria-label="Next move"
            >
              →
            </button>
            <button
              className="btn btn-secondary"
              onClick={() => setPly(max)}
              disabled={ply === max}
              aria-label="End"
            >
              ⏭
            </button>
            <span className="text-muted text-sm">
              <span className="kbd">←</span> <span className="kbd">→</span>
            </span>
          </div>
        </div>
        <div className="space-y-4 overflow-auto max-h-[calc(100vh-5rem)]">
          <div>
            <h1 className="font-display text-2xl">{line.name}</h1>
            <span className={`badge-${line.kind}`}>{line.kind}</span>
          </div>
          <div aria-live="polite">
            {ply === 0 ? (
              <Comment
                kind="info"
                title="Think first"
                body="Press → to step through the line. Ask yourself why before each move."
              />
            ) : (
              <Comment
                kind={isSideMove(ply - 1, route.side) ? 'book' : 'opponent'}
                title={`${ply % 2 ? 'White' : 'Black'} played ${Math.ceil(ply / 2)}${ply % 2 ? '.' : '...'}${moves[ply - 1]}`}
                body={note?.why ?? 'No note for this move.'}
              />
            )}
          </div>
          {(next.length > 0 || instead.length > 0) && (
            <div className="panel p-3 text-sm space-y-2">
              <h3 className="font-display text-base">Other book moves</h3>
              {instead.length > 0 && (
                <Alts
                  label={`Instead of ${moves[ply - 1]}`}
                  items={instead}
                  onPick={(l) => switchTo(l, ply)}
                />
              )}
              {next.length > 0 && (
                <Alts label="Here" items={next} onPick={(l) => switchTo(l, ply)} />
              )}
            </div>
          )}
          <MoveList moves={moves} current={ply} onSelect={setPly} />
          <Plans line={line} side={route.side} />
          <Refs refs={line.refs} />
          <div className="flex gap-2 flex-wrap">
            <button
              className="btn btn-secondary"
              onClick={() =>
                go({
                  name: 'drill',
                  id: o.id,
                  scope: { kind: 'line', lineId: line.id },
                  side: route.side
                })
              }
            >
              <Dumbbell size={18} aria-hidden="true" />
              Drill this line
            </button>
            <button
              className="btn btn-ghost"
              onClick={() => go({ name: 'play', id: o.id, lineId: line.id, side: route.side })}
            >
              <Swords size={18} aria-hidden="true" />
              Play from here
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

function Alts({
  label,
  items,
  onPick
}: {
  label: string
  items: { san: string; line: Line }[]
  onPick: (l: Line) => void
}): React.JSX.Element {
  return (
    <div>
      <div className="text-muted">{label}</div>
      <ul className="space-y-1">
        {items.map((a) => (
          <li key={a.san}>
            <button className="text-accent underline text-left" onClick={() => onPick(a.line)}>
              <b>{a.san}</b> — {a.line.name}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
