import { Chess } from 'chess.js'

export interface Score {
  cp?: number
  /** Moves to mate from the side to move's view; negative if it is being mated. */
  mate?: number
}

/** Minimal UCI client over a Stockfish Web Worker. Commands run one at a time. */
export class StockfishClient {
  private worker: Worker
  private ready: Promise<void>
  private chain: Promise<unknown> = Promise.resolve()
  private listener: ((line: string) => void) | null = null
  dead = false
  private abort: ((e: Error) => void) | null = null

  constructor(url: string) {
    this.worker = new Worker(url) // the .wasm is fetched from the same path with a .wasm extension
    this.worker.onmessage = (e: MessageEvent<string>): void => this.listener?.(String(e.data))
    // A wasm load failure or abort would otherwise leave every pending command hanging.
    this.worker.onerror = (e): void => {
      e.preventDefault()
      this.terminate()
    }
    this.ready = this.command('uci', 'uciok')
      .then(() => this.command('isready', 'readyok'))
      .then(() => undefined)
  }

  private send(cmd: string): void {
    this.worker.postMessage(cmd)
  }

  /** Sends cmd and resolves with the lines up to and including the first starting with `until`. */
  private command(cmd: string, until: string): Promise<string[]> {
    return new Promise((resolve, reject) => {
      const lines: string[] = []
      this.abort = reject
      this.listener = (line) => {
        lines.push(line)
        if (line.startsWith(until)) {
          this.listener = this.abort = null
          resolve(lines)
        }
      }
      this.send(cmd)
    })
  }

  private enqueue<T>(fn: () => Promise<T>): Promise<T> {
    const p = this.chain
      .then(() => this.ready)
      .then(() => {
        if (this.dead) throw new Error('engine stopped')
        return fn()
      })
    this.chain = p.catch(() => undefined)
    return p
  }

  private async go(fen: string, skill: number, goCmd: string): Promise<string[]> {
    this.send(`setoption name Skill Level value ${skill}`)
    this.send('ucinewgame')
    await this.command('isready', 'readyok')
    this.send(`position fen ${fen}`)
    return this.command(goCmd, 'bestmove')
  }

  /** Best move as SAN at the given Skill Level (0-20). */
  bestMove(fen: string, skill: number, movetimeMs: number): Promise<string> {
    return this.enqueue(async () => {
      const lines = await this.go(fen, skill, `go movetime ${movetimeMs}`)
      const uci = lines[lines.length - 1].split(' ')[1]
      const m = new Chess(fen).move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        promotion: uci[4]
      })
      return m.san
    })
  }

  /** Score and principal variation (UCI) of the last depth reached, from the side to move's view. */
  evaluate(fen: string, depth: number): Promise<Score & { pv: string[] }> {
    return this.enqueue(async () => {
      const lines = await this.go(fen, 20, `go depth ${depth}`)
      for (let i = lines.length - 1; i >= 0; i--) {
        const m = lines[i].match(/^info .*\bscore (cp|mate) (-?\d+)/)
        const pv =
          lines[i]
            .match(/\bpv (.+)$/)?.[1]
            .trim()
            .split(' ') ?? []
        if (m) return m[1] === 'cp' ? { cp: +m[2], pv } : { mate: +m[2], pv }
      }
      throw new Error('no score from stockfish')
    })
  }

  terminate(): void {
    this.dead = true
    this.abort?.(new Error('engine stopped'))
    this.worker.terminate()
  }
}
