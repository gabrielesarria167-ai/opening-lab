import { openings } from '../data'
import { loadProgress, masteredCount } from '../drill/drill'
import type { Go } from '../lib/route'
import type { Side } from '../data/types'

export default function Home({ filter, go }: { filter?: Side; go: Go }): React.JSX.Element {
  const progress = loadProgress()
  const list = openings.filter((o) => !filter || o.side === filter)
  return (
    <div className="max-w-5xl mx-auto">
      <h1 className="font-display text-3xl mb-1">
        {filter ? `${filter === 'white' ? 'White' : 'Black'} openings` : 'Openings'}
      </h1>
      <p className="text-muted mb-6">Learn the ideas, then prove you can find the moves.</p>
      {list.length === 0 && <p className="text-muted">No openings yet.</p>}
      <div className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-4">
        {list.map((o) => {
          const m = masteredCount(o, progress)
          const pct = o.lines.length ? Math.round((m / o.lines.length) * 100) : 0
          return (
            <button
              key={o.id}
              className="card p-4 text-left focus-visible:outline-2 focus-visible:outline-accent"
              onClick={() => go({ name: 'opening', id: o.id })}
            >
              <div className="font-display text-xl">{o.name}</div>
              <div className="text-muted text-sm mt-1">
                {o.eco} · as <span className="capitalize">{o.side}</span> · {o.lines.length}{' '}
                {o.lines.length === 1 ? 'line' : 'lines'}
              </div>
              {o.summary && <p className="text-sm text-muted mt-2 line-clamp-2">{o.summary}</p>}
              <div
                className="mt-3 h-2 rounded bg-panel-2 overflow-hidden"
                role="progressbar"
                aria-valuenow={pct}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Mastery"
              >
                <div className="h-full bg-accent" style={{ width: `${pct}%` }} />
              </div>
              <div className="text-xs text-muted mt-1">
                {pct}% mastered ({m}/{o.lines.length})
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}
