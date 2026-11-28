import { useEffect, useMemo, useState } from 'react'
import * as Popover from '@radix-ui/react-popover'
import * as Switch from '@radix-ui/react-switch'
import type { BlockNoteEditor } from '@blocknote/core'
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  FileCode2,
  FileUp,
  Menu,
  MessageSquare,
  Minus,
  MoreHorizontal,
  Plus,
  Square,
  Star,
  Trash2,
  Type,
  X,
  ZoomIn,
  ZoomOut
} from 'lucide-react'
import type { FontStyle, PageSummary } from '@shared/types'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import { cn } from '@/lib/utils'
import { exportPageToHtml, exportPageToMarkdown } from '@/lib/markdown'
import { PageIcon } from '@/components/common/PageIcon'

interface TopbarProps {
  activeEditor: BlockNoteEditor<any, any, any> | null
}

const FONT_OPTIONS: Array<{ id: FontStyle; label: string; sampleClass: string }> = [
  { id: 'sans', label: 'Default', sampleClass: 'page-font-sans' },
  { id: 'serif', label: 'Serif', sampleClass: 'page-font-serif' },
  { id: 'mono', label: 'Mono', sampleClass: 'page-font-mono' }
]

export function Topbar({ activeEditor }: TopbarProps) {
  const workspace = useWorkspaceStore((s) => s.workspace)
  const pages = useWorkspaceStore((s) => s.pages)
  const activePage = useWorkspaceStore((s) => s.activePage)
  const saveStatus = useWorkspaceStore((s) => s.saveStatus)
  const sidebarOpen = useWorkspaceStore((s) => s.sidebarOpen)
  const history = useWorkspaceStore((s) => s.history)
  const historyIndex = useWorkspaceStore((s) => s.historyIndex)

  const toggleSidebar = useWorkspaceStore((s) => s.toggleSidebar)
  const selectPage = useWorkspaceStore((s) => s.selectPage)
  const goBack = useWorkspaceStore((s) => s.goBack)
  const goForward = useWorkspaceStore((s) => s.goForward)
  const updatePageMeta = useWorkspaceStore((s) => s.updatePageMeta)
  const duplicatePage = useWorkspaceStore((s) => s.duplicatePage)
  const trashPage = useWorkspaceStore((s) => s.trashPage)
  const createPage = useWorkspaceStore((s) => s.createPage)
  const flushPendingSave = useWorkspaceStore((s) => s.flushPendingSave)
  const comments = useWorkspaceStore((s) => s.comments)
  const commentsDrawerOpen = useWorkspaceStore((s) => s.commentsDrawerOpen)
  const toggleCommentsDrawer = useWorkspaceStore((s) => s.toggleCommentsDrawer)
  const zoomLevel = useWorkspaceStore((s) => s.zoomLevel)
  const zoomIn = useWorkspaceStore((s) => s.zoomIn)
  const zoomOut = useWorkspaceStore((s) => s.zoomOut)
  const resetZoom = useWorkspaceStore((s) => s.resetZoom)
  const editorFontSize = useWorkspaceStore((s) => s.editorFontSize)
  const setEditorFontSize = useWorkspaceStore((s) => s.setEditorFontSize)
  const increaseFontSize = useWorkspaceStore((s) => s.increaseFontSize)
  const decreaseFontSize = useWorkspaceStore((s) => s.decreaseFontSize)
  const resetFontSize = useWorkspaceStore((s) => s.resetFontSize)

  const openCommentsCount = useMemo(
    () => comments.filter((c) => !c.parentId && !c.isResolved).length,
    [comments]
  )

  const [isMaximized, setIsMaximized] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [fontMenuOpen, setFontMenuOpen] = useState(false)

  useEffect(() => {
    void window.notebookAPI.isWindowMaximized().then(setIsMaximized)
    return window.notebookAPI.onWindowMaximizedChange(setIsMaximized)
  }, [])

  const breadcrumbs = useMemo(() => {
    if (!activePage) return []
    const byId = new Map(pages.map((p) => [p.id, p]))
    const chain: PageSummary[] = []
    let cursor: PageSummary | undefined = byId.get(activePage.id) ?? activePage
    const seen = new Set<string>()
    while (cursor && !seen.has(cursor.id)) {
      seen.add(cursor.id)
      chain.unshift(cursor)
      cursor = cursor.parentId ? byId.get(cursor.parentId) : undefined
    }
    return chain
  }, [activePage, pages])

  const canGoBack = historyIndex > 0
  const canGoForward = historyIndex >= 0 && historyIndex < history.length - 1

  const handleExportMarkdown = async () => {
    if (!activePage) return
    await flushPendingSave(activePage.id)
    const latest = useWorkspaceStore.getState().activePage ?? activePage
    const markdown = exportPageToMarkdown(latest)
    setMenuOpen(false)
    await window.notebookAPI.saveExportFile({
      defaultName: latest.title || 'Untitled',
      content: markdown,
      extension: 'md'
    })
  }

  const handleExportHtml = async () => {
    if (!activePage) return
    await flushPendingSave(activePage.id)
    const latest = useWorkspaceStore.getState().activePage ?? activePage
    const bodyHtml = activeEditor ? activeEditor.blocksToFullHTML() : `<p>${latest.plainText}</p>`
    const html = exportPageToHtml(latest, bodyHtml)
    setMenuOpen(false)
    await window.notebookAPI.saveExportFile({
      defaultName: latest.title || 'Untitled',
      content: html,
      extension: 'html'
    })
  }

  const handleImportMarkdown = async () => {
    setMenuOpen(false)
    const picked = await window.notebookAPI.pickMarkdownFile()
    if (!picked) return

    let blocksJson: string | undefined
    if (activeEditor) {
      const parsedBlocks = activeEditor.tryParseMarkdownToBlocks(picked.content)
      if (parsedBlocks.length > 0) {
        blocksJson = JSON.stringify(parsedBlocks)
      }
    }

    await createPage({
      parentId: activePage?.parentId ?? null,
      title: picked.title,
      blocksJson
    })
  }

  return (
    <header className="app-drag flex h-11 shrink-0 items-center justify-between border-b border-[var(--notion-border)] bg-[var(--notion-bg)] px-3 select-none">
      <div className="app-no-drag flex min-w-0 flex-1 items-center gap-1">
        {!sidebarOpen && (
          <button
            type="button"
            onClick={toggleSidebar}
            title="Expand sidebar (Ctrl+\)"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded text-[var(--notion-text-secondary)] hover:bg-[var(--notion-hover)] hover:text-[var(--notion-text)]"
          >
            <Menu size={16} />
          </button>
        )}

        <div className="flex items-center gap-0.5">
          <button
            type="button"
            disabled={!canGoBack}
            onClick={() => void goBack()}
            title="Back"
            className="flex h-7 w-7 items-center justify-center rounded text-[var(--notion-text-secondary)] hover:bg-[var(--notion-hover)] disabled:opacity-30 disabled:hover:bg-transparent"
          >
            <ChevronLeft size={16} />
          </button>
          <button
            type="button"
            disabled={!canGoForward}
            onClick={() => void goForward()}
            title="Forward"
            className="flex h-7 w-7 items-center justify-center rounded text-[var(--notion-text-secondary)] hover:bg-[var(--notion-hover)] disabled:opacity-30 disabled:hover:bg-transparent"
          >
            <ChevronRight size={16} />
          </button>
        </div>

        <nav className="ml-1 flex min-w-0 items-center gap-1 overflow-hidden text-sm">
          {workspace && breadcrumbs.length === 0 && (
            <span className="truncate text-xs text-[var(--notion-text-muted)]">
              {workspace.icon} {workspace.name}
            </span>
          )}
          {breadcrumbs.map((crumb, idx) => {
            const isLast = idx === breadcrumbs.length - 1
            return (
              <div key={crumb.id} className="flex min-w-0 items-center gap-1">
                {idx > 0 && (
                  <span className="shrink-0 text-xs text-[var(--notion-text-muted)]">/</span>
                )}
                <button
                  type="button"
                  onClick={() => void selectPage(crumb.id, { pushHistory: true })}
                  className={cn(
                    'flex max-w-44 items-center gap-1.5 truncate rounded px-1.5 py-1 text-[13px] transition-colors hover:bg-[var(--notion-hover)]',
                    isLast
                      ? 'font-medium text-[var(--notion-text)]'
                      : 'text-[var(--notion-text-secondary)]'
                  )}
                >
                  <PageIcon icon={crumb.icon} size={14} />
                  <span className="truncate">{crumb.title.trim() || 'Untitled'}</span>
                </button>
              </div>
            )
          })}
        </nav>
      </div>

      <div className="app-no-drag flex shrink-0 items-center gap-1">
        {saveStatus !== 'idle' && (
          <span className="mr-1.5 text-[11px] text-[var(--notion-text-muted)]">
            {saveStatus === 'saving' ? 'Saving…' : 'Saved'}
          </span>
        )}

        {/* Zoom Controls */}
        <div
          className="mr-1 flex items-center rounded-md border border-[var(--notion-border)] bg-[var(--notion-surface-subtle)] px-0.5 py-0.5"
          title="App Zoom (Ctrl+- / Ctrl++ / Ctrl+0)"
        >
          <button
            type="button"
            onClick={zoomOut}
            disabled={zoomLevel <= 0.7}
            title="Zoom Out (Ctrl+-)"
            className="flex h-6 w-6 items-center justify-center rounded text-[var(--notion-text-secondary)] hover:bg-[var(--notion-hover)] hover:text-[var(--notion-text)] disabled:opacity-35"
          >
            <ZoomOut size={13} />
          </button>
          <button
            type="button"
            onClick={resetZoom}
            title="Reset Zoom to 100% (Ctrl+0)"
            className="min-w-[38px] px-1 text-center font-mono text-[11px] text-[var(--notion-text-secondary)] hover:text-[var(--notion-text)]"
          >
            {Math.round(zoomLevel * 100)}%
          </button>
          <button
            type="button"
            onClick={zoomIn}
            disabled={zoomLevel >= 1.8}
            title="Zoom In (Ctrl++)"
            className="flex h-6 w-6 items-center justify-center rounded text-[var(--notion-text-secondary)] hover:bg-[var(--notion-hover)] hover:text-[var(--notion-text)] disabled:opacity-35"
          >
            <ZoomIn size={13} />
          </button>
        </div>

        {activePage && (
          <>
            {/* Font Control Popover */}
            <Popover.Root open={fontMenuOpen} onOpenChange={setFontMenuOpen}>
              <Popover.Trigger asChild>
                <button
                  type="button"
                  title="Font style & size"
                  className={cn(
                    'flex h-7 items-center gap-1 rounded px-2 text-xs font-medium text-[var(--notion-text-secondary)] hover:bg-[var(--notion-hover)] hover:text-[var(--notion-text)] transition-colors',
                    fontMenuOpen && 'bg-[var(--notion-hover)] text-[var(--notion-text)]'
                  )}
                >
                  <Type size={14} />
                  <span className="hidden sm:inline">{editorFontSize}px</span>
                </button>
              </Popover.Trigger>
              <Popover.Portal>
                <Popover.Content
                  align="end"
                  sideOffset={6}
                  className="z-50 w-64 rounded-lg border border-[var(--notion-border)] bg-[var(--notion-surface-elevated)] p-3 text-[var(--notion-text)] shadow-[var(--notion-shadow)] outline-none"
                >
                  <div className="mb-1.5 text-[11px] font-medium text-[var(--notion-text-muted)]">
                    Font Family
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 pb-3 border-b border-[var(--notion-border)]">
                    {FONT_OPTIONS.map((font) => (
                      <button
                        key={font.id}
                        type="button"
                        onClick={() =>
                          void updatePageMeta({
                            id: activePage.id,
                            fontStyle: font.id
                          })
                        }
                        className={cn(
                          'flex flex-col items-center rounded-md border py-1.5 transition-colors',
                          activePage.fontStyle === font.id
                            ? 'border-[var(--notion-accent)] bg-[var(--notion-accent-soft)] text-[var(--notion-accent)]'
                            : 'border-[var(--notion-border)] hover:bg-[var(--notion-hover)]'
                        )}
                      >
                        <span className={cn('text-base font-semibold', font.sampleClass)}>
                          Ag
                        </span>
                        <span className="text-[11px]">{font.label}</span>
                      </button>
                    ))}
                  </div>

                  <div className="py-3 border-b border-[var(--notion-border)]">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-[11px] font-medium text-[var(--notion-text-muted)]">
                        Font Size
                      </span>
                      <button
                        type="button"
                        onClick={resetFontSize}
                        className="text-[10px] font-medium text-[var(--notion-accent)] hover:underline"
                      >
                        Reset
                      </button>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={decreaseFontSize}
                        disabled={editorFontSize <= 12}
                        title="Decrease font size"
                        className="flex h-7 w-7 items-center justify-center rounded border border-[var(--notion-border)] hover:bg-[var(--notion-hover)] disabled:opacity-35"
                      >
                        <Minus size={13} />
                      </button>
                      <span className="font-mono text-xs font-semibold">
                        {editorFontSize}px
                      </span>
                      <button
                        type="button"
                        onClick={increaseFontSize}
                        disabled={editorFontSize >= 24}
                        title="Increase font size"
                        className="flex h-7 w-7 items-center justify-center rounded border border-[var(--notion-border)] hover:bg-[var(--notion-hover)] disabled:opacity-35"
                      >
                        <Plus size={13} />
                      </button>
                    </div>
                    <div className="mt-2 grid grid-cols-4 gap-1">
                      {[13, 16, 19, 22].map((sz) => (
                        <button
                          key={sz}
                          type="button"
                          onClick={() => setEditorFontSize(sz)}
                          className={cn(
                            'rounded border py-0.5 text-[11px] font-mono transition-colors',
                            editorFontSize === sz
                              ? 'border-[var(--notion-accent)] bg-[var(--notion-accent-soft)] text-[var(--notion-accent)] font-semibold'
                              : 'border-[var(--notion-border)] hover:bg-[var(--notion-hover)]'
                          )}
                        >
                          {sz}px
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="pt-2.5 space-y-2">
                    <label className="flex cursor-pointer items-center justify-between text-xs">
                      <span>Small text</span>
                      <Switch.Root
                        checked={activePage.smallText}
                        onCheckedChange={(checked) =>
                          void updatePageMeta({ id: activePage.id, smallText: checked })
                        }
                        className="relative h-4.5 w-8 rounded-full bg-[var(--notion-border-strong)] transition-colors data-[state=checked]:bg-[var(--notion-accent)]"
                      >
                        <Switch.Thumb className="block h-3.5 w-3.5 translate-x-0.5 rounded-full bg-white transition-transform data-[state=checked]:translate-x-4" />
                      </Switch.Root>
                    </label>
                    <label className="flex cursor-pointer items-center justify-between text-xs">
                      <span>Full width</span>
                      <Switch.Root
                        checked={activePage.isFullWidth}
                        onCheckedChange={(checked) =>
                          void updatePageMeta({ id: activePage.id, isFullWidth: checked })
                        }
                        className="relative h-4.5 w-8 rounded-full bg-[var(--notion-border-strong)] transition-colors data-[state=checked]:bg-[var(--notion-accent)]"
                      >
                        <Switch.Thumb className="block h-3.5 w-3.5 translate-x-0.5 rounded-full bg-white transition-transform data-[state=checked]:translate-x-4" />
                      </Switch.Root>
                    </label>
                  </div>
                </Popover.Content>
              </Popover.Portal>
            </Popover.Root>

            <button
              type="button"
              onClick={() => toggleCommentsDrawer(!commentsDrawerOpen, null)}
              title="Toggle page comments"
              className={cn(
                'relative flex h-7 items-center gap-1 rounded px-1.5 text-[var(--notion-text-secondary)] hover:bg-[var(--notion-hover)] hover:text-[var(--notion-text)] transition-colors',
                commentsDrawerOpen && 'bg-[var(--notion-hover)] text-[var(--notion-accent)]'
              )}
            >
              <MessageSquare size={15} />
              {openCommentsCount > 0 && (
                <span className="text-[11px] font-semibold text-[var(--notion-accent)]">
                  {openCommentsCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() =>
                void updatePageMeta({
                  id: activePage.id,
                  isFavorite: !activePage.isFavorite
                })
              }
              title={activePage.isFavorite ? 'Remove from Favorites' : 'Add to Favorites'}
              className="flex h-7 w-7 items-center justify-center rounded text-[var(--notion-text-secondary)] hover:bg-[var(--notion-hover)]"
            >
              <Star
                size={15}
                className={cn(
                  activePage.isFavorite && 'fill-amber-400 text-amber-400'
                )}
              />
            </button>

            <Popover.Root open={menuOpen} onOpenChange={setMenuOpen}>
              <Popover.Trigger asChild>
                <button
                  type="button"
                  title="Page style & actions"
                  className="flex h-7 w-7 items-center justify-center rounded text-[var(--notion-text-secondary)] hover:bg-[var(--notion-hover)] hover:text-[var(--notion-text)]"
                >
                  <MoreHorizontal size={16} />
                </button>
              </Popover.Trigger>
              <Popover.Portal>
                <Popover.Content
                  align="end"
                  sideOffset={6}
                  className="z-50 w-64 rounded-lg border border-[var(--notion-border)] bg-[var(--notion-surface-elevated)] p-2.5 text-[var(--notion-text)] shadow-[var(--notion-shadow)] outline-none"
                >
                  <div className="mb-1.5 px-1 text-[11px] font-medium text-[var(--notion-text-muted)]">
                    Font Style
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 pb-3 border-b border-[var(--notion-border)]">
                    {FONT_OPTIONS.map((font) => (
                      <button
                        key={font.id}
                        type="button"
                        onClick={() =>
                          void updatePageMeta({
                            id: activePage.id,
                            fontStyle: font.id
                          })
                        }
                        className={cn(
                          'flex flex-col items-center rounded-md border py-1.5 transition-colors',
                          activePage.fontStyle === font.id
                            ? 'border-[var(--notion-accent)] bg-[var(--notion-accent-soft)] text-[var(--notion-accent)]'
                            : 'border-[var(--notion-border)] hover:bg-[var(--notion-hover)]'
                        )}
                      >
                        <span className={cn('text-base font-semibold', font.sampleClass)}>
                          Ag
                        </span>
                        <span className="text-[11px]">{font.label}</span>
                      </button>
                    ))}
                  </div>

                  <div className="space-y-2 py-2.5 border-b border-[var(--notion-border)]">
                    <label className="flex cursor-pointer items-center justify-between px-1 text-xs">
                      <span>Small text</span>
                      <Switch.Root
                        checked={activePage.smallText}
                        onCheckedChange={(checked) =>
                          void updatePageMeta({ id: activePage.id, smallText: checked })
                        }
                        className="relative h-4.5 w-8 rounded-full bg-[var(--notion-border-strong)] transition-colors data-[state=checked]:bg-[var(--notion-accent)]"
                      >
                        <Switch.Thumb className="block h-3.5 w-3.5 translate-x-0.5 rounded-full bg-white transition-transform data-[state=checked]:translate-x-4" />
                      </Switch.Root>
                    </label>

                    <label className="flex cursor-pointer items-center justify-between px-1 text-xs">
                      <span>Full width</span>
                      <Switch.Root
                        checked={activePage.isFullWidth}
                        onCheckedChange={(checked) =>
                          void updatePageMeta({ id: activePage.id, isFullWidth: checked })
                        }
                        className="relative h-4.5 w-8 rounded-full bg-[var(--notion-border-strong)] transition-colors data-[state=checked]:bg-[var(--notion-accent)]"
                      >
                        <Switch.Thumb className="block h-3.5 w-3.5 translate-x-0.5 rounded-full bg-white transition-transform data-[state=checked]:translate-x-4" />
                      </Switch.Root>
                    </label>
                  </div>

                  <div className="mt-1.5 space-y-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false)
                        void duplicatePage(activePage.id)
                      }}
                      className="flex w-full items-center gap-2 rounded px-2 py-1.5 hover:bg-[var(--notion-hover)]"
                    >
                      <Copy size={14} className="text-[var(--notion-text-muted)]" />
                      Duplicate page
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleExportMarkdown()}
                      className="flex w-full items-center gap-2 rounded px-2 py-1.5 hover:bg-[var(--notion-hover)]"
                    >
                      <Download size={14} className="text-[var(--notion-text-muted)]" />
                      Export as Markdown
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleExportHtml()}
                      className="flex w-full items-center gap-2 rounded px-2 py-1.5 hover:bg-[var(--notion-hover)]"
                    >
                      <FileCode2 size={14} className="text-[var(--notion-text-muted)]" />
                      Export as HTML
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleImportMarkdown()}
                      className="flex w-full items-center gap-2 rounded px-2 py-1.5 hover:bg-[var(--notion-hover)]"
                    >
                      <FileUp size={14} className="text-[var(--notion-text-muted)]" />
                      Import Markdown file…
                    </button>
                    <div className="my-1 border-t border-[var(--notion-border)]" />
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false)
                        void trashPage(activePage.id)
                      }}
                      className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-[var(--notion-danger)] hover:bg-[var(--notion-hover)]"
                    >
                      <Trash2 size={14} />
                      Move to Trash
                    </button>
                  </div>
                </Popover.Content>
              </Popover.Portal>
            </Popover.Root>
          </>
        )}

        <div className="ml-2 flex items-center gap-0.5 border-l border-[var(--notion-border)] pl-2">
          <button
            type="button"
            onClick={() => void window.notebookAPI.minimizeWindow()}
            title="Minimize"
            className="flex h-7 w-7 items-center justify-center rounded text-[var(--notion-text-secondary)] hover:bg-[var(--notion-hover)]"
          >
            <Minus size={14} />
          </button>
          <button
            type="button"
            onClick={() => void window.notebookAPI.toggleMaximizeWindow()}
            title={isMaximized ? 'Restore' : 'Maximize'}
            className="flex h-7 w-7 items-center justify-center rounded text-[var(--notion-text-secondary)] hover:bg-[var(--notion-hover)]"
          >
            <Square size={12} />
          </button>
          <button
            type="button"
            onClick={() => void window.notebookAPI.closeWindow()}
            title="Close"
            className="flex h-7 w-7 items-center justify-center rounded text-[var(--notion-text-secondary)] hover:bg-red-500 hover:text-white transition-colors"
          >
            <X size={14} />
          </button>
        </div>
      </div>
    </header>
  )
}

