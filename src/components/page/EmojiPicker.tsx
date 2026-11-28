import { useMemo, useState } from 'react'
import * as Popover from '@radix-ui/react-popover'
import { Search, Smile, Sparkles, X } from 'lucide-react'
import { EMOJI_CATEGORIES, LUCIDE_ICON_NAMES, cn } from '@/lib/utils'
import { PageIcon } from '@/components/common/PageIcon'

interface EmojiPickerProps {
  value: string | null
  onSelect: (icon: string | null) => void
  children: React.ReactNode
  align?: 'start' | 'center' | 'end'
}

export function EmojiPicker({
  value,
  onSelect,
  children,
  align = 'start'
}: EmojiPickerProps) {
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState<'emojis' | 'icons'>('emojis')
  const [search, setSearch] = useState('')

  const filteredIcons = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return LUCIDE_ICON_NAMES
    return LUCIDE_ICON_NAMES.filter((name) => name.toLowerCase().includes(q))
  }, [search])

  const filteredEmojiCategories = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return EMOJI_CATEGORIES
    return EMOJI_CATEGORIES.filter((cat) => cat.label.toLowerCase().includes(q))
  }, [search])

  const handleChoose = (next: string | null) => {
    onSelect(next)
    setOpen(false)
    setSearch('')
  }

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>{children}</Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align={align}
          sideOffset={6}
          className="z-50 w-76 rounded-lg border border-[var(--notion-border)] bg-[var(--notion-surface-elevated)] p-2.5 text-[var(--notion-text)] shadow-[var(--notion-shadow)] outline-none"
        >
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--notion-border)]">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setTab('emojis')}
                className={cn(
                  'flex items-center gap-1.5 rounded px-2 py-1 text-xs font-medium transition-colors',
                  tab === 'emojis'
                    ? 'bg-[var(--notion-active)] text-[var(--notion-text)]'
                    : 'text-[var(--notion-text-muted)] hover:bg-[var(--notion-hover)]'
                )}
              >
                <Smile size={13} />
                Emojis
              </button>
              <button
                type="button"
                onClick={() => setTab('icons')}
                className={cn(
                  'flex items-center gap-1.5 rounded px-2 py-1 text-xs font-medium transition-colors',
                  tab === 'icons'
                    ? 'bg-[var(--notion-active)] text-[var(--notion-text)]'
                    : 'text-[var(--notion-text-muted)] hover:bg-[var(--notion-hover)]'
                )}
              >
                <Sparkles size={13} />
                Icons
              </button>
            </div>
            {value && (
              <button
                type="button"
                onClick={() => handleChoose(null)}
                className="flex items-center gap-1 rounded px-1.5 py-1 text-xs text-[var(--notion-text-muted)] hover:bg-[var(--notion-hover)] hover:text-[var(--notion-text)]"
              >
                <X size={12} />
                Remove
              </button>
            )}
          </div>

          <div className="relative my-2">
            <Search
              size={13}
              className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--notion-text-muted)]"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tab === 'emojis' ? 'Filter category...' : 'Search icons...'}
              className="w-full rounded-md border border-[var(--notion-border)] bg-[var(--notion-bg)] py-1.5 pl-7 pr-2.5 text-xs text-[var(--notion-text)] placeholder:text-[var(--notion-text-muted)] focus:border-[var(--notion-accent)] focus:outline-none"
            />
          </div>

          <div className="max-h-56 overflow-y-auto pr-1">
            {tab === 'emojis' ? (
              <div className="space-y-3">
                {filteredEmojiCategories.map((cat) => (
                  <div key={cat.label}>
                    <div className="mb-1 text-[11px] font-medium text-[var(--notion-text-muted)]">
                      {cat.label}
                    </div>
                    <div className="grid grid-cols-8 gap-0.5">
                      {cat.emojis.map((emoji) => (
                        <button
                          key={emoji}
                          type="button"
                          onClick={() => handleChoose(emoji)}
                          className={cn(
                            'flex h-8 w-8 items-center justify-center rounded text-lg hover:bg-[var(--notion-hover)] transition-colors',
                            value === emoji && 'bg-[var(--notion-active)]'
                          )}
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-6 gap-1">
                {filteredIcons.map((name) => {
                  const token = `lucide:${name}`
                  return (
                    <button
                      key={name}
                      type="button"
                      title={name}
                      onClick={() => handleChoose(token)}
                      className={cn(
                        'flex h-9 items-center justify-center rounded hover:bg-[var(--notion-hover)] transition-colors',
                        value === token && 'bg-[var(--notion-active)]'
                      )}
                    >
                      <PageIcon icon={token} size={18} />
                    </button>
                  )
                })}
                {filteredIcons.length === 0 && (
                  <div className="col-span-6 py-6 text-center text-xs text-[var(--notion-text-muted)]">
                    No matching icons
                  </div>
                )}
              </div>
            )}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

