import { createReactBlockSpec } from '@blocknote/react'
import { ArrowUpRight } from 'lucide-react'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import { PageIcon } from '@/components/common/PageIcon'

export const SubPageBlock = createReactBlockSpec(
  {
    type: 'subpage',
    propSchema: {
      pageId: { default: '' },
      title: { default: 'Untitled' },
      icon: { default: '' }
    },
    content: 'none'
  },
  {
    render: ({ block }) => {
      const targetPage = useWorkspaceStore((s) =>
        s.pages.find((p) => p.id === block.props.pageId)
      )
      const selectPage = useWorkspaceStore((s) => s.selectPage)

      const displayTitle = targetPage
        ? targetPage.title.trim() || 'Untitled'
        : block.props.title || 'Untitled'
      const displayIcon = targetPage ? targetPage.icon : block.props.icon || null
      const isMissing = Boolean(block.props.pageId) && !targetPage

      const handleOpen = () => {
        if (targetPage) {
          void selectPage(targetPage.id, { pushHistory: true })
        }
      }

      return (
        <div
          contentEditable={false}
          onClick={handleOpen}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              handleOpen()
            }
          }}
          className="notion-subpage-card group my-0.5 w-full border border-transparent hover:border-[var(--notion-border)]"
        >
          <PageIcon icon={displayIcon} size={18} />
          <span className="flex-1 truncate text-[15px] font-medium text-[var(--notion-text)] underline decoration-[var(--notion-border-strong)] underline-offset-4">
            {displayTitle}
          </span>
          {isMissing ? (
            <span className="text-xs text-[var(--notion-text-muted)]">In trash</span>
          ) : (
            <ArrowUpRight
              size={14}
              className="shrink-0 text-[var(--notion-text-muted)] opacity-0 transition-opacity group-hover:opacity-100"
            />
          )}
        </div>
      )
    }
  }
)

