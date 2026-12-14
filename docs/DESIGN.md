# OpeningLab design brief

The look: simple, dark and flat, with heavy display type and one chunky green call to action per screen. It is inspired by the feel of chess.com, but it is not a copy.
The source of truth is `src/renderer/src/styles/tokens.css` (values) plus `components.css` (classes). Use the tokens. Do not hard-code hex values in components.

## Palette

| Token | Hex | Use |
|---|---|---|
| `--bg` | `#312E2B` | App background |
| `--panel` | `#262421` | Nav rail, `.card`, side panel |
| `--panel-2` | `#3C3A37` | `.panel`, inputs, progress tracks, `.kbd` |
| `--panel-hover` | `#2C2A27` | Hover on clickable cards |
| `--border` / `--border-hover` | `rgba(255,255,255,.10)` / `.25` | Dividers, card hover outline (Tailwind: `border-border`) |
| `--text` | `#FFFFFF` | Body and headings |
| `--muted` | `#BABABA` | Secondary text, move numbers, idle nav items |
| `--accent` | `#81B64C` | Progress fill, active markers, focus ring, `text-accent` |
| `--accent-top` → `--accent-bottom` | `#5D9948` → `#4A833B` | `.btn-primary` face gradient |
| `--accent-shadow` | `#305730` | `.btn-primary` 4px bottom edge |
| `--accent-hi` | `#B2E068` | Green text on green tint (badge) |
| `--good` | `#81B64C` | Book / correct |
| `--dubious` | `#F7C631` | Playable but not book |
| `--mistake` | `#FF6352` | Wrong move / blunder |
| `--info` | `#4DC3EA` | Informational accents, hint ring |

Contrast (WCAG AA, checked). `--text` and `--muted` pass 4.5:1 on all three surfaces (the lowest is muted on panel-2, at 5.8:1). `--good` scores 4.7 to 6.4. `--dubious` scores 7 or more. `--mistake` scores 4.6 on `--bg` and 5.3 on `--panel`, but only 3.9 on `--panel-2`: don't put red body text on `.panel`. White on the button green is only 3.1 to 4.6:1 (hover top to bottom), so `.btn-primary` labels are 20px/800, which counts as large text (3:1 needed). Never shrink a primary label below 18.67px bold. Use `.btn-secondary` for small actions.

## Typography

- **Display font:** Figtree Variable (`@fontsource-variable/figtree`, OFL), used through `--font-display` / `font-display`. Headings, buttons, nav items and badges use it. `h1`–`h3` and `.font-display` default to weight 800.
- **Body font:** the system UI stack, through `--font-body`.

| Role | Size / line height | Weight | Tailwind |
|---|---|---|---|
| Display (opening name hero) | 36 / 40 | 800 | `font-display text-4xl` |
| h1 (screen title) | 30 / 36 | 800 | `text-3xl` on `<h1>` |
| h2 (section) | 20 / 28 | 800 | `text-xl` on `<h2>` |
| h3 (card title, panel title) | 16 / 24 | 800 | `font-display text-base` |
| Body (notes, explanations) | 16 / 24 | 400 | `text-base` |
| Small (meta, move list) | 14 / 20 | 400–600 | `text-sm` |
| Caption (progress label) | 12 / 16 | 400 | `text-xs` |
| Button | 16 (primary 20) | 700 (primary 800) | built into `.btn` |

## Spacing and radii

The base unit is 4px. Use the Tailwind steps 1, 2, 3, 4, 6 and 8 (4–32px).
- Card padding is `p-4` (16px).
- Panel and feedback padding is `p-3` (12px).
- The gap between stacked blocks is `space-y-3`/`space-y-4`.
- The page padding is `p-6` (24px).

| Token | Value | Use |
|---|---|---|
| `--radius-chip` | 3px | Badges, `.kbd`, `.move` |
| `--radius-card` | 5px | `.card`, `.panel`, `.nav-item`, feedback |
| `--radius-btn` | 10px | `.btn`, modals |
| `--shadow-card` | 2-layer soft drop | Cards, secondary buttons |
| `--shadow-pop` | `0 8px 24px rgba(0,0,0,.65)` | Modals, popovers |

