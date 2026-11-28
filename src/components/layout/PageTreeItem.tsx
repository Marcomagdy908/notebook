import { useMemo, useState } from 'react'
import { useDraggable, useDroppable } from '@dnd-kit/core'
import * as ContextMenu from '@radix-ui/react-context-menu'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import {
  ChevronRight,
  Copy,
  Edit3,
  MoreHorizontal,
  Plus,
  Star,
  Trash2
} from 'lucide-react'
import type { PageSummary } from '@shared/types'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import { cn } from '@/lib/utils'
import { PageIcon } from '@/components/common/PageIcon'

export type DropPosition = 'before' | 'inside' | 'after'

export interface DropIntent {
  targetId: string
  position: DropPosition
}

interface PageTreeItemProps {
  page: PageSummary
  depth: number
  childrenMap: Map<string | null, PageSummary[]>
  dropIntent: DropIntent | null
  activeDragId: string | null
}

export function PageTreeItem({
  page,
  depth,
  childrenMap,
  dropIntent,
  activeDragId
}: PageTreeItemProps) {
  const activePageId = useWorkspaceStore((s) => s.activePageId)
  const expandedIds = useWorkspaceStore((s) => s.expandedIds)
  const selectPage = useWorkspaceStore((s) => s.selectPage)
  const toggleExpanded = useWorkspaceStore((s) => s.toggleExpanded)
  const createPage = useWorkspaceStore((s) => s.createPage)
  const updatePageMeta = useWorkspaceStore((s) => s.updatePageMeta)
  const duplicatePage = useWorkspaceStore((s) => s.duplicatePage)
  const trashPage = useWorkspaceStore((s) => s.trashPage)

  const [isRenaming, setIsRenaming] = useState(false)
  const [renameValue, setRenameValue] = useState(page.title)

  const childPages = useMemo(
    () => childrenMap.get(page.id) ?? [],
    [childrenMap, page.id]
  )
  const hasChildren = childPages.length > 0
  const isExpanded = Boolean(expandedIds[page.id])
  const isActive = activePageId === page.id
  const isDragging = activeDragId === page.id

  const {
    attributes,
    listeners,
    setNodeRef: setDragRef
  } = useDraggable({
    id: page.id
  })

  const { setNodeRef: setDropRef } = useDroppable({
    id: page.id
  })

  const setCombinedRef = (node: HTMLDivElement | null) => {
    setDragRef(node)
    setDropRef(node)
  }

  const currentDrop =
    dropIntent && dropIntent.targetId === page.id ? dropIntent.position : null

  const startRename = () => {
    setRenameValue(page.title)
    setIsRenaming(true)
  }

  const commitRename = () => {
    setIsRenaming(false)
    if (renameValue !== page.title) {
      void updatePageMeta({ id: page.id, title: renameValue })
    }
  }

  const renderMenuItems = (isContextMenu: boolean) => {
    const Item = isContextMenu ? ContextMenu.Item : DropdownMenu.Item
    const Separator = isContextMenu ? ContextMenu.Separator : DropdownMenu.Separator

    return (
      <>
        <Item
          onSelect={() => startRename()}
          className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-xs outline-none hover:bg-[var(--notion-hover)]"
        >
          <Edit3 size={13} className="text-[var(--notion-text-muted)]" />
          Rename
        </Item>
        <Item
          onSelect={() =>
            void updatePageMeta({ id: page.id, isFavorite: !page.isFavorite })
          }
          className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-xs outline-none hover:bg-[var(--notion-hover)]"
        >
          <Star
            size={13}
            className={cn(
              page.isFavorite
                ? 'fill-amber-400 text-amber-400'
                : 'text-[var(--notion-text-muted)]'
            )}
          />
          {page.isFavorite ? 'Remove from Favorites' : 'Add to Favorites'}
        </Item>
        <Item
          onSelect={() => void createPage({ parentId: page.id, title: '' })}
          className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-xs outline-none hover:bg-[var(--notion-hover)]"
        >
          <Plus size={13} className="text-[var(--notion-text-muted)]" />
          Add sub-page
        </Item>
        <Item
          onSelect={() => void duplicatePage(page.id)}
          className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-xs outline-none hover:bg-[var(--notion-hover)]"
        >
          <Copy size={13} className="text-[var(--notion-text-muted)]" />
          Duplicate
        </Item>
        <Separator className="my-1 h-px bg-[var(--notion-border)]" />
        <Item
          onSelect={() => void trashPage(page.id)}
          className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-xs text-[var(--notion-danger)] outline-none hover:bg-[var(--notion-hover)]"
        >
          <Trash2 size={13} />
          Move to Trash
        </Item>
      </>
    )
  }

  return (
    <div>
      <ContextMenu.Root>
        <ContextMenu.Trigger asChild>
          <div
            ref={setCombinedRef}
            style={{ paddingLeft: `${8 + depth * 14}px` }}
            onClick={() => {
              if (!isRenaming) {
                void selectPage(page.id, { pushHistory: true })
              }
            }}
            {...attributes}
            {...listeners}
            className={cn(
              'group relative mx-1.5 flex h-7 cursor-pointer items-center gap-1 rounded-md pr-1.5 text-[13px] transition-colors',
              isActive
                ? 'bg-[var(--notion-active)] font-medium text-[var(--notion-text)]'
                : 'text-[var(--notion-text-secondary)] hover:bg-[var(--notion-hover)] hover:text-[var(--notion-text)]',
              isDragging && 'opacity-40',
              currentDrop === 'inside' &&
                'bg-[var(--notion-accent-soft)] ring-1 ring-[var(--notion-accent)]'
            )}
          >
            {currentDrop === 'before' && (
              <div className="pointer-events-none absolute inset-x-1 top-0 z-10 h-0.5 rounded-full bg-[var(--notion-accent)]" />
            )}
            {currentDrop === 'after' && (
              <div className="pointer-events-none absolute inset-x-1 bottom-0 z-10 h-0.5 rounded-full bg-[var(--notion-accent)]" />
            )}

            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation()
                toggleExpanded(page.id)
              }}
              className={cn(
                'flex h-5 w-5 shrink-0 items-center justify-center rounded hover:bg-[var(--notion-active)] text-[var(--notion-text-muted)] transition-transform',
                !hasChildren && 'opacity-0 group-hover:opacity-60'
              )}
              title={isExpanded ? 'Collapse' : 'Expand'}
            >
              <ChevronRight
                size={13}
                className={cn('transition-transform duration-150', isExpanded && 'rotate-90')}
              />
            </button>

            <PageIcon icon={page.icon} size={15} />

            {isRenaming ? (
              <input
                type="text"
                autoFocus
                value={renameValue}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => e.stopPropagation()}
                onChange={(e) => setRenameValue(e.target.value)}
                onBlur={commitRename}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitRename()
                  if (e.key === 'Escape') setIsRenaming(false)
                }}
                className="min-w-0 flex-1 rounded border border-[var(--notion-accent)] bg-[var(--notion-bg)] px-1 py-0.5 text-xs text-[var(--notion-text)] focus:outline-none"
              />
            ) : (
              <span className="min-w-0 flex-1 truncate">
                {page.title.trim() || 'Untitled'}
              </span>
            )}

            <div
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
              className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100"
            >
              <DropdownMenu.Root>
                <DropdownMenu.Trigger asChild>
                  <button
                    type="button"
                    title="Actions"
                    className="flex h-5 w-5 items-center justify-center rounded text-[var(--notion-text-muted)] hover:bg-[var(--notion-active)] hover:text-[var(--notion-text)]"
                  >
                    <MoreHorizontal size={13} />
                  </button>
                </DropdownMenu.Trigger>
                <DropdownMenu.Portal>
                  <DropdownMenu.Content
                    align="start"
                    sideOffset={4}
                    className="z-50 w-48 rounded-lg border border-[var(--notion-border)] bg-[var(--notion-surface-elevated)] p-1 text-[var(--notion-text)] shadow-[var(--notion-shadow)] outline-none"
                  >
                    {renderMenuItems(false)}
                  </DropdownMenu.Content>
                </DropdownMenu.Portal>
              </DropdownMenu.Root>

              <button
                type="button"
                title="Add a page inside"
                onClick={() => void createPage({ parentId: page.id, title: '' })}
                className="flex h-5 w-5 items-center justify-center rounded text-[var(--notion-text-muted)] hover:bg-[var(--notion-active)] hover:text-[var(--notion-text)]"
              >
                <Plus size={13} />
              </button>
            </div>
          </div>
        </ContextMenu.Trigger>

        <ContextMenu.Portal>
          <ContextMenu.Content className="z-50 w-48 rounded-lg border border-[var(--notion-border)] bg-[var(--notion-surface-elevated)] p-1 text-[var(--notion-text)] shadow-[var(--notion-shadow)] outline-none">
            {renderMenuItems(true)}
          </ContextMenu.Content>
        </ContextMenu.Portal>
      </ContextMenu.Root>

      {isExpanded && (
        <div>
          {hasChildren ? (
            childPages.map((child) => (
              <PageTreeItem
                key={child.id}
                page={child}
                depth={depth + 1}
                childrenMap={childrenMap}
                dropIntent={dropIntent}
                activeDragId={activeDragId}
              />
            ))
          ) : (
            <div
              style={{ paddingLeft: `${28 + (depth + 1) * 14}px` }}
              className="py-1 text-xs text-[var(--notion-text-muted)]"
            >
              No pages inside
            </div>
          )}
        </div>
      )}
    </div>
  )
}

