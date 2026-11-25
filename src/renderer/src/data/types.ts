export type Side = 'white' | 'black'
export type Ref = { title: string; url: string }
export type Alt = { san: string; verdict: 'good' | 'dubious' | 'mistake'; why: string }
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
  summary: string
  ideas: string[]
  refs: Ref[]
  lines: Line[]
  notes: Record<string, Note> // key = SAN path through that move, e.g. "e4 c6 d4 d5 e5"
}
// A partial file adds lines/notes to an opening defined in another file (same id).
export type OpeningPart = Partial<Opening> & { id: string }
