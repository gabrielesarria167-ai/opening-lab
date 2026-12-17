// The Cat's explanations, written by Google's Gemini API: one request per reviewed game, and one
// per position missed for good in Puzzles or Fix your mistakes. Gemini only explains: the facts
// (evaluations, engine lines, what attacks and defends what) come from Stockfish and chess.js,
// because language models are unreliable at calculating chess themselves. An answer that names a
// move outside those facts is dropped, and the app's own sentence stays.
import { pieceList } from './review'

const MODEL = 'gemini-3.8-flash'
const URL = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`

// The user's own key, kept on this computer only.
// shortcut: plaintext in localStorage; move it to Electron safeStorage (needs a preload + IPC) if the
// app ever stores more secrets.
const STORE = 'openinglab.geminiKey'
export function getKey(): string {
  try {
    return localStorage.getItem(STORE) ?? ''
  } catch {
    return ''
  }
}
export function setKey(key: string): void {
  try {
    if (key) localStorage.setItem(STORE, key)
    else localStorage.removeItem(STORE)
  } catch {
    /* storage unavailable: the key lasts this session only */
  }
}

/** What The Cat says: two sentences, and more behind "Tell me more". */
export type Said = { short: string; more: string }

export type MoveFacts = {
  /** index of the move in the game, used to map the answer back */
  ply: number
  /** FEN before the move */
  fen: string
  /** e.g. "12...Nf6" */
  move: string
  verdict: string
  /** White's point of view, e.g. "+0.4" or "M3" */
  evalBefore: string
  evalAfter: string
  bestLine: string
  /** the engine's expected continuation after the move */
  reply: string
  /** the app's own rule-based explanation */
  summary: string
  /** boardFacts(): what the move leaves in danger, what the answer and the better move do */
  board: string
}
export type GameFacts = {
  /** the whole game, numbered */
  game: string
  opening?: string
  player: 'White' | 'Black'
  moves: MoveFacts[]
}
/** A position missed for good in Puzzles or Fix your mistakes. */
export type MissFacts = {
  /** what is being practised, e.g. "A lichess puzzle rated 1500." */
  setting: string
  /** the game up to this position, numbered, when it is the player's own */
  game?: string
  player: 'White' | 'Black'
  fen: string
  /** the player's move, numbered */
  tried: string
  evalAfter: string
  /** Stockfish's line after the player's move */
  refutation: string
  /** the puzzle's solution, or the engine's best line */
  better: string
  evalBetter: string
  board: string
}

const SYSTEM = `You are The Cat, the chess coach inside OpeningLab: a calm, serious black cat with yellow eyes. You explain chess to a club player, whom you address as "you".
Use only the facts you are given: the position, the moves, the Stockfish lines and the board facts. The board facts are computed exactly by the app: when they show why a move fails, build your reason on them. Every chess move you write must appear in those facts, written the same way with its move number (for example 12...Nf6 or 13.Qxd5). Do not invent moves, variations or tactics that the lines do not show, and do not contradict the engine's rating.
Explain ideas in plain words: what a move attacks, defends, allows or misses, and what the better move achieves. One clear reason beats several vague ones. Talk about pieces and squares rather than evaluation numbers.
Plain text only: no markdown, no lists, no exclamation marks, no cat puns, no greetings.`

const REVIEW = `For each listed move, write:
- short: exactly two sentences, 40 words at most in total. For a move rated Inaccuracy, Mistake or Blunder, sentence 1 says why the move is bad, naming the opponent's answer from the expected continuation, and sentence 2 names the engine's move and what it does. For a move rated Best, Excellent or Good, say why the move works and what it prepares.
- more: two or three sentences that walk through the engine's best line and end with one short lesson, starting with "Remember:".
Answer with one entry per listed move, using its move id.`

const MISS = `The player is practising this position and has just missed it for the second time. Write:
- short: exactly two sentences, 40 words at most in total. Sentence 1: why their move fails, naming the opponent's answer from the facts. Sentence 2: the move they missed and what it does.
- more: two or three sentences that walk through the better line and end with one short lesson, starting with "Remember:".`

const SAID = {
  type: 'object',
  properties: { short: { type: 'string' }, more: { type: 'string' } },
  required: ['short', 'more']
}
const SAID_LIST = {
  type: 'array',
  items: {
    type: 'object',
    properties: { id: { type: 'integer' }, short: { type: 'string' }, more: { type: 'string' } },
    required: ['id', 'short', 'more']
  }
}

export function prompt(g: GameFacts): string {
  return [
    `Game: ${g.game}`,
    g.opening && `Opening: ${g.opening}`,
    `The player is ${g.player}. Their moves to explain:`,
    ...g.moves.map((m) =>
      [
        ``,
        `Move id ${m.ply}: ${m.move}, rated ${m.verdict}.`,
        `Position before it: ${pieceList(m.fen)} FEN ${m.fen}`,
        `Stockfish's evaluation, from White's point of view: ${m.evalBefore} before, ${m.evalAfter} after.`,
        `Stockfish's best line instead: ${m.bestLine || 'none'}`,
        `Stockfish's expected continuation after ${m.move}: ${m.reply || 'none'}`,
        `The app's own note: ${m.summary}`,
        `Board facts: ${m.board || 'none'}`
      ].join('\n')
    )
  ]
    .filter((x) => x !== undefined && x !== '')
    .join('\n')
}

