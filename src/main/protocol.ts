import { resolve, sep, extname } from 'path'

const MIME: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.wasm': 'application/wasm',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.map': 'application/json'
}

// Same policy as the meta tag in src/renderer/index.html; sent as a header so workers get it too.
// connect-src allows Gemini for the optional move explanations in the game review (lib/gemini.ts).
// It also allows the chess.com and lichess game APIs for My games (lib/games.ts) and lichess
// puzzles (lib/puzzles.ts).
export const CSP =
  "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self' https://generativelanguage.googleapis.com https://api.chess.com https://lichess.org; object-src 'none'; base-uri 'self'"

export const mimeFor = (file: string): string =>
  MIME[extname(file).toLowerCase()] ?? 'application/octet-stream'

/** Maps an app:// URL to a file under root, or null if it escapes root or is malformed. */
export function resolveAppFile(root: string, url: string): string | null {
  let pathname: string
  try {
    pathname = decodeURIComponent(new URL(url).pathname)
  } catch {
    return null
  }
  if (pathname.includes('\0')) return null
  const base = resolve(root)
  const file = resolve(base, '.' + (pathname.endsWith('/') ? pathname + 'index.html' : pathname))
  return file.startsWith(base + sep) ? file : null
}
