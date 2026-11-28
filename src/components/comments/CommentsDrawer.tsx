import { useState, useRef, useEffect } from 'react'
import {
  MessageSquare,
  X,
  CheckCircle2,
  RotateCcw,
  Trash2,
  Send,
  CornerDownRight,
  Filter,
  StickyNote
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import type { CommentItem } from '@shared/types'

function formatRelativeTime(timestamp: number): string {
  const diffSec = Math.floor((Date.now() - timestamp) / 1000)
  if (diffSec < 60) return 'Just now'
  const diffMin = Math.floor(diffSec / 60)
  if (diffMin < 60) return `${diffMin}m ago`
  const diffHr = Math.floor(diffMin / 60)
  if (diffHr < 24) return `${diffHr}h ago`
  return new Date(timestamp).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric'
  })
}

export function CommentsDrawer() {
  const isOpen = useWorkspaceStore((s) => s.commentsDrawerOpen)
  const comments = useWorkspaceStore((s) => s.comments)
  const activeCommentBlockId = useWorkspaceStore((s) => s.activeCommentBlockId)
  const commentsTab = useWorkspaceStore((s) => s.commentsTab)
  const activePage = useWorkspaceStore((s) => s.activePage)

  const toggleCommentsDrawer = useWorkspaceStore((s) => s.toggleCommentsDrawer)
  const setCommentsTab = useWorkspaceStore((s) => s.setCommentsTab)
  const createComment = useWorkspaceStore((s) => s.createComment)
  const resolveComment = useWorkspaceStore((s) => s.resolveComment)
  const deleteComment = useWorkspaceStore((s) => s.deleteComment)

  const [newContent, setNewContent] = useState('')
  const [replyingToId, setReplyingToId] = useState<string | null>(null)
  const [replyContent, setReplyContent] = useState('')
  const composerRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        composerRef.current?.focus()
      }, 150)
    }
  }, [isOpen, activeCommentBlockId])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        toggleCommentsDrawer(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, toggleCommentsDrawer])

  if (!isOpen || !activePage) return null

  const handleSubmitNew = async (e?: React.FormEvent) => {
    e?.preventDefault()
    if (!newContent.trim()) return
    await createComment({
      blockId: activeCommentBlockId,
      content: newContent.trim(),
      authorName: 'You'
    })
    setNewContent('')
  }

  const handleSubmitReply = async (parentId: string, blockId: string | null) => {
    if (!replyContent.trim()) return
    await createComment({
      parentId,
      blockId,
      content: replyContent.trim(),
      authorName: 'You'
    })
    setReplyContent('')
    setReplyingToId(null)
  }

  // Group comments into threads (parentId === null) and replies
  const topLevel = comments.filter((c) => !c.parentId)
  const repliesByParent = new Map<string, CommentItem[]>()
  for (const c of comments) {
    if (c.parentId) {
      const existing = repliesByParent.get(c.parentId) || []
      existing.push(c)
      repliesByParent.set(c.parentId, existing)
    }
  }

  // Filter by tab and optional block filter
  const filteredTopLevel = topLevel.filter((c) => {
    if (commentsTab === 'open' && c.isResolved) return false
    if (commentsTab === 'resolved' && !c.isResolved) return false
    if (activeCommentBlockId && c.blockId !== activeCommentBlockId) return false
    return true
  })

  const openCount = topLevel.filter(
    (c) => !c.isResolved && (!activeCommentBlockId || c.blockId === activeCommentBlockId)
  ).length
  const resolvedCount = topLevel.filter(
    (c) => c.isResolved && (!activeCommentBlockId || c.blockId === activeCommentBlockId)
  ).length

  return (
    <aside className="flex h-full w-80 sm:w-96 shrink-0 flex-col border-l border-[var(--notion-border)] bg-[var(--notion-surface)] shadow-2xl z-40 animate-in slide-in-from-right duration-200">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[var(--notion-border)] px-4 py-3">
        <div className="flex items-center gap-2">
          <MessageSquare size={16} className="text-[var(--notion-text-muted)]" />
          <h2 className="text-sm font-semibold text-[var(--notion-text)]">Comments</h2>
          {openCount > 0 && (
            <span className="rounded-full bg-[var(--notion-accent)] px-1.5 py-0.2 text-[10px] font-bold text-white">
              {openCount}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => toggleCommentsDrawer(false)}
          className="rounded p-1 text-[var(--notion-text-muted)] hover:bg-[var(--notion-hover)] hover:text-[var(--notion-text)] transition-colors"
          title="Close comments (Esc)"
        >
          <X size={16} />
        </button>
      </div>

      {/* Block Filter Banner if scoped to a specific block / sticky note / PDF */}
      {activeCommentBlockId && (
        <div className="flex items-center justify-between bg-amber-50/70 dark:bg-amber-950/30 border-b border-amber-200 dark:border-amber-800/50 px-4 py-2 text-xs">
          <div className="flex items-center gap-1.5 text-amber-800 dark:text-amber-200">
            <Filter size={12} />
            <span className="font-medium">Filtered to selected block</span>
          </div>
          <button
            type="button"
            onClick={() => toggleCommentsDrawer(true, null)}
            className="text-[11px] font-semibold text-[var(--notion-accent)] hover:underline"
          >
            Show all
          </button>
        </div>
      )}

      {/* Open / Resolved Tabs */}
      <div className="flex border-b border-[var(--notion-border)] px-4 text-xs">
        <button
          type="button"
          onClick={() => setCommentsTab('open')}
          className={cn(
            'relative py-2.5 pr-4 font-medium transition-colors',
            commentsTab === 'open'
              ? 'text-[var(--notion-text)]'
              : 'text-[var(--notion-text-muted)] hover:text-[var(--notion-text)]'
          )}
        >
          Open ({openCount})
          {commentsTab === 'open' && (
            <div className="absolute bottom-0 left-0 right-4 h-0.5 bg-[var(--notion-accent)] rounded-t" />
          )}
        </button>
        <button
          type="button"
          onClick={() => setCommentsTab('resolved')}
          className={cn(
            'relative py-2.5 px-4 font-medium transition-colors',
            commentsTab === 'resolved'
              ? 'text-[var(--notion-text)]'
              : 'text-[var(--notion-text-muted)] hover:text-[var(--notion-text)]'
          )}
        >
          Resolved ({resolvedCount})
          {commentsTab === 'resolved' && (
            <div className="absolute bottom-0 left-4 right-4 h-0.5 bg-[var(--notion-accent)] rounded-t" />
          )}
        </button>
      </div>

      {/* New Comment Composer */}
      {commentsTab === 'open' && (
        <form
          onSubmit={handleSubmitNew}
          className="border-b border-[var(--notion-border)] p-3 bg-[var(--notion-surface-subtle)]"
        >
          <div className="rounded-lg border border-[var(--notion-border)] bg-[var(--notion-surface)] p-2 shadow-sm focus-within:border-[var(--notion-accent)] transition-colors">
            <textarea
              ref={composerRef}
              value={newContent}
              onChange={(e) => setNewContent(e.target.value)}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                  void handleSubmitNew()
                }
              }}
              placeholder={
                activeCommentBlockId
                  ? 'Add a comment to this block...'
                  : 'Add a comment to this page...'
              }
              rows={2}
              className="w-full resize-none bg-transparent text-xs leading-relaxed text-[var(--notion-text)] outline-none placeholder:text-[var(--notion-text-muted)]"
            />
            <div className="mt-1.5 flex items-center justify-between">
              <span className="text-[10px] text-[var(--notion-text-muted)]">
                Ctrl+Enter to send
              </span>
              <button
                type="submit"
                disabled={!newContent.trim()}
                className="inline-flex items-center gap-1 rounded bg-[var(--notion-accent)] px-2.5 py-1 text-[11px] font-medium text-white hover:opacity-90 disabled:opacity-40 transition-opacity"
              >
                <Send size={11} />
                Comment
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Threads List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {filteredTopLevel.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center text-xs text-[var(--notion-text-muted)]">
            <MessageSquare size={28} className="mb-2 opacity-20" />
            <p className="font-medium">
              {commentsTab === 'open' ? 'No open comments' : 'No resolved comments'}
            </p>
            <p className="mt-1 opacity-75 max-w-[200px]">
              {commentsTab === 'open'
                ? 'Start a discussion above or click Comment on any sticky note or PDF.'
                : 'Resolved comments will appear here for reference.'}
            </p>
          </div>
        ) : (
          filteredTopLevel.map((thread) => {
            const replies = repliesByParent.get(thread.id) || []
            return (
              <div
                key={thread.id}
                className={cn(
                  'rounded-xl border border-[var(--notion-border)] bg-[var(--notion-surface-elevated)] p-3 text-xs shadow-sm transition-all',
                  thread.isResolved && 'opacity-75'
                )}
              >
                {/* Thread Header */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--notion-accent)]/15 text-[11px] font-bold text-[var(--notion-accent)]">
                      {thread.authorName.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <div className="font-semibold text-[var(--notion-text)] leading-tight flex items-center gap-1.5">
                        <span>{thread.authorName}</span>
                        {thread.blockId && !activeCommentBlockId && (
                          <button
                            type="button"
                            onClick={() => toggleCommentsDrawer(true, thread.blockId)}
                            className="inline-flex items-center gap-0.5 rounded bg-amber-100 dark:bg-amber-950/60 px-1.5 py-0.2 text-[9px] font-medium text-amber-700 dark:text-amber-300 hover:underline"
                            title="Filter to this block"
                          >
                            <StickyNote size={9} />
                            Block
                          </button>
                        )}
                      </div>
                      <div className="text-[10px] text-[var(--notion-text-muted)]">
                        {formatRelativeTime(thread.createdAt)}
                      </div>
                    </div>
                  </div>

                  {/* Thread Actions */}
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => resolveComment(thread.id, !thread.isResolved)}
                      className={cn(
                        'rounded p-1 transition-colors',
                        thread.isResolved
                          ? 'text-blue-500 hover:bg-blue-500/10'
                          : 'text-[var(--notion-text-muted)] hover:bg-emerald-500/10 hover:text-emerald-600'
                      )}
                      title={thread.isResolved ? 'Re-open comment' : 'Resolve comment'}
                    >
                      {thread.isResolved ? <RotateCcw size={13} /> : <CheckCircle2 size={13} />}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteComment(thread.id)}
                      className="rounded p-1 text-[var(--notion-text-muted)] hover:bg-red-500/10 hover:text-red-500 transition-colors"
                      title="Delete thread"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>

                {/* Thread Content */}
                <p className="mt-2 whitespace-pre-wrap leading-relaxed text-[var(--notion-text)]">
                  {thread.content}
                </p>

                {/* Replies */}
                {replies.length > 0 && (
                  <div className="mt-2.5 space-y-2 border-l-2 border-[var(--notion-border)] pl-2.5">
                    {replies.map((reply) => (
                      <div key={reply.id} className="group/reply relative">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold text-[var(--notion-text)]">
                              {reply.authorName}
                            </span>
                            <span className="text-[10px] text-[var(--notion-text-muted)]">
                              {formatRelativeTime(reply.createdAt)}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => deleteComment(reply.id)}
                            className="opacity-0 group-hover/reply:opacity-100 p-0.5 text-[var(--notion-text-muted)] hover:text-red-500"
                            title="Delete reply"
                          >
                            <Trash2 size={11} />
                          </button>
                        </div>
                        <p className="mt-0.5 whitespace-pre-wrap text-[var(--notion-text)] leading-snug">
                          {reply.content}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                {/* Reply Trigger / Input */}
                {!thread.isResolved && (
                  <div className="mt-2 pt-2 border-t border-[var(--notion-border)]/50">
                    {replyingToId === thread.id ? (
                      <div className="space-y-1.5">
                        <textarea
                          value={replyContent}
                          onChange={(e) => setReplyContent(e.target.value)}
                          onKeyDown={(e) => {
                            if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                              void handleSubmitReply(thread.id, thread.blockId)
                            } else if (e.key === 'Escape') {
                              setReplyingToId(null)
                            }
                          }}
                          autoFocus
                          rows={2}
                          placeholder="Write a reply..."
                          className="w-full rounded border border-[var(--notion-border)] bg-[var(--notion-surface)] p-1.5 text-xs outline-none focus:border-[var(--notion-accent)]"
                        />
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setReplyingToId(null)
                              setReplyContent('')
                            }}
                            className="px-2 py-0.5 rounded text-[11px] text-[var(--notion-text-muted)] hover:bg-[var(--notion-hover)]"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={!replyContent.trim()}
                            onClick={() => handleSubmitReply(thread.id, thread.blockId)}
                            className="px-2 py-0.5 rounded bg-[var(--notion-accent)] text-white text-[11px] font-medium hover:opacity-90 disabled:opacity-40"
                          >
                            Reply
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setReplyingToId(thread.id)}
                        className="inline-flex items-center gap-1 text-[11px] text-[var(--notion-text-muted)] hover:text-[var(--notion-text)]"
                      >
                        <CornerDownRight size={11} />
                        Reply
                      </button>
                    )}
                  </div>
                )}
              </div>
            )
          })
        )}
      </div>
    </aside>
  )
}
