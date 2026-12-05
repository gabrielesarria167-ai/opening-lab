import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'

type Update = { version: string; download: boolean }

// The page's only bridge to the main process: app updates.
contextBridge.exposeInMainWorld('updates', {
  /** Calls `fn` once a newer version is ready (or, on macOS, available to download). */
  onUpdate(fn: (u: Update) => void): () => void {
    const h = (_e: IpcRendererEvent, u: Update): void => fn(u)
    ipcRenderer.on('update', h)
    // it may have been found before the page subscribed
    ipcRenderer.invoke('update-get').then((u: Update | null) => u && fn(u))
    return () => ipcRenderer.removeListener('update', h)
  },
  install: (): Promise<void> => ipcRenderer.invoke('update-install')
})
