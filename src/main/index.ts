import { app, shell, BrowserWindow, ipcMain, protocol, net, session } from 'electron'
import { join } from 'path'
import { pathToFileURL } from 'url'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import { autoUpdater } from 'electron-updater'
import icon from '../../resources/icon.png?asset'
import { CSP, mimeFor, resolveAppFile } from './protocol'

// Custom scheme instead of file://, which breaks Workers and the WASM fetch.
protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }
])

const devUrl = is.dev ? process.env['ELECTRON_RENDERER_URL'] : undefined

// One instance only: a second one on the same profile could overwrite saved progress.
if (!app.requestSingleInstanceLock()) app.exit(0) // exit at once, before any window opens
app.on('second-instance', () => {
  const w = BrowserWindow.getAllWindows()[0]
  if (w?.isMinimized()) w.restore()
  w?.focus()
})

function createWindow(): void {
  const mainWindow = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 1000,
    minHeight: 700,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: '#312e2b',
    title: 'OpeningLab',
    ...(process.platform === 'linux' ? { icon } : {}),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      preload: join(__dirname, '../preload/index.js')
    }
  })

  mainWindow.on('ready-to-show', () => mainWindow.show())

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) shell.openExternal(url)
    return { action: 'deny' }
  })

  // Keep the window on the app (or the dev server); never navigate away.
  mainWindow.webContents.on('will-navigate', (e, url) => {
    if (!(devUrl && url.startsWith(devUrl)) && new URL(url).protocol !== 'app:') e.preventDefault()
  })

  mainWindow.loadURL(devUrl ?? 'app://bundle/index.html')
}

// Updates from GitHub Releases. Windows and Linux download them in the background and install on quit;
// the button installs right away. macOS can't install them: Squirrel.Mac only accepts an update signed
// like the running app, and our builds are ad-hoc signed, so there the button downloads the new .dmg.
// shortcut: macOS updates by hand until the app is signed with an Apple Developer ID.
const MAC = process.platform === 'darwin'
const DMG = `https://github.com/gabrielesarria167-ai/opening-lab/releases/latest/download/OpeningLab-mac-${process.arch}.dmg`
let update: { version: string; download: boolean } | null = null

function checkForUpdates(): void {
  autoUpdater.autoDownload = !MAC
  autoUpdater.on(MAC ? 'update-available' : 'update-downloaded', ({ version }) => {
    update = { version, download: MAC }
    for (const w of BrowserWindow.getAllWindows()) w.webContents.send('update', update)
  })
  autoUpdater.on('error', (e) => console.error('update:', e.message)) // offline is fine
  const check = (): void => void autoUpdater.checkForUpdates().catch(() => {})
  check()
  setInterval(check, 60 * 60 * 1000) // so a release also reaches an app left open
}
ipcMain.handle('update-get', () => update)
ipcMain.handle('update-install', () =>
  MAC ? shell.openExternal(DMG) : autoUpdater.quitAndInstall(true, true)
)

app.whenReady().then(() => {
  electronApp.setAppUserModelId('com.openinglab.app')

  // The app needs no camera, mic, location, notifications, etc.: deny everything but writing
  // to the clipboard (Copy PGN in My games). Reading the clipboard stays denied.
  const allowed = (perm: string): boolean => perm === 'clipboard-sanitized-write'
  session.defaultSession.setPermissionRequestHandler((_wc, perm, cb) => cb(allowed(perm)))
  session.defaultSession.setPermissionCheckHandler((_wc, perm) => allowed(perm))

  // The game APIs (My games) ask clients to name themselves and a contact; lichess may refuse otherwise.
  const ua = `OpeningLab/${app.getVersion()} (+https://github.com/gabrielesarria167-ai/opening-lab)`
  session.defaultSession.webRequest.onBeforeSendHeaders(
    { urls: ['https://api.chess.com/*', 'https://lichess.org/*'] },
    ({ requestHeaders }, cb) => cb({ requestHeaders: { ...requestHeaders, 'User-Agent': ua } })
  )

  const root = join(__dirname, '../renderer')
  protocol.handle('app', async (request) => {
    const file = resolveAppFile(root, request.url)
    if (!file) return new Response('Forbidden', { status: 403 })
    try {
      const res = await net.fetch(pathToFileURL(file).toString())
      if (!res.ok) return new Response('Not found', { status: 404 })
      return new Response(res.body, {
        headers: { 'content-type': mimeFor(file), 'content-security-policy': CSP }
      })
    } catch {
      return new Response('Not found', { status: 404 })
    }
  })

  app.on('browser-window-created', (_, window) => optimizer.watchWindowShortcuts(window))

  createWindow()
  if (app.isPackaged) checkForUpdates()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
