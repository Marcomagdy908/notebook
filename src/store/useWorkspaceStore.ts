import { create } from 'zustand'
import type {
  BacklinkItem,
  CommentItem,
  CreateCommentInput,
  CreatePageInput,
  PageDetail,
  PageSummary,
  UpdatePageInput,
  Workspace
} from '@shared/types'

export type ThemeMode = 'light' | 'dark'
export type SaveStatus = 'idle' | 'saving' | 'saved'

interface PendingBlockSave {
  pageId: string
  blocksJson: string
  timer: ReturnType<typeof setTimeout>
}

const pendingSaves = new Map<string, PendingBlockSave>()

const STORAGE_KEYS = {
  theme: 'notebook.theme',
  sidebarOpen: 'notebook.sidebarOpen',
  sidebarWidth: 'notebook.sidebarWidth',
  expandedIds: 'notebook.expandedIds',
  lastPageId: 'notebook.lastPageId',
  zoomLevel: 'notebook.zoomLevel',
  editorFontSize: 'notebook.fontSize'
}

function readJsonStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

function applyThemeToDom(theme: ThemeMode): void {
  const root = document.documentElement
  if (theme === 'dark') {
    root.classList.add('dark')
  } else {
    root.classList.remove('dark')
  }
}

function applyFontSizeToDom(fontSize: number): void {
  document.documentElement.style.setProperty('--notebook-font-size', `${fontSize}px`)
}

function clampZoom(zoom: number): number {
  return Math.min(1.8, Math.max(0.7, Math.round(zoom * 10) / 10))
}

function clampFontSize(size: number): number {
  return Math.min(24, Math.max(12, Math.round(size)))
}

interface WorkspaceState {
  workspace: Workspace | null
  pages: PageSummary[]
  trashedCount: number
  dbPath: string

  activePageId: string | null
  activePage: PageDetail | null
  backlinks: BacklinkItem[]
  isLoadingWorkspace: boolean
  isLoadingPage: boolean
  saveStatus: SaveStatus

  history: string[]
  historyIndex: number

  sidebarOpen: boolean
  sidebarWidth: number
  expandedIds: Record<string, boolean>
  theme: ThemeMode
  zoomLevel: number
  editorFontSize: number

  commandPaletteOpen: boolean
  trashModalOpen: boolean

  comments: CommentItem[]
  commentsDrawerOpen: boolean
  activeCommentBlockId: string | null
  commentsTab: 'open' | 'resolved'

  initWorkspace: () => Promise<void>
  selectPage: (pageId: string, options?: { pushHistory?: boolean }) => Promise<void>
  goBack: () => Promise<void>
  goForward: () => Promise<void>

  createPage: (
    input?: CreatePageInput,
    options?: { navigate?: boolean }
  ) => Promise<PageDetail>
  updatePageMeta: (input: UpdatePageInput) => Promise<PageDetail>
  scheduleBlocksSave: (pageId: string, blocksJson: string) => void
  flushPendingSave: (pageId?: string) => Promise<void>

  movePage: (id: string, parentId: string | null, position: number) => Promise<void>
  duplicatePage: (id: string) => Promise<void>
  trashPage: (id: string) => Promise<void>
  restorePage: (id: string) => Promise<void>
  deletePageForever: (id: string) => Promise<void>
  refreshTrashedCount: (count: number) => void

  updateWorkspace: (input: { name?: string; icon?: string }) => Promise<void>
  exportNotebook: () => Promise<string | null>
  openNotebook: () => Promise<void>

  toggleSidebar: () => void
  setSidebarWidth: (width: number) => void
  toggleExpanded: (id: string) => void
  setExpanded: (id: string, expanded: boolean) => void
  expandAncestors: (pageId: string) => void
  toggleTheme: () => void
  setTheme: (theme: ThemeMode) => void
  setZoomLevel: (zoom: number) => void
  zoomIn: () => void
  zoomOut: () => void
  resetZoom: () => void
  setEditorFontSize: (size: number) => void
  increaseFontSize: () => void
  decreaseFontSize: () => void
  resetFontSize: () => void

  setCommandPaletteOpen: (open: boolean) => void
  setTrashModalOpen: (open: boolean) => void

