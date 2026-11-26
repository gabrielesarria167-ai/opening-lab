import { getOpening } from '../data'
import type { Line, Side } from '../data/types'
import { isMastered, progressKey, loadProgress } from '../drill/drill'
import { buildTree, groupLines, moveLabel, parseArrows, type TreeNode } from '../lib/tree'
import type { Go, Scope } from '../lib/route'
import Refs from '../components/Refs'
import Board from '../components/Board'
import RichText from '../components/RichText'
import { BookOpen, Dumbbell, Lightbulb, Swords, Target } from 'lucide-react'
import Plans from '../components/Plans'
import { useState } from 'react'

export default function OpeningPage({
  id,
  side: s0,
  go
}: {
  id: string
  side?: Side
  go: Go
}): React.JSX.Element {
  const o = getOpening(id)
  const [side, setSide] = useState<Side>(s0 ?? o?.side ?? 'white')
  if (!o) return <p>Opening not found.</p>
  const progress = loadProgress()
  const drill = (scope: Scope): void => go({ name: 'drill', id, scope, side })

  const lineRow = (l: Line): React.JSX.Element => (
    <details key={l.id} className="my-1 panel">
      <summary className="cursor-pointer p-2 flex flex-wrap items-center gap-2 focus-visible:outline-2 focus-visible:outline-accent">
        <span className={`badge-${l.kind}`}>{l.kind}</span>
        <span className="font-bold">{l.name}</span>
        {isMastered(progress, progressKey(id, l.id)) && (
          <span className="text-good text-xs">mastered</span>
        )}
      </summary>
      <div className="p-3 space-y-3">
        <div className="flex gap-2 flex-wrap">
          <button
            className="btn btn-secondary"
            onClick={() => go({ name: 'learn', id, lineId: l.id, side })}
          >
            <BookOpen size={18} aria-hidden="true" />
            Learn
          </button>
          <button
            className="btn btn-secondary"
            onClick={() => drill({ kind: 'line', lineId: l.id })}
          >
            <Dumbbell size={18} aria-hidden="true" />
            Drill this line
          </button>
          <button
            className="btn btn-ghost"
            onClick={() => go({ name: 'play', id, lineId: l.id, side })}
          >
            <Swords size={18} aria-hidden="true" />
            Play from here
          </button>
        </div>
        <Plans line={l} side={side} />
        <Refs refs={l.refs} />
      </div>
    </details>
  )

  const branch = (n: TreeNode): React.JSX.Element => {
    // follow single-child chains inline
    const run: TreeNode[] = [n]
    let cur = n
    while (cur.children.length === 1 && !cur.ends.length) run.push((cur = cur.children[0]))
    return (
      <li key={n.san}>
        <div className="move-list text-sm leading-7">
          {run.map((r) => (
            <span key={r.ply} className="mr-1.5">
              {moveLabel(r.ply, r.san)}
            </span>
          ))}
        </div>
        {cur.ends.map(lineRow)}
        {cur.children.length > 0 && (
          <ul className="ml-4 pl-3 border-l border-panel-2 space-y-1">
            {cur.children.map(branch)}
          </ul>
        )}
      </li>
    )
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <header>
        <button className="btn btn-ghost mb-2" onClick={() => go({ name: 'home' })}>
          ← Openings
        </button>
      </header>
      <section className="card p-4 flex flex-wrap gap-6 items-start">
        <div className="flex-1 min-w-[260px] space-y-3">
          <h1 className="font-display text-4xl">{o.name}</h1>
          <div className="flex items-center gap-2 text-sm text-muted">
            <span>{o.eco}</span>
            <span className="badge-main capitalize">{o.side}</span>
          </div>
          <p className="text-base">{o.summary}</p>
          {o.ideas.length > 0 && (
            <ul className="flex flex-wrap gap-2">
              {o.ideas.slice(0, 3).map((i) => (
                <li key={i} className="panel px-3 py-1.5 text-sm flex items-center gap-2">
                  <Lightbulb size={16} aria-hidden="true" className="text-dubious shrink-0" />
                  <span>
                    <RichText text={i} />
                  </span>
                </li>
              ))}
            </ul>
          )}
          <Refs refs={o.refs} />
        </div>
        {o.example && (
          <figure className="shrink-0" style={{ width: 280 }}>
            <figcaption className="text-xs text-muted uppercase tracking-wide mb-1 font-display">
              Typical middlegame
            </figcaption>
            <Board
              fen={o.example.fen}
              orientation={o.side}
              size={280}
              arrows={parseArrows(o.example.arrows)}
            />
            <p className="text-sm text-muted mt-2">
              <RichText text={o.example.caption} />
            </p>
          </figure>
        )}
      </section>
      <section className="flex flex-wrap items-center gap-3">
        <div role="group" aria-label="Learn as" className="flex gap-1">
          {(['white', 'black'] as Side[]).map((s) => (
            <button
              key={s}
              aria-pressed={side === s}
              className={`btn ${side === s ? 'btn-secondary' : 'btn-ghost'}`}
              onClick={() => setSide(s)}
            >
              {side === s ? '✓ ' : ''}Learn as <span className="capitalize">{s}</span>
            </button>
          ))}
        </div>
        <button
          className="btn btn-primary"
          disabled={!o.lines.length}
          onClick={() => drill({ kind: 'opening' })}
        >
          <Target size={20} aria-hidden="true" />
          Drill whole opening
        </button>
        <button className="btn btn-ghost" onClick={() => go({ name: 'play', id, side })}>
          <Swords size={18} aria-hidden="true" />
          Play vs engine
        </button>
      </section>
      <section className="space-y-3">
        <h2 className="font-display text-xl">Lines ({o.lines.length})</h2>
        {groupLines(o.lines).map(([g, ls], i) => (
          <details key={g} className="card" open={i === 0}>
            <summary className="cursor-pointer p-3 flex items-center justify-between gap-2 focus-visible:outline-2 focus-visible:outline-accent">
              <span className="font-display text-lg">
                {g} <span className="text-muted text-sm">{ls.length}</span>
              </span>
            </summary>
            <div className="p-3 pt-0">
              <button
                className="btn btn-secondary mb-2"
                onClick={() => drill({ kind: 'group', group: g })}
              >
                <Dumbbell size={18} aria-hidden="true" />
                Drill this group
              </button>
              <ul className="space-y-1">{buildTree(ls).children.map(branch)}</ul>
            </div>
          </details>
        ))}
      </section>
    </div>
  )
}
