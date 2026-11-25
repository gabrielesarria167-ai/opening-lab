import type { Ref } from '../data/types'

export default function Refs({ refs }: { refs: Ref[] }): React.JSX.Element | null {
  if (!refs.length) return null
  return (
    <ul className="text-sm list-disc pl-5">
      {refs.map((r) => (
        <li key={r.url}>
          <a className="text-accent underline" href={r.url} target="_blank" rel="noreferrer">
            {r.title}
          </a>
        </li>
      ))}
    </ul>
  )
}
