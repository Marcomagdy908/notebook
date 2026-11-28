import { useCallback, useState } from 'react'
import type { BlockNoteEditor } from '@blocknote/core'
import { ChevronDown, ChevronRight, Link2 } from 'lucide-react'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import { cn } from '@/lib/utils'
import { PageHeader } from '@/components/page/PageHeader'
import { BlockEditor } from '@/components/editor/BlockEditor'
import { PageIcon } from '@/components/common/PageIcon'

interface PageViewProps {
  onEditorChange: (editor: BlockNoteEditor<any, any, any> | null) => void
}

export function PageView({ onEditorChange }: PageViewProps) {
  const activePage = useWorkspaceStore((s) => s.activePage)
  const backlinks = useWorkspaceStore((s) => s.backlinks)
  const isLoadingPage = useWorkspaceStore((s) => s.isLoadingPage)
  const selectPage = useWorkspaceStore((s) => s.selectPage)
  const createPage = useWorkspaceStore((s) => s.createPage)

  const [editorInstance, setEditorInstance] = useState<BlockNoteEditor<any, any, any> | null>(null)
  const [backlinksOpen, setBacklinksOpen] = useState(true)

  const handleEditorReady = useCallback(
    (editor: BlockNoteEditor<any, any, any> | null) => {
      setEditorInstance(editor)
      onEditorChange(editor)
    },
    [onEditorChange]
  )

  if (!activePage) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
        <p className="text-sm text-[var(--notion-text-muted)]">
          {isLoadingPage ? 'Loading page...' : 'Select a page or create a new one to start writing.'}
        </p>
        {!isLoadingPage && (
          <button
            type="button"
            onClick={() => void createPage({ title: '' })}
            className="rounded-md bg-[var(--notion-accent)] px-3.5 py-1.5 text-xs font-medium text-white hover:opacity-90"
          >
            New Page
          </button>
        )}
      </div>
    )
  }

  const fontClass =
    activePage.fontStyle === 'serif'
      ? 'page-font-serif'
      : activePage.fontStyle === 'mono'
        ? 'page-font-mono'
        : 'page-font-sans'

  const contentContainerClass = cn(
    'mx-auto w-full transition-all duration-150',
    activePage.isFullWidth ? 'max-w-full px-14' : 'max-w-[780px] px-12'
  )

  return (
    <div className={cn('flex-1 overflow-y-auto overflow-x-hidden select-text', fontClass)}>
      <PageHeader
        page={activePage}
        onFocusEditor={() => {
          editorInstance?.focus()
        }}
      />

      {backlinks.length > 0 && (
        <div className={cn(contentContainerClass, 'mt-3 mb-1')}>
          <button
            type="button"
            onClick={() => setBacklinksOpen((prev) => !prev)}
            className="flex items-center gap-1.5 rounded px-1.5 py-1 text-xs font-medium text-[var(--notion-text-muted)] hover:bg-[var(--notion-hover)] hover:text-[var(--notion-text)]"
          >
            {backlinksOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
            <Link2 size={13} />
            <span>
              {backlinks.length} {backlinks.length === 1 ? 'backlink' : 'backlinks'}
            </span>
          </button>

          {backlinksOpen && (
            <div className="mt-1 flex flex-wrap gap-1.5 pl-1">
              {backlinks.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => void selectPage(item.id, { pushHistory: true })}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[var(--notion-border)] bg-[var(--notion-sidebar-bg)] px-2.5 py-1 text-xs text-[var(--notion-text-secondary)] hover:bg-[var(--notion-hover)] hover:text-[var(--notion-text)] transition-colors"
                >
                  <PageIcon icon={item.icon} size={13} />
                  <span className="max-w-52 truncate">{item.title || 'Untitled'}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div
        className={cn(
          contentContainerClass,
          'mt-4',
          activePage.smallText && 'is-small-text'
        )}
      >
        <BlockEditor
          key={activePage.id}
          page={activePage}
          onEditorReady={handleEditorReady}
        />
      </div>

      <div
        onClick={() => editorInstance?.focus()}
        className="h-36 w-full cursor-text"
        aria-hidden="true"
      />
    </div>
  )
}

