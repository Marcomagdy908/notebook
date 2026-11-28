import { useEffect, useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { Command } from 'cmdk'
import { Download, Moon, Plus, Search, Sun, Trash2 } from 'lucide-react'
import type { SearchResult } from '@shared/types'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import { formatRelativeTime, parseSnippetSegments } from '@/lib/utils'
import { exportPageToMarkdown } from '@/lib/markdown'
import { PageIcon } from '@/components/common/PageIcon'

export function CommandPalette() {
  const open = useWorkspaceStore((s) => s.commandPaletteOpen)
  const setOpen = useWorkspaceStore((s) => s.setCommandPaletteOpen)
  const selectPage = useWorkspaceStore((s) => s.selectPage)
  const createPage = useWorkspaceStore((s) => s.createPage)
  const toggleTheme = useWorkspaceStore((s) => s.toggleTheme)
  const theme = useWorkspaceStore((s) => s.theme)
  const setTrashModalOpen = useWorkspaceStore((s) => s.setTrashModalOpen)
  const activePage = useWorkspaceStore((s) => s.activePage)
  const flushPendingSave = useWorkspaceStore((s) => s.flushPendingSave)

  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SearchResult[]>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!open) {
      setQuery('')
      return
    }

    let cancelled = false
    setLoading(true)
    const timer = setTimeout(() => {
      void window.notebookAPI
        .searchPages(query)
        .then((hits) => {
          if (!cancelled) {
            setResults(hits)
            setLoading(false)
          }
        })
        .catch(() => {
          if (!cancelled) setLoading(false)
        })
    }, query ? 80 : 0)

    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [open, query])

  const handleOpenPage = (pageId: string) => {
    setOpen(false)
    void selectPage(pageId, { pushHistory: true })
  }

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[1px]" />
        <Dialog.Content className="fixed left-1/2 top-[15%] z-50 w-full max-w-[600px] -translate-x-1/2 overflow-hidden rounded-xl border border-[var(--notion-border)] bg-[var(--notion-surface-elevated)] text-[var(--notion-text)] shadow-[var(--notion-shadow)] outline-none">
          <Dialog.Title className="sr-only">Search Workspace</Dialog.Title>
          <Command shouldFilter={false} className="flex flex-col">
            <div className="flex items-center gap-2.5 border-b border-[var(--notion-border)] px-3.5 py-2.5">
              <Search size={16} className="shrink-0 text-[var(--notion-text-muted)]" />
              <Command.Input
                value={query}
                onValueChange={setQuery}
                placeholder="Search pages, headings, and notes…"
                className="flex-1 bg-transparent text-sm text-[var(--notion-text)] placeholder:text-[var(--notion-text-muted)] focus:outline-none"
              />
              <kbd className="rounded border border-[var(--notion-border)] px-1.5 py-0.5 text-[10px] text-[var(--notion-text-muted)]">
                ESC
              </kbd>
            </div>

            <Command.List className="max-h-[420px] overflow-y-auto p-2">
              {loading && results.length === 0 && (
                <div className="py-6 text-center text-xs text-[var(--notion-text-muted)]">
                  Searching…
                </div>
              )}

              {!loading && results.length === 0 && (
                <Command.Empty className="py-8 text-center text-xs text-[var(--notion-text-muted)]">
                  No matching pages found.
                </Command.Empty>
              )}

              {results.length > 0 && (
                <Command.Group
                  heading={query.trim() ? 'Search Results' : 'Recent Pages'}
                  className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-[var(--notion-text-muted)]"
                >
                  {results.map((hit) => {
                    const segments = parseSnippetSegments(hit.snippet)
                    return (
                      <Command.Item
                        key={hit.pageId}
                        value={hit.pageId}
                        onSelect={() => handleOpenPage(hit.pageId)}
                        className="flex cursor-pointer items-start gap-2.5 rounded-md px-2.5 py-2 text-sm aria-selected:bg-[var(--notion-hover)]"
                      >
                        <div className="mt-0.5">
                          <PageIcon icon={hit.icon} size={16} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate font-medium text-[var(--notion-text)]">
                              {hit.title}
                            </span>
                            <span className="shrink-0 text-[11px] text-[var(--notion-text-muted)]">
                              {formatRelativeTime(hit.updatedAt)}
                            </span>
                          </div>
                          {hit.breadcrumb && (
                            <div className="truncate text-[11px] text-[var(--notion-text-muted)]">
                              {hit.breadcrumb}
                            </div>
                          )}
                          {segments.length > 0 && (
                            <div className="mt-0.5 line-clamp-1 text-xs text-[var(--notion-text-secondary)]">
                              {segments.map((seg, idx) =>
                                seg.highlighted ? (
                                  <mark
                                    key={idx}
                                    className="rounded bg-amber-300/45 px-0.5 text-[var(--notion-text)] dark:bg-amber-400/30"
                                  >
                                    {seg.text}
                                  </mark>
                                ) : (
                                  <span key={idx}>{seg.text}</span>
                                )
                              )}
                            </div>
                          )}
                        </div>
                      </Command.Item>
                    )
                  })}
                </Command.Group>
              )}

              <Command.Group
                heading="Quick Actions"
                className="mt-1 border-t border-[var(--notion-border)] pt-1 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-[var(--notion-text-muted)]"
              >
                <Command.Item
                  value="action:new-page"
                  onSelect={() => {
                    setOpen(false)
                    void createPage({ title: '' })
                  }}
                  className="flex cursor-pointer items-center justify-between rounded-md px-2.5 py-2 text-xs text-[var(--notion-text)] aria-selected:bg-[var(--notion-hover)]"
                >
                  <span className="flex items-center gap-2">
                    <Plus size={14} className="text-[var(--notion-text-muted)]" />
                    Create new page
                  </span>
                  <kbd className="text-[10px] text-[var(--notion-text-muted)]">Ctrl+N</kbd>
                </Command.Item>

                <Command.Item
                  value="action:toggle-theme"
                  onSelect={() => {
                    toggleTheme()
                    setOpen(false)
                  }}
                  className="flex cursor-pointer items-center justify-between rounded-md px-2.5 py-2 text-xs text-[var(--notion-text)] aria-selected:bg-[var(--notion-hover)]"
                >
                  <span className="flex items-center gap-2">
                    {theme === 'dark' ? (
                      <Sun size={14} className="text-[var(--notion-text-muted)]" />
                    ) : (
                      <Moon size={14} className="text-[var(--notion-text-muted)]" />
                    )}
                    Switch to {theme === 'dark' ? 'Light' : 'Dark'} mode
                  </span>
                  <kbd className="text-[10px] text-[var(--notion-text-muted)]">Ctrl+Shift+L</kbd>
                </Command.Item>

                {activePage && (
                  <Command.Item
                    value="action:export-markdown"
                    onSelect={() => {
                      setOpen(false)
                      void (async () => {
                        await flushPendingSave(activePage.id)
                        const latest = useWorkspaceStore.getState().activePage ?? activePage
                        await window.notebookAPI.saveExportFile({
                          defaultName: latest.title || 'Untitled',
                          content: exportPageToMarkdown(latest),
                          extension: 'md'
                        })
                      })()
                    }}
                    className="flex cursor-pointer items-center gap-2 rounded-md px-2.5 py-2 text-xs text-[var(--notion-text)] aria-selected:bg-[var(--notion-hover)]"
                  >
                    <Download size={14} className="text-[var(--notion-text-muted)]" />
                    Export current page as Markdown
                  </Command.Item>
                )}

                <Command.Item
                  value="action:open-trash"
                  onSelect={() => {
                    setOpen(false)
                    setTrashModalOpen(true)
                  }}
                  className="flex cursor-pointer items-center gap-2 rounded-md px-2.5 py-2 text-xs text-[var(--notion-text)] aria-selected:bg-[var(--notion-hover)]"
                >
                  <Trash2 size={14} className="text-[var(--notion-text-muted)]" />
                  Open Trash
                </Command.Item>
              </Command.Group>
            </Command.List>
          </Command>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