  loadComments: (pageId: string) => Promise<void>
  createComment: (input: Omit<CreateCommentInput, 'pageId'>) => Promise<CommentItem | null>
  resolveComment: (id: string, isResolved: boolean) => Promise<void>
  deleteComment: (id: string) => Promise<void>
  toggleCommentsDrawer: (open?: boolean, filterBlockId?: string | null) => void
  setCommentsTab: (tab: 'open' | 'resolved') => void
}

const initialTheme: ThemeMode = (() => {
  const saved = localStorage.getItem(STORAGE_KEYS.theme)
  if (saved === 'dark' || saved === 'light') {
    applyThemeToDom(saved)
    return saved
  }
  applyThemeToDom('light')
  return 'light'
})()

const initialZoomLevel = clampZoom(readJsonStorage<number>(STORAGE_KEYS.zoomLevel, 1.0))
const initialEditorFontSize = clampFontSize(readJsonStorage<number>(STORAGE_KEYS.editorFontSize, 16))
applyFontSizeToDom(initialEditorFontSize)

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  workspace: null,
  pages: [],
  trashedCount: 0,
  dbPath: '',

  activePageId: null,
  activePage: null,
  backlinks: [],
  isLoadingWorkspace: true,
  isLoadingPage: false,
  saveStatus: 'idle',

  history: [],
  historyIndex: -1,

  sidebarOpen: readJsonStorage<boolean>(STORAGE_KEYS.sidebarOpen, true),
  sidebarWidth: readJsonStorage<number>(STORAGE_KEYS.sidebarWidth, 252),
  expandedIds: readJsonStorage<Record<string, boolean>>(STORAGE_KEYS.expandedIds, {}),
  theme: initialTheme,
  zoomLevel: initialZoomLevel,
  editorFontSize: initialEditorFontSize,

  commandPaletteOpen: false,
  trashModalOpen: false,

  comments: [],
  commentsDrawerOpen: false,
  activeCommentBlockId: null,
  commentsTab: 'open',

  initWorkspace: async () => {
    set({ isLoadingWorkspace: true })
    void window.notebookAPI.setZoomFactor(get().zoomLevel)
    try {
      const data = await window.notebookAPI.getWorkspace()
      set({
        workspace: data.workspace,
        pages: data.pages,
        trashedCount: data.trashedCount,
        dbPath: data.dbPath,
        isLoadingWorkspace: false
      })

      const savedId = localStorage.getItem(STORAGE_KEYS.lastPageId)
      const firstRoot =
        data.pages.find((p) => p.parentId === null) ?? data.pages[0] ?? null
      const targetId =
        savedId && data.pages.some((p) => p.id === savedId)
          ? savedId
          : firstRoot?.id ?? null

      if (targetId) {
        await get().selectPage(targetId, { pushHistory: true })
      }
    } catch (error) {
      console.error('Failed to initialize workspace:', error)
      set({ isLoadingWorkspace: false })
    }
  },

  selectPage: async (pageId, options = { pushHistory: true }) => {
    const currentId = get().activePageId
    if (currentId && currentId !== pageId) {
      await get().flushPendingSave(currentId)
    }

    set({ isLoadingPage: true, activePageId: pageId })
    localStorage.setItem(STORAGE_KEYS.lastPageId, pageId)
    get().expandAncestors(pageId)

    try {
      const res = await window.notebookAPI.getPage(pageId)
      if (!res) {
        set({ isLoadingPage: false, activePage: null, backlinks: [] })
        return
      }

      set((state) => {
        const pushHistory = options.pushHistory ?? true
        let nextHistory = state.history
        let nextIndex = state.historyIndex

        if (pushHistory) {
          const currentAtCursor = state.history[state.historyIndex]
          if (currentAtCursor !== pageId) {
            nextHistory = state.history.slice(0, state.historyIndex + 1).concat(pageId)
            if (nextHistory.length > 50) {
              nextHistory = nextHistory.slice(nextHistory.length - 50)
            }
            nextIndex = nextHistory.length - 1
          }
        }

        return {
          activePage: res.page,
          backlinks: res.backlinks,
          isLoadingPage: false,
          saveStatus: 'idle',
          history: nextHistory,
          historyIndex: nextIndex,
          activeCommentBlockId: null
        }
      })

      // Load comments for this page
      void get().loadComments(pageId)
    } catch (error) {
      console.error('Failed to load page:', error)
      set({ isLoadingPage: false })
    }
  },

  goBack: async () => {
    const { history, historyIndex, pages } = get()
    for (let i = historyIndex - 1; i >= 0; i--) {
      if (pages.some((p) => p.id === history[i])) {
        set({ historyIndex: i })
        await get().selectPage(history[i], { pushHistory: false })
        return
      }
    }
  },

  goForward: async () => {
    const { history, historyIndex, pages } = get()
    for (let i = historyIndex + 1; i < history.length; i++) {
      if (pages.some((p) => p.id === history[i])) {
        set({ historyIndex: i })
        await get().selectPage(history[i], { pushHistory: false })
        return
      }
    }
  },

  createPage: async (input = {}, options = { navigate: true }) => {
    const created = await window.notebookAPI.createPage(input)
    set((state) => ({
      pages: [...state.pages, created].sort((a, b) => a.position - b.position)
    }))

    if (created.parentId) {
      get().setExpanded(created.parentId, true)
    }

    if (options.navigate ?? true) {
      await get().selectPage(created.id, { pushHistory: true })
    }
    return created
  },

  updatePageMeta: async (input) => {
    // Optimistically update summary & active page immediately
    set((state) => ({
      pages: state.pages.map((p) =>
        p.id === input.id
          ? {
              ...p,
              ...(input.title !== undefined ? { title: input.title } : {}),
              ...(input.icon !== undefined ? { icon: input.icon } : {}),
              ...(input.coverImage !== undefined ? { coverImage: input.coverImage } : {}),
              ...(input.coverPosition !== undefined ? { coverPosition: input.coverPosition } : {}),
              ...(input.isFavorite !== undefined ? { isFavorite: input.isFavorite } : {}),
              ...(input.isFullWidth !== undefined ? { isFullWidth: input.isFullWidth } : {}),
              ...(input.smallText !== undefined ? { smallText: input.smallText } : {}),
              ...(input.fontStyle !== undefined ? { fontStyle: input.fontStyle } : {}),
              updatedAt: Date.now()
            }
          : p
      ),
      activePage:
        state.activePage && state.activePage.id === input.id
          ? {
              ...state.activePage,
              ...(input.title !== undefined ? { title: input.title } : {}),
              ...(input.icon !== undefined ? { icon: input.icon } : {}),
              ...(input.coverImage !== undefined ? { coverImage: input.coverImage } : {}),
              ...(input.coverPosition !== undefined ? { coverPosition: input.coverPosition } : {}),
              ...(input.blocksJson !== undefined ? { blocksJson: input.blocksJson } : {}),
              ...(input.isFavorite !== undefined ? { isFavorite: input.isFavorite } : {}),
              ...(input.isFullWidth !== undefined ? { isFullWidth: input.isFullWidth } : {}),
              ...(input.smallText !== undefined ? { smallText: input.smallText } : {}),
              ...(input.fontStyle !== undefined ? { fontStyle: input.fontStyle } : {}),
              updatedAt: Date.now()
            }
          : state.activePage
    }))

    const updated = await window.notebookAPI.updatePage(input)
    set((state) => ({
      pages: state.pages.map((p) => (p.id === updated.id ? updated : p)),
      activePage:
        state.activePage && state.activePage.id === updated.id ? updated : state.activePage
    }))
    return updated
  },

  scheduleBlocksSave: (pageId, blocksJson) => {
    const existing = pendingSaves.get(pageId)
    if (existing) {
      clearTimeout(existing.timer)
    }

    set((state) => ({
      saveStatus: 'saving',
      activePage:
        state.activePage && state.activePage.id === pageId
          ? { ...state.activePage, blocksJson }
          : state.activePage
    }))

    const timer = setTimeout(() => {
      void get().flushPendingSave(pageId)
    }, 250)

    pendingSaves.set(pageId, { pageId, blocksJson, timer })
  },

  flushPendingSave: async (targetPageId) => {
    const ids = targetPageId ? [targetPageId] : Array.from(pendingSaves.keys())
    for (const id of ids) {
      const pending = pendingSaves.get(id)
      if (!pending) continue
      clearTimeout(pending.timer)
      pendingSaves.delete(id)

      try {
        const updated = await window.notebookAPI.updatePage({
          id: pending.pageId,
          blocksJson: pending.blocksJson
        })
        set((state) => ({
          pages: state.pages.map((p) => (p.id === updated.id ? updated : p)),
          saveStatus: pendingSaves.size === 0 ? 'saved' : 'saving'
        }))
      } catch (error) {
        console.error('Failed to persist block changes:', error)
      }
    }
  },

  movePage: async (id, parentId, position) => {
    const updatedPages = await window.notebookAPI.movePage({ id, parentId, position })
    set({ pages: updatedPages })
    if (parentId) {
      get().setExpanded(parentId, true)
    }
  },

  duplicatePage: async (id) => {
    await get().flushPendingSave(id)
    const duplicated = await window.notebookAPI.duplicatePage(id)
    set((state) => ({
      pages: [...state.pages, duplicated].sort((a, b) => a.position - b.position)
    }))
    await get().selectPage(duplicated.id, { pushHistory: true })
  },

  trashPage: async (id) => {
    const pending = pendingSaves.get(id)
    if (pending) {
      clearTimeout(pending.timer)
      pendingSaves.delete(id)
    }

    const { trashedIds, trashedCount } = await window.notebookAPI.trashPage(id)
    const trashedSet = new Set(trashedIds)

    const remaining = get().pages.filter((p) => !trashedSet.has(p.id))
    const needSwitch = get().activePageId !== null && trashedSet.has(get().activePageId!)

    set({
      pages: remaining,
      trashedCount,
      ...(needSwitch ? { activePageId: null, activePage: null, backlinks: [] } : {})
    })

    if (needSwitch) {
      const next = remaining.find((p) => p.parentId === null) ?? remaining[0]
      if (next) {
        await get().selectPage(next.id, { pushHistory: true })
      }
    }
  },

  restorePage: async (id) => {
    const { pages, trashedCount } = await window.notebookAPI.restorePage(id)
    set({ pages, trashedCount })
    await get().selectPage(id, { pushHistory: true })
  },

  deletePageForever: async (id) => {
    const { trashedCount } = await window.notebookAPI.deletePageForever(id)
    set({ trashedCount })
  },

  refreshTrashedCount: (count) => set({ trashedCount: count }),

  updateWorkspace: async (input) => {
    const workspace = await window.notebookAPI.updateWorkspace(input)
    set({ workspace })
  },

  exportNotebook: async () => {
    await get().flushPendingSave()
    return window.notebookAPI.exportNotebookFile()
  },

  openNotebook: async () => {
    await get().flushPendingSave()
    const res = await window.notebookAPI.openNotebookFile()
    if (!res) return
    set({
      workspace: res.workspace,
      pages: res.pages,
      trashedCount: res.trashedCount,
      dbPath: res.dbPath,
      history: [],
      historyIndex: -1,
      activePageId: null,
      activePage: null
    })
    const first = res.pages.find((p) => p.parentId === null) ?? res.pages[0]
    if (first) {
      await get().selectPage(first.id, { pushHistory: true })
    }
  },

  toggleSidebar: () => {
    set((state) => {
      const next = !state.sidebarOpen
      localStorage.setItem(STORAGE_KEYS.sidebarOpen, JSON.stringify(next))
      return { sidebarOpen: next }
    })
  },

  setSidebarWidth: (width) => {
    const clamped = Math.min(420, Math.max(200, Math.round(width)))
    localStorage.setItem(STORAGE_KEYS.sidebarWidth, JSON.stringify(clamped))
    set({ sidebarWidth: clamped })
  },

  toggleExpanded: (id) => {
    set((state) => {
      const next = { ...state.expandedIds, [id]: !state.expandedIds[id] }
      localStorage.setItem(STORAGE_KEYS.expandedIds, JSON.stringify(next))
      return { expandedIds: next }
    })
  },

  setExpanded: (id, expanded) => {
    set((state) => {
      if (Boolean(state.expandedIds[id]) === expanded) return state
      const next = { ...state.expandedIds, [id]: expanded }
      localStorage.setItem(STORAGE_KEYS.expandedIds, JSON.stringify(next))
      return { expandedIds: next }
    })
  },

  expandAncestors: (pageId) => {
    const { pages, expandedIds } = get()
    const byId = new Map(pages.map((p) => [p.id, p]))
    const next = { ...expandedIds }
    let changed = false
    let current = byId.get(pageId)
    const seen = new Set<string>()
    while (current?.parentId && !seen.has(current.parentId)) {
      seen.add(current.parentId)
      if (!next[current.parentId]) {
        next[current.parentId] = true
        changed = true
      }
      current = byId.get(current.parentId)
    }
    if (changed) {
      localStorage.setItem(STORAGE_KEYS.expandedIds, JSON.stringify(next))
      set({ expandedIds: next })
    }
  },

  toggleTheme: () => {
    const next: ThemeMode = get().theme === 'dark' ? 'light' : 'dark'
    get().setTheme(next)
  },

  setTheme: (theme) => {
    applyThemeToDom(theme)
    localStorage.setItem(STORAGE_KEYS.theme, theme)
    set({ theme })
  },

  setZoomLevel: (zoom) => {
    const clamped = clampZoom(zoom)
    localStorage.setItem(STORAGE_KEYS.zoomLevel, JSON.stringify(clamped))
    set({ zoomLevel: clamped })
    void window.notebookAPI.setZoomFactor(clamped)
  },

  zoomIn: () => {
    get().setZoomLevel(get().zoomLevel + 0.1)
  },

  zoomOut: () => {
    get().setZoomLevel(get().zoomLevel - 0.1)
  },

  resetZoom: () => {
    get().setZoomLevel(1.0)
  },

  setEditorFontSize: (size) => {
    const clamped = clampFontSize(size)
    applyFontSizeToDom(clamped)
    localStorage.setItem(STORAGE_KEYS.editorFontSize, JSON.stringify(clamped))
    set({ editorFontSize: clamped })
  },

  increaseFontSize: () => {
    get().setEditorFontSize(get().editorFontSize + 1)
  },

  decreaseFontSize: () => {
    get().setEditorFontSize(get().editorFontSize - 1)
  },

  resetFontSize: () => {
    get().setEditorFontSize(16)
  },

  setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),
  setTrashModalOpen: (open) => set({ trashModalOpen: open }),

  loadComments: async (pageId: string) => {
    try {
      const comments = await window.notebookAPI.listComments(pageId)
      if (get().activePageId === pageId) {
        set({ comments })
      }
    } catch (error) {
      console.error('Failed to load comments:', error)
    }
  },

  createComment: async (input) => {
    const pageId = get().activePageId
    if (!pageId) return null
    try {
      const created = await window.notebookAPI.createComment({
        ...input,
        pageId
      })
      set((state) => ({
        comments: [...state.comments, created]
      }))
      return created
    } catch (error) {
      console.error('Failed to create comment:', error)
      return null
    }
  },

  resolveComment: async (id: string, isResolved: boolean) => {
    try {
      const updated = await window.notebookAPI.updateComment({ id, isResolved })
      set((state) => ({
        comments: state.comments.map((c) => (c.id === id ? updated : c))
      }))
    } catch (error) {
      console.error('Failed to update comment:', error)
    }
  },

  deleteComment: async (id: string) => {
    try {
      await window.notebookAPI.deleteComment(id)
      set((state) => ({
        comments: state.comments.filter((c) => c.id !== id && c.parentId !== id)
      }))
    } catch (error) {
      console.error('Failed to delete comment:', error)
    }
  },

  toggleCommentsDrawer: (open, filterBlockId) => {
    set((state) => {
      const nextOpen = open !== undefined ? open : !state.commentsDrawerOpen
      return {
        commentsDrawerOpen: nextOpen,
        activeCommentBlockId:
          filterBlockId !== undefined
            ? filterBlockId
            : nextOpen
              ? state.activeCommentBlockId
              : null
      }
    })
  },

  setCommentsTab: (tab) => set({ commentsTab: tab })
}))

