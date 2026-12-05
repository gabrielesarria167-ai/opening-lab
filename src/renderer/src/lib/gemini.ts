// Optional coach-style move explanations from Google's Gemini API, for the game review: one request
// per game, once the Stockfish analysis is done. Gemini only explains: the facts (evaluations, best
// line, the opponent's reply) come from Stockfish, because language models are unreliable at
// calculating chess variations themselves.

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
}
export type GameFacts = {
  /** the whole game, numbered */
  game: string
  opening?: string
  player: 'White' | 'Black'
  moves: MoveFacts[]
}

const SYSTEM = `You are a friendly chess coach inside OpeningLab, an app for learning openings.
After a game, explain to the player why each of their listed moves got its rating, in 2 to 4 short sentences per move.
Talk about ideas: what the move does, what it allows or misses, and the plan that follows.
For concrete moves and variations, use only the engine lines you are given; never invent other variations or claim tactics that are not in them, and do not contradict the engine's rating.
Write moves in SAN with move numbers (e.g. 12...Nf6). Address the player as "you". Plain text only, no markdown or lists.
Answer with one entry per listed move, using its move id.`

export function prompt(g: GameFacts): string {
  return [
    `Game: ${g.game}`,
    g.opening && `Opening: ${g.opening}`,
    `The player is ${g.player}. Their moves to explain:`,
    ...g.moves.map((m) =>
      [
        ``,
        `Move id ${m.ply}: ${m.move}, rated ${m.verdict}.`,
        `Position before it (FEN): ${m.fen}`,
        `Engine evaluation, from White's point of view: ${m.evalBefore} before, ${m.evalAfter} after.`,
        `Engine's best line instead: ${m.bestLine || 'none'}`,
        `Engine's expected continuation after ${m.move}: ${m.reply || 'none'}`,
        `Notes from the app: ${m.summary}`
      ].join('\n')
    )
  ]
    .filter((x) => x !== undefined && x !== '')
    .join('\n')
}

// prompt -> explanations; the request itself is shared while in flight, so a game is sent once
const pending = new Map<string, Promise<Record<number, string>>>()
const answers = new Map<string, Record<number, string>>()
export const cachedGame = (g: GameFacts): Record<number, string> | undefined =>
  answers.get(prompt(g))

type Part = { text?: string; thought?: boolean }
type Reply = {
  candidates?: { content?: { parts?: Part[] }; finishReason?: string }[]
  promptFeedback?: { blockReason?: string }
  error?: { message?: string }
}

/** One request for the whole game: move ply -> Gemini's explanation. Throws a readable message. */
export function explainGame(g: GameFacts, key: string): Promise<Record<number, string>> {
  const text = prompt(g)
  const hit = pending.get(text)
  if (hit) return hit
  const p = request(text, key, new Set(g.moves.map((m) => m.ply))).then((out) => {
    answers.set(text, out)
    return out
  })
  pending.set(text, p)
  p.catch(() => pending.delete(text)) // a failed request can be retried
  return p
}

async function request(
  text: string,
  key: string,
  plies: Set<number>
): Promise<Record<number, string>> {
  const res = await fetch(URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM }] },
      contents: [{ role: 'user', parts: [{ text }] }],
      generationConfig: {
        thinkingConfig: { thinkingLevel: 'low' },
        responseMimeType: 'application/json',
        responseJsonSchema: {
          type: 'array',
          items: {
            type: 'object',
            properties: { ply: { type: 'integer' }, explanation: { type: 'string' } },
            required: ['ply', 'explanation']
          }
        }
      }
    })
  })
  const data: Reply = await res.json().catch(() => ({}))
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
  let list: unknown
  try {
    list = JSON.parse(raw)
  } catch {
    throw new Error('Gemini returned an unexpected answer.')
  }
  const out: Record<number, string> = {}
  for (const e of Array.isArray(list) ? list : [])
    if (plies.has(e?.ply) && typeof e?.explanation === 'string' && e.explanation.trim())
      out[e.ply] = e.explanation.trim()
  if (!Object.keys(out).length) throw new Error('Gemini returned an unexpected answer.')
  return out
}
