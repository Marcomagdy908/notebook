import { randomUUID } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { BrowserWindow, dialog, ipcMain } from 'electron'
import type { SaveAssetBufferInput } from '../../src/shared/types'

const MIME_TO_EXT: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/svg+xml': 'svg',
  'image/bmp': 'bmp',
  'image/avif': 'avif',
  'application/pdf': 'pdf',
  'text/plain': 'txt',
  'text/markdown': 'md'
}

function resolveExtension(fileName?: string, mimeType?: string): string {
  if (fileName) {
    const ext = path.extname(fileName).replace('.', '').toLowerCase()
    if (ext && /^[a-z0-9]{1,10}$/.test(ext)) {
      return ext
    }
  }
  if (mimeType && MIME_TO_EXT[mimeType.toLowerCase()]) {
    return MIME_TO_EXT[mimeType.toLowerCase()]
  }
  return 'bin'
}

export function registerAssetIpcHandlers(
  assetsDir: string,
  getWindow: () => BrowserWindow | null
): void {
  fs.mkdirSync(assetsDir, { recursive: true })

  ipcMain.handle(
    'assets:saveBuffer',
    (_event, input: SaveAssetBufferInput): { url: string; fileName: string } => {
      const ext = resolveExtension(input.fileName, input.mimeType)
      const storedName = `${randomUUID()}.${ext}`
      const targetPath = path.join(assetsDir, storedName)
      const buffer = Buffer.from(input.bytes)
      fs.writeFileSync(targetPath, buffer)

      return {
        url: `media://assets/${storedName}`,
        fileName: input.fileName || storedName
      }
    }
  )

  ipcMain.handle('assets:pickImage', async (): Promise<string | null> => {
    const win = getWindow()
    const options: Electron.OpenDialogOptions = {
      title: 'Choose Cover or Image',
      properties: ['openFile'],
      filters: [
        {
          name: 'Images',
          extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg', 'avif']
        }
      ]
    }
    const result = win
      ? await dialog.showOpenDialog(win, options)
      : await dialog.showOpenDialog(options)

    if (result.canceled || result.filePaths.length === 0) return null

    const sourcePath = result.filePaths[0]
    const ext = resolveExtension(sourcePath)
    const storedName = `${randomUUID()}.${ext}`
    fs.copyFileSync(sourcePath, path.join(assetsDir, storedName))

    return `media://assets/${storedName}`
  })

  ipcMain.handle(
    'assets:pickPdf',
    async (): Promise<{ url: string; fileName: string; fileSize: number } | null> => {
      const win = getWindow()
      const options: Electron.OpenDialogOptions = {
        title: 'Choose PDF Document',
        properties: ['openFile'],
        filters: [{ name: 'PDF Documents', extensions: ['pdf'] }]
      }
      const result = win
        ? await dialog.showOpenDialog(win, options)
        : await dialog.showOpenDialog(options)

      if (result.canceled || result.filePaths.length === 0) return null

      const sourcePath = result.filePaths[0]
      const originalName = path.basename(sourcePath)
      const ext = resolveExtension(originalName, 'application/pdf')
      const storedName = `${randomUUID()}.${ext}`
      const stat = fs.statSync(sourcePath)
      fs.copyFileSync(sourcePath, path.join(assetsDir, storedName))

      return {
        url: `media://assets/${storedName}`,
        fileName: originalName,
        fileSize: stat.size
      }
    }
  )

  ipcMain.handle(
    'assets:pickFile',
    async (): Promise<{ url: string; fileName: string } | null> => {
      const win = getWindow()
      const options: Electron.OpenDialogOptions = {
        title: 'Attach File',
        properties: ['openFile']
      }
      const result = win
        ? await dialog.showOpenDialog(win, options)
        : await dialog.showOpenDialog(options)

      if (result.canceled || result.filePaths.length === 0) return null

      const sourcePath = result.filePaths[0]
      const originalName = path.basename(sourcePath)
      const ext = resolveExtension(originalName)
      const storedName = `${randomUUID()}.${ext}`
      fs.copyFileSync(sourcePath, path.join(assetsDir, storedName))

      return {
        url: `media://assets/${storedName}`,
        fileName: originalName
      }
    }
  )

  ipcMain.handle(
    'assets:pickMarkdownFile',
    async (): Promise<{ title: string; content: string } | null> => {
      const win = getWindow()
      const options: Electron.OpenDialogOptions = {
        title: 'Import Markdown File',
        properties: ['openFile'],
        filters: [
          { name: 'Markdown Files', extensions: ['md', 'markdown', 'txt'] }
        ]
      }
      const result = win
        ? await dialog.showOpenDialog(win, options)
        : await dialog.showOpenDialog(options)

      if (result.canceled || result.filePaths.length === 0) return null

      const filePath = result.filePaths[0]
      const content = fs.readFileSync(filePath, 'utf-8')
      const title = path.basename(filePath, path.extname(filePath))

      return { title, content }
    }
  )

  ipcMain.handle(
    'assets:saveExportFile',
    async (
      _event,
      input: { defaultName: string; content: string; extension: 'md' | 'html' }
    ): Promise<boolean> => {
      const win = getWindow()
      const safeBase =
        input.defaultName.replace(/[<>:"/\\|?*]+/g, '-').trim() || 'Untitled'
      const options: Electron.SaveDialogOptions = {
        title: input.extension === 'md' ? 'Export as Markdown' : 'Export as HTML',
        defaultPath: `${safeBase}.${input.extension}`,
        filters: [
          input.extension === 'md'
            ? { name: 'Markdown', extensions: ['md'] }
            : { name: 'HTML', extensions: ['html'] }
        ]
      }
      const result = win
        ? await dialog.showSaveDialog(win, options)
        : await dialog.showSaveDialog(options)

      if (result.canceled || !result.filePath) return false
      fs.writeFileSync(result.filePath, input.content, 'utf-8')
      return true
    }
  )
}

