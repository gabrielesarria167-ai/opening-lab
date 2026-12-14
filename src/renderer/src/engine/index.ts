import { Chess } from 'chess.js'
import { StockfishClient } from './stockfish'

export type Level = 1 | 2 | 3 | 4 | 5 | 6 | 7

// Levels 1-4 run our engine, 5-7 Stockfish.
export const LEVELS: { level: Level; label: string }[] = [
  { level: 1, label: 'Beginner' },
  { level: 2, label: 'Casual' },
  { level: 3, label: 'Intermediate' },
  { level: 4, label: 'Club' },
  { level: 5, label: 'Strong' },
  { level: 6, label: 'Expert' },
  { level: 7, label: 'Master' }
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
// A client that died (worker error) is replaced on the next call.
const stockfish = (): StockfishClient =>
  sf && !sf.dead ? sf : (sf = new StockfishClient('./stockfish/stockfish-19-lite-single.js'))

export function getMove(fen: string, level: Level): Promise<string> {
  if (level <= 4) return askOwn(fen, OWN[level as 1 | 2 | 3 | 4])
  return stockfish().bestMove(fen, SKILL[level as 5 | 6 | 7], 700)
}

/** cp: Stockfish eval in centipawns from White's point of view; mate = ±(100000 - plies).
 *  pv: the engine's best line from `fen`, in SAN. */
export type Analysis = { cp: number; pv: string[] }

// shortcut: never evicted; entries are small and a session reviews a few thousand positions at most
// (background analysis passes keep = false)
const analysed = new Map<string, Analysis>()

export async function analyse(fen: string, depth = 12, keep = true): Promise<Analysis> {
  const key = `${depth} ${fen}`
  const hit = analysed.get(key)
  if (hit) return hit
  const g = new Chess(fen)
  const white = g.turn() === 'w'
  if (g.isCheckmate()) return { cp: white ? -100000 : 100000, pv: [] }
  if (g.isGameOver()) return { cp: 0, pv: [] }
  const { cp, mate, pv } = await stockfish().evaluate(fen, depth)
  const stm =
    mate !== undefined
      ? Math.sign(mate) * (100000 - (Math.abs(mate) * 2 - (mate > 0 ? 1 : 0)))
      : cp!
  const san: string[] = []
  try {
    for (const u of pv)
      san.push(g.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }).san)
  } catch {
    /* keep the legal prefix */
  }
  const a = { cp: white ? stm : -stm, pv: san }
  if (keep) analysed.set(key, a)
  return a
}

export const evalCp = async (fen: string, depth = 12): Promise<number> =>
  (await analyse(fen, depth)).cp

/** Terminates both workers; pending requests reject. Workers are recreated on next use. */
export function stopEngines(): void {
  ownReject?.(new Error('engine stopped'))
  ownWorker?.terminate()
  ownWorker = null
  ownChain = Promise.resolve()
  sf?.terminate()
  sf = null
}
