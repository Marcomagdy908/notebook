import { useState } from 'react'
import { createReactBlockSpec } from '@blocknote/react'
import { ExternalLink, Globe } from 'lucide-react'

function formatHostname(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname.replace(/^www\./, '')
  } catch {
    return rawUrl
  }
}

export const BookmarkBlock = createReactBlockSpec(
  {
    type: 'bookmark',
    propSchema: {
      url: { default: '' },
      title: { default: '' },
      description: { default: '' }
    },
    content: 'none'
  },
  {
    meta: {
      selectable: false
    },
    render: ({ block, editor }) => {
      const [inputUrl, setInputUrl] = useState(block.props.url)
      const [inputTitle, setInputTitle] = useState(block.props.title)
      const [isEditing, setIsEditing] = useState(!block.props.url)

      const handleSave = (e: React.FormEvent) => {
        e.preventDefault()
        const normalized =
          inputUrl.trim() && !/^https?:\/\//i.test(inputUrl.trim())
            ? `https://${inputUrl.trim()}`
            : inputUrl.trim()
        if (!normalized) return

        editor.updateBlock(block, {
          props: {
            url: normalized,
            title: inputTitle.trim() || formatHostname(normalized)
          }
        })
        setInputUrl(normalized)
        setIsEditing(false)
      }

      if (isEditing || !block.props.url) {
        return (
          <form
            contentEditable={false}
            onSubmit={handleSave}
            className="my-1.5 flex flex-wrap items-center gap-2 rounded-md border border-[var(--notion-border)] bg-[var(--notion-sidebar-bg)] p-2.5"
          >
            <Globe size={16} className="shrink-0 text-[var(--notion-text-muted)]" />
            <input
              type="text"
              value={inputUrl}
              onChange={(e) => setInputUrl(e.target.value)}
              placeholder="Paste a web URL (https://...)"
              autoFocus
              className="min-w-48 flex-1 rounded border border-[var(--notion-border)] bg-[var(--notion-bg)] px-2.5 py-1 text-xs text-[var(--notion-text)] focus:border-[var(--notion-accent)] focus:outline-none"
            />
            <input
              type="text"
              value={inputTitle}
              onChange={(e) => setInputTitle(e.target.value)}
              placeholder="Label (optional)"
              className="w-40 rounded border border-[var(--notion-border)] bg-[var(--notion-bg)] px-2.5 py-1 text-xs text-[var(--notion-text)] focus:border-[var(--notion-accent)] focus:outline-none"
            />
            <button
              type="submit"
              className="rounded bg-[var(--notion-accent)] px-3 py-1 text-xs font-medium text-white hover:opacity-90"
            >
              Embed Bookmark
            </button>
          </form>
        )
      }

      return (
        <div
          contentEditable={false}
          className="group my-1.5 flex items-center justify-between gap-3 rounded-md border border-[var(--notion-border)] bg-[var(--notion-bg)] px-3.5 py-2.5 hover:bg-[var(--notion-hover)] transition-colors"
        >
          <a
            href={block.props.url}
            target="_blank"
            rel="noreferrer"
            className="flex min-w-0 flex-1 items-center gap-3 text-left no-underline"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded bg-[var(--notion-sidebar-bg)] text-[var(--notion-text-secondary)]">
              <Globe size={16} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-medium text-[var(--notion-text)]">
                {block.props.title || formatHostname(block.props.url)}
              </div>
              <div className="truncate text-xs text-[var(--notion-text-muted)]">
                {block.props.url}
              </div>
            </div>
            <ExternalLink size={14} className="shrink-0 text-[var(--notion-text-muted)]" />
          </a>

          <button
            type="button"
            onClick={() => setIsEditing(true)}
            className="rounded px-2 py-1 text-[11px] text-[var(--notion-text-muted)] opacity-0 hover:bg-[var(--notion-active)] group-hover:opacity-100"
          >
            Edit
          </button>
        </div>
      )
    }
  }
)

