import { GraduationCap } from 'lucide-react'
import { useMemo } from 'react'
import { getOpening } from '../data'
import { recognize } from '../lib/book'
import type { Go } from '../lib/route'
import Comment from './Comment'

/** The opening the moves have reached and what it can still become; nothing before the first move.
 *  Openings we have a lesson for link to it. */
export default function OpeningCard({
  moves,
  go
}: {
  moves: string[]
  go: Go
}): React.JSX.Element | null {
  const r = useMemo(() => (moves.length ? recognize(moves) : undefined), [moves])
  if (!r) return null
  return (
    <div className="card p-4 space-y-2">
      <Comment
        kind={r.inBook ? 'book' : 'info'}
        title={r.opening ? `${r.opening.eco} · ${r.opening.name}` : 'Unnamed opening'}
        body={
          r.possible.length
            ? 'Can still become:'
            : r.inBook
              ? 'No more book moves.'
              : 'Out of book.'
        }
      />
      {r.possible.length > 0 && (
        <ul
          className="flex flex-wrap gap-1.5 text-sm max-h-40 overflow-auto"
          aria-label="Possible openings"
        >
          {r.possible.map((p) => {
            const o = p.lesson && getOpening(p.lesson.openingId)
            const line = o?.lines.find((l) => l.id === p.lesson!.lineId)
            return o && line ? (
              <li key={p.name}>
                <button
                  className="rounded bg-panel-2 px-2 py-0.5 text-accent inline-flex items-center gap-1 hover:underline focus-visible:outline-2 focus-visible:outline-accent"
                  title={`Learn: ${o.name}, ${line.name}`}
                  onClick={() =>
                    go({
                      name: 'learn',
                      id: o.id,
                      lineId: line.id,
                      side: o.side,
                      ply: p.lesson!.ply
                    })
                  }
                >
                  <GraduationCap size={14} aria-hidden="true" />
                  {p.name}
                </button>
              </li>
            ) : (
              <li
                key={p.name}
                className="rounded bg-panel-2 px-2 py-0.5"
                title={`${p.count} book lines`}
              >
                {p.name}
              </li>
            )
          })}
        </ul>
      )}
      {r.possible.some((p) => p.lesson) && (
        <p className="text-xs text-muted">
          Click an opening with <GraduationCap size={12} className="inline" aria-hidden="true" /> to
          learn it.
        </p>
      )}
    </div>
  )
}
