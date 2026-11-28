import { useMemo, useRef, useState } from 'react'
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragMoveEvent,
  type DragStartEvent
} from '@dnd-kit/core'
import * as Popover from '@radix-ui/react-popover'
import {
  ChevronsLeft,
  Database,
  FolderOpen,
  HardDriveDownload,
  Home,
  Moon,
  Plus,
  Search,
  Sun,
  Trash2
} from 'lucide-react'
import type { PageSummary } from '@shared/types'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import { cn } from '@/lib/utils'
import { PageIcon } from '@/components/common/PageIcon'
import { PageTreeItem, type DropIntent } from '@/components/layout/PageTreeItem'

const ROOT_DROP_ID = '__root_drop_zone__'

function RootDropZone({ isActive }: { isActive: boolean }) {
  const { setNodeRef, isOver } = useDroppable({ id: ROOT_DROP_ID })
  if (!isActive) return null
  return (
    <div
      ref={setNodeRef}
      className={cn(
        'mx-2 mt-1 flex h-7 items-center justify-center rounded-md border border-dashed text-[11px] transition-colors',
        isOver
          ? 'border-[var(--notion-accent)] bg-[var(--notion-accent-soft)] text-[var(--notion-accent)]'
          : 'border-[var(--notion-border-strong)] text-[var(--notion-text-muted)]'
      )}
    >
      Drop here to move to top level
    </div>
  )
}

