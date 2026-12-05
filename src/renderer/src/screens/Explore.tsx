import { Chess } from 'chess.js'
import { ArrowUpDown, RotateCcw } from 'lucide-react'
import { useMemo, useState } from 'react'
import Board, { type Move } from '../components/Board'
import MoveList from '../components/MoveList'
import OpeningCard from '../components/OpeningCard'
import PlyNav from '../components/PlyNav'
import type { Go } from '../lib/route'

/** A free board: you move both sides, and the opening is named as you go. */
export default function Explore({ go }: { go: Go }): React.JSX.Element {
  const [moves, setMoves] = useState<string[]>([])
  const [ply, setPly] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const shown = useMemo(() => moves.slice(0, ply), [moves, ply])
  const game = useMemo(() => {
    const c = new Chess()
    for (const m of shown) c.move(m)
    return c
  }, [shown])
  const last = game.history({ verbose: true }).at(-1)
  const side = game.turn() === 'w' ? 'White' : 'Black'

  const onMove = (m: Move): void => {
    try {
      const san = new Chess(game.fen()).move(m).san
      // the same move as the line already has keeps the rest of it; another move starts a new line
      if (moves[ply] !== san) setMoves([...shown, san])
      setPly(ply + 1)
    } catch {
      /* illegal */
    }
  }

  return (
    <div className="max-w-6xl mx-auto grid gap-6 grid-cols-[minmax(0,1fr)_360px]">
      <div className="flex flex-col items-start gap-3">
        <Board
          fen={game.fen()}
          orientation={flipped ? 'black' : 'white'}
          movable={game.isGameOver() ? null : game.turn()}
          lastMove={last ?? null}
          onMove={onMove}
        />
        <PlyNav ply={ply} max={moves.length} setPly={setPly} />
      </div>
      <div className="space-y-4 overflow-auto max-h-[calc(100vh-5rem)]">
        <h1 className="font-display text-3xl">Explore</h1>
        <div className="card p-4" aria-live="polite">
          <p className="font-bold">
            {game.isCheckmate()
              ? `Checkmate. ${side === 'White' ? 'Black' : 'White'} wins.`
              : game.isDraw()
                ? 'Draw.'
                : `${side} to move.`}
          </p>
          {ply === 0 && (
            <p className="text-muted text-sm mt-1">
              Play the moves for both sides. The opening is named as you go.
            </p>
          )}
        </div>
        <OpeningCard moves={shown} go={go} />
        <MoveList moves={moves} current={ply} onSelect={setPly} />
        <div className="flex gap-2 flex-wrap">
          <button className="btn btn-secondary" onClick={() => setFlipped(!flipped)}>
            <ArrowUpDown size={18} aria-hidden="true" />
            Flip board
          </button>
          <button
            className="btn btn-secondary"
            disabled={!moves.length}
            onClick={() => {
              setMoves([])
              setPly(0)
            }}
          >
            <RotateCcw size={18} aria-hidden="true" />
            Reset
          </button>
        </div>
      </div>
    </div>
  )
}
