import {
  BookOpen,
  Check,
  ChevronRight,
  CircleAlert,
  CircleHelp,
  Cpu,
  Info,
  Lightbulb,
  Swords,
  Target,
  type LucideIcon
} from 'lucide-react'
import { useState } from 'react'
import Cat, { type Mood } from './Cat'
import RichText from './RichText'

export type CommentKind =
  'book' | 'good' | 'dubious' | 'mistake' | 'engine' | 'hint' | 'opponent' | 'plan' | 'info'
const ICONS: Record<CommentKind, LucideIcon> = {
  book: BookOpen,
  good: Check,
  dubious: CircleHelp,
  mistake: CircleAlert,
  engine: Cpu,
  hint: Lightbulb,
  opponent: Swords,
  plan: Target,
  info: Info
}

/** First sentence is the lead; later sentences become bullets. Needs a capital after the stop, so "1. e4" stays whole. */
const splitSentences = (s: string): string[] =>
  s
    .trim()
    .split(/(?<=[.!?])\s+(?=[A-Z"'(*_])/)
    .filter(Boolean)

type Props = {
  kind: CommentKind
  title: string
  body?: string
  bullets?: string[]
  icon?: LucideIcon
  role?: 'status'
  className?: string
  /** The Cat peeks over the card's top edge with this face; its body is one paragraph */
  cat?: Mood
  /** The Cat's longer explanation, behind "Tell me more" */
  more?: string
  /** a muted line under the body, e.g. "The Cat is thinking…" */
  foot?: string
}

export default function Comment({
  kind,
  title,
  body = '',
  bullets = [],
  icon,
  role,
  className = '',
  cat,
  more,
  foot
}: Props): React.JSX.Element {
  const Icon = icon ?? ICONS[kind]
  const [lead, ...rest] = cat ? [body.trim()] : splitSentences(body)
  const items = [...rest, ...bullets]
  const [openFor, setOpenFor] = useState<string | null>(null)
  const open = !!more && openFor === more // a new explanation starts closed
  return (
    <div className={`comment comment-${kind} ${cat ? 'has-cat' : ''} ${className}`} role={role}>
      {cat && <Cat mood={cat} />}
      <span className="comment-icon" aria-hidden="true">
        <Icon size={16} strokeWidth={2.5} />
      </span>
      <div className="min-w-0">
        <div className="comment-title font-display">
          <RichText text={title} />
        </div>
        {lead && (
          <p className="comment-lead">
            <RichText text={lead} />{' '}
          </p>
        )}
        {items.length > 0 && (
          <ul className="comment-list">
            {items.map((s, i) => (
              <li key={i}>
                <ChevronRight size={14} aria-hidden="true" className="shrink-0 mt-1 text-muted" />
                <span>
                  <RichText text={s} />{' '}
                </span>
              </li>
            ))}
          </ul>
        )}
        {open && (
          <p className="comment-lead">
            <RichText text={more} />{' '}
          </p>
        )}
        {more && (
          <button
            className="comment-more"
            aria-expanded={open}
            onClick={() => setOpenFor(open ? null : more)}
          >
            {open ? 'Show less' : 'Tell me more'}
          </button>
        )}
        {foot && <p className="comment-foot">{foot}</p>}
      </div>
    </div>
  )
}
