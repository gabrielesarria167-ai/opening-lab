import { Chess } from 'chess.js'
import { StockfishClient } from './stockfish'

export type Level = 1 | 2 | 3 | 4 | 5 | 6 | 7

export const LEVELS: { level: Level; label: string; engine: 'own' | 'stockfish' }[] = [
  { level: 1, label: 'Beginner', engine: 'own' },
  { level: 2, label: 'Casual', engine: 'own' },
  { level: 3, label: 'Intermediate', engine: 'own' },
  { level: 4, label: 'Club', engine: 'own' },
  { level: 5, label: 'Strong', engine: 'stockfish' },
  { level: 6, label: 'Expert', engine: 'stockfish' },
  { level: 7, label: 'Master', engine: 'stockfish' }
]

const OWN = {
  1: { depth: 1, timeMs: 500, randomness: 150, quiescence: false },
  2: { depth: 2, timeMs: 1000, randomness: 0, quiescence: false },
  3: { depth: 3, timeMs: 1500, randomness: 0, quiescence: true },
  4: { depth: 4, timeMs: 2000, randomness: 0, quiescence: true }
} as const
const SKILL = { 5: 5, 6: 12, 7: 20 } as const

// Own engine: one lazily-created worker; requests are chained so they run one at a time.
let ownWorker: Worker | null = null
let ownChain: Promise<unknown> = Promise.resolve()
let ownSeq = 0
let ownReject: ((e: Error) => void) | null = null

function askOwn(fen: string, cfg: (typeof OWN)[1 | 2 | 3 | 4]): Promise<string> {
  const run = (): Promise<string> =>
    new Promise((resolve, reject) => {
      ownWorker ??= new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
      const w = ownWorker
      const id = ++ownSeq
      const done = (): void => {
        w.removeEventListener('message', onMsg)
        w.removeEventListener('error', onErr)
        ownReject = null
      }
      const onMsg = (e: MessageEvent<{ id: number; san: string }>): void => {
        if (e.data.id !== id) return
        done()
        resolve(e.data.san)
      }
      const onErr = (e: ErrorEvent): void => {
        done()
        reject(new Error(e.message))
      }
      ownReject = (err) => {
        done()
        reject(err)
      }
      w.addEventListener('message', onMsg)
      w.addEventListener('error', onErr)
      w.postMessage({ id, fen, ...cfg })
    })
  const p = ownChain.then(run, run)
  ownChain = p.catch(() => undefined)
  return p
}

let sf: StockfishClient | null = null
const stockfish = (): StockfishClient =>
  (sf ??= new StockfishClient('./stockfish/stockfish-19-lite-single.js'))

export function getMove(fen: string, level: Level): Promise<string> {
  if (level <= 4) return askOwn(fen, OWN[level as 1 | 2 | 3 | 4])
  return stockfish().bestMove(fen, SKILL[level as 5 | 6 | 7], 700)
}

/** Stockfish eval in centipawns from White's point of view; mate = ±(100000 - plies). */
export async function evalCp(fen: string, depth = 12): Promise<number> {
  const g = new Chess(fen)
  const white = g.turn() === 'w'
  if (g.isCheckmate()) return white ? -100000 : 100000
  if (g.isGameOver()) return 0
  const { cp, mate } = await stockfish().evaluate(fen, depth)
  const stm =
    mate !== undefined
      ? Math.sign(mate) * (100000 - (Math.abs(mate) * 2 - (mate > 0 ? 1 : 0)))
      : cp!
  return white ? stm : -stm
}

/** Terminates both workers; pending requests reject. Workers are recreated on next use. */
export function stopEngines(): void {
  ownReject?.(new Error('engine stopped'))
  ownWorker?.terminate()
  ownWorker = null
  ownChain = Promise.resolve()
  sf?.terminate()
  sf = null
}
