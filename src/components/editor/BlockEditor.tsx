import { useEffect, useMemo } from 'react'
import type { BlockNoteEditor, PartialBlock } from '@blocknote/core'
import { filterSuggestionItems, insertOrUpdateBlockForSlashMenu } from '@blocknote/core'
import { syntaxHighlighter } from '@blocknote/code-block'
import { BlockNoteView } from '@blocknote/mantine'
import {
  type DefaultReactSuggestionItem,
  FormattingToolbar,
  FormattingToolbarController,
  SuggestionMenuController,
  getDefaultReactSlashMenuItems,
  getFormattingToolbarItems,
  useBlockNoteEditor,
  useComponentsContext,
  useCreateBlockNote,
  useEditorState
} from '@blocknote/react'
import {
  FilePlus2,
  Globe,
  MessageSquare,
  MessageSquareQuote,
  StickyNote,
  FileText,
  Highlighter,
  X
} from 'lucide-react'
import type { PageDetail } from '@shared/types'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import { notebookSchema } from './schema'
import { PageIcon } from '@/components/common/PageIcon'

interface BlockEditorProps {
  page: PageDetail
  onEditorReady: (editor: BlockNoteEditor<any, any, any> | null) => void
}

const EDITOR_HIGHLIGHT_SWATCHES = [
  { id: 'yellow', label: 'Yellow', swatch: 'bg-[#FFE600] border-[#CA8A04]' },
  { id: 'green', label: 'Green', swatch: 'bg-[#4ADE80] border-[#15803D]' },
  { id: 'blue', label: 'Blue', swatch: 'bg-[#38BDF8] border-[#0369A1]' },
  { id: 'pink', label: 'Pink', swatch: 'bg-[#F472B6] border-[#BE185D]' },
  { id: 'orange', label: 'Orange', swatch: 'bg-[#FDBA74] border-[#C2410C]' }
] as const

/**
 * Selects the word under a collapsed caret if possible, then toggles or applies a highlight color.
 */
function applyHighlightToSelectionOrWord(
  editor: BlockNoteEditor<any, any, any>,
  targetColor: string | 'toggle' | 'clear'
): void {
  const tiptap = (editor as any)._tiptapEditor
  if (tiptap?.state) {
    const { selection } = tiptap.state
    if (selection.empty) {
      const { $from } = selection
      if ($from.parent.isTextblock) {
        const blockContentStart = $from.start()
        const parentOffset = $from.parentOffset
        let wordFrom: number | null = null
        let wordTo: number | null = null

        $from.parent.forEach((child: any, offset: number) => {
          if (wordFrom !== null || !child.isText || !child.text) return
          const endOffset = offset + child.nodeSize
          if (parentOffset >= offset && parentOffset <= endOffset) {
            const text: string = child.text
            const wordChar = /[\p{L}\p{N}_'-]/u
            let idx = parentOffset - offset
            if (idx >= text.length && idx > 0) idx = text.length - 1
            if (!wordChar.test(text[idx] ?? '') && idx > 0 && wordChar.test(text[idx - 1] ?? '')) {
              idx -= 1
            }
            if (wordChar.test(text[idx] ?? '')) {
              let start = idx
              let end = idx + 1
              while (start > 0 && wordChar.test(text[start - 1])) start -= 1
              while (end < text.length && wordChar.test(text[end])) end += 1
              wordFrom = blockContentStart + offset + start
              wordTo = blockContentStart + offset + end
            }
          }
        })

        if (wordFrom !== null && wordTo !== null && wordTo > wordFrom) {
          tiptap.chain().focus().setTextSelection({ from: wordFrom, to: wordTo }).run()
        }
      }
    }
  }

  const activeStyles = (editor as any).getActiveStyles() as Record<string, unknown>
  const currentBg = activeStyles?.backgroundColor as string | undefined

  if (targetColor === 'clear') {
    if (currentBg) {
      ;(editor as any).removeStyles({ backgroundColor: currentBg })
    }
    return
  }

  if (targetColor === 'toggle') {
    if (currentBg) {
      ;(editor as any).removeStyles({ backgroundColor: currentBg })
    } else {
      ;(editor as any).addStyles({ backgroundColor: 'yellow' })
    }
    return
  }

  if (currentBg === targetColor) {
    ;(editor as any).removeStyles({ backgroundColor: targetColor })
  } else {
    ;(editor as any).addStyles({ backgroundColor: targetColor })
  }
}

function QuickHighlightButton() {
  const Components = useComponentsContext()!
  const editor = useBlockNoteEditor<any, any, any>()

  const state = useEditorState({
    editor,
    selector: ({ editor }) => {
      if (
        !editor.isEditable ||
        !(
          editor.getSelection()?.blocks || [editor.getTextCursorPosition().block]
        ).find((block) => block.content !== undefined)
      ) {
        return undefined
      }
      const styles = editor.getActiveStyles() as Record<string, unknown>
      return {
        activeColor: (styles.backgroundColor as string | undefined) ?? null
      }
    }
  })

  if (state === undefined) return null

  return (
    <div className="flex items-center gap-0.5 px-0.5">
      <Components.FormattingToolbar.Button
        className="bn-button"
        mainTooltip="Highlight selection or word"
        secondaryTooltip="Ctrl+Shift+H"
        label="Highlight"
        isSelected={Boolean(state.activeColor)}
        onClick={() => {
          editor.focus()
          applyHighlightToSelectionOrWord(editor, 'toggle')
        }}
        icon={<Highlighter size={16} className={state.activeColor ? 'text-amber-500' : ''} />}
      />
      <div className="flex items-center gap-1 px-1">
        {EDITOR_HIGHLIGHT_SWATCHES.map((swatch) => (
          <button
            key={swatch.id}
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              editor.focus()
              applyHighlightToSelectionOrWord(editor, swatch.id)
            }}
            title={`Highlight ${swatch.label}`}
            className={`h-3.5 w-3.5 rounded-full border transition-transform hover:scale-125 ${swatch.swatch} ${
              state.activeColor === swatch.id ? 'ring-2 ring-[var(--notion-accent)] scale-110' : ''
            }`}
          />
        ))}
        {state.activeColor && (
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              editor.focus()
              applyHighlightToSelectionOrWord(editor, 'clear')
            }}
            title="Clear highlight"
            className="flex h-4 w-4 items-center justify-center rounded-full text-[var(--notion-text-muted)] hover:bg-[var(--notion-hover)] hover:text-[var(--notion-text)]"
          >
            <X size={11} />
          </button>
        )}
      </div>
    </div>
  )
}

