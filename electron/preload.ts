import { contextBridge, ipcRenderer } from 'electron'
import type {
  CreatePageInput,
  MovePageInput,
  NotebookAPI,
  SaveAssetBufferInput,
  UpdatePageInput
} from '../src/shared/types'

const notebookAPI: NotebookAPI = {
  getWorkspace: () => ipcRenderer.invoke('pages:getWorkspace'),
  updateWorkspace: (input) => ipcRenderer.invoke('pages:updateWorkspace', input),
  getPage: (id: string) => ipcRenderer.invoke('pages:getById', id),
  createPage: (input?: CreatePageInput) => ipcRenderer.invoke('pages:create', input),
  updatePage: (input: UpdatePageInput) => ipcRenderer.invoke('pages:update', input),
  movePage: (input: MovePageInput) => ipcRenderer.invoke('pages:move', input),
  duplicatePage: (id: string) => ipcRenderer.invoke('pages:duplicate', id),
  trashPage: (id: string) => ipcRenderer.invoke('pages:trash', id),
  restorePage: (id: string) => ipcRenderer.invoke('pages:restore', id),
  deletePageForever: (id: string) => ipcRenderer.invoke('pages:deleteForever', id),
  listTrashedPages: () => ipcRenderer.invoke('pages:listTrashed'),
  searchPages: (query: string) => ipcRenderer.invoke('pages:search', query),

  // Comments
  listComments: (pageId: string) => ipcRenderer.invoke('comments:listForPage', pageId),
  createComment: (input) => ipcRenderer.invoke('comments:create', input),
  updateComment: (input) => ipcRenderer.invoke('comments:update', input),
  deleteComment: (id: string) => ipcRenderer.invoke('comments:delete', id),

  saveAssetBuffer: (input: SaveAssetBufferInput) => ipcRenderer.invoke('assets:saveBuffer', input),
  pickImageAsset: () => ipcRenderer.invoke('assets:pickImage'),
  pickPdfAsset: () => ipcRenderer.invoke('assets:pickPdf'),
  pickFileAsset: () => ipcRenderer.invoke('assets:pickFile'),
  pickMarkdownFile: () => ipcRenderer.invoke('assets:pickMarkdownFile'),
  saveExportFile: (input) => ipcRenderer.invoke('assets:saveExportFile', input),

  exportNotebookFile: () => ipcRenderer.invoke('notebook:exportFile'),
  openNotebookFile: () => ipcRenderer.invoke('notebook:openFile'),

  minimizeWindow: () => ipcRenderer.invoke('window:minimize'),
  toggleMaximizeWindow: () => ipcRenderer.invoke('window:toggleMaximize'),
  closeWindow: () => ipcRenderer.invoke('window:close'),
  isWindowMaximized: () => ipcRenderer.invoke('window:isMaximized'),
  setZoomFactor: (factor: number) => ipcRenderer.invoke('window:setZoomFactor', factor),
  getZoomFactor: () => ipcRenderer.invoke('window:getZoomFactor'),
  onWindowMaximizedChange: (callback: (maximized: boolean) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, maximized: boolean) => {
      callback(maximized)
    }
    ipcRenderer.on('window:maximized-changed', listener)
    return () => {
      ipcRenderer.removeListener('window:maximized-changed', listener)
    }
  }
}

contextBridge.exposeInMainWorld('notebookAPI', notebookAPI)

