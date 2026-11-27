import { describe, it, expect } from 'vitest'
import { readFileSync } from 'fs'
import { resolve } from 'path'
import { CSP, mimeFor, resolveAppFile } from './protocol'

describe('app protocol', () => {
  it('sends the same CSP as the index.html meta tag', () => {
    expect(readFileSync(resolve(__dirname, '../renderer/index.html'), 'utf8')).toContain(
      `content="${CSP}"`
    )
  })
  const root = resolve('/tmp/renderer')
  it('serves files inside root', () => {
    expect(resolveAppFile(root, 'app://bundle/index.html')).toBe(resolve(root, 'index.html'))
    expect(resolveAppFile(root, 'app://bundle/')).toBe(resolve(root, 'index.html'))
    expect(resolveAppFile(root, 'app://bundle/stockfish/a.wasm')).toBe(
      resolve(root, 'stockfish/a.wasm')
    )
  })
  it('never resolves outside root', () => {
    // The URL parser already collapses plain ../ segments into the root.
    expect(resolveAppFile(root, 'app://bundle/../secret')).toBe(resolve(root, 'secret'))
    expect(resolveAppFile(root, 'app://bundle/%2e%2e/secret')).toBe(resolve(root, 'secret'))
    // Encoded slashes survive URL parsing and must be rejected.
    for (const u of [
      'app://bundle/%2e%2e%2f%2e%2e%2fetc/passwd',
      'app://bundle/a/..%2f..%2fsecret',
      'app://bundle/a%00.png',
      'app://bundle/%E0%A4%A'
    ])
      expect(resolveAppFile(root, u), u).toBeNull()
  })
  it('uses the right MIME types', () => {
    expect(mimeFor('x.wasm')).toBe('application/wasm')
    expect(mimeFor('x.js')).toBe('text/javascript')
    expect(mimeFor('x.WOFF2')).toBe('font/woff2')
    expect(mimeFor('x.unknown')).toBe('application/octet-stream')
  })
})
