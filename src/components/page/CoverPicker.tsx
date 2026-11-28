import { useState } from 'react'
import * as Popover from '@radix-ui/react-popover'
import { Image as ImageIcon, Link2, Upload, X } from 'lucide-react'
import { COVER_PRESETS, cn, resolveCoverStyle } from '@/lib/utils'

interface CoverPickerProps {
  value: string | null
  onSelect: (cover: string | null) => void
  children: React.ReactNode
  align?: 'start' | 'center' | 'end'
}

export function CoverPicker({
  value,
  onSelect,
  children,
  align = 'end'
}: CoverPickerProps) {
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState<'gallery' | 'upload'>('gallery')
  const [urlInput, setUrlInput] = useState('')

  const handleChoose = (cover: string | null) => {
    onSelect(cover)
    setOpen(false)
  }

  const handleUploadImage = async () => {
    const mediaUrl = await window.notebookAPI.pickImageAsset()
    if (mediaUrl) {
      handleChoose(mediaUrl)
    }
  }

  const handleApplyUrl = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = urlInput.trim()
    if (!trimmed) return
    handleChoose(trimmed)
    setUrlInput('')
  }

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>{children}</Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align={align}
          sideOffset={6}
          className="z-50 w-96 rounded-lg border border-[var(--notion-border)] bg-[var(--notion-surface-elevated)] p-3 text-[var(--notion-text)] shadow-[var(--notion-shadow)] outline-none"
        >
          <div className="flex items-center justify-between pb-2 border-b border-[var(--notion-border)]">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setTab('gallery')}
                className={cn(
                  'flex items-center gap-1.5 rounded px-2 py-1 text-xs font-medium transition-colors',
                  tab === 'gallery'
                    ? 'bg-[var(--notion-active)] text-[var(--notion-text)]'
                    : 'text-[var(--notion-text-muted)] hover:bg-[var(--notion-hover)]'
                )}
              >
                <ImageIcon size={13} />
                Gallery
              </button>
              <button
                type="button"
                onClick={() => setTab('upload')}
                className={cn(
                  'flex items-center gap-1.5 rounded px-2 py-1 text-xs font-medium transition-colors',
                  tab === 'upload'
                    ? 'bg-[var(--notion-active)] text-[var(--notion-text)]'
                    : 'text-[var(--notion-text-muted)] hover:bg-[var(--notion-hover)]'
                )}
              >
                <Upload size={13} />
                Upload / Link
              </button>
            </div>
            {value && (
              <button
                type="button"
                onClick={() => handleChoose(null)}
                className="flex items-center gap-1 rounded px-2 py-1 text-xs text-[var(--notion-text-muted)] hover:bg-[var(--notion-hover)] hover:text-[var(--notion-text)]"
              >
                <X size={12} />
                Remove
              </button>
            )}
          </div>

          {tab === 'gallery' ? (
            <div className="mt-3 space-y-3">
              <div>
                <div className="mb-1.5 text-[11px] font-medium text-[var(--notion-text-muted)]">
                  Gradients & Patterns
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {COVER_PRESETS.map((preset) => {
                    const style = resolveCoverStyle(preset.value) ?? undefined
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        title={preset.label}
                        onClick={() => handleChoose(preset.value)}
                        style={style}
                        className={cn(
                          'h-12 rounded-md border border-[var(--notion-border)] transition-transform hover:scale-[1.03]',
                          value === preset.value && 'ring-2 ring-[var(--notion-accent)] ring-offset-1'
                        )}
                      />
                    )
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div className="mt-3 space-y-3">
              <button
                type="button"
                onClick={() => void handleUploadImage()}
                className="flex w-full items-center justify-center gap-2 rounded-md border border-dashed border-[var(--notion-border-strong)] bg-[var(--notion-bg)] px-3 py-4 text-xs font-medium text-[var(--notion-text-secondary)] hover:bg-[var(--notion-hover)] transition-colors"
              >
                <Upload size={15} />
                Choose an image from your computer
              </button>

              <form onSubmit={handleApplyUrl} className="space-y-1.5">
                <label className="block text-[11px] font-medium text-[var(--notion-text-muted)]">
                  Or paste an image URL
                </label>
                <div className="flex gap-1.5">
                  <div className="relative flex-1">
                    <Link2
                      size={13}
                      className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--notion-text-muted)]"
                    />
                    <input
                      type="url"
                      value={urlInput}
                      onChange={(e) => setUrlInput(e.target.value)}
                      placeholder="https://images.unsplash.com/..."
                      className="w-full rounded-md border border-[var(--notion-border)] bg-[var(--notion-bg)] py-1.5 pl-7 pr-2.5 text-xs text-[var(--notion-text)] placeholder:text-[var(--notion-text-muted)] focus:border-[var(--notion-accent)] focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    className="rounded-md bg-[var(--notion-accent)] px-3 py-1.5 text-xs font-medium text-white hover:opacity-90"
                  >
                    Apply
                  </button>
                </div>
              </form>
            </div>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

