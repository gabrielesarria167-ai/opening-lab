import { search } from './search'

interface Req {
  id: number
  fen: string
  depth: number
  timeMs: number
  randomness?: number
  quiescence?: boolean
}

self.onmessage = (e: MessageEvent<Req>): void => {
  const { id, fen, ...opts } = e.data
  self.postMessage({ id, san: search(fen, opts).san })
}
