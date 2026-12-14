import { Chess, type Square } from 'chess.js'
import { Chessboard, defaultArrowOptions } from 'react-chessboard'
import { useId, useMemo, useState } from 'react'

export type Move = { from: string; to: string; promotion?: string }
type Props = {
  fen: string
  orientation: 'white' | 'black'
  /** Which color may move; null = read only. */
  movable?: 'w' | 'b' | null
  lastMove?: { from: string; to: string } | null
  arrows?: { from: string; to: string; color?: string }[]
  marks?: Record<string, string> // square -> css color (outline highlight)
  onMove?: (m: Move) => void
  /** Fixed pixel width (small preview boards). */
  size?: number
}

const tint = (v: string): string => `linear-gradient(var(${v}), var(${v}))`
const dot = 'radial-gradient(circle closest-side, var(--move-dot) 33%, transparent 35%)'
const ring =
  'radial-gradient(circle closest-side, transparent 84%, var(--move-dot) 86% 100%, transparent 101%)'

export default function Board({
  fen,
  orientation,
  movable = null,
  lastMove,
  arrows = [],
  marks = {},
  onMove,
  size
}: Props): React.JSX.Element {
  // selection belongs to one position: a new fen clears it without an effect
  const [picked, setPicked] = useState<{ fen: string; sq: string } | null>(null)
  const sel = picked?.fen === fen ? picked.sq : null
  const setSel = (sq: string | null): void => setPicked(sq ? { fen, sq } : null)
  const game = useMemo(() => new Chess(fen), [fen])
  const uid = useId().replace(/:/g, '') // small previews can share a screen

  const legal = (from: string): { to: string; capture: boolean }[] =>
    game
      .moves({ square: from as Square, verbose: true })
      .map((m) => ({ to: m.to, capture: !!m.captured }))
  const mine = (sq: string): boolean => {
    const p = game.get(sq as Square)
    return !!p && p.color === movable && game.turn() === movable
  }
  const tryMove = (from: string, to: string): boolean => {
    if (!movable || game.turn() !== movable) return false
    if (!legal(from).some((m) => m.to === to)) return false
    setSel(null)
    onMove?.({ from, to, promotion: 'q' }) // auto-queen
    return true
  }

  const squareStyles: Record<string, React.CSSProperties> = {}
  if (lastMove)
    for (const s of [lastMove.from, lastMove.to])
      squareStyles[s] = { backgroundImage: tint('--sq-last-move') }
  for (const [s, c] of Object.entries(marks))
    squareStyles[s] = { boxShadow: `inset 0 0 0 4px ${c}` }
  if (sel) {
    squareStyles[sel] = { backgroundImage: tint('--sq-selected') }
    for (const m of legal(sel)) {
      const under = squareStyles[m.to]?.backgroundImage
      squareStyles[m.to] = {
        ...squareStyles[m.to],
        backgroundImage: [m.capture ? ring : dot, under].filter(Boolean).join(', ')
      }
    }
  }

  return (
    <div
      className="aspect-square"
      style={{ width: size ? `${size}px` : 'min(100%, calc(100vh - 7rem))' }}
      aria-hidden={size ? true : undefined} // previews are decorative: the text beside them says what they show
    >
      <Chessboard
        options={{
          id: size ? `preview-${uid}` : 'main-board',
          showNotation: !size, // coordinates are unreadable on small previews
          position: fen,
          boardOrientation: orientation,
          allowDragging: !!movable,
          canDragPiece: ({ square }) => !!square && mine(square),
          lightSquareStyle: { backgroundColor: 'var(--board-light)' },
          darkSquareStyle: { backgroundColor: 'var(--board-dark)' },
          squareStyles,
          animationDurationInMs: 150,
          dropSquareStyle: { boxShadow: 'inset 0 0 0 4px var(--sq-hover)' },
          darkSquareNotationStyle: { color: 'var(--board-light)', fontWeight: 700 },
          lightSquareNotationStyle: { color: 'var(--board-dark)', fontWeight: 700 },
          boardStyle: { borderRadius: 'var(--radius-card)', boxShadow: 'var(--shadow-card)' },
          allowDrawingArrows: false,
          arrowOptions: { ...defaultArrowOptions, opacity: 0.8 },
          // SVG attributes: hex only, no var()
          arrows: arrows.map((a) => ({
            startSquare: a.from,
            endSquare: a.to,
            color: a.color ?? '#ffaa00'
          })),
          onPieceDrop: ({ sourceSquare, targetSquare }) =>
            !!targetSquare && tryMove(sourceSquare, targetSquare),
          onSquareClick: ({ square }) => {
            if (sel && sel !== square && tryMove(sel, square)) return
            setSel(mine(square) && sel !== square ? square : null)
          }
        }}
      />
    </div>
  )
}
