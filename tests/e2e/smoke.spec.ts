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

// the main board's squares: small preview boards can be on the page too
const sq = (s: string): ReturnType<Page['locator']> =>
  page.locator(`#main-board-board [data-square="${s}"]`)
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
    // the opening is named from the lichess book (ECO · name)
    await expect(page.locator('.comment-title', { hasText: /^[A-E]\d\d · / })).toBeVisible()
  })

  test('play: the game goes on while you visit another section', async () => {
    const nav = page.getByRole('navigation', { name: 'Main' })
    await nav.getByRole('button', { name: 'Play' }).click()
    await page.getByRole('button', { name: 'New game' }).click()
    await page.getByLabel('Engine level').selectOption('5')
    await page.getByLabel('Your color').selectOption('white')
    await page.getByRole('button', { name: 'Start game' }).click()
    await play(0, 'e4', ['e4'])
    // leave while Stockfish is thinking; it answers in the background
    await nav.getByRole('button', { name: 'Explore' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Explore' })).toBeVisible()
    await nav.getByRole('button', { name: 'Play' }).click()
    await expect(moveList()).toHaveCount(2, { timeout: 10_000 })
    await expect(page.getByText('Your move.', { exact: true })).toBeVisible()
  })

  test('play: Stockfish (level 5) answers within 10 s', async () => {
    await engineAnswers('5', 10_000)
    await expect(page.getByText(/Engine error/)).toHaveCount(0)
  })

  test('review: resign, then the moves are rated and explained', async () => {
    await engineAnswers('1', 5000)
    await page.getByRole('button', { name: 'Resign' }).click()
    await page.getByRole('button', { name: 'Review game' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Game review' })).toBeVisible()
    await expect(page.getByText(/^Accuracy \d+%$/)).toBeVisible({ timeout: 20_000 })
    await page.keyboard.press('ArrowRight')
    await expect(page.locator('.comment-title', { hasText: '1.e4 is a book move' })).toBeVisible()
    // The Cat peeks over the verdict card, with the verdict's face
    await expect(page.locator('.has-cat > svg.cat[data-mood="approving"]')).toBeVisible()
    // optional Gemini explanations ask for the user's own key first
    await expect(page.getByLabel(/Gemini API key/)).toBeVisible()
    await page.getByRole('button', { name: 'Back to game' }).click()
    await expect(page.getByRole('button', { name: 'Review game' })).toBeVisible()
  })

  test('explore: both sides move and the opening is named', async () => {
    await page
      .getByRole('navigation', { name: 'Main' })
      .getByRole('button', { name: 'Explore' })
      .click()
    await play(0, 'd4', ['d4', 'd5'])
    await play(1, 'd5', ['d4', 'd5'])
    await expect(moveList()).toHaveCount(2)
    await expect(page.locator('.comment-title', { hasText: "Queen's Pawn Game" })).toBeVisible()
    await expect(
      page.getByRole('list', { name: 'Possible openings' }).getByText("Queen's Gambit Declined", {
        exact: true
      })
    ).toBeVisible()

    // an opening with a lesson links to Learn
    await page
      .getByRole('list', { name: 'Possible openings' })
      .getByRole('button', { name: "Queen's Gambit Declined", exact: true })
      .click()
    await expect(page.getByRole('button', { name: "← Queen's Gambit" })).toBeVisible()
    // ...at the position we were in
    await expect(page.locator('.comment-title', { hasText: 'Black played 1...d5' })).toBeVisible()
  })

  test('my games: a game loads, its blunder is practised, and it opens in the review', async () => {
    // fake chess.com answers (shaped like the real API), so the test never goes online
    const base = 'https://api.chess.com/pub/player/alice_k/games/'
    const game = {
      url: 'https://www.chess.com/game/live/1',
      uuid: 'g1',
      pgn: '[Result "1-0"]\n\n1. e4 e5 2. Qh5 Nc6 3. Qxe5+ Nxe5 1-0', // 3.Qxe5+ gives the queen away
      rules: 'chess',
      rated: true,
      time_class: 'blitz',
      end_time: Math.floor(Date.now() / 1000) - 3600, // an hour ago: counts in today's results
      white: { username: 'Alice_K', rating: 1500, result: 'win' },
      black: { username: 'bob', rating: 1480, result: 'resigned' }
    }
    let delay = 0 // ms before the fake answers
    let loads = 0 // archive lists asked for: one per load
    await app.context().route(`${base}**`, async (route) => {
      if (route.request().url().endsWith('archives')) loads++
      await new Promise((r) => setTimeout(r, delay))
      await route.fulfill({
        headers: { 'access-control-allow-origin': '*' },
        json: route.request().url().endsWith('archives')
          ? { archives: [`${base}2026/12`] }
          : { games: [game] }
      })
    })
    // puzzles start with the Overview: a fake lichess answer with one real puzzle (public domain)
    await app.context().route('https://lichess.org/api/puzzle/**', (route) =>
      route.fulfill({
        headers: { 'access-control-allow-origin': '*' },
        json: {
          puzzles: [
            {
              game: {
                pgn: 'e4 e6 Nc3 d5 f4 Nc6 Nf3 dxe4 Nxe4 Nf6 Nf2 Bc5 g3 O-O Bg2 Bxf2+ Kxf2 Ng4+ Kg1 Nd4 h3 Nxf3+ Bxf3'
              },
              puzzle: { id: 'SKKa4', rating: 1186, solution: ['d8d4', 'g1f1', 'd4f2'] }
            }
          ]
        }
      })
    )
    await page
      .getByRole('navigation', { name: 'Main' })
      .getByRole('button', { name: 'My games' })
      .click()
    await page.getByLabel('Username').fill('Alice_K')
    await page.getByRole('button', { name: 'Load games' }).click()
    await expect(status('1 rated game of Alice_K')).toBeVisible()
    await expect(
      page.getByText('Alice_K on chess.com · 1 game kept on this computer')
    ).toBeVisible()
    const results = page.getByRole('region', { name: 'Results' })
    await expect(results).toContainText('100% score over 1 game')
    await page.getByRole('radio', { name: 'Openings' }).check({ force: true })
    await expect(page.getByText('No opening played 3 times as White yet.')).toBeVisible()
    await expect(
      page.getByRole('region', { name: 'Where you leave the book' }).getByText(/^No move of yours/)
    ).toBeVisible()
    await page.getByRole('radio', { name: 'Overview' }).check({ force: true })
    // the game is analysed in the background, and its blunder is practised
    const fix = page.getByRole('region', { name: 'Fix your mistakes' })
    await expect(fix.getByRole('status')).toHaveText('1 waiting, from your last game', {
      timeout: 20_000
    })
    await fix.getByRole('button', { name: 'Practise' }).click()
    await expect(page.getByText(/You played 3\.Qxe5\+, a blunder\./)).toBeVisible()
    const blunder = ['e4', 'e5', 'Qh5', 'Nc6', 'Qxe5+']
    await play(4, 'Qxe5+', blunder)
    await expect(comment("That doesn't fix it.")).toBeVisible({ timeout: 10_000 })
    // the board shows the wrong move, then goes back for the second try
    await expect(sq('f1').getByRole('button')).toBeEnabled({ timeout: 3000 })
    await play(4, 'Bc4', blunder)
    await expect(comment('Found · 3.Bc4')).toBeVisible({ timeout: 10_000 })
    await page.getByRole('button', { name: 'Finish round' }).click()
    await expect(comment('Round done: 0 of 1 found')).toBeVisible() // only a first-try find counts
    await page.getByRole('button', { name: 'Back to my games' }).click()
    await expect(fix.getByRole('status')).toHaveText('1 waiting, from your last game')
    // copy as PGN goes through the real clipboard; put back what was there before
    const clip = (): Promise<string> => app.evaluate(({ clipboard }) => clipboard.readText())
    const before = await clip()
    await page
      .getByRole('group', { name: 'Copy PGN' })
      .getByRole('button', { name: 'Latest game' })
      .click()
    await expect(status('Copied the latest game as PGN.')).toBeVisible()
    expect(await clip()).toBe(`${game.pgn}\n`)
    await app.evaluate(({ clipboard }, text) => clipboard.writeText(text), before)
    const row = page.getByRole('button', { name: /^Won against bob \(1480\) as White/ })
    await row.click()
    await expect(page.getByRole('heading', { level: 1, name: 'Game review' })).toBeVisible()
    await expect(page.getByText(/^OpeningLab accuracy \d+%$/)).toBeVisible({ timeout: 20_000 })
    await expect(page.getByLabel(/Gemini API key/)).toBeVisible() // The Cat explains imported games too
    await page.getByRole('button', { name: 'Back to my games' }).click()
    await expect(row).toBeFocused()
    // kept on this computer: the app loads them again when it opens, and until that answers the
    // kept ones show at once
    delay = 3000
    const nav = (name: string): Promise<void> =>
      page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name }).click()
    await page.reload()
    await expect.poll(() => loads).toBe(2) // before visiting My games
    await nav('My games')
    await expect(row).toBeVisible({ timeout: 1000 })
    await expect(page.getByRole('button', { name: 'Refreshing…' })).toBeDisabled()
    await expect(status('1 rated game of Alice_K')).toBeVisible({ timeout: 10_000 })
    // another visit loads nothing; Refresh loads them again
    delay = 0
    await nav('Home')
    await nav('My games')
    await expect(row).toBeVisible()
    expect(loads).toBe(2)
    await page.getByRole('button', { name: 'Refresh' }).click()
    await expect.poll(() => loads).toBe(3)
    await expect(status('1 rated game of Alice_K')).toBeVisible()
  })

  test('puzzles: a lichess puzzle is solved move by move', async () => {
    const card = page.getByRole('region', { name: 'Puzzles' })
    await expect(card.getByRole('status')).toHaveText('Band: normal, about 1500 · 0 solved today') // from a 1500 game
    await card.getByRole('button', { name: 'Solve puzzles' }).click()
    await expect(page.getByText('Find the best move for Black.')).toBeVisible()
    await expect(page.locator('.has-cat > svg.cat[data-mood="attentive"]')).toBeVisible()
    const line =
      'e4 e6 Nc3 d5 f4 Nc6 Nf3 dxe4 Nxe4 Nf6 Nf2 Bc5 g3 O-O Bg2 Bxf2+ Kxf2 Ng4+ Kg1 Nd4 h3 Nxf3+ Bxf3'.split(
        ' '
      )
    await play(23, 'Qd4+', line)
    await expect(comment('Best move · 12...Qd4+')).toBeVisible()
    await expect(sq('d4').getByRole('button')).toBeEnabled({ timeout: 3000 }) // White answered 13.Kf1
    await play(25, 'Qf2#', [...line, 'Qd4+', 'Kf1'])
    await expect(comment('Solved · 13...Qf2#')).toBeVisible()
    await expect(page.locator('.has-cat > svg.cat[data-mood="impressed"]')).toBeVisible()
    await page.getByRole('button', { name: 'Back to my games' }).click()
    await expect(card.getByRole('status')).toContainText('1 solved today')
  })

  test('no console errors', async () => {
    expect(errors).toEqual([])
  })
})
