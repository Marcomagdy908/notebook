import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { app, BrowserWindow, dialog, ipcMain, net, protocol, shell } from 'electron'
import { closeDatabase, getDatabase, initDatabase } from './db'
import { getWorkspaceSnapshot, registerPageIpcHandlers } from './ipc/pages.ipc'
import { registerAssetIpcHandlers } from './ipc/assets.ipc'

const currentDir =
  typeof __dirname !== 'undefined' ? __dirname : path.dirname(fileURLToPath(import.meta.url))

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'media',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true
    }
  }
])

let mainWindow: BrowserWindow | null = null

function getConfigPath(): string {
  return path.join(app.getPath('userData'), 'notebook-config.json')
}

function loadSavedDbPath(): string {
  const defaultDbPath = path.join(app.getPath('userData'), 'notebook.db')
  try {
    const raw = fs.readFileSync(getConfigPath(), 'utf-8')
    const parsed = JSON.parse(raw) as { dbPath?: string }
    if (parsed.dbPath && fs.existsSync(parsed.dbPath)) {
      return parsed.dbPath
    }
  } catch {
    // Use default DB path
  }
  return defaultDbPath
}

function saveDbPathPreference(dbPath: string): void {
  try {
    fs.writeFileSync(getConfigPath(), JSON.stringify({ dbPath }, null, 2), 'utf-8')
  } catch {
    // Ignore preference persistence errors
  }
}

function createWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1320,
    height: 860,
    minWidth: 820,
    minHeight: 560,
    frame: false,
    title: 'Notebook',
    backgroundColor: '#FFFFFF',
    show: false,
    webPreferences: {
      preload: path.join(currentDir, '../preload/index.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      plugins: true
    }
  })

  win.once('ready-to-show', () => {
    win.show()
  })

  win.on('maximize', () => {
    win.webContents.send('window:maximized-changed', true)
  })
  win.on('unmaximize', () => {
    win.webContents.send('window:maximized-changed', false)
  })

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) {
      void shell.openExternal(url)
    }
    return { action: 'deny' }
  })

  if (!app.isPackaged && process.env['ELECTRON_RENDERER_URL']) {
    void win.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    void win.loadFile(path.join(currentDir, '../renderer/index.html'))
  }

  mainWindow = win
  win.on('closed', () => {
    if (mainWindow === win) {
      mainWindow = null
    }
  })

  return win
}

function registerSystemIpcHandlers(): void {
  ipcMain.handle('window:minimize', () => {
    mainWindow?.minimize()
  })

  ipcMain.handle('window:toggleMaximize', (): boolean => {
    if (!mainWindow) return false
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize()
      return false
    }
    mainWindow.maximize()
    return true
  })

  ipcMain.handle('window:close', () => {
    mainWindow?.close()
  })

  ipcMain.handle('window:isMaximized', (): boolean => {
    return mainWindow?.isMaximized() ?? false
  })

  ipcMain.handle('window:setZoomFactor', (_event, factor: number): number => {
    const clamped = Math.min(2.0, Math.max(0.6, Number(factor) || 1.0))
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.setZoomFactor(clamped)
    }
    return clamped
  })

  ipcMain.handle('window:getZoomFactor', (): number => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      return mainWindow.webContents.getZoomFactor()
    }
    return 1.0
  })

  ipcMain.handle('notebook:exportFile', async (): Promise<string | null> => {
    const win = mainWindow
    const options: Electron.SaveDialogOptions = {
      title: 'Export Notebook Database',
      defaultPath: 'workspace.notebook',
      filters: [
        { name: 'Notebook Database', extensions: ['notebook', 'sqlite', 'db'] }
      ]
    }
    const result = win
      ? await dialog.showSaveDialog(win, options)
      : await dialog.showSaveDialog(options)

    if (result.canceled || !result.filePath) return null
    const { sqlite } = getDatabase()
    await sqlite.backup(result.filePath)
    return result.filePath
  })

  ipcMain.handle('notebook:openFile', async () => {
    const win = mainWindow
    const options: Electron.OpenDialogOptions = {
      title: 'Open Notebook Database',
      properties: ['openFile'],
      filters: [
        { name: 'Notebook Database', extensions: ['notebook', 'sqlite', 'db'] }
      ]
    }
    const result = win
      ? await dialog.showOpenDialog(win, options)
      : await dialog.showOpenDialog(options)

    if (result.canceled || result.filePaths.length === 0) return null
    const filePath = result.filePaths[0]
    initDatabase(filePath)
    saveDbPathPreference(filePath)
    return getWorkspaceSnapshot()
  })
}

app.whenReady().then(() => {
  const assetsDir = path.join(app.getPath('userData'), 'assets')
  fs.mkdirSync(assetsDir, { recursive: true })

  protocol.handle('media', (request) => {
    try {
      const parsed = new URL(request.url)
      const rawName =
        parsed.hostname === 'assets' || parsed.hostname === 'localhost'
          ? parsed.pathname
          : parsed.hostname || parsed.pathname
      const safeFileName = path.basename(decodeURIComponent(rawName))
      if (!safeFileName || safeFileName === '.' || safeFileName === '..') {
        return new Response('Not Found', { status: 404 })
      }
      const resolvedPath = path.join(assetsDir, safeFileName)
      const rel = path.relative(assetsDir, resolvedPath)
      if (rel.startsWith('..') || path.isAbsolute(rel) || !fs.existsSync(resolvedPath)) {
        return new Response('Not Found', { status: 404 })
      }
      return net.fetch(pathToFileURL(resolvedPath).toString())
    } catch {
      return new Response('Bad Request', { status: 400 })
    }
  })

  initDatabase(loadSavedDbPath())
  registerPageIpcHandlers()
  registerAssetIpcHandlers(assetsDir, () => mainWindow)
  registerSystemIpcHandlers()
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

app.on('will-quit', () => {
  closeDatabase()
})