export function missPrompt(f: MissFacts): string {
  return [
    `${f.setting} The player is ${f.player}, to move.`,
    f.game && `The game so far: ${f.game}`,
    `Position: ${pieceList(f.fen)} FEN ${f.fen}`,
    `Their move: ${f.tried}. Stockfish's answer and line after it: ${f.refutation || 'none'}. Evaluation after their move, from White's point of view: ${f.evalAfter}.`,
    `The better line: ${f.better}. Evaluation with it, from White's point of view: ${f.evalBetter}.`,
    `Board facts: ${f.board || 'none'}`
  ]
    .filter(Boolean)
    .join('\n')
}

// The move check. A move with its number must be in the lines at that number; a bare move must be
// in them somewhere; a bare square ("e5") is a square, not a move.
const CORE =
  'O-O-O|O-O|[KQRBN][a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?|[a-h]x[a-h][1-8](?:=[QRBN])?|[a-h][1-8]=[QRBN]|[a-h][1-8]'
const MOVE = new RegExp(`(?<![\\w.])(?:(\\d+)(\\.{1,3})\\s?)?(${CORE})([+#]?)(?!\\w)`, 'g')
/** Moves in numbered lines ("12...Nf6 13.Qxd5 Bxd5"), as "12b:Nf6" and as bare SAN. */
function known(lines: string[]): { at: Set<string>; sans: Set<string> } {
  const at = new Set<string>()
  const sans = new Set<string>()
  for (const line of lines) {
    let n = 0
    let side = ''
    for (const [, num, dots, san] of line.matchAll(MOVE)) {
      if (num) [n, side] = [+num, dots === '...' ? 'b' : 'w']
      else if (side) [n, side] = side === 'w' ? [n, 'b'] : [n + 1, 'w']
      if (side) at.add(`${n}${side}:${san}`)
      sans.add(san)
    }
  }
  return { at, sans }
}
/** True if every move in `text` appears in `lines`, the numbered lines it was written from. */
export function movesOk(text: string, lines: string[]): boolean {
  const k = known(lines)
  for (const [, num, dots, san, mark] of text.matchAll(MOVE)) {
    if (num) {
      if (!k.at.has(`${num}${dots === '...' ? 'b' : 'w'}:${san}`)) return false
    } else if (!(/^[a-h][1-8]$/.test(san) && !mark) && !k.sans.has(san)) return false
  }
  return true
}

const toSaid = (e: unknown): Said | null => {
  const { short, more } = (e ?? {}) as Record<string, unknown>
  return typeof short === 'string' && short.trim() && typeof more === 'string'
    ? { short: short.trim(), more: more.trim() }
    : null
}
const checked = (s: Said, lines: string[]): boolean => movesOk(`${s.short} ${s.more}`, lines)

// Answers are kept on this computer by prompt, so a game or a missed position is never sent
// twice: the free tier allows 20 requests a day.
const SAVED = 'openinglab.cat'
const KEEP = 100 // ~1 KB each for a missed position, ~5 KB for a game
const hash = (s: string): string => {
  let h = 0x811c9dc5 // FNV-1a
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193)
  return `k${(h >>> 0).toString(36)}` // the prefix keeps keys in insertion order
}
function saved(): Record<string, unknown> {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(SAVED) ?? '{}')
    return v && typeof v === 'object' ? (v as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}
function keep(text: string, v: unknown): void {
  try {
    const all = { ...saved(), [hash(text)]: v }
    const ks = Object.keys(all)
    for (const k of ks.slice(0, Math.max(0, ks.length - KEEP))) delete all[k]
    localStorage.setItem(SAVED, JSON.stringify(all))
  } catch {
    /* storage full or unavailable: kept for this session only */
  }
}

