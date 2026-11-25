import { app, shell, BrowserWindow, protocol, net } from 'electron'
import { join } from 'path'
import { pathToFileURL } from 'url'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png?asset'
import { mimeFor, resolveAppFile } from './protocol'

// Custom scheme instead of file://, which breaks Workers and the WASM fetch.
protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }
])

const devUrl = is.dev ? process.env['ELECTRON_RENDERER_URL'] : undefined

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
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true }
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

app.whenReady().then(() => {
  electronApp.setAppUserModelId('com.openinglab.app')

  const root = join(__dirname, '../renderer')
  protocol.handle('app', async (request) => {
    const file = resolveAppFile(root, request.url)
    if (!file) return new Response('Forbidden', { status: 403 })
    try {
      const res = await net.fetch(pathToFileURL(file).toString())
      if (!res.ok) return new Response('Not found', { status: 404 })
      return new Response(res.body, { headers: { 'content-type': mimeFor(file) } })
    } catch {
      return new Response('Not found', { status: 404 })
    }
  })

  app.on('browser-window-created', (_, window) => optimizer.watchWindowShortcuts(window))

  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
