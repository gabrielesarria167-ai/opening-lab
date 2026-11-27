import { Eye, Target } from 'lucide-react'
import type { Line, Side } from '../data/types'
import Comment from './Comment'

export default function Plans({
  line,
  side
}: {
  line: Line
  side: Side
}): React.JSX.Element | null {
  if (!line.plans) return null
  const other: Side = side === 'white' ? 'black' : 'white'
  const cap = (s: Side): string => s[0].toUpperCase() + s.slice(1)
  return (
    <div className="space-y-2">
      <Comment
        kind="plan"
        icon={Target}
        title={`Your plan · ${cap(side)}`}
        body={line.plans[side]}
      />
      <Comment
        kind="opponent"
        icon={Eye}
        title={`Their plan · ${cap(other)}`}
        body={line.plans[other]}
      />
    </div>
  )
}
