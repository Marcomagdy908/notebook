import { useEffect, useMemo, useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { RotateCcw, Search, Trash2, X } from 'lucide-react'
import type { TrashedPageItem } from '@shared/types'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import { formatRelativeTime } from '@/lib/utils'
import { PageIcon } from '@/components/common/PageIcon'

export function TrashModal() {
  const open = useWorkspaceStore((s) => s.trashModalOpen)
  const setOpen = useWorkspaceStore((s) => s.setTrashModalOpen)
  const restorePage = useWorkspaceStore((s) => s.restorePage)
  const deletePageForever = useWorkspaceStore((s) => s.deletePageForever)
  const refreshTrashedCount = useWorkspaceStore((s) => s.refreshTrashedCount)

  const [items, setItems] = useState<TrashedPageItem[]>([])
  const [filter, setFilter] = useState('')
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)

  const loadTrashed = async () => {
    const list = await window.notebookAPI.listTrashedPages()
    setItems(list)
    refreshTrashedCount(list.length)
  }

  useEffect(() => {
    if (!open) {
      setFilter('')
      setConfirmDeleteId(null)
      return
    }
    void loadTrashed()
  }, [open])

  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase()
    if (!q) return items
    return items.filter((item) => (item.title || 'Untitled').toLowerCase().includes(q))
  }, [items, filter])

  const handleRestore = async (id: string) => {
    await restorePage(id)
    await loadTrashed()
  }

  const handleDeleteForever = async (id: string) => {
    await deletePageForever(id)
    setConfirmDeleteId(null)
    await loadTrashed()
  }

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[1px]" />
        <Dialog.Content className="fixed left-1/2 top-[15%] z-50 w-full max-w-[480px] -translate-x-1/2 overflow-hidden rounded-xl border border-[var(--notion-border)] bg-[var(--notion-surface-elevated)] text-[var(--notion-text)] shadow-[var(--notion-shadow)] outline-none">
          <div className="flex items-center justify-between border-b border-[var(--notion-border)] px-4 py-3">
            <Dialog.Title className="flex items-center gap-2 text-sm font-semibold">
              <Trash2 size={15} className="text-[var(--notion-text-muted)]" />
              Trash
            </Dialog.Title>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded p-1 text-[var(--notion-text-muted)] hover:bg-[var(--notion-hover)]"
            >
              <X size={15} />
            </button>
          </div>

          <div className="border-b border-[var(--notion-border)] px-3 py-2">
            <div className="relative">
              <Search
                size={13}
                className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--notion-text-muted)]"
              />
              <input
                type="text"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder="Filter trashed pages..."
                className="w-full rounded-md border border-[var(--notion-border)] bg-[var(--notion-bg)] py-1.5 pl-7 pr-2.5 text-xs text-[var(--notion-text)] placeholder:text-[var(--notion-text-muted)] focus:border-[var(--notion-accent)] focus:outline-none"
              />
            </div>
          </div>

          <div className="max-h-80 overflow-y-auto p-2">
            {filtered.length === 0 ? (
              <div className="py-10 text-center text-xs text-[var(--notion-text-muted)]">
                {items.length === 0 ? 'Trash is empty.' : 'No matching trashed pages.'}
              </div>
            ) : (
              <div className="space-y-1">
                {filtered.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 rounded-md px-2.5 py-2 hover:bg-[var(--notion-hover)]"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                      <PageIcon icon={item.icon} size={15} />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-medium">
                          {item.title.trim() || 'Untitled'}
                        </div>
                        <div className="text-[11px] text-[var(--notion-text-muted)]">
                          Deleted {formatRelativeTime(item.trashedAt)}
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => void handleRestore(item.id)}
                        title="Restore page"
                        className="flex items-center gap-1 rounded px-2 py-1 text-xs text-[var(--notion-text-secondary)] hover:bg-[var(--notion-active)] hover:text-[var(--notion-text)]"
                      >
                        <RotateCcw size={13} />
                        Restore
                      </button>

                      {confirmDeleteId === item.id ? (
                        <button
                          type="button"
                          onClick={() => void handleDeleteForever(item.id)}
                          className="rounded bg-[var(--notion-danger)] px-2 py-1 text-xs font-medium text-white hover:opacity-90"
                        >
                          Confirm
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(item.id)}
                          title="Delete permanently"
                          className="rounded p-1.5 text-[var(--notion-text-muted)] hover:bg-[var(--notion-active)] hover:text-[var(--notion-danger)]"
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

