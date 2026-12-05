import { Chess } from 'chess.js'
import { useEffect, useMemo, useState } from 'react'
import { getOpening, openings } from '../data'
import { getMove, LEVELS, stopEngines, type Level } from '../engine'
import { lineMoves, pathKey } from '../drill/drill'
import type { Go, Route } from '../lib/route'
import type { Side } from '../data/types'
import Comment from '../components/Comment'
import { ArrowUpDown, Flag, Plus, Play as PlayIcon, SearchCheck, Undo2 } from 'lucide-react'
import Board, { type Move } from '../components/Board'
import MoveList from '../components/MoveList'
import OpeningCard from '../components/OpeningCard'
import Review from '../components/Review'

const opposite = (s: Side): Side => (s === 'white' ? 'black' : 'white')

/** Stays mounted while you visit other sections (`active` false), so a game keeps going. */
export default function Play({
  route,
  go,
  active
}: {
  route: Extract<Route, { name: 'play' }>
  go: Go
  active: boolean
}): React.JSX.Element | null {
  // setup
  const [openingId, setOpeningId] = useState(route.id ?? '')
  const [lineId, setLineId] = useState(route.lineId ?? '')
  const [from, setFrom] = useState<'initial' | 'line'>(route.lineId ? 'line' : 'initial')
  const [level, setLevel] = useState<Level>(LEVELS[Math.min(2, LEVELS.length - 1)].level)
  const [colorPick, setColorPick] = useState<Side | 'random'>(route.side ?? 'white')
  // game
  const [started, setStarted] = useState(false)
  const [color, setColor] = useState<Side>('white')
  const [hist, setHist] = useState<string[]>([])
  const [startLen, setStartLen] = useState(0)
  const [resigned, setResigned] = useState(false)
  const [thinking, setThinking] = useState(false)
  const [flipped, setFlipped] = useState(false)
  const [engineError, setEngineError] = useState(false)
  const [reviewing, setReviewing] = useState(false)

  const opening = getOpening(openingId)
  const bookLines = useMemo(() => opening?.lines ?? [], [opening])
  const game = useMemo(() => {
    const c = new Chess()
    for (const m of hist) c.move(m)
    return c
  }, [hist])
  const turn: Side = game.turn() === 'w' ? 'white' : 'black'
  const over = resigned || game.isGameOver()
  const matching = useMemo(
    () =>
      bookLines.filter((l) => {
        const m = lineMoves(l)
        return m.length >= hist.length && pathKey(m, hist.length) === hist.join(' ')
      }),
    [bookLines, hist]
  )
  const leftBook = started && !!opening && hist.length > 0 && matching.length === 0
  // Some line went on past the last book position, so the first off-book move deviated (the engine
  // follows book while it can, so that was the user); otherwise the book simply ended.
  const deviated = useMemo(() => {
    const ms = bookLines.map(lineMoves)
    let k = hist.length
    while (k > 0 && !ms.some((m) => m.length >= k && pathKey(m, k) === pathKey(hist, k))) k--
    return ms.some((m) => m.length > k && pathKey(m, k) === pathKey(hist, k))
  }, [bookLines, hist])

  // engine turn: book move while in book, else search. Cleanup marks replies stale (takeback / new game).
  useEffect(() => {
    if (!started || over || turn === color) return
    let stale = false
    let pending = false // an engine search is running (book replies need no engine)
    // eslint-disable-next-line react-hooks/set-state-in-effect -- flags the async engine request that starts here
    setThinking(true)
    setEngineError(false)
    const nexts = matching.map((l) => lineMoves(l)[hist.length]).filter(Boolean)
    const apply = (san: string): void => {
      pending = false
      if (stale) return
      setThinking(false)
      setHist((h) => [...h, san])
    }
    let timer: ReturnType<typeof setTimeout> | undefined
    if (nexts.length) {
      timer = setTimeout(() => apply(nexts[Math.floor(Math.random() * nexts.length)]), 500)
    } else {
      const ask = (retries: number): void => {
        pending = true
        getMove(game.fen(), level)
          .then(apply)
          .catch(() => {
            pending = false
            if (stale) return
            // another screen may have stopped the shared engine while this game ran in the background
            if (retries > 0) return ask(retries - 1)
            setThinking(false)
            setEngineError(true)
          })
      }
      ask(1)
    }
    return () => {
      stale = true
      clearTimeout(timer)
      if (pending) stopEngines() // keep the worker (and Stockfish's compiled wasm) between moves
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started, over, turn, color, hist, level])

  useEffect(() => () => stopEngines(), [])

  const start = (): void => {
    const l = bookLines.find((x) => x.id === lineId)
    const h = from === 'line' && l ? lineMoves(l) : []
    setColor(colorPick === 'random' ? (Math.random() < 0.5 ? 'white' : 'black') : colorPick)
    setHist(h)
    setStartLen(h.length)
    setResigned(false)
    setThinking(false)
    setEngineError(false)
    setFlipped(false)
    setReviewing(false)
    setStarted(true)
  }
  const reset = (): void => {
    stopEngines()
    setThinking(false)
    setStarted(false)
  }
  const takeback = (): void => {
    const n = Math.max(startLen, hist.length - (turn === color ? 2 : 1))
    setThinking(false)
    setEngineError(false)
    setResigned(false)
    setHist(hist.slice(0, n))
  }
  const onMove = (m: Move): void => {
    try {
      const san = new Chess(game.fen()).move(m).san
      setHist([...hist, san])
    } catch {
      /* illegal */
    }
  }

  if (!active) return null

  if (reviewing)
    return <Review moves={hist} color={color} from={startLen} onBack={() => setReviewing(false)} />

  if (!started) {
    const label = 'block text-sm text-muted mb-1'
    const field =
      'w-full rounded bg-panel-2 text-text p-2 focus-visible:outline-2 focus-visible:outline-accent'
    return (
      <div className="max-w-xl mx-auto space-y-4">
        <h1 className="font-display text-3xl">Play</h1>
        <div className="card p-4 space-y-4">
          <div>
            <label className={label} htmlFor="lvl">
              Engine level
            </label>
            <select
              id="lvl"
              className={field}
              value={level}
              onChange={(e) => setLevel(Number(e.target.value) as Level)}
            >
              {LEVELS.map((l) => (
                <option key={l.level} value={l.level}>
                  {l.level} · {l.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={label} htmlFor="col">
              Your color
            </label>
            <select
              id="col"
              className={field}
              value={colorPick}
              onChange={(e) => setColorPick(e.target.value as Side | 'random')}
            >
              <option value="white">White</option>
              <option value="black">Black</option>
              <option value="random">Random</option>
            </select>
          </div>
          <div>
            <label className={label} htmlFor="op">
              Opening (the engine follows its lines while the position matches)
            </label>
            <select
              id="op"
              className={field}
              value={openingId}
              onChange={(e) => {
                setOpeningId(e.target.value)
                setLineId('')
                if (!e.target.value) setFrom('initial')
              }}
            >
              <option value="">None</option>
              {openings.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
          </div>
          {opening && (
            <div>
              <label className={label} htmlFor="st">
                Start from
              </label>
              <select
                id="st"
                className={field}
                value={from === 'line' ? lineId || '' : 'initial'}
                onChange={(e) => {
                  const v = e.target.value
                  setFrom(v === 'initial' ? 'initial' : 'line')
                  setLineId(v === 'initial' ? '' : v)
                }}
              >
                <option value="initial">Initial position</option>
                {opening.lines.map((l) => (
                  <option key={l.id} value={l.id}>
                    End of: {l.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <button className="btn btn-primary w-full" onClick={start}>
            <PlayIcon size={20} aria-hidden="true" />
            Start game
          </button>
        </div>
      </div>
    )
  }

  const result = resigned
    ? 'You resigned.'
    : game.isCheckmate()
      ? `Checkmate. ${turn === color ? 'Engine' : 'You'} won.`
      : game.isStalemate()
        ? 'Draw by stalemate.'
        : game.isThreefoldRepetition()
          ? 'Draw by threefold repetition.'
          : game.isInsufficientMaterial()
            ? 'Draw: insufficient material.'
            : game.isDrawByFiftyMoves()
              ? 'Draw by the 50-move rule.'
              : game.isDraw()
                ? 'Draw.'
                : ''
  const last = game.history({ verbose: true }).at(-1)
  const myTurn = turn === color && !over

  return (
    <div className="max-w-6xl mx-auto grid gap-6 grid-cols-[minmax(0,1fr)_360px]">
      <div className="flex flex-col items-start">
        <Board
          fen={game.fen()}
          orientation={flipped ? opposite(color) : color}
          movable={myTurn ? (color === 'white' ? 'w' : 'b') : null}
          lastMove={last ?? null}
          onMove={onMove}
        />
      </div>
      <div className="space-y-4 overflow-auto max-h-[calc(100vh-5rem)]">
        <h1 className="font-display text-3xl">Play</h1>
        <div className="card p-4 space-y-2" aria-live="polite">
          {over ? (
            <p className="font-bold">{result}</p>
          ) : thinking ? (
            <p className="text-muted" role="status">
              Engine is thinking…
            </p>
          ) : engineError ? (
            <p className="feedback-mistake p-3">
              Engine error: it failed to move. Take back or start a new game.
            </p>
          ) : (
            <p className="font-bold">Your move.</p>
          )}
          {opening && started && !leftBook && matching.length > 0 && hist.length > 0 && (
            <Comment
              kind="book"
              title="In book"
              body={`${matching
                .slice(0, 3)
                .map((l) => l.name)
                .join(', ')}${matching.length > 3 ? '…' : ''}`}
            />
          )}
          {leftBook &&
            (deviated ? (
              <Comment kind="dubious" title="You left the book" />
            ) : (
              <Comment kind="info" title="End of book" body="The engine plays on from here." />
            ))}
        </div>
        <OpeningCard moves={hist} go={go} />
        <MoveList moves={hist} current={hist.length} />
        <div className="flex gap-2 flex-wrap">
          {over && hist.length > startLen && (
            <button className="btn btn-primary" onClick={() => setReviewing(true)}>
              <SearchCheck size={18} aria-hidden="true" />
              Review game
            </button>
          )}
          <button
            className="btn btn-secondary"
            disabled={hist.length <= startLen}
            onClick={takeback}
          >
            <Undo2 size={18} aria-hidden="true" />
            Take back
          </button>
          <button className="btn btn-secondary" onClick={() => setFlipped(!flipped)}>
            <ArrowUpDown size={18} aria-hidden="true" />
            Flip board
          </button>
          {!over && (
            <button className="btn btn-secondary" onClick={() => setResigned(true)}>
              <Flag size={18} aria-hidden="true" />
              Resign
            </button>
          )}
          <button className="btn btn-secondary" onClick={reset}>
            <Plus size={18} aria-hidden="true" />
            New game
          </button>
        </div>
        {opening && (
          <button className="btn btn-ghost" onClick={() => go({ name: 'opening', id: opening.id })}>
            ← {opening.name}
          </button>
        )}
      </div>
    </div>
  )
}