## Layout (1280×860 window)

```
┌ nav-rail 208px (w-52, --panel) ┬ main, p-6 ───────────────────────────────────┐
│ OpeningLab (font-display xl)   │ ┌ board 640×640 ────────┐ 24 ┌ side 360px ──┐ │
│ ▌Home        ← active          │ │                       │    │ title, badge │ │
│  White openings                │ │                       │    │ card: prompt │ │
│  Black openings                │ │                       │    │ feedback     │ │
│  Play                          │ └───────────────────────┘    │ move-list    │ │
└────────────────────────────────┴──────────────────────────────┴──────────────┘
```

- Content width is 1280 − 208 − 48 = 1024. Use `grid-cols-[640px_360px] gap-6` (or `minmax(0,1fr)_360px`), which gives a 640px board with 80px squares.
- The height left over is 860 − 48 = 812, so the board fits with room for a title row. Keep the existing `min(100%, calc(100vh - 7rem))` cap, so smaller windows shrink the board.
- The board sits on the left and the side panel scrolls on its own (`overflow-auto`). The nav rail is full height and doesn't scroll with content.
- Side-panel order: title and meta, then the primary prompt card with its CTA, then feedback, then the "why" panel, then the move list.
- Note: `src/main/index.ts` currently opens at 900×670. To get this layout, set it to 1280×860 (a sensible minimum is 1024×720).

## States

- **Hover:** `.btn-primary` lightens its gradient. `.btn-secondary` and `.btn-ghost` add `--overlay-hover` (white 8%). A clickable `.card` goes to `--panel-hover` with a 1px `--border-hover` ring. `.nav-item` darkens (black 20%) and its text turns white.
- **Active / pressed:** `.btn-primary` moves down 3px and its 4px edge collapses to 1px. `.btn-secondary` moves down 1px.
- **Current / selected:** `.nav-item.active` (or `[aria-current=page]`) gets white text at weight 800, a black 30% background and a 3px green bar on the left. `.move.active` gets weight 800, a white 16% fill and a 2px underline. Every selected state also changes shape or weight, never color alone.
- **Disabled:** `.btn:disabled` drops to 45% opacity with a `not-allowed` cursor, and hover and press are suppressed. A `.move:disabled` (a read-only list) keeps its normal look and uses a default cursor.
- **Focus:** a global `:focus-visible` draws a 2px `--focus-ring` (green) outline with a 2px offset. It sits on the background, so it stays visible next to green buttons. Contrast is ≥5.6:1 on `--bg` and `--panel`. Never write `outline: none` without a replacement.
- **Motion:** 120ms `--ease` on color, shadow and transform only. Transitions turn off under `prefers-reduced-motion`.
- **Live text:** feedback boxes are `role="status"`. Keep text in `--text` and let the tint and thin border carry the tone. Begin the message with a word ("Book move", "Mistake"), so the meaning doesn't depend on color.

## Board (react-chessboard 5)