export function Sidebar() {
  const workspace = useWorkspaceStore((s) => s.workspace)
  const pages = useWorkspaceStore((s) => s.pages)
  const activePageId = useWorkspaceStore((s) => s.activePageId)
  const trashedCount = useWorkspaceStore((s) => s.trashedCount)
  const sidebarOpen = useWorkspaceStore((s) => s.sidebarOpen)
  const sidebarWidth = useWorkspaceStore((s) => s.sidebarWidth)
  const theme = useWorkspaceStore((s) => s.theme)

  const selectPage = useWorkspaceStore((s) => s.selectPage)
  const createPage = useWorkspaceStore((s) => s.createPage)
  const movePage = useWorkspaceStore((s) => s.movePage)
  const toggleSidebar = useWorkspaceStore((s) => s.toggleSidebar)
  const setSidebarWidth = useWorkspaceStore((s) => s.setSidebarWidth)
  const toggleTheme = useWorkspaceStore((s) => s.toggleTheme)
  const setCommandPaletteOpen = useWorkspaceStore((s) => s.setCommandPaletteOpen)
  const setTrashModalOpen = useWorkspaceStore((s) => s.setTrashModalOpen)
  const updateWorkspace = useWorkspaceStore((s) => s.updateWorkspace)
  const exportNotebook = useWorkspaceStore((s) => s.exportNotebook)
  const openNotebook = useWorkspaceStore((s) => s.openNotebook)

  const [activeDragId, setActiveDragId] = useState<string | null>(null)
  const [dropIntent, setDropIntent] = useState<DropIntent | null>(null)
  const [wsNameDraft, setWsNameDraft] = useState('')
  const [wsMenuOpen, setWsMenuOpen] = useState(false)
  const resizingRef = useRef(false)

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 }
    })
  )

  const { childrenMap, favorites, pagesById } = useMemo(() => {
    const map = new Map<string | null, PageSummary[]>()
    const byId = new Map<string, PageSummary>()
    const favs: PageSummary[] = []

    const sorted = [...pages].sort((a, b) => a.position - b.position)
    for (const p of sorted) {
      byId.set(p.id, p)
      const list = map.get(p.parentId) ?? []
      list.push(p)
      map.set(p.parentId, list)
      if (p.isFavorite) favs.push(p)
    }

    return { childrenMap: map, favorites: favs, pagesById: byId }
  }, [pages])

  const rootPages = childrenMap.get(null) ?? []
  const draggedPage = activeDragId ? pagesById.get(activeDragId) ?? null : null

  const isDescendant = (potentialAncestorId: string, candidateId: string): boolean => {
    let cursor = pagesById.get(candidateId)
    const seen = new Set<string>()
    while (cursor?.parentId && !seen.has(cursor.parentId)) {
      if (cursor.parentId === potentialAncestorId) return true
      seen.add(cursor.parentId)
      cursor = pagesById.get(cursor.parentId)
    }
    return false
  }

  const computeDropIntent = (event: DragMoveEvent): DropIntent | null => {
    const { active, over } = event
    if (!over) return null
    const overId = String(over.id)
    const activeId = String(active.id)

    if (overId === ROOT_DROP_ID) return null
    if (overId === activeId || isDescendant(activeId, overId)) return null

    const translated = active.rect.current.translated
    if (!translated) return { targetId: overId, position: 'inside' }

    const activeCenterY = translated.top + translated.height / 2
    const relY = activeCenterY - over.rect.top
    const ratio = over.rect.height > 0 ? relY / over.rect.height : 0.5

    if (ratio < 0.25) return { targetId: overId, position: 'before' }
    if (ratio > 0.75) return { targetId: overId, position: 'after' }
    return { targetId: overId, position: 'inside' }
  }

  const handleDragStart = (event: DragStartEvent) => {
    setActiveDragId(String(event.active.id))
  }

  const handleDragMove = (event: DragMoveEvent) => {
    setDropIntent(computeDropIntent(event))
  }

  const handleDragEnd = (event: DragEndEvent) => {
    const activeId = String(event.active.id)
    const overId = event.over ? String(event.over.id) : null
    const intent = dropIntent

    setActiveDragId(null)
    setDropIntent(null)

    if (!overId || activeId === overId) return

    if (overId === ROOT_DROP_ID) {
      const lastPos = rootPages.length > 0 ? rootPages[rootPages.length - 1].position : 0
      void movePage(activeId, null, lastPos + 1000)
      return
    }

    if (!intent || intent.targetId !== overId) return
    if (isDescendant(activeId, overId)) return

    const target = pagesById.get(overId)
    if (!target) return

    if (intent.position === 'inside') {
      const targetChildren = childrenMap.get(target.id) ?? []
      const lastPos =
        targetChildren.length > 0
          ? targetChildren[targetChildren.length - 1].position
          : 0
      void movePage(activeId, target.id, lastPos + 1000)
      return
    }

    const siblings = (childrenMap.get(target.parentId) ?? []).filter(
      (s) => s.id !== activeId
    )
    const idx = siblings.findIndex((s) => s.id === target.id)
    if (idx === -1) return

    let nextPosition: number
    if (intent.position === 'before') {
      const prev = idx > 0 ? siblings[idx - 1] : null
      nextPosition = prev ? (prev.position + target.position) / 2 : target.position - 1000
    } else {
      const next = idx < siblings.length - 1 ? siblings[idx + 1] : null
      nextPosition = next ? (target.position + next.position) / 2 : target.position + 1000
    }

    void movePage(activeId, target.parentId, nextPosition)
  }

  const handleStartResize = (e: React.MouseEvent) => {
    e.preventDefault()
    resizingRef.current = true
    const handleMove = (moveEvent: MouseEvent) => {
      if (!resizingRef.current) return
      setSidebarWidth(moveEvent.clientX)
    }
    const handleUp = () => {
      resizingRef.current = false
      window.removeEventListener('mousemove', handleMove)
      window.removeEventListener('mouseup', handleUp)
    }
    window.addEventListener('mousemove', handleMove)
    window.addEventListener('mouseup', handleUp)
  }

  const handleGoHome = () => {
    const home = rootPages[0] ?? pages[0]
    if (home) {
      void selectPage(home.id, { pushHistory: true })
    }
  }

  return (
    <aside
      style={{ width: sidebarOpen ? `${sidebarWidth}px` : '0px' }}
      className={cn(
        'relative flex h-full shrink-0 flex-col overflow-hidden bg-[var(--notion-sidebar-bg)] text-[var(--notion-text)] transition-[width] duration-150 select-none',
        sidebarOpen && 'border-r border-[var(--notion-border)]'
      )}
    >
      <div
        style={{ width: `${sidebarWidth}px` }}
        className="flex h-full flex-col"
      >
        {/* Workspace Header */}
        <div className="app-drag flex h-11 shrink-0 items-center justify-between px-2.5">
          <Popover.Root
            open={wsMenuOpen}
            onOpenChange={(open) => {
              setWsMenuOpen(open)
              if (open && workspace) setWsNameDraft(workspace.name)
            }}
          >
            <Popover.Trigger asChild>
              <button
                type="button"
                className="app-no-drag flex min-w-0 flex-1 items-center gap-2 rounded-md px-1.5 py-1 text-left text-[13px] font-semibold hover:bg-[var(--notion-hover)] transition-colors"
              >
                <span className="text-base leading-none">{workspace?.icon ?? '📓'}</span>
                <span className="truncate">{workspace?.name ?? 'My Workspace'}</span>
              </button>
            </Popover.Trigger>
            <Popover.Portal>
              <Popover.Content
                align="start"
                sideOffset={4}
                className="z-50 w-64 rounded-lg border border-[var(--notion-border)] bg-[var(--notion-surface-elevated)] p-2.5 text-[var(--notion-text)] shadow-[var(--notion-shadow)] outline-none"
              >
                <div className="mb-1.5 text-[11px] font-medium text-[var(--notion-text-muted)]">
                  Workspace Name
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    void updateWorkspace({ name: wsNameDraft })
                    setWsMenuOpen(false)
                  }}
                  className="flex gap-1.5 pb-2.5 border-b border-[var(--notion-border)]"
                >
                  <input
                    type="text"
                    value={wsNameDraft}
                    onChange={(e) => setWsNameDraft(e.target.value)}
                    className="min-w-0 flex-1 rounded border border-[var(--notion-border)] bg-[var(--notion-bg)] px-2 py-1 text-xs focus:border-[var(--notion-accent)] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="rounded bg-[var(--notion-accent)] px-2.5 py-1 text-xs font-medium text-white hover:opacity-90"
                  >
                    Save
                  </button>
                </form>

                <div className="mt-2 space-y-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setWsMenuOpen(false)
                      void exportNotebook()
                    }}
                    className="flex w-full items-center gap-2 rounded px-2 py-1.5 hover:bg-[var(--notion-hover)]"
                  >
                    <HardDriveDownload size={14} className="text-[var(--notion-text-muted)]" />
                    Export .notebook backup…
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setWsMenuOpen(false)
                      void openNotebook()
                    }}
                    className="flex w-full items-center gap-2 rounded px-2 py-1.5 hover:bg-[var(--notion-hover)]"
                  >
                    <FolderOpen size={14} className="text-[var(--notion-text-muted)]" />
                    Open .notebook file…
                  </button>
                </div>
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>

          <button
            type="button"
            onClick={toggleSidebar}
            title="Collapse sidebar (Ctrl+\)"
            className="app-no-drag flex h-6 w-6 shrink-0 items-center justify-center rounded text-[var(--notion-text-muted)] hover:bg-[var(--notion-hover)] hover:text-[var(--notion-text)]"
          >
            <ChevronsLeft size={16} />
          </button>
        </div>

        {/* Quick Actions */}
        <div className="space-y-0.5 px-1.5 pb-2">
          <button
            type="button"
            onClick={() => setCommandPaletteOpen(true)}
            className="flex h-7 w-full items-center justify-between rounded-md px-2 text-[13px] text-[var(--notion-text-secondary)] hover:bg-[var(--notion-hover)] hover:text-[var(--notion-text)] transition-colors"
          >
            <span className="flex items-center gap-2">
              <Search size={14} className="text-[var(--notion-text-muted)]" />
              Search
            </span>
            <kbd className="text-[10px] text-[var(--notion-text-muted)]">Ctrl+K</kbd>
          </button>

          <button
            type="button"
            onClick={handleGoHome}
            className="flex h-7 w-full items-center gap-2 rounded-md px-2 text-[13px] text-[var(--notion-text-secondary)] hover:bg-[var(--notion-hover)] hover:text-[var(--notion-text)] transition-colors"
          >
            <Home size={14} className="text-[var(--notion-text-muted)]" />
            Home
          </button>

          <button
            type="button"
            onClick={() => void createPage({ title: '' })}
            className="flex h-7 w-full items-center justify-between rounded-md px-2 text-[13px] text-[var(--notion-text-secondary)] hover:bg-[var(--notion-hover)] hover:text-[var(--notion-text)] transition-colors"
          >
            <span className="flex items-center gap-2">
              <Plus size={14} className="text-[var(--notion-text-muted)]" />
              New Page
            </span>
            <kbd className="text-[10px] text-[var(--notion-text-muted)]">Ctrl+N</kbd>
          </button>
        </div>

        {/* Scrollable Pages Tree */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden pb-4">
          {favorites.length > 0 && (
            <div className="mb-3">
              <div className="px-3 py-1 text-[11px] font-semibold tracking-wide text-[var(--notion-text-muted)]">
                Favorites
              </div>
              {favorites.map((fav) => (
                <button
                  key={`fav-${fav.id}`}
                  type="button"
                  onClick={() => void selectPage(fav.id, { pushHistory: true })}
                  className={cn(
                    'mx-1.5 flex h-7 w-[calc(100%-12px)] items-center gap-2 rounded-md px-2 text-left text-[13px] transition-colors',
                    activePageId === fav.id
                      ? 'bg-[var(--notion-active)] font-medium text-[var(--notion-text)]'
                      : 'text-[var(--notion-text-secondary)] hover:bg-[var(--notion-hover)] hover:text-[var(--notion-text)]'
                  )}
                >
                  <PageIcon icon={fav.icon} size={15} />
                  <span className="truncate">{fav.title.trim() || 'Untitled'}</span>
                </button>
              ))}
            </div>
          )}

          <div>
            <div className="group/sec flex items-center justify-between px-3 py-1">
              <span className="text-[11px] font-semibold tracking-wide text-[var(--notion-text-muted)]">
                Private
              </span>
              <button
                type="button"
                onClick={() => void createPage({ title: '' })}
                title="Add a page"
                className="flex h-5 w-5 items-center justify-center rounded text-[var(--notion-text-muted)] opacity-0 hover:bg-[var(--notion-hover)] hover:text-[var(--notion-text)] group-hover/sec:opacity-100 transition-opacity"
              >
                <Plus size={13} />
              </button>
            </div>

            <DndContext
              sensors={sensors}
              onDragStart={handleDragStart}
              onDragMove={handleDragMove}
              onDragEnd={handleDragEnd}
              onDragCancel={() => {
                setActiveDragId(null)
                setDropIntent(null)
              }}
            >
              <div>
                {rootPages.map((page) => (
                  <PageTreeItem
                    key={page.id}
                    page={page}
                    depth={0}
                    childrenMap={childrenMap}
                    dropIntent={dropIntent}
                    activeDragId={activeDragId}
                  />
                ))}
                <RootDropZone isActive={Boolean(activeDragId)} />
              </div>

              <DragOverlay dropAnimation={null}>
                {draggedPage ? (
                  <div className="flex items-center gap-2 rounded-md border border-[var(--notion-border)] bg-[var(--notion-surface-elevated)] px-2.5 py-1 text-[13px] font-medium text-[var(--notion-text)] shadow-[var(--notion-shadow)]">
                    <PageIcon icon={draggedPage.icon} size={14} />
                    <span className="max-w-44 truncate">
                      {draggedPage.title.trim() || 'Untitled'}
                    </span>
                  </div>
                ) : null}
              </DragOverlay>
            </DndContext>
          </div>
        </div>

        {/* Bottom Utility Bar */}
        <div className="flex items-center justify-between border-t border-[var(--notion-border)] px-2 py-1.5">
          <button
            type="button"
            onClick={() => setTrashModalOpen(true)}
            className="flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-[var(--notion-text-secondary)] hover:bg-[var(--notion-hover)] hover:text-[var(--notion-text)] transition-colors"
          >
            <Trash2 size={14} className="text-[var(--notion-text-muted)]" />
            <span>Trash</span>
            {trashedCount > 0 && (
              <span className="rounded-full bg-[var(--notion-active)] px-1.5 py-0.2 text-[10px] font-medium">
                {trashedCount}
              </span>
            )}
          </button>

          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={() => void exportNotebook()}
              title="Local SQLite backup (.notebook)"
              className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--notion-text-muted)] hover:bg-[var(--notion-hover)] hover:text-[var(--notion-text)]"
            >
              <Database size={14} />
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} mode (Ctrl+Shift+L)`}
              className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--notion-text-muted)] hover:bg-[var(--notion-hover)] hover:text-[var(--notion-text)]"
            >
              {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
            </button>
          </div>
        </div>
      </div>

      {sidebarOpen && (
        <div
          onMouseDown={handleStartResize}
          title="Drag to resize sidebar"
          className="absolute right-0 top-0 bottom-0 z-20 w-1 cursor-col-resize hover:bg-[var(--notion-accent)]/50 transition-colors"
        />
      )}
    </aside>
  )
}

