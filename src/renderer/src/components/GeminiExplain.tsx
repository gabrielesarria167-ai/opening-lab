import { useEffect, useState } from 'react'
import { cachedGame, explainGame, getKey, setKey, type GameFacts, type Said } from '../lib/gemini'

/** The Cat's explanations for the whole game, written by Gemini: one request once `facts` is ready
 *  (the Stockfish analysis is done). Asks for the user's API key the first time. */
export default function GeminiExplain({
  facts,
  onExplained,
  onWriting
}: {
  facts: GameFacts | null
  onExplained: (byPly: Record<number, Said>) => void
  /** true while Gemini writes, so the cards show The Cat thinking */
  onWriting: (writing: boolean) => void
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
    const got = (byPly: Record<number, Said>): void => {
      if (stale) return
      setDone(true)
      onWriting(false)
      onExplained(byPly)
    }
    const hit = cachedGame(facts)
    if (hit) got(hit)
    else {
      onWriting(true)
      explainGame(facts, key)
        .then(got)
        .catch((e) => {
          if (stale) return
          onWriting(false)
          setError(e instanceof Error ? e.message : String(e))
        })
    }
    return () => {
      stale = true
      onWriting(false)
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
          The Cat explains your moves with Google&apos;s Gemini: paste your Gemini API key.{' '}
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
          The key stays on this computer. Each game you review, and each position you miss for good
          in Puzzles or Fix your mistakes, is sent to Google once.
        </p>
      </form>
    )

  return (
    <div className="space-y-2 text-sm">
      <div className="flex gap-2 items-center flex-wrap">
        <span className="text-muted" role="status">
          {error
            ? 'The Cat could not explain the game.'
            : done
              ? 'The Cat explained your moves: step through the game to read them.'
              : ready
                ? 'The Cat is reading your game…'
                : 'The Cat explains your moves when the analysis is done.'}
        </span>
        <button className="btn btn-ghost text-sm" onClick={() => save('')}>
          Remove key
        </button>
      </div>
      {error && (
        <div className="feedback-mistake p-3 space-y-2" role="alert">
          <p>{error}</p>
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
