import { Fragment } from 'react'

export type Token = { type: 'text' | 'bold' | 'under' | 'san' | 'sq'; text: string }

const MARKUP = /\*\*(.+?)\*\*|__(.+?)__/g
const CORE = 'O-O-O|O-O|[KQRBN][a-h]?[1-8]?x?[a-h][1-8]|[a-h]x[a-h][1-8](?:=[QRBN])?|[a-h][1-8]=[QRBN]|[a-h][1-8]'
// optional move number / ellipsis, then a move, then optional check mark
const CHESS = new RegExp(`(?<!\\w)((?:\\d+\\.{1,3}\\s?|\\.\\.\\.)?)(${CORE})([+#]?)(?!\\w)`, 'g')

function chess(text: string, out: Token[]): void {
  let last = 0
  for (const m of text.matchAll(CHESS)) {
    const [all, prefix, core, mark] = m
    const start = m.index
    if (start > last) out.push({ type: 'text', text: text.slice(last, start) })
    // a bare a1-h8 square is just a square; a number/ellipsis prefix or a check mark makes it a move
    const bare = /^[a-h][1-8]$/.test(core) && !prefix && !mark
    out.push({ type: bare ? 'sq' : 'san', text: all })
    last = start + all.length
  }
  if (last < text.length) out.push({ type: 'text', text: text.slice(last) })
}

/** Split text into tokens: **bold**, __underline__ (no auto-emphasis inside), moves as chips, bare squares bold. */
export function tokenize(text: string): Token[] {
  const out: Token[] = []
  let last = 0
  for (const m of text.matchAll(MARKUP)) {
    if (m.index > last) chess(text.slice(last, m.index), out)
    out.push(m[1] !== undefined ? { type: 'bold', text: m[1] } : { type: 'under', text: m[2] })
    last = m.index + m[0].length
  }
  if (last < text.length) chess(text.slice(last), out)
  return out
}

export default function RichText({ text }: { text: string }): React.JSX.Element {
  return (
    <>
      {tokenize(text).map((t, i) => {
        switch (t.type) {
          case 'bold':
          case 'sq':
            return <b key={i} className="font-extrabold">{t.text}</b>
          case 'under':
            return <span key={i} className="rt-under">{t.text}</span>
          case 'san':
            return <span key={i} className="rt-san">{t.text}</span>
          default:
            return <Fragment key={i}>{t.text}</Fragment>
        }
      })}
    </>
  )
}
