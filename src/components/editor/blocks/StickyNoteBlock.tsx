import { useState, useRef, useEffect } from 'react'
import { createReactBlockSpec } from '@blocknote/react'
import {
  Pin,
  Palette,
  MessageSquare,
  Trash2,
  Check,
  CornerDownRight
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'

export type StickyColor = 'yellow' | 'pink' | 'blue' | 'green' | 'purple' | 'orange'

export interface StickyColorConfig {
  id: StickyColor
  label: string
  bg: string
  border: string
  text: string
  accent: string
  headerBg: string
  pinColor: string
}

export const STICKY_COLORS: Record<StickyColor, StickyColorConfig> = {
  yellow: {
    id: 'yellow',
    label: 'Vivid Yellow',
    bg: 'bg-[#FEF08A] dark:bg-[#423805]',
    border: 'border-[#CA8A04] dark:border-[#EAB308]',
    text: 'text-[#1A1400] dark:text-[#FEF9C3]',
    accent: 'bg-[#A16207]',
    headerBg: 'bg-[#FDE047]/70 dark:bg-[#2C2503]/80',
    pinColor: '#DC2626'
  },
  pink: {
    id: 'pink',
    label: 'Hot Pink',
    bg: 'bg-[#FBCFE8] dark:bg-[#4A1030]',
    border: 'border-[#DB2777] dark:border-[#F472B6]',
    text: 'text-[#2E051B] dark:text-[#FCE7F3]',
    accent: 'bg-[#BE185D]',
    headerBg: 'bg-[#F9A8D4]/70 dark:bg-[#330A21]/80',
    pinColor: '#9D174D'
  },
  blue: {
    id: 'blue',
    label: 'Electric Blue',
    bg: 'bg-[#BAE6FD] dark:bg-[#0B2D48]',
    border: 'border-[#0284C7] dark:border-[#38BDF8]',
    text: 'text-[#04243A] dark:text-[#E0F2FE]',
    accent: 'bg-[#0369A1]',
    headerBg: 'bg-[#7DD3FC]/70 dark:bg-[#071E30]/80',
    pinColor: '#0369A1'
  },
  green: {
    id: 'green',
    label: 'Vibrant Green',
    bg: 'bg-[#BBF7D0] dark:bg-[#0B361D]',
    border: 'border-[#16A34A] dark:border-[#4ADE80]',
    text: 'text-[#052E16] dark:text-[#DCFCE7]',
    accent: 'bg-[#15803D]',
    headerBg: 'bg-[#86EFAC]/70 dark:bg-[#072413]/80',
    pinColor: '#15803D'
  },
  purple: {
    id: 'purple',
    label: 'Vivid Purple',
    bg: 'bg-[#E9D5FF] dark:bg-[#311254]',
    border: 'border-[#9333EA] dark:border-[#C084FC]',
    text: 'text-[#240640] dark:text-[#F3E8FF]',
    accent: 'bg-[#7E22CE]',
    headerBg: 'bg-[#D8B4FE]/70 dark:bg-[#220B3A]/80',
    pinColor: '#6B21A8'
  },
  orange: {
    id: 'orange',
    label: 'Bright Orange',
    bg: 'bg-[#FED7AA] dark:bg-[#4A2008]',
    border: 'border-[#EA580C] dark:border-[#FB923C]',
    text: 'text-[#3E1504] dark:text-[#FFEDD5]',
    accent: 'bg-[#C2410C]',
    headerBg: 'bg-[#FDBA74]/70 dark:bg-[#331504]/80',
    pinColor: '#C2410C'
  }
}

export const StickyNoteBlock = createReactBlockSpec(
  {
    type: 'stickynote',
    propSchema: {
      title: {
        default: 'Sticky Note'
      },
      content: {
        default: ''
      },
      color: {
        default: 'yellow',
        values: ['yellow', 'pink', 'blue', 'green', 'purple', 'orange'] as const
      },
      isPinned: {
        default: true
      },
      rotation: {
        default: -0.5
      }
    },
    content: 'none'
  },
  {
    meta: {
      selectable: false
    },
    render: ({ block, editor }) => {
      const colorKey = (block.props.color as StickyColor) || 'yellow'
      const themeConfig = STICKY_COLORS[colorKey] || STICKY_COLORS.yellow
      const [paletteOpen, setPaletteOpen] = useState(false)
      const comments = useWorkspaceStore((s) => s.comments)
      const toggleCommentsDrawer = useWorkspaceStore((s) => s.toggleCommentsDrawer)

      // Find comments attached to this block
      const blockComments = comments.filter((c) => c.blockId === block.id && !c.isResolved)

      const textareaRef = useRef<HTMLTextAreaElement>(null)

      const handleTitleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        editor.updateBlock(block, {
          props: { title: e.target.value }
        })
      }

      const handleContentChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
        editor.updateBlock(block, {
          props: { content: e.target.value }
        })
        adjustTextareaHeight()
      }

      const adjustTextareaHeight = () => {
        if (textareaRef.current) {
          textareaRef.current.style.height = 'auto'
          textareaRef.current.style.height = `${Math.max(72, textareaRef.current.scrollHeight)}px`
        }
      }

      useEffect(() => {
        adjustTextareaHeight()
      }, [block.props.content])

      return (
        <div
          tabIndex={-1}
          className="my-3 select-none outline-none py-1 group/sticky relative max-w-xl mx-auto sm:mx-0"
          contentEditable={false}
        >
          {/* Pushpin at top center when pinned */}
          {block.props.isPinned && (
            <div className="absolute -top-3 left-1/2 -translate-x-1/2 z-20 flex items-center justify-center filter drop-shadow-md transition-transform hover:scale-110">
              <div
                className="h-6 w-6 rounded-full flex items-center justify-center text-white text-xs font-bold shadow-inner"
                style={{ backgroundColor: themeConfig.pinColor }}
                title="Pinned Note"
              >
                📌
              </div>
            </div>
          )}

          {/* Note Card */}
          <div
            className={cn(
              'rounded-xl border shadow-lg transition-all duration-200 relative overflow-hidden',
              themeConfig.bg,
              themeConfig.border,
              themeConfig.text,
              'hover:shadow-xl'
            )}
            style={{
              transform: `rotate(${block.props.rotation || -0.5}deg)`
            }}
          >
            {/* Top Toolbar / Tape strip */}
            <div
              className={cn(
                'flex items-center justify-between px-3 py-1.5 border-b border-black/5 dark:border-white/5',
                themeConfig.headerBg
              )}
            >
              <div className="flex items-center gap-1.5">
                {/* Pin toggle */}
                <button
                  type="button"
                  onClick={() =>
                    editor.updateBlock(block, {
                      props: { isPinned: !block.props.isPinned }
                    })
                  }
                  className={cn(
                    'p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 transition-colors',
                    block.props.isPinned && 'text-red-600 dark:text-red-400 font-bold'
                  )}
                  title={block.props.isPinned ? 'Unpin note' : 'Pin note'}
                >
                  <Pin size={14} className={block.props.isPinned ? 'fill-current' : ''} />
                </button>

                {/* Color Palette Toggle */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setPaletteOpen((prev) => !prev)}
                    className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 transition-colors"
                    title="Change note color"
                  >
                    <Palette size={14} />
                  </button>

                  {paletteOpen && (
                    <div
                      onMouseLeave={() => setPaletteOpen(false)}
                      className="absolute left-0 top-7 z-50 flex items-center gap-1.5 p-2 rounded-lg bg-[var(--notion-surface-elevated)] border border-[var(--notion-border)] shadow-xl"
                    >
                      {(Object.keys(STICKY_COLORS) as StickyColor[]).map((cKey) => {
                        const opt = STICKY_COLORS[cKey]
                        return (
                          <button
                            key={cKey}
                            type="button"
                            onClick={() => {
                              editor.updateBlock(block, {
                                props: { color: cKey }
                              })
                              setPaletteOpen(false)
                            }}
                            title={opt.label}
                            className={cn(
                              'w-5 h-5 rounded-full border border-black/10 dark:border-white/20 transition-transform hover:scale-110 flex items-center justify-center',
                              opt.bg
                            )}
                          >
                            {block.props.color === cKey && (
                              <Check size={10} className={opt.text} />
                            )}
                          </button>
                        )
                      })}
                    </div>
                  )}
                </div>

                {/* Tilt switcher */}
                <button
                  type="button"
                  onClick={() => {
                    const rotations = [-1.5, -0.5, 0, 0.5, 1.5]
                    const currentIdx = rotations.indexOf(block.props.rotation)
                    const nextRot = rotations[(currentIdx + 1) % rotations.length]
                    editor.updateBlock(block, {
                      props: { rotation: nextRot }
                    })
                  }}
                  className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 transition-colors text-[10px] font-mono"
                  title="Tilt / rotate note"
                >
                  ~{block.props.rotation}°
                </button>
              </div>

              <div className="flex items-center gap-1">
                {/* Comments button with badge count */}
                <button
                  type="button"
                  onClick={() => toggleCommentsDrawer(true, block.id)}
                  className="flex items-center gap-1 px-1.5 py-0.5 rounded text-xs hover:bg-black/10 dark:hover:bg-white/10 transition-colors"
                  title="Comments on this sticky note"
                >
                  <MessageSquare size={13} />
                  {blockComments.length > 0 ? (
                    <span className="font-semibold text-[11px] bg-red-500 text-white rounded-full px-1.5 py-0.2">
                      {blockComments.length}
                    </span>
                  ) : (
                    <span className="text-[11px] opacity-75">Comment</span>
                  )}
                </button>

                {/* Delete button */}
                <button
                  type="button"
                  onClick={() => editor.removeBlocks([block])}
                  className="p-1 rounded hover:bg-red-500/20 text-red-600 dark:text-red-400 transition-colors"
                  title="Delete sticky note"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            </div>

            {/* Note Body */}
            <div className="p-3.5 space-y-2">
              <input
                type="text"
                value={block.props.title}
                onChange={handleTitleChange}
                placeholder="Note title..."
                className="w-full bg-transparent font-semibold text-base outline-none placeholder:opacity-40 border-b border-transparent focus:border-black/20 dark:focus:border-white/20 pb-0.5"
              />

              <textarea
                ref={textareaRef}
                value={block.props.content}
                onChange={handleContentChange}
                placeholder="Write your note, reminder, or quick thought here..."
                rows={3}
                className="w-full bg-transparent text-sm leading-relaxed outline-none resize-none placeholder:opacity-40 font-normal"
              />

              {/* Bottom footer with quick comment link */}
              <div className="pt-1 flex items-center justify-between text-[11px] opacity-60">
                <span className="italic flex items-center gap-1">
                  <CornerDownRight size={11} />
                  Sticky note
                </span>
                <span>{block.props.content ? `${block.props.content.length} chars` : 'Empty'}</span>
              </div>
            </div>
          </div>
        </div>
      )
    }
  }
)
