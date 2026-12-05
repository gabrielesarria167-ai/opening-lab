import { Sparkles } from 'lucide-react'
import { useEffect, useState } from 'react'
import { cachedGame, explainGame, getKey, setKey, type GameFacts } from '../lib/gemini'

/** Gemini's explanations for the whole game: one request once `facts` is ready (the Stockfish
 *  analysis is done). Asks for the user's API key the first time. */
export default function GeminiExplain({
  facts,
  onExplained
}: {
  facts: GameFacts | null
  onExplained: (byPly: Record<number, string>) => void
}): React.JSX.Element | null {
  const [key, setKeyState] = useState(getKey)
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  const [attempt, setAttempt] = useState(0) // bumped by Retry
  const ready = !!facts && facts.moves.length > 0

  useEffect(() => {
    if (!ready || !key) return
    let stale = false
    const got = (byPly: Record<number, string>): void => {
      if (stale) return
      setDone(true)
      onExplained(byPly)
    }
    const hit = cachedGame(facts)
    if (hit) got(hit)
    else
      explainGame(facts, key)
        .then(got)
        .catch((e) => !stale && setError(e instanceof Error ? e.message : String(e)))
    return () => {
      stale = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- facts is rebuilt each render; ready/key/attempt say when to ask
  }, [ready, key, attempt])

  const save = (k: string): void => {
    setKey(k)
    setKeyState(k)
    setError('')
  }

  if (!key)
    return (
      <form
        className="panel p-3 space-y-2 text-sm"
        onSubmit={(e) => {
          e.preventDefault()
          save(draft.trim())
        }}
      >
        <label htmlFor="gemini-key" className="block text-muted">
          Explain your moves with Gemini: paste your Gemini API key.{' '}
          <a
            className="text-accent underline"
            href="https://aistudio.google.com/apikey"
            target="_blank"
            rel="noreferrer"
          >
            Get a free key
          </a>
        </label>
        <div className="flex gap-2">
          <input
            id="gemini-key"
            type="password"
            autoComplete="off"
            className="flex-1 min-w-0 rounded bg-panel border border-border text-text p-2 focus-visible:outline-2 focus-visible:outline-accent"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
          />
          <button className="btn btn-secondary" disabled={!draft.trim()}>
            Save
          </button>
        </div>
        <p className="text-xs text-muted">
          The key stays on this computer. After each game, its moves are sent to Google once.
        </p>
      </form>
    )

  return (
    <div className="space-y-2 text-sm">
      <div className="flex gap-2 items-center flex-wrap">
        <Sparkles size={16} aria-hidden="true" className="text-muted" />
        <span className="text-muted" role="status">
          {error
            ? 'Gemini could not explain the game.'
            : done
              ? 'Gemini explained your moves: step through the game to read them.'
              : ready
                ? 'Gemini is writing the explanations…'
                : 'Gemini will explain your moves when the analysis is done.'}
        </span>
        <button className="btn btn-ghost text-sm" onClick={() => save('')}>
          Remove key
        </button>
      </div>
      {error && (
        <div className="feedback-mistake p-3 space-y-2" role="alert">
          <p>Gemini: {error}</p>
          <button
            className="btn btn-secondary"
            onClick={() => {
              setError('')
              setAttempt((a) => a + 1)
            }}
          >
            Retry
          </button>
        </div>
      )}
    </div>
  )
}
