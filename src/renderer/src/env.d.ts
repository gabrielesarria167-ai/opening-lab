/// <reference types="vite/client" />

declare module 'virtual:eco' {
  const book: {
    positions: string[]
    rows: [eco: string, name: string, path: number[]][]
    lessons: [openingId: string, lineId: string, path: number[]][]
  }
  export default book
}