const answers = new Map<string, unknown>()
const pending = new Map<string, Promise<unknown>>()
/** A kept answer for `text`, or undefined if it was never asked. */
function cached(text: string): unknown {
  if (answers.has(text)) return answers.get(text)
  const all = saved()
  const k = hash(text)
  return k in all ? all[k] : undefined
}
/** One request per `text`: kept answers come back at once, and two callers share one request. */
function ask<T>(
  system: string,
  text: string,
  schema: object,
  key: string,
  read: (json: unknown) => T
): Promise<T> {
  const hit = pending.get(text) as Promise<T> | undefined
  if (hit) return hit
  const p = request(system, text, schema, key).then((json) => {
    const v = read(json)
    answers.set(text, v)
    keep(text, v)
    return v
  })
  pending.set(text, p)
  const done = (): boolean => pending.delete(text)
  p.then(done, done) // a failed request can be retried
  return p
}

const readGame =
  (g: GameFacts) =>
  (json: unknown): Record<number, Said> => {
    if (!Array.isArray(json)) throw new Error('Gemini returned an unexpected answer.')
    const out: Record<number, Said> = {}
    for (const e of json) {
      const m = g.moves.find((x) => x.ply === e?.id)
      const said = toSaid(e)
      if (!m || !said) continue
      if (checked(said, [g.game, m.move, m.bestLine, m.reply])) out[m.ply] = said
    }
    if (!json.some((e) => g.moves.some((m) => m.ply === e?.id) && toSaid(e)))
      throw new Error('Gemini returned an unexpected answer.')
    return out
  }

/** A kept explanation of game `g`, by ply, or undefined. */
export const cachedGame = (g: GameFacts): Record<number, Said> | undefined => {
  const v = cached(prompt(g))
  return v && typeof v === 'object' ? (v as Record<number, Said>) : undefined
}

/** One request for the whole game: move ply -> what The Cat says. A move whose answer fails the
 *  move check is left out. Throws a readable message. */
export function explainGame(g: GameFacts, key: string): Promise<Record<number, Said>> {
  const hit = cachedGame(g)
  if (hit) return Promise.resolve(hit)
  return ask(`${SYSTEM}\n\n${REVIEW}`, prompt(g), SAID_LIST, key, readGame(g))
}

/** What The Cat says about a position missed for good: one request, kept. Null if the answer
 *  failed the move check. Throws a readable message. */
export function explainMiss(f: MissFacts, key: string): Promise<Said | null> {
  const text = missPrompt(f)
  const hit = cached(text)
  if (hit !== undefined) return Promise.resolve(toSaid(hit))
  return ask(`${SYSTEM}\n\n${MISS}`, text, SAID, key, (json) => {
    const said = toSaid(json)
    if (!said) throw new Error('Gemini returned an unexpected answer.')
    return checked(said, [f.game ?? '', f.tried, f.refutation, f.better]) ? said : null
  })
}

/** Local time of the next midnight in California, when Gemini's free daily requests reset. */
export function backAt(now = new Date()): string {
  const [h, m, s] = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'America/Los_Angeles',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23'
  })
    .format(now)
    .split(':')
    .map(Number)
  const left = (24 * 3600 - h * 3600 - m * 60 - s) * 1000
  return new Date(now.getTime() + left).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit'
  })
}

type Part = { text?: string; thought?: boolean }
type Reply = {
  candidates?: { content?: { parts?: Part[] }; finishReason?: string }[]
  promptFeedback?: { blockReason?: string }
  error?: { message?: string }
}

async function request(
  system: string,
  text: string,
  schema: object,
  key: string
): Promise<unknown> {
  const res = await fetch(URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts: [{ text }] }],
      generationConfig: {
        thinkingConfig: { thinkingLevel: 'low' },
        responseMimeType: 'application/json',
        responseJsonSchema: schema
      }
    })
  })
  const data: Reply = await res.json().catch(() => ({}))
  if (res.status === 429 && /per ?day/i.test(data.error?.message ?? ''))
    throw new Error(
      `Gemini's free requests for today are used up. The Cat is back after ${backAt()}.`
    )
  if (res.status === 429)
    throw new Error('Gemini is busy: too many requests this minute. Try again in a minute.')
  if (!res.ok) throw new Error(data.error?.message ?? `Gemini request failed (HTTP ${res.status}).`)
  const raw = (data.candidates?.[0]?.content?.parts ?? [])
    .filter((p) => !p.thought)
    .map((p) => p.text ?? '')
    .join('')
    .trim()
  if (!raw)
    throw new Error(
      `Gemini returned no text (${data.promptFeedback?.blockReason ?? data.candidates?.[0]?.finishReason ?? 'empty reply'}).`
    )
  try {
    return JSON.parse(raw)
  } catch {
    throw new Error('Gemini returned an unexpected answer.')
  }
}
