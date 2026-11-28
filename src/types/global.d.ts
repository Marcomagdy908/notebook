import type { NotebookAPI } from '../shared/types'

declare global {
  interface Window {
    notebookAPI: NotebookAPI
  }
}

export {}

