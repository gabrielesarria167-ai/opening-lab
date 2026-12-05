import { useEffect } from 'react'

/** ⏮ ← → ⏭ buttons plus the arrow / Home / End keys, for stepping through moves 0..max. */
export default function PlyNav({
  ply,
  max,
  setPly
}: {
  ply: number
  max: number
  setPly: (p: number | ((p: number) => number)) => void
}): React.JSX.Element {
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
  }, [max, setPly])

  return (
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
  )
}
