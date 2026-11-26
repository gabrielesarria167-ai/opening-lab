export type Side = 'white' | 'black'
export type Ref = { title: string; url: string }
export type Alt = { san: string; verdict: 'good' | 'dubious' | 'mistake'; why: string }
// Text fields (why, hint, caption, plans) may use light markup:
// **key idea** renders bold, __key square or target__ renders underlined. Moves/squares are emphasized automatically.
// hint = the idea behind the move, never the move itself
export type Note = { why: string; hint?: string; alts?: Alt[]; arrows?: string[] }
export type Line = {
  id: string
  name: string
  group: string
  kind: 'main' | 'sideline' | 'trap'
  eco: string
  moves: string // SAN, space separated, no move numbers: "e4 c6 d4 d5 e5 Bf5"
  plans?: { white: string; black: string }
  refs: Ref[]
}
export type Opening = {
  id: string
  name: string
  eco: string
  side: Side
  fullCoverage?: boolean
  summary: string // <= 160 chars: what the opening is known for
  ideas: string[] // <= 3 short bullets, <= 70 chars each
  example: Example // a typical middlegame position, shown as a small board
  refs: Ref[]
  lines: Line[]
  notes: Record<string, Note> // key = SAN path through that move, e.g. "e4 c6 d4 d5 e5"
}
export type Example = {
  fen: string
  caption: string // <= 140 chars: what to notice in the position
  arrows?: string[] // e.g. ["c6c5"]: the plan in the position
}
// A partial file adds lines/notes to an opening defined in another file (same id).
export type OpeningPart = Partial<Opening> & { id: string }