function QuickCommentButton() {
  const Components = useComponentsContext()!
  const editor = useBlockNoteEditor<any, any, any>()
  const toggleCommentsDrawer = useWorkspaceStore((s) => s.toggleCommentsDrawer)

  return (
    <Components.FormattingToolbar.Button
      className="bn-button"
      mainTooltip="Add Comment"
      label="Comment"
      onClick={() => {
        const block = editor.getTextCursorPosition()?.block
        toggleCommentsDrawer(true, block?.id ?? null)
      }}
      icon={<MessageSquare size={15} />}
    />
  )
}

function parseInitialBlocks(blocksJson: string): PartialBlock<any, any, any>[] | undefined {
  try {
    const parsed = JSON.parse(blocksJson)
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed as PartialBlock<any, any, any>[]
    }
  } catch {
    // Fallback to default empty document
  }
  return undefined
}

export function BlockEditor({ page, onEditorReady }: BlockEditorProps) {
  const theme = useWorkspaceStore((s) => s.theme)
  const pages = useWorkspaceStore((s) => s.pages)
  const createPage = useWorkspaceStore((s) => s.createPage)
  const scheduleBlocksSave = useWorkspaceStore((s) => s.scheduleBlocksSave)

  const initialContent = useMemo(
    () => parseInitialBlocks(page.blocksJson),
    // Intentionally scoped to page.id; BlockEditor mounts with key={page.id}
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [page.id]
  )

  const editor = useCreateBlockNote(
    {
      schema: notebookSchema,
      initialContent,
      extensions: [syntaxHighlighter],
      tables: {
        splitCells: true,
        cellBackgroundColor: true,
        cellTextColor: true,
        headers: true
      },
      uploadFile: async (file: File) => {
        const buffer = await file.arrayBuffer()
        const saved = await window.notebookAPI.saveAssetBuffer({
          bytes: new Uint8Array(buffer),
          mimeType: file.type,
          fileName: file.name
        })
        return saved.url
      }
    },
    [page.id]
  )

  useEffect(() => {
    onEditorReady(editor)
    return () => {
      onEditorReady(null)
    }
  }, [editor, onEditorReady])

  // Keyboard shortcut: Ctrl+Shift+H to toggle highlight on selection or current single word
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'h') {
        e.preventDefault()
        try {
          applyHighlightToSelectionOrWord(editor, 'toggle')
        } catch (err) {
          console.error('Failed to toggle highlight:', err)
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [editor])

  const getCustomSlashMenuItems = async (
    query: string
  ): Promise<DefaultReactSuggestionItem[]> => {
    const defaultItems = getDefaultReactSlashMenuItems(editor)

    const customItems: DefaultReactSuggestionItem[] = [
      {
        title: 'Sticky Note',
        subtext: 'A Notion-style pinned memo card with colors & comments',
        aliases: ['sticky', 'stickynote', 'postit', 'memo', 'card'],
        group: 'Basic blocks',
        icon: <StickyNote size={18} className="text-amber-500" />,
        onItemClick: () => {
          insertOrUpdateBlockForSlashMenu(editor, {
            type: 'stickynote',
            props: {
              title: 'Sticky Note',
              content: '',
              color: 'yellow',
              isPinned: true,
              rotation: -0.5
            }
          } as any)
        }
      },
      {
        title: 'PDF Document',
        subtext: 'Embed and annotate a PDF with highlights & sticky notes',
        aliases: ['pdf', 'document', 'reader', 'file'],
        group: 'Media',
        icon: <FileText size={18} className="text-red-500" />,
        onItemClick: () => {
          void (async () => {
            const picked = await window.notebookAPI.pickPdfAsset()
            editor.focus()
            if (picked) {
              insertOrUpdateBlockForSlashMenu(editor, {
                type: 'pdf',
                props: {
                  url: picked.url,
                  name: picked.fileName,
                  size: picked.fileSize || 0,
                  annotationsJson: '{"highlights":[],"stickies":[]}'
                }
              } as any)
            } else {
              insertOrUpdateBlockForSlashMenu(editor, {
                type: 'pdf',
                props: {
                  url: '',
                  name: 'Document.pdf',
                  size: 0,
                  annotationsJson: '{"highlights":[],"stickies":[]}'
                }
              } as any)
            }
          })()
        }
      },
      {
        title: 'Highlight (Yellow)',
        subtext: 'Highlight text or single word in high-contrast yellow (Ctrl+Shift+H)',
        aliases: ['highlight', 'hl', 'yellow', 'mark'],
        group: 'Formatting',
        icon: <Highlighter size={18} className="text-yellow-500" />,
        onItemClick: () => {
          applyHighlightToSelectionOrWord(editor, 'yellow')
        }
      },
      {
        title: 'Highlight (Green)',
        subtext: 'Highlight text or single word in high-contrast green',
        aliases: ['green', 'highlightgreen'],
        group: 'Formatting',
        icon: <Highlighter size={18} className="text-emerald-500" />,
        onItemClick: () => {
          applyHighlightToSelectionOrWord(editor, 'green')
        }
      },
      {
        title: 'Highlight (Blue)',
        subtext: 'Highlight text or single word in high-contrast blue',
        aliases: ['blue', 'highlightblue'],
        group: 'Formatting',
        icon: <Highlighter size={18} className="text-sky-500" />,
        onItemClick: () => {
          applyHighlightToSelectionOrWord(editor, 'blue')
        }
      },
      {
        title: 'Highlight (Pink)',
        subtext: 'Highlight text or single word in high-contrast pink',
        aliases: ['pink', 'highlightpink'],
        group: 'Formatting',
        icon: <Highlighter size={18} className="text-pink-500" />,
        onItemClick: () => {
          applyHighlightToSelectionOrWord(editor, 'pink')
        }
      },
      {
        title: 'Highlight (Orange)',
        subtext: 'Highlight text or single word in high-contrast orange',
        aliases: ['orange', 'highlightorange'],
        group: 'Formatting',
        icon: <Highlighter size={18} className="text-orange-500" />,
        onItemClick: () => {
          applyHighlightToSelectionOrWord(editor, 'orange')
        }
      },
      {
        title: 'Clear Highlight',
        subtext: 'Remove highlight color from selected text or word',
        aliases: ['clearhighlight', 'unhighlight', 'nocolor'],
        group: 'Formatting',
        icon: <Highlighter size={18} className="opacity-40" />,
        onItemClick: () => {
          applyHighlightToSelectionOrWord(editor, 'clear')
        }
      },
      {
        title: 'Page',
        subtext: 'Embed a sub-page inside this page',
        aliases: ['subpage', 'page', 'child', 'nested'],
        group: 'Basic blocks',
        icon: <FilePlus2 size={18} />,
        onItemClick: () => {
          void (async () => {
            const child = await createPage(
              { parentId: page.id, title: 'Untitled' },
              { navigate: false }
            )
            editor.focus()
            insertOrUpdateBlockForSlashMenu(editor, {
              type: 'subpage',
              props: {
                pageId: child.id,
                title: child.title || 'Untitled',
                icon: child.icon || ''
              }
            } as any)
          })()
        }
      },
      {
        title: 'Callout',
        subtext: 'Make writing stand out with an icon box',
        aliases: ['callout', 'note', 'alert', 'info', 'tip'],
        group: 'Basic blocks',
        icon: <MessageSquareQuote size={18} />,
        onItemClick: () => {
          insertOrUpdateBlockForSlashMenu(editor, {
            type: 'callout',
            props: { icon: '💡', color: 'gray' }
          } as any)
        }
      },
      {
        title: 'Bookmark',
        subtext: 'Save a web link as a visual card',
        aliases: ['bookmark', 'embed', 'link', 'url'],
        group: 'Media',
        icon: <Globe size={18} />,
        onItemClick: () => {
          insertOrUpdateBlockForSlashMenu(editor, {
            type: 'bookmark',
            props: { url: '', title: '' }
          } as any)
        }
      }
    ]

    return filterSuggestionItems([...defaultItems, ...customItems], query)
  }

  const getMentionItems = async (
    query: string
  ): Promise<DefaultReactSuggestionItem[]> => {
    const q = query.trim().toLowerCase()
    const candidates = pages
      .filter((p) => p.id !== page.id)
      .filter((p) => !q || (p.title || 'Untitled').toLowerCase().includes(q))
      .slice(0, 12)

    return candidates.map((target) => ({
      title: target.title.trim() || 'Untitled',
      subtext: 'Link to page',
      group: 'Pages',
      icon: <PageIcon icon={target.icon} size={16} />,
      onItemClick: () => {
        editor.insertInlineContent([
          {
            type: 'pageMention',
            props: {
              pageId: target.id,
              label: target.title.trim() || 'Untitled',
              icon: target.icon || ''
            }
          } as any,
          ' '
        ])
      }
    }))
  }

  const handleDropCapture = (e: React.DragEvent<HTMLDivElement>) => {
    const files = Array.from(e.dataTransfer?.files ?? [])
    const pdfFiles = files.filter(
      (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')
    )
    if (pdfFiles.length === 0) return

    e.preventDefault()
    e.stopPropagation()

    void (async () => {
      for (const file of pdfFiles) {
        const buffer = await file.arrayBuffer()
        const saved = await window.notebookAPI.saveAssetBuffer({
          bytes: new Uint8Array(buffer),
          mimeType: file.type || 'application/pdf',
          fileName: file.name
        })
        const lastBlock = editor.document[editor.document.length - 1]
        const targetBlock = editor.getTextCursorPosition()?.block ?? lastBlock
        editor.insertBlocks(
          [
            {
              type: 'pdf',
              props: {
                url: saved.url,
                name: saved.fileName,
                size: file.size || 0,
                annotationsJson: '{"highlights":[],"stickies":[]}'
              }
            } as any
          ],
          targetBlock,
          'after'
        )
      }
    })()
  }

  return (
    <div className="notebook-editor-wrap pb-28" onDropCapture={handleDropCapture}>
      <BlockNoteView
        editor={editor}
        theme={theme}
        slashMenu={false}
        formattingToolbar={false}
        onChange={() => {
          scheduleBlocksSave(page.id, JSON.stringify(editor.document))
        }}
      >
        <FormattingToolbarController
          formattingToolbar={() => (
            <FormattingToolbar>
              {[
                ...getFormattingToolbarItems(),
                <QuickHighlightButton key="quickHighlight" />,
                <QuickCommentButton key="quickComment" />
              ]}
            </FormattingToolbar>
          )}
        />
        <SuggestionMenuController
          triggerCharacter="/"
          getItems={getCustomSlashMenuItems}
        />
        <SuggestionMenuController
          triggerCharacter="@"
          getItems={getMentionItems}
        />
        <SuggestionMenuController
          triggerCharacter="[["
          getItems={getMentionItems}
        />
      </BlockNoteView>
    </div>
  )
}
