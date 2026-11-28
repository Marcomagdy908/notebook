import { createReactInlineContentSpec } from '@blocknote/react'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import { PageIcon } from '@/components/common/PageIcon'

export const PageMentionInline = createReactInlineContentSpec(
  {
    type: 'pageMention',
    propSchema: {
      pageId: { default: '' },
      label: { default: 'Untitled' },
      icon: { default: '' }
    },
    content: 'none'
  },
  {
    render: ({ inlineContent }) => {
      const targetPage = useWorkspaceStore((s) =>
        s.pages.find((p) => p.id === inlineContent.props.pageId)
      )
      const selectPage = useWorkspaceStore((s) => s.selectPage)

      const displayLabel = targetPage
        ? targetPage.title.trim() || 'Untitled'
        : inlineContent.props.label || 'Untitled'
      const displayIcon = targetPage
        ? targetPage.icon
        : inlineContent.props.icon || null

      return (
        <span
          contentEditable={false}
          onClick={(e) => {
            e.preventDefault()
            e.stopPropagation()
            if (targetPage) {
              void selectPage(targetPage.id, { pushHistory: true })
            }
          }}
          className="notion-mention"
          title={targetPage ? `Open "${displayLabel}"` : 'Page not found or in trash'}
        >
          <PageIcon icon={displayIcon} size={13} />
          <span>{displayLabel}</span>
        </span>
      )
    }
  }
)

