import { _electron, expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { Chess } from 'chess.js'
import { mkdtempSync, readdirSync, readFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'

type Note = { why: string; hint?: string; alts?: { san: string; verdict: string; why: string }[] }
type Line = { id: string; name: string; moves: string }

// Read Caro-Kann straight from the data files (parts with the same id merge, as in src/renderer/src/data).
const dir = join(__dirname, '../../src/renderer/src/data/openings')
const parts = readdirSync(dir)
  .filter((f) => f.endsWith('.json'))
  .map((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')))
  .filter((p) => p.id === 'caro-kann')
const name: string = parts.find((p) => p.name)!.name
const line: Line = parts.flatMap((p) => p.lines ?? [])[0]
const notes: Record<string, Note> = Object.assign({}, ...parts.map((p) => p.notes ?? {}))
const moves = line.moves.trim().split(/\s+/)

/** from/to squares of `san` after the first `ply` moves of `moves`. */
function squares(ply: number, san: string, path = moves): { from: string; to: string } {
  const c = new Chess()
  for (const m of path.slice(0, ply)) c.move(m)
  const m = c.move(san)
  return { from: m.from, to: m.to }
}

let app: ElectronApplication
let page: Page
const errors: string[] = []

const sq = (s: string): ReturnType<Page['locator']> => page.locator(`[data-square="${s}"]`)
async function play(ply: number, san: string, path = moves): Promise<void> {
  const { from, to } = squares(ply, san, path)
  await sq(from).click()
  await sq(to).click()
}
const moveList = (): ReturnType<Page['locator']> => page.locator('.move-list button')
const status = (text: string | RegExp): ReturnType<Page['locator']> =>
  page.getByRole('status').filter({ hasText: text })
// Comment cards split sentences into blocks, so match on the card instead of one text node
// Match the first sentence without **bold** / __underline__ markers, as rendered.
const comment = (text: string): ReturnType<Page['locator']> =>
  page.locator('.comment', { hasText: text.replace(/\*\*|__/g, '').split(/(?<=[.!?])\s+/)[0] })
const yourMove = (): ReturnType<Page['locator']> =>
  page.getByText('Your move. What does the position ask for?')

test.describe.serial('OpeningLab smoke', () => {
  test.beforeAll(async () => {
    // OPENINGLAB_EXE = packaged binary; otherwise the built out/main via `electron .`. Throwaway profile.
    const exe = process.env.OPENINGLAB_EXE
    const profile = `--user-data-dir=${mkdtempSync(join(tmpdir(), 'openinglab-e2e-'))}`
    app = await _electron.launch(
      exe ? { executablePath: exe, args: [profile] } : { args: ['.', profile] }
    )
    page = await app.firstWindow()
    page.on('console', (m) => m.type() === 'error' && errors.push(`console: ${m.text()}`))
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
  })
  test.afterAll(async () => app?.close())

  test('home lists openings', async () => {
    expect(page.url()).toBe('app://bundle/index.html')
    await expect(page.getByRole('heading', { level: 1, name: 'Openings' })).toBeVisible()
    await expect(page.getByRole('button', { name: new RegExp(name) })).toBeVisible()
  })

  test('opening page', async () => {
    await page.getByRole('button', { name: new RegExp(name) }).click()
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
    await expect(page.getByText('Typical middlegame')).toBeVisible()
  })

  test('learn steps with → and shows the why', async () => {
    await page.locator('summary', { hasText: line.name }).click()
    await page.getByRole('button', { name: 'Learn', exact: true }).click()
    await expect(page.getByRole('heading', { level: 1, name: line.name })).toBeVisible()
    await page.keyboard.press('ArrowRight')
    await expect(comment(notes[moves[0]].why)).toBeVisible()
    await page.keyboard.press('ArrowRight')
    await expect(comment(notes[moves.slice(0, 2).join(' ')].why)).toBeVisible()
  })

  test('drill: book move, alt verdict, engine-checked mistake, hints', async () => {
    await page.getByRole('button', { name: `← ${name}` }).click()
    await page.locator('summary', { hasText: line.name }).click()
    await page.getByRole('button', { name: 'Drill this line' }).click()

    // Caro-Kann is drilled as Black: White's book move comes first, then ours.
    await expect(moveList()).toHaveCount(1)
    await expect(yourMove()).toBeVisible()
    await play(1, moves[1])
    await expect(status(/^Book move/)).toBeVisible()
    await expect(moveList()).toHaveCount(3) // opponent replied
    await expect(yourMove()).toBeVisible()

    // A listed alternative: its verdict word and why are shown, then the board resets.
    const alts = notes[moves.slice(0, 4).join(' ')].alts!
    const alt = alts.find((a) => a.verdict !== 'good') ?? alts[0]
    await play(3, alt.san)
    const verdict = { good: 'Good', dubious: 'Dubious', mistake: 'Mistake' }[alt.verdict]
    await expect(status(new RegExp(`^${verdict}`))).toContainText(alt.why)
    await expect(page.getByRole('button', { name: /^Hint/ })).toBeEnabled({ timeout: 5000 }) // attempt cleared

    // An unknown bad move (hangs the g-pawn to Bxg5): Stockfish judges it.
    await play(3, 'g5')
    await expect(status(/loses about|engine thinks/)).toBeVisible({ timeout: 15_000 })

    // Hints escalate: idea text (never the move), then the piece, then the move.
    const hint = page.getByRole('button', { name: /^Hint/ })
    const bookMove = page.getByText(`Book move: ${moves[3]}`)
    const from = squares(3, moves[3]).from
    await hint.click()
    await expect(comment(notes[moves.slice(0, 4).join(' ')].hint!)).toBeVisible()
    await expect(bookMove).toHaveCount(0)
    await hint.click()
    await expect(page.getByText('The highlighted piece moves.')).toBeVisible()
    // react-chessboard puts squareStyles on the square's last inner div
    await expect(sq(from).locator(':scope > div').last()).toHaveCSS(
      'box-shadow',
      /rgb\(77, 195, 234\)/
    )
    await expect(bookMove).toHaveCount(0)
    await hint.click()
    await expect(bookMove).toBeVisible()
    await expect(page.locator('#main-board-board svg path')).not.toHaveCount(0) // arrow drawn
    await expect(hint).toBeDisabled()

    await play(3, moves[3])
    await expect(status(/^Book move/)).toBeVisible()
    await expect(moveList()).toHaveCount(5)
  })

  async function engineAnswers(level: string, timeout: number): Promise<void> {
    await page
      .getByRole('navigation', { name: 'Main' })
      .getByRole('button', { name: 'Play' })
      .click()
    if (await page.getByRole('button', { name: 'New game' }).isVisible())
      await page.getByRole('button', { name: 'New game' }).click()
    await page.getByLabel('Engine level').selectOption(level)
    await page.getByLabel('Your color').selectOption('white')
    await page.getByRole('button', { name: 'Start game' }).click()
    await play(0, 'e4', ['e4'])
    await expect(moveList()).toHaveCount(2, { timeout })
    await expect(page.getByText('Your move.', { exact: true })).toBeVisible()
  }

  test('play: own engine (level 1) answers', async () => {
    await engineAnswers('1', 5000)
  })

  test('play: Stockfish (level 5) answers within 10 s', async () => {
    await engineAnswers('5', 10_000)
    await expect(page.getByText(/Engine error/)).toHaveCount(0)
  })

  test('no console errors', async () => {
    expect(errors).toEqual([])
  })
})
