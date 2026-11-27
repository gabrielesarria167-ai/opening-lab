import { readFileSync, readdirSync } from 'fs'
import { join } from 'path'
import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { openings } from './index'

const EXPECTED = [
  'caro-kann',
  'sicilian',
  'french',
  'scandinavian',
  'italian',
  'ruy-lopez',
  'kings-gambit',
  'queens-gambit',
  'london',
  'kings-indian'
]

const epd = (fen: string): string => fen.split(' ').slice(0, 4).join(' ')

// lichess chess-openings (CC0): position -> named entries
const tsvDir = join(__dirname, '../../../../reference/lichess')
const named = new Map<string, { eco: string; name: string }[]>()
const tsvRows: { eco: string; name: string; epd: string }[] = []
for (const f of readdirSync(tsvDir)) {
  for (const row of readFileSync(join(tsvDir, f), 'utf8').trim().split('\n').slice(1)) {
    const [eco, name, pgn] = row.split('\t')
    const c = new Chess()
    for (const san of pgn
      .replace(/\d+\.+/g, ' ')
      .trim()
      .split(/\s+/))
      c.move(san)
    const key = epd(c.fen())
    named.set(key, [...(named.get(key) ?? []), { eco, name }])
    tsvRows.push({ eco, name, epd: key })
  }
}

const isHttps = (r: { title: string; url: string }): boolean =>
  !!r.title && /^https:\/\/\S+$/.test(r.url)

describe('opening data', () => {
  it('has every planned opening', () => {
    expect(openings.map((o) => o.id).sort()).toEqual([...EXPECTED].sort())
  })

  for (const o of openings) {
    describe(o.id, () => {
      it('has metadata and references', () => {
        expect(o.name && o.summary && o.eco).toBeTruthy()
        expect(['white', 'black']).toContain(o.side)
        // the intro must stay short: no walls of text
        expect(o.summary.length, 'summary <= 160 chars').toBeLessThanOrEqual(160)
        expect(o.ideas.length).toBeGreaterThan(0)
        expect(o.ideas.length, '<= 3 ideas').toBeLessThanOrEqual(3)
        for (const i of o.ideas) expect(i.length, `idea too long: ${i}`).toBeLessThanOrEqual(70)
        expect(() => new Chess(o.example?.fen), 'example.fen must be a legal FEN').not.toThrow()
        expect(o.example.caption.length, 'caption 1..140 chars').toBeGreaterThan(0)
        expect(o.example.caption.length, 'caption <= 140 chars').toBeLessThanOrEqual(140)
        for (const a of o.example.arrows ?? []) expect(a).toMatch(/^[a-h][1-8][a-h][1-8]$/)
        expect(o.refs.length).toBeGreaterThanOrEqual(2)
        expect(o.refs.every(isHttps)).toBe(true)
        expect(o.lines.length).toBeGreaterThan(0)
      })

      const used = new Set<string>()
      const reached = new Set<string>()
      const ids = new Set<string>()

      for (const line of o.lines) {
        it(`line ${line.id}`, () => {
          expect(ids.has(line.id), `duplicate line id ${line.id}`).toBe(false)
          ids.add(line.id)
          expect(['main', 'sideline', 'trap']).toContain(line.kind)
          expect(line.name && line.group && line.eco).toBeTruthy()
          expect(line.refs.length, 'needs >= 2 refs').toBeGreaterThanOrEqual(2)
          expect(line.refs.every(isHttps)).toBe(true)

          const c = new Chess()
          const path: string[] = []
          let deepestEcos: string[] | undefined
          for (const san of line.moves.trim().split(/\s+/)) {
            const mover = c.turn() === 'w' ? 'white' : 'black'
            const before = c.fen()
            expect(() => c.move(san), `illegal ${san} after "${path.join(' ')}"`).not.toThrow()
            path.push(san)
            const key = path.join(' ')
            used.add(key)
            reached.add(epd(c.fen()))
            const hit = named.get(epd(c.fen()))
            if (hit) deepestEcos = hit.map((h) => h.eco)

            const note = o.notes[key]
            expect(note?.why, `missing note "${key}"`).toBeTruthy()
            for (const t of [note.why, note.hint ?? ''])
              for (const mk of ['**', '__'])
                expect(t.split(mk).length % 2, `unbalanced ${mk} in "${key}"`).toBe(1)
            if (mover === o.side) {
              expect(note.hint, `missing hint "${key}"`).toBeTruthy()
              const bare = san.replace(/[+#]/g, '')
              expect(note.hint!.includes(bare), `hint gives the move away "${key}"`).toBe(false)
            }
            for (const alt of note.alts ?? []) {
              const probe = new Chess(before)
              expect(() => probe.move(alt.san), `illegal alt ${alt.san} at "${key}"`).not.toThrow()
              expect(alt.san).not.toBe(san)
              expect(['good', 'dubious', 'mistake']).toContain(alt.verdict)
              expect(alt.why).toBeTruthy()
            }
            for (const a of note.arrows ?? []) expect(a).toMatch(/^[a-h][1-8][a-h][1-8]$/)
          }
          expect(deepestEcos, 'line never reaches a lichess-named position').toBeDefined()
          expect(deepestEcos, `eco ${line.eco} vs lichess ${deepestEcos}`).toContain(line.eco)
        })
      }

      it('has no orphan notes', () => {
        expect(Object.keys(o.notes).filter((k) => !used.has(k))).toEqual([])
      })

      if (o.fullCoverage) {
        it('reaches every lichess-named position of the family', () => {
          const missing = tsvRows.filter((r) => r.name.startsWith(o.name) && !reached.has(r.epd))
          expect(missing.map((r) => `${r.eco} ${r.name}`)).toEqual([])
        })
      }
    })
  }
})
