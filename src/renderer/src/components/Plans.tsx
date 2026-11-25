import type { Line, Side } from '../data/types'

export default function Plans({
  line,
  side
}: {
  line: Line
  side: Side
}): React.JSX.Element | null {
  if (!line.plans) return null
  const other: Side = side === 'white' ? 'black' : 'white'
  return (
    <div className="panel p-3 text-sm space-y-2">
      <h3 className="font-display text-base">Plans</h3>
      <p>
        <b className="capitalize">{side}:</b> {line.plans[side]}
      </p>
      <p className="text-muted">
        <b className="capitalize">{other}:</b> {line.plans[other]}
      </p>
    </div>
  )
}
