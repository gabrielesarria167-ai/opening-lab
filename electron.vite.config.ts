import { readFileSync, readdirSync } from 'fs'
import { resolve } from 'path'
import { Chess } from 'chess.js'
import { defineConfig } from 'electron-vite'
import type { Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const epd = (fen: string): string => fen.split(' ').slice(0, 4).join(' ')

/** `virtual:eco`: the lichess opening book. Each row is [eco, name, path], where path lists the
 *  positions (indexes into `positions`, as EPD) from the start to the named one. Each lesson is
 *  [openingId, lineId, path]: one of our lines, path[i] being the position after i moves; main lines
 *  first. A position only on our lines is `extra[k]`, numbered positions.length + k.
 *  Built here because replaying the ~3.9k lines with chess.js at runtime takes about a second. */
export function eco(): Plugin {
  const id = 'virtual:eco'
  return {
    name: 'eco',
    resolveId: (s) => (s === id ? '\0' + id : undefined),
    load(s) {
      if (s !== '\0' + id) return
      const dir = resolve('reference/lichess')
      const index = new Map<string, number>()
      const pos = (c: Chess): number => {
        const k = epd(c.fen())
        if (!index.has(k)) index.set(k, index.size)
        return index.get(k)!
      }
      const rows: [string, string, number[]][] = []
      for (const f of readdirSync(dir).filter((f) => f.endsWith('.tsv'))) {
        for (const row of readFileSync(resolve(dir, f), 'utf8').trim().split('\n').slice(1)) {
          const [code, name, pgn] = row.split('\t')
          const c = new Chess()
          const path = [pos(c)]
          for (const san of pgn
            .replace(/\d+\.+/g, ' ')
            .trim()
            .split(/\s+/)) {
            c.move(san)
            path.push(pos(c))
          }
          rows.push([code, name, path])
        }
      }
      const lessons: [string, string, number[], number][] = []
      const extra = new Map<string, number>()
      const kinds = ['main', 'sideline', 'trap']
      const odir = resolve('src/renderer/src/data/openings')
      for (const f of readdirSync(odir).filter((f) => f.endsWith('.json'))) {
        this.addWatchFile(resolve(odir, f))
        const part = JSON.parse(readFileSync(resolve(odir, f), 'utf8'))
        for (const line of part.lines ?? []) {
          const c = new Chess()
          const ids = [index.get(epd(c.fen()))!]
          for (const san of line.moves.trim().split(/\s+/)) {
            const k = epd(c.move(san).after)
            if (!index.has(k) && !extra.has(k)) extra.set(k, index.size + extra.size)
            ids.push(index.get(k) ?? extra.get(k)!)
          }
          lessons.push([part.id, line.id, ids, kinds.indexOf(line.kind)])
        }
      }
      lessons.sort((a, b) => a[3] - b[3])
      const book = {
        positions: [...index.keys()],
        extra: [...extra.keys()],
        rows,
        lessons: lessons.map(([o, l, ids]) => [o, l, ids])
      }
      return `export default JSON.parse(${JSON.stringify(JSON.stringify(book))})`
    }
  }
}

export default defineConfig({
  main: {},
  preload: {},
  renderer: {
    resolve: {
      alias: {
        '@renderer': resolve('src/renderer/src')
      }
    },
    plugins: [react(), tailwindcss(), eco()]
  }
})
