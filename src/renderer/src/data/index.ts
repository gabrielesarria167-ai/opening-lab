import type { Opening, OpeningPart } from './types'

const files = import.meta.glob<OpeningPart>('./openings/*.json', { eager: true, import: 'default' })

// Several files may share an id (e.g. caro-kann.json + caro-kann.part-b.json); merge them.
const byId = new Map<string, Opening>()
for (const part of Object.values(files)) {
  const cur = byId.get(part.id)
  if (!cur) {
    byId.set(part.id, { lines: [], notes: {}, ideas: [], refs: [], ...part } as Opening)
    continue
  }
  const { lines = [], notes = {}, ...meta } = part
  Object.assign(cur, meta)
  cur.lines = [...cur.lines, ...lines]
  for (const k of Object.keys(notes))
    if (k in cur.notes) throw new Error(`duplicate note "${k}" in ${part.id}`)
  cur.notes = { ...cur.notes, ...notes }
}

export const openings: Opening[] = [...byId.values()].sort((a, b) => a.name.localeCompare(b.name))
export const getOpening = (id: string): Opening | undefined => byId.get(id)
