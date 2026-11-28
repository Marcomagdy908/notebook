import { useEffect, useRef, useState } from 'react'
import { Image as ImageIcon, MessageSquare, MoveVertical, Smile, Trash2 } from 'lucide-react'
import type { PageDetail } from '@shared/types'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import { COVER_PRESETS, cn, resolveCoverStyle } from '@/lib/utils'
import { PageIcon } from '@/components/common/PageIcon'
import { EmojiPicker } from '@/components/page/EmojiPicker'
import { CoverPicker } from '@/components/page/CoverPicker'

interface PageHeaderProps {
  page: PageDetail
  onFocusEditor: () => void
}

export function PageHeader({ page, onFocusEditor }: PageHeaderProps) {
  const updatePageMeta = useWorkspaceStore((s) => s.updatePageMeta)
  const toggleCommentsDrawer = useWorkspaceStore((s) => s.toggleCommentsDrawer)
  const [localTitle, setLocalTitle] = useState(page.title)
  const [isRepositioning, setIsRepositioning] = useState(false)
  const [draftPosition, setDraftPosition] = useState(page.coverPosition ?? 50)
  const titleRef = useRef<HTMLTextAreaElement>(null)
  const dragStartRef = useRef<{ y: number; startPos: number } | null>(null)
  const titleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    setLocalTitle(page.title)
    setIsRepositioning(false)
    setDraftPosition(page.coverPosition ?? 50)
  }, [page.id, page.title, page.coverPosition])

  useEffect(() => {
    const el = titleRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight}px`
  }, [localTitle, page.isFullWidth, page.smallText, page.fontStyle])

  const handleTitleChange = (value: string) => {
    setLocalTitle(value)
    if (titleTimerRef.current) clearTimeout(titleTimerRef.current)
    titleTimerRef.current = setTimeout(() => {
      void updatePageMeta({ id: page.id, title: value })
    }, 180)
  }

  const handleTitleBlur = () => {
    if (titleTimerRef.current) {
      clearTimeout(titleTimerRef.current)
      titleTimerRef.current = null
    }
    if (localTitle !== page.title) {
      void updatePageMeta({ id: page.id, title: localTitle })
    }
  }

  const handleTitleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      handleTitleBlur()
      onFocusEditor()
    } else if (e.key === 'ArrowDown') {
      const el = e.currentTarget
      if (el.selectionStart === el.value.length) {
        e.preventDefault()
        onFocusEditor()
      }
    }
  }

  const coverStyle = resolveCoverStyle(
    page.coverImage,
    isRepositioning ? draftPosition : page.coverPosition
  )
  const isImageCover =
    Boolean(page.coverImage) &&
    !COVER_PRESETS.some((p) => p.value === page.coverImage) &&
    !page.coverImage?.startsWith('solid:')

  const handleStartDrag = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isRepositioning) return
    dragStartRef.current = { y: e.clientY, startPos: draftPosition }
  }

  const handleDragMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isRepositioning || !dragStartRef.current) return
    const delta = e.clientY - dragStartRef.current.y
    const next = Math.min(100, Math.max(0, dragStartRef.current.startPos - delta * 0.45))
    setDraftPosition(Math.round(next))
  }

  const handleStopDrag = () => {
    dragStartRef.current = null
  }

  const handleSavePosition = async () => {
    setIsRepositioning(false)
    await updatePageMeta({ id: page.id, coverPosition: draftPosition })
  }

  const contentContainerClass = cn(
    'mx-auto w-full transition-all duration-150',
    page.isFullWidth ? 'max-w-full px-14' : 'max-w-[780px] px-12'
  )

  return (
    <div className="w-full">
      {coverStyle && (
        <div
          onMouseDown={handleStartDrag}
          onMouseMove={handleDragMove}
          onMouseUp={handleStopDrag}
          onMouseLeave={handleStopDrag}
          style={coverStyle}
          className={cn(
            'group relative h-44 w-full select-none transition-all',
            isRepositioning && 'cursor-ns-resize ring-2 ring-inset ring-[var(--notion-accent)]'
          )}
        >
          {isRepositioning ? (
            <div className="absolute inset-x-0 top-3 flex justify-center">
              <div className="flex items-center gap-2 rounded-md bg-black/70 px-3 py-1.5 text-xs text-white backdrop-blur-sm">
                <span>Drag vertically to reposition cover</span>
                <button
                  type="button"
                  onClick={() => void handleSavePosition()}
                  className="rounded bg-white px-2 py-0.5 font-medium text-neutral-900 hover:bg-neutral-100"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDraftPosition(page.coverPosition ?? 50)
                    setIsRepositioning(false)
                  }}
                  className="rounded px-2 py-0.5 text-neutral-200 hover:bg-white/15"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <div className="absolute bottom-3 right-6 flex items-center gap-1.5 opacity-0 transition-opacity group-hover:opacity-100">
              <CoverPicker
                value={page.coverImage}
                onSelect={(cover) => void updatePageMeta({ id: page.id, coverImage: cover })}
              >
                <button
                  type="button"
                  className="rounded bg-black/55 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-sm hover:bg-black/70"
                >
                  Change cover
                </button>
              </CoverPicker>
              {isImageCover && (
                <button
                  type="button"
                  onClick={() => setIsRepositioning(true)}
                  className="flex items-center gap-1 rounded bg-black/55 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-sm hover:bg-black/70"
                >
                  <MoveVertical size={12} />
                  Reposition
                </button>
              )}
              <button
                type="button"
                onClick={() => void updatePageMeta({ id: page.id, coverImage: null })}
                title="Remove cover"
                className="flex items-center rounded bg-black/55 p-1 text-white backdrop-blur-sm hover:bg-black/70"
              >
                <Trash2 size={13} />
              </button>
            </div>
          )}
        </div>
      )}

      <div className={cn(contentContainerClass, coverStyle ? 'pt-0' : 'pt-14')}>
        <div className="group/header relative">
          {page.icon && (
            <div className={cn(coverStyle ? '-mt-10 mb-3' : 'mb-3')}>
              <EmojiPicker
                value={page.icon}
                onSelect={(icon) => void updatePageMeta({ id: page.id, icon })}
              >
                <button
                  type="button"
                  className="inline-flex h-20 w-20 items-center justify-center rounded-xl hover:bg-[var(--notion-hover)] transition-colors"
                >
                  <PageIcon icon={page.icon} size={60} />
                </button>
              </EmojiPicker>
            </div>
          )}

          <div
            className={cn(
              'mb-2 flex h-7 items-center gap-1 opacity-0 transition-opacity group-hover/header:opacity-100 focus-within:opacity-100',
              coverStyle && !page.icon && 'pt-5'
            )}
          >
            {!page.icon && (
              <EmojiPicker
                value={page.icon}
                onSelect={(icon) => void updatePageMeta({ id: page.id, icon })}
              >
                <button
                  type="button"
                  className="flex items-center gap-1.5 rounded px-2 py-1 text-xs text-[var(--notion-text-muted)] hover:bg-[var(--notion-hover)] hover:text-[var(--notion-text)] transition-colors"
                >
                  <Smile size={14} />
                  Add icon
                </button>
              </EmojiPicker>
            )}
            {!page.coverImage && (
              <CoverPicker
                value={page.coverImage}
                align="start"
                onSelect={(cover) => void updatePageMeta({ id: page.id, coverImage: cover })}
              >
                <button
                  type="button"
                  className="flex items-center gap-1.5 rounded px-2 py-1 text-xs text-[var(--notion-text-muted)] hover:bg-[var(--notion-hover)] hover:text-[var(--notion-text)] transition-colors"
                >
                  <ImageIcon size={14} />
                  Add cover
                </button>
              </CoverPicker>
            )}
            <button
              type="button"
              onClick={() => toggleCommentsDrawer(true, null)}
              className="flex items-center gap-1.5 rounded px-2 py-1 text-xs text-[var(--notion-text-muted)] hover:bg-[var(--notion-hover)] hover:text-[var(--notion-text)] transition-colors"
            >
              <MessageSquare size={14} />
              Add comment
            </button>
          </div>

          <textarea
            ref={titleRef}
            rows={1}
            value={localTitle}
            onChange={(e) => handleTitleChange(e.target.value)}
            onBlur={handleTitleBlur}
            onKeyDown={handleTitleKeyDown}
            placeholder="Untitled"
            className={cn(
              'w-full resize-none overflow-hidden bg-transparent font-bold tracking-tight text-[var(--notion-text)] placeholder:text-[var(--notion-text-muted)]/55 focus:outline-none select-text',
              page.smallText ? 'text-[32px] leading-tight' : 'text-[40px] leading-[1.15]'
            )}
          />
        </div>
      </div>
    </div>
  )
}

