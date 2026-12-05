export default function MoveList({
  moves,
  current,
  onSelect,
  marks = {}
}: {
  moves: string[]
  current: number
  onSelect?: (ply: number) => void
  /** shown after the move at this index, e.g. a "??" for a blunder */
  marks?: Record<number, React.ReactNode>
}): React.JSX.Element {
  return (
    <div className="move-list flex flex-wrap gap-x-1 gap-y-1 text-sm">
      {moves.map((m, i) => (
        <span key={i} className="inline-flex items-center gap-1">
          {i % 2 === 0 && <span className="text-muted ml-1">{i / 2 + 1}.</span>}
          <button
            className={`move rounded px-1.5 py-0.5 focus-visible:outline-2 focus-visible:outline-accent ${i + 1 === current ? 'active' : ''}`}
            disabled={!onSelect}
            onClick={() => onSelect?.(i + 1)}
          >
            {m}
            {marks[i]}
          </button>
        </span>
      ))}
    </div>
  )
}
