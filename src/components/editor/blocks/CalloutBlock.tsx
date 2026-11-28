import { useState } from 'react'
import { createReactBlockSpec } from '@blocknote/react'
import { cn } from '@/lib/utils'

const CALLOUT_COLORS = [
  { id: 'gray', label: 'Gray', bg: 'bg-[#E2E8F0] dark:bg-[#27272A] border border-[#94A3B8]/60 dark:border-[#52525B]' },
  { id: 'blue', label: 'Blue', bg: 'bg-[#BAE6FD] dark:bg-[#0C2D48] border border-[#0284C7]/50 dark:border-[#38BDF8]/50' },
  { id: 'green', label: 'Green', bg: 'bg-[#A7F3D0] dark:bg-[#063B23] border border-[#059669]/50 dark:border-[#34D399]/50' },
  { id: 'yellow', label: 'Yellow', bg: 'bg-[#FEF08A] dark:bg-[#423300] border border-[#CA8A04]/60 dark:border-[#FACC15]/50' },
  { id: 'orange', label: 'Orange', bg: 'bg-[#FED7AA] dark:bg-[#431904] border border-[#EA580C]/50 dark:border-[#FB923C]/50' },
  { id: 'red', label: 'Red', bg: 'bg-[#FECACA] dark:bg-[#450A0A] border border-[#DC2626]/50 dark:border-[#F87171]/50' },
  { id: 'purple', label: 'Purple', bg: 'bg-[#E9D5FF] dark:bg-[#2E1065] border border-[#9333EA]/50 dark:border-[#C084FC]/50' }
] as const

const QUICK_ICONS = ['💡', '📌', '⚡', '⚠️', '✅', '🔥', '📝', '🎯', '💬', '🚀']

export const CalloutBlock = createReactBlockSpec(
  {
    type: 'callout',
    propSchema: {
      icon: {
        default: '💡'
      },
      color: {
        default: 'gray',
        values: ['gray', 'blue', 'green', 'yellow', 'orange', 'red', 'purple'] as const
      }
    },
    content: 'inline'
  },
  {
    render: ({ block, editor, contentRef }) => {
      const [pickerOpen, setPickerOpen] = useState(false)
      const currentColor =
        CALLOUT_COLORS.find((c) => c.id === block.props.color) ?? CALLOUT_COLORS[0]

      return (
        <div className={cn('notion-callout relative my-1', currentColor.bg)}>
          <div className="relative shrink-0" contentEditable={false}>
            <button
              type="button"
              onClick={() => setPickerOpen((prev) => !prev)}
              title="Change callout icon or color"
              className="flex h-6 w-6 items-center justify-center rounded text-base hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
            >
              {block.props.icon || '💡'}
            </button>

            {pickerOpen && (
              <div
                onMouseLeave={() => setPickerOpen(false)}
                className="absolute left-0 top-8 z-50 w-56 rounded-lg border border-[var(--notion-border)] bg-[var(--notion-surface-elevated)] p-2 shadow-[var(--notion-shadow)]"
              >
                <div className="mb-1.5 text-[11px] font-medium text-[var(--notion-text-muted)]">
                  Icon
                </div>
                <div className="mb-2 grid grid-cols-5 gap-1">
                  {QUICK_ICONS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => {
                        editor.updateBlock(block, { props: { icon: emoji } })
                        setPickerOpen(false)
                      }}
                      className="flex h-7 items-center justify-center rounded text-base hover:bg-[var(--notion-hover)]"
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
                <div className="mb-1.5 text-[11px] font-medium text-[var(--notion-text-muted)]">
                  Background
                </div>
                <div className="flex items-center gap-1.5">
                  {CALLOUT_COLORS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      title={c.label}
                      onClick={() => {
                        editor.updateBlock(block, { props: { color: c.id } })
                        setPickerOpen(false)
                      }}
                      className={cn(
                        'h-5 w-5 rounded-full border border-[var(--notion-border-strong)]',
                        c.bg,
                        block.props.color === c.id && 'ring-2 ring-[var(--notion-accent)]'
                      )}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>

          <div
            ref={contentRef}
            className="min-w-0 flex-1 text-[15px] leading-relaxed outline-none"
          />
        </div>
      )
    }
  }
)