| Element | Value |
|---|---|
| Light / dark squares | `--board-light #EBECD0` / `--board-dark #739552` |
| Last move | `--sq-last-move` = yellow `rgba(255,255,51,.5)` overlay (gives #F5F682 / #B9CA42) |
| Selected square | `--sq-selected` = same yellow at .65 |
| Legal-move dot | `--move-dot` black 20%, a centered dot about 33% of the square |
| Capture ring | the same color, as a full-square ring about 7% of the square thick |
| Drop target | `inset 0 0 0 4px var(--sq-hover)` (white 65%) |
| "This piece moves" hint | `inset 0 0 0 4px var(--sq-hint)` (blue `#4DC3EA`) |
| Arrows | `#FFAA00` at opacity .8 (book alternatives in `#81B64C`) |
| Coordinates | Swapped square colors, weight 700 |

`squareStyles` replaces the square's background, so overlays have to be gradient layers on `backgroundImage`. Then the square color shows through:

```ts
const tint = (v: string) => `linear-gradient(var(${v}), var(${v}))`
const dot  = 'radial-gradient(circle closest-side, var(--move-dot) 33%, transparent 35%)'
const ring = 'radial-gradient(circle closest-side, transparent 84%, var(--move-dot) 86% 100%, transparent 101%)'

squareStyles[sq] = { backgroundImage: tint('--sq-last-move') }            // last move
squareStyles[sel] = { backgroundImage: tint('--sq-selected') }            // selected
squareStyles[to] = { backgroundImage: [capture ? ring : dot, squareStyles[to]?.backgroundImage].filter(Boolean).join(', ') } // dot on top
squareStyles[hintSq] = { boxShadow: 'inset 0 0 0 4px var(--sq-hint)' }

options={{
  lightSquareStyle: { backgroundColor: 'var(--board-light)' },
  darkSquareStyle:  { backgroundColor: 'var(--board-dark)' },
  dropSquareStyle:  { boxShadow: 'inset 0 0 0 4px var(--sq-hover)' },
  darkSquareNotationStyle:  { color: 'var(--board-light)', fontWeight: 700 },
  lightSquareNotationStyle: { color: 'var(--board-dark)',  fontWeight: 700 },
  arrowOptions: { ...defaultArrowOptions, opacity: 0.8 },
  arrows: [{ startSquare, endSquare, color: '#ffaa00' }], // SVG attributes: use hex, not var()
  boardStyle: { borderRadius: 'var(--radius-card)', boxShadow: 'var(--shadow-card)' },
}}
```

Keep the library's default pieces, or use another openly licensed set.

## Component classes

| Class | Use |
|---|---|
| `.btn` | Base for every button: display font, 44px min height, 10px radius |
| `.btn-primary` | The one main action per view (Start drill, Next line). Chunky green with a pressed state |
| `.btn-secondary` | Other actions (Hint, Learn, Restart) |
| `.btn-ghost` | Low-emphasis actions (Back, Skip, toolbar icons) |
| `.card` | Dark block on `--bg`: opening tiles, prompt cards, settings. Hover styles apply on `button.card`/`a.card` |
| `.panel` | Lighter tile, used on its own or inside a card: notes, plans, `<details>` lines |
| `.badge-main` / `.badge-sideline` / `.badge-trap` | Uppercase line-type chip: green, blue, red tint |
| `.move-list`, `.move`, `.move.active` | SAN move chips, with a heavy, underlined current move |
| `.feedback-good` / `-dubious` / `-mistake` | Drill result box: tinted fill plus a thin tone border, white text |
| `.nav-rail`, `.nav-item`, `.nav-item.active` | The left navigation |
| `.kbd` | Keyboard hint (← →) |
| `.segmented` | A choice of 2-3 options as a radio group (My games site, view and results period). The checked label turns white, weight 800, on `--panel` with the card shadow |
| `.field` | Text input: 44px high, `--panel-2` fill, 1px `--border` (`--border-hover` on hover) |
| `.list-row` | A clickable row inside a `.card` list (`divide-y divide-border`). Hover is `--panel-hover`; the focus ring is drawn inside the row |

## What not to copy

- Never copy the chess.com name, logo, pawn mark, wordmark or "Chess Sans" font. OpeningLab uses Figtree.
- Never copy their icon font ("Chess V3") or icons. Use a generic open icon set, or text.
- Never copy their piece sets, board textures, theme backgrounds, sounds, bot avatars, illustrations or coach characters. Don't download any of their assets.
- Never copy their page structure word for word, their marketing copy, or their names for features (e.g. "Game Review", "Brilliant !!" move classifications).
- The shared green, the dark warm grays and the classic green/cream board are generic conventions, and that is what we borrow. The identity stays OpeningLab's.
