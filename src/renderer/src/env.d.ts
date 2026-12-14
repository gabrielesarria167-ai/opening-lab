/// <reference types="vite/client" />

/** From src/preload; missing outside Electron. */
interface Window {
  updates?: {
    onUpdate(fn: (u: { version: string; download: boolean }) => void): () => void
    install(): Promise<void>
  }
}

declare module 'virtual:eco' {
  const book: {
    positions: string[]
    extra: string[]
    rows: [eco: string, name: string, path: number[]][]
    lessons: [openingId: string, lineId: string, path: number[]][]
  }
  export default book
}
