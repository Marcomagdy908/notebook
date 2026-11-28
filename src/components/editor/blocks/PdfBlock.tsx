import { useState, useRef } from 'react'
import { createReactBlockSpec } from '@blocknote/react'
import { Document, Page, pdfjs } from 'react-pdf'
import 'react-pdf/dist/Page/AnnotationLayer.css'
import 'react-pdf/dist/Page/TextLayer.css'
import {
  FileText,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Highlighter,
  MessageSquare,
  StickyNote as StickyIcon,
  Trash2,
  Download,
  FolderOpen,
  Eye,
  X
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'

// Configure PDF.js worker bundled by Vite
pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString()

export interface PdfRect {
  left: number
  top: number
  width: number
  height: number
}

export interface PdfHighlight {
  id: string
  pageNumber: number
  text: string
  color: 'yellow' | 'green' | 'pink' | 'blue'
  rects?: PdfRect[]
  note?: string
  createdAt: number
}

export interface PdfStickyMarker {
  id: string
  pageNumber: number
  x: number
  y: number
  text: string
  color: string
  createdAt: number
}

export interface PdfAnnotationState {
  highlights: PdfHighlight[]
  stickies: PdfStickyMarker[]
}

const HIGHLIGHT_COLORS = [
  {
    id: 'yellow',
    label: 'Yellow',
    bg: 'bg-[#FFE600] text-[#111827] border-[#CA8A04]',
    overlay: 'rgba(255, 230, 0, 0.56)'
  },
  {
    id: 'green',
    label: 'Green',
    bg: 'bg-[#22FF66] text-[#052E16] border-[#15803D]',
    overlay: 'rgba(34, 240, 102, 0.50)'
  },
  {
    id: 'pink',
    label: 'Pink',
    bg: 'bg-[#FF4DA6] text-white border-[#BE185D]',
    overlay: 'rgba(255, 64, 160, 0.48)'
  },
  {
    id: 'blue',
    label: 'Blue',
    bg: 'bg-[#00C8FF] text-[#082F49] border-[#0369A1]',
    overlay: 'rgba(0, 200, 255, 0.50)'
  }
] as const

export const PdfBlock = createReactBlockSpec(
  {
    type: 'pdf',
    propSchema: {
      url: {
        default: ''
      },
      name: {
        default: 'Document.pdf'
      },
      size: {
        default: 0
      },
      annotationsJson: {
        default: '{"highlights":[],"stickies":[]}'
      }
    },
    content: 'none'
  },
  {
    meta: {
      selectable: false
    },
    render: ({ block, editor }) => {
      const [numPages, setNumPages] = useState<number>(0)
      const [pageNumber, setPageNumber] = useState<number>(1)
      const [scale, setScale] = useState<number>(1.05)
      const [viewMode, setViewMode] = useState<'interactive' | 'native'>('interactive')
      const [selectedHighlightColor, setSelectedHighlightColor] =
        useState<'yellow' | 'green' | 'pink' | 'blue'>('yellow')
      const [autoHighlight, setAutoHighlight] = useState(false)
      const [isAddingSticky, setIsAddingSticky] = useState(false)
      const [activeSelection, setActiveSelection] = useState<{
        text: string
        rects: PdfRect[]
      } | null>(null)
      const [showAnnotationsDrawer, setShowAnnotationsDrawer] = useState(false)
      const [activeStickyPopover, setActiveStickyPopover] = useState<string | null>(null)
      const [isDraggingOver, setIsDraggingOver] = useState(false)
      const [error, setError] = useState<string | null>(null)

      const toggleCommentsDrawer = useWorkspaceStore((s) => s.toggleCommentsDrawer)
      const comments = useWorkspaceStore((s) => s.comments)
      const blockComments = comments.filter((c) => c.blockId === block.id && !c.isResolved)

      const pageWrapperRef = useRef<HTMLDivElement>(null)

      let annotations: PdfAnnotationState = { highlights: [], stickies: [] }
      try {
        if (block.props.annotationsJson) {
          const parsed = JSON.parse(block.props.annotationsJson) as Partial<PdfAnnotationState>
          annotations = {
            highlights: Array.isArray(parsed.highlights) ? parsed.highlights : [],
            stickies: Array.isArray(parsed.stickies) ? parsed.stickies : []
          }
        }
      } catch {
        annotations = { highlights: [], stickies: [] }
      }

      const saveAnnotations = (next: PdfAnnotationState) => {
        editor.updateBlock(block, {
          props: { annotationsJson: JSON.stringify(next) }
        })
      }

      const onDocumentLoadSuccess = ({ numPages: total }: { numPages: number }) => {
        setNumPages(total)
        setPageNumber((prev) => (prev >= 1 && prev <= total ? prev : 1))
        setError(null)
      }

      const onDocumentLoadError = (err: Error) => {
        console.error('Failed to load PDF in interactive viewer:', err)
        setError(err.message || 'Failed to render PDF in viewer')
      }

      const handleMouseUp = (e: React.MouseEvent<HTMLDivElement>) => {
        if (!pageWrapperRef.current || isAddingSticky) return
        if ((e.target as HTMLElement | null)?.closest('[data-pdf-sticky]')) return
        const containerRect = pageWrapperRef.current.getBoundingClientRect()
        if (containerRect.width <= 0 || containerRect.height <= 0) {
          setActiveSelection(null)
          return
        }

        const selection = window.getSelection()

        // Single-tap word highlight when Pen mode (autoHighlight) is ON
        if (autoHighlight && (!selection || selection.isCollapsed)) {
          const caretRange = document.caretRangeFromPoint?.(e.clientX, e.clientY)
          if (
            caretRange &&
            pageWrapperRef.current.contains(caretRange.startContainer) &&
            caretRange.startContainer.nodeType === Node.TEXT_NODE
          ) {
            const textNode = caretRange.startContainer
            const content = textNode.textContent || ''
            let idx = caretRange.startOffset
            const isWordChar = (ch: string) => /[\p{L}\p{N}_'-]/u.test(ch)
            if (idx > 0 && !isWordChar(content[idx] ?? '') && isWordChar(content[idx - 1] ?? '')) {
              idx -= 1
            }
            if (isWordChar(content[idx] ?? '')) {
              let start = idx
              let end = idx + 1
              while (start > 0 && isWordChar(content[start - 1])) start -= 1
              while (end < content.length && isWordChar(content[end])) end += 1
              const wordRange = document.createRange()
              wordRange.setStart(textNode, start)
              wordRange.setEnd(textNode, end)
              const wordRect = wordRange.getBoundingClientRect()
              const hitWord =
                e.clientX >= wordRect.left - 6 &&
                e.clientX <= wordRect.right + 6 &&
                e.clientY >= wordRect.top - 6 &&
                e.clientY <= wordRect.bottom + 6
              const wordText = wordRange.toString().trim()
              if (hitWord && wordText) {
                const wordRects: PdfRect[] = Array.from(wordRange.getClientRects())
                  .filter((r) => r.width > 1 && r.height > 1)
                  .map((r) => ({
                    left: Math.max(0, ((r.left - containerRect.left) / containerRect.width) * 100),
                    top: Math.max(0, ((r.top - containerRect.top) / containerRect.height) * 100),
                    width: Math.min(100, (r.width / containerRect.width) * 100),
                    height: Math.min(100, (r.height / containerRect.height) * 100)
                  }))
                if (wordRects.length > 0) {
                  const newHighlight: PdfHighlight = {
                    id: Math.random().toString(36).substring(2, 9),
                    pageNumber,
                    text: wordText,
                    color: selectedHighlightColor,
                    rects: wordRects,
                    createdAt: Date.now()
                  }
                  saveAnnotations({
                    ...annotations,
                    highlights: [...annotations.highlights, newHighlight]
                  })
                }
              }
            }
          }
          setActiveSelection(null)
          return
        }

        if (!selection || selection.isCollapsed) {
          setActiveSelection(null)
          return
        }
        const selectedText = selection.toString().trim()
        if (!selectedText) {
          setActiveSelection(null)
          return
        }

        const range = selection.getRangeAt(0)
        if (!pageWrapperRef.current.contains(range.commonAncestorContainer)) {
          setActiveSelection(null)
          return
        }

        const rawRects = Array.from(range.getClientRects())
        const normalizedRects: PdfRect[] = rawRects
          .filter(
            (r) =>
              r.width > 1 &&
              r.height > 1 &&
              r.height < containerRect.height * 0.45 &&
              r.right >= containerRect.left &&
              r.left <= containerRect.right
          )
          .map((r) => ({
            left: Math.max(0, ((r.left - containerRect.left) / containerRect.width) * 100),
            top: Math.max(0, ((r.top - containerRect.top) / containerRect.height) * 100),
            width: Math.min(100, (r.width / containerRect.width) * 100),
            height: Math.min(100, (r.height / containerRect.height) * 100)
          }))

        if (autoHighlight) {
          const newHighlight: PdfHighlight = {
            id: Math.random().toString(36).substring(2, 9),
            pageNumber,
            text: selectedText,
            color: selectedHighlightColor,
            rects: normalizedRects,
            createdAt: Date.now()
          }
          saveAnnotations({
            ...annotations,
            highlights: [...annotations.highlights, newHighlight]
          })
          setActiveSelection(null)
          window.getSelection()?.removeAllRanges()
          return
        }

        setActiveSelection({
          text: selectedText,
          rects: normalizedRects
        })
      }

      const addHighlightFromSelection = (
        colorOverride?: 'yellow' | 'green' | 'pink' | 'blue',
        noteText?: string
      ) => {
        if (!activeSelection) return
        const newHighlight: PdfHighlight = {
          id: Math.random().toString(36).substring(2, 9),
          pageNumber,
          text: activeSelection.text,
          color: colorOverride ?? selectedHighlightColor,
          rects: activeSelection.rects,
          note: noteText,
          createdAt: Date.now()
        }

        saveAnnotations({
          ...annotations,
          highlights: [...annotations.highlights, newHighlight]
        })
        setActiveSelection(null)
        window.getSelection()?.removeAllRanges()
      }

      const handlePageClick = (e: React.MouseEvent<HTMLDivElement>) => {
        if (!isAddingSticky) return
        const rect = e.currentTarget.getBoundingClientRect()
        const x = ((e.clientX - rect.left) / rect.width) * 100
        const y = ((e.clientY - rect.top) / rect.height) * 100

        const newSticky: PdfStickyMarker = {
          id: Math.random().toString(36).substring(2, 9),
          pageNumber,
          x,
          y,
          text: '',
          color: selectedHighlightColor,
          createdAt: Date.now()
        }

        saveAnnotations({
          ...annotations,
          stickies: [...annotations.stickies, newSticky]
        })
        setIsAddingSticky(false)
        setActiveStickyPopover(newSticky.id)
      }

      const removeHighlight = (id: string) => {
        saveAnnotations({
          ...annotations,
          highlights: annotations.highlights.filter((h) => h.id !== id)
        })
      }

      const removeSticky = (id: string) => {
        saveAnnotations({
          ...annotations,
          stickies: annotations.stickies.filter((s) => s.id !== id)
        })
        if (activeStickyPopover === id) setActiveStickyPopover(null)
      }

      const updateStickyText = (id: string, text: string) => {
        saveAnnotations({
          ...annotations,
          stickies: annotations.stickies.map((s) => (s.id === id ? { ...s, text } : s))
        })
      }

      const handleReplacePdf = async () => {
        const res = await window.notebookAPI.pickPdfAsset()
        if (res) {
          editor.updateBlock(block, {
            props: {
              url: res.url,
              name: res.fileName,
              size: res.fileSize || 0,
              annotationsJson: '{"highlights":[],"stickies":[]}'
            }
          })
        }
      }

      const handleDropOnPlaceholder = async (e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault()
        e.stopPropagation()
        setIsDraggingOver(false)
        const file = Array.from(e.dataTransfer?.files ?? []).find(
          (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')
        )
        if (!file) return
        const buffer = await file.arrayBuffer()
        const saved = await window.notebookAPI.saveAssetBuffer({
          bytes: new Uint8Array(buffer),
          mimeType: 'application/pdf',
          fileName: file.name
        })
        editor.updateBlock(block, {
          props: {
            url: saved.url,
            name: saved.fileName,
            size: file.size || 0,
            annotationsJson: '{"highlights":[],"stickies":[]}'
          }
        })
      }

      const handleDownloadPdf = () => {
        if (!block.props.url) return
        const a = document.createElement('a')
        a.href = block.props.url
        a.download = block.props.name || 'Document.pdf'
        document.body.appendChild(a)
        a.click()
        document.body.removeChild(a)
      }

      if (!block.props.url) {
        return (
          <div
            tabIndex={-1}
            onDragOver={(e) => {
              e.preventDefault()
              setIsDraggingOver(true)
            }}
            onDragLeave={() => setIsDraggingOver(false)}
            onDrop={(e) => void handleDropOnPlaceholder(e)}
            className={cn(
              'my-3 rounded-xl border border-dashed p-6 text-center select-none outline-none transition-colors',
              isDraggingOver
                ? 'border-[var(--notion-accent)] bg-[var(--notion-accent)]/5'
                : 'border-[var(--notion-border-strong)] bg-[var(--notion-surface-subtle)]'
            )}
            contentEditable={false}
          >
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-100 text-red-600 dark:bg-red-950/40 dark:text-red-400">
              <FileText size={24} />
            </div>
            <h3 className="mt-2 text-sm font-semibold text-[var(--notion-text)]">
              PDF Document
            </h3>
            <p className="mt-1 text-xs text-[var(--notion-text-muted)]">
              Drop a PDF file here or choose one from your computer to read, highlight text, and pin sticky notes
            </p>
            <div className="mt-4 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleReplacePdf}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--notion-accent)] px-3 py-1.5 text-xs font-medium text-white shadow-sm hover:opacity-90 transition-opacity"
              >
                <FolderOpen size={14} />
                Choose PDF from computer
              </button>
            </div>
          </div>
        )
      }

      const formatSize = (bytes: number) => {
        if (!bytes) return ''
        if (bytes < 1024) return `${bytes} B`
        if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
        return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
      }

      const pageHighlights = annotations.highlights.filter((h) => h.pageNumber === pageNumber)
      const pageStickies = annotations.stickies.filter((s) => s.pageNumber === pageNumber)

      return (
        <div
          tabIndex={-1}
          className="my-4 rounded-xl border border-[var(--notion-border)] bg-[var(--notion-surface)] shadow-md overflow-hidden select-none outline-none"
          contentEditable={false}
        >
          {/* Top Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--notion-border)] bg-[var(--notion-surface-elevated)] px-3 py-2 text-xs">
            {/* Document Info */}
            <div className="flex items-center gap-2 min-w-0">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded bg-red-100 text-red-600 dark:bg-red-950/50 dark:text-red-400 font-bold text-[10px]">
                PDF
              </div>
              <div className="truncate">
                <div className="font-semibold text-[var(--notion-text)] truncate max-w-[180px] sm:max-w-[260px]">
                  {block.props.name || 'Document.pdf'}
                </div>
                <div className="text-[11px] text-[var(--notion-text-muted)]">
                  {formatSize(block.props.size)}
                  {numPages > 0
                    ? `${block.props.size ? ' • ' : ''}${numPages} pages`
                    : ''}
                </div>
              </div>
            </div>

            {/* Page navigation & Zoom */}
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={pageNumber <= 1}
                onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
                className="p-1 rounded hover:bg-[var(--notion-hover)] disabled:opacity-30 disabled:pointer-events-none"
                title="Previous page"
              >
                <ChevronLeft size={16} />
              </button>
              <div className="flex items-center gap-1 text-[11px] font-mono px-1">
                <span>{pageNumber}</span>
                <span className="text-[var(--notion-text-muted)]">/</span>
                <span>{numPages || 1}</span>
              </div>
              <button
                type="button"
                disabled={numPages > 0 && pageNumber >= numPages}
                onClick={() => setPageNumber((p) => (numPages ? Math.min(numPages, p + 1) : p + 1))}
                className="p-1 rounded hover:bg-[var(--notion-hover)] disabled:opacity-30 disabled:pointer-events-none"
                title="Next page"
              >
                <ChevronRight size={16} />
              </button>

              <div className="h-4 w-px bg-[var(--notion-border)] mx-1" />

              <button
                type="button"
                onClick={() => setScale((s) => Math.max(0.6, +(s - 0.15).toFixed(2)))}
                className="p-1 rounded hover:bg-[var(--notion-hover)]"
                title="Zoom out"
              >
                <ZoomOut size={15} />
              </button>
              <span className="text-[10px] font-mono min-w-[36px] text-center text-[var(--notion-text-muted)]">
                {Math.round(scale * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setScale((s) => Math.min(2.5, +(s + 0.15).toFixed(2)))}
                className="p-1 rounded hover:bg-[var(--notion-hover)]"
                title="Zoom in"
              >
                <ZoomIn size={15} />
              </button>
              <button
                type="button"
                onClick={() => setScale(1.0)}
                className="p-1 rounded hover:bg-[var(--notion-hover)]"
                title="Reset zoom"
              >
                <Maximize2 size={13} />
              </button>
            </div>

            {/* Annotation Tools & Actions */}
            <div className="flex items-center gap-1.5">
              {/* Highlight pen toggle & color selector */}
              <div className="flex items-center gap-1 bg-[var(--notion-surface-subtle)] px-1.5 py-0.5 rounded-lg border border-[var(--notion-border)]">
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => setAutoHighlight((v) => !v)}
                  className={cn(
                    'flex items-center gap-1 px-1 py-0.5 rounded text-[11px] transition-colors',
                    autoHighlight
                      ? 'bg-amber-200/80 text-amber-900 dark:bg-amber-800/60 dark:text-amber-100 font-semibold'
                      : 'text-[var(--notion-text-muted)] hover:text-[var(--notion-text)]'
                  )}
                  title={
                    autoHighlight
                      ? 'Auto-highlight ON: drag across text to highlight immediately'
                      : 'Toggle auto-highlight pen mode'
                  }
                >
                  <Highlighter size={13} />
                  {autoHighlight && <span>Pen</span>}
                </button>
                {HIGHLIGHT_COLORS.map((hc) => (
                  <button
                    key={hc.id}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => setSelectedHighlightColor(hc.id)}
                    title={`Highlight color: ${hc.label}`}
                    className={cn(
                      'w-3.5 h-3.5 rounded-full border border-black/15 transition-transform',
                      hc.bg,
                      selectedHighlightColor === hc.id &&
                        'ring-2 ring-[var(--notion-accent)] scale-110'
                    )}
                  />
                ))}
              </div>

              {/* Sticky Note pin button */}
              <button
                type="button"
                onClick={() => setIsAddingSticky((v) => !v)}
                className={cn(
                  'flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium transition-colors border',
                  isAddingSticky
                    ? 'bg-amber-100 border-amber-300 text-amber-800 dark:bg-amber-950/60 dark:border-amber-700 dark:text-amber-200 animate-pulse'
                    : 'hover:bg-[var(--notion-hover)] border-transparent text-[var(--notion-text)]'
                )}
                title={
                  isAddingSticky
                    ? 'Click anywhere on the PDF page to pin a sticky note'
                    : 'Pin a sticky note onto the PDF page'
                }
              >
                <StickyIcon size={13} />
                <span>{isAddingSticky ? 'Click Page...' : 'Sticky Note'}</span>
              </button>

              {/* Annotations list toggle */}
              <button
                type="button"
                onClick={() => setShowAnnotationsDrawer((v) => !v)}
                className={cn(
                  'flex items-center gap-1 px-1.5 py-1 rounded hover:bg-[var(--notion-hover)] text-[11px]',
                  showAnnotationsDrawer && 'bg-[var(--notion-hover)] font-semibold'
                )}
                title="View all highlights & sticky notes"
              >
                <FileText size={13} />
                <span>{annotations.highlights.length + annotations.stickies.length}</span>
              </button>

              {/* Comments drawer */}
              <button
                type="button"
                onClick={() => toggleCommentsDrawer(true, block.id)}
                className="flex items-center gap-1 px-1.5 py-1 rounded hover:bg-[var(--notion-hover)] text-[11px]"
                title="Open comments for this PDF"
              >
                <MessageSquare size={13} />
                {blockComments.length > 0 && (
                  <span className="bg-red-500 text-white rounded-full px-1.5 py-0.2 text-[10px] font-bold">
                    {blockComments.length}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() =>
                  setViewMode((m) => (m === 'interactive' ? 'native' : 'interactive'))
                }
                className="p-1 rounded hover:bg-[var(--notion-hover)]"
                title={
                  viewMode === 'interactive'
                    ? 'Switch to native PDF view'
                    : 'Switch to interactive annotator'
                }
              >
                <Eye size={14} />
              </button>

              <button
                type="button"
                onClick={handleDownloadPdf}
                className="p-1 rounded hover:bg-[var(--notion-hover)]"
                title="Download PDF"
              >
                <Download size={14} />
              </button>

              <button
                type="button"
                onClick={handleReplacePdf}
                className="p-1 rounded hover:bg-[var(--notion-hover)]"
                title="Replace PDF document"
              >
                <FolderOpen size={14} />
              </button>

              <button
                type="button"
                onClick={() => editor.removeBlocks([block])}
                className="p-1 rounded hover:bg-red-500/20 text-red-500"
                title="Remove PDF block"
              >
                <Trash2 size={13} />
              </button>
            </div>
          </div>

          {/* Floating Selection Action Banner */}
          {activeSelection && (
            <div className="bg-[var(--notion-surface-elevated)] border-b border-[var(--notion-border)] px-3 py-1.5 flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 truncate min-w-0">
                <span className="font-semibold text-[var(--notion-accent)] shrink-0">
                  Selected:
                </span>
                <span className="italic truncate text-[var(--notion-text-muted)]">
                  "{activeSelection.text}"
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {HIGHLIGHT_COLORS.map((hc) => (
                  <button
                    key={hc.id}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => addHighlightFromSelection(hc.id)}
                    title={`Highlight in ${hc.label}`}
                    className={cn(
                      'w-5 h-5 rounded-full border border-black/15 hover:scale-110 transition-transform',
                      hc.bg
                    )}
                  />
                ))}
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => addHighlightFromSelection()}
                  className="ml-1 flex items-center gap-1 px-2.5 py-1 rounded bg-[var(--notion-accent)] text-white font-medium hover:opacity-90"
                >
                  <Highlighter size={12} />
                  Highlight
                </button>
                <button
                  type="button"
                  onClick={() => toggleCommentsDrawer(true, block.id)}
                  className="flex items-center gap-1 px-2.5 py-1 rounded bg-[var(--notion-surface-subtle)] border border-[var(--notion-border)] hover:bg-[var(--notion-hover)]"
                >
                  <MessageSquare size={12} />
                  Comment
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveSelection(null)
                    window.getSelection()?.removeAllRanges()
                  }}
                  className="p-1 rounded hover:bg-[var(--notion-hover)]"
                >
                  <X size={13} />
                </button>
              </div>
            </div>
          )}

          {/* Main PDF Viewport + Optional Annotations Sidebar */}
          <div className="relative flex">
            <div
              onMouseUp={handleMouseUp}
              className={cn(
                'flex-1 flex justify-center p-4 bg-[#525659]/10 dark:bg-black/30 overflow-auto min-h-[480px] max-h-[760px]',
                isAddingSticky && 'cursor-crosshair'
              )}
            >
              {viewMode === 'native' ? (
                <iframe
                  src={block.props.url}
                  title={block.props.name}
                  className="w-full h-[640px] rounded border border-[var(--notion-border)]"
                />
              ) : (
                <div
                  ref={pageWrapperRef}
                  className="relative shadow-xl rounded overflow-hidden bg-white select-text cursor-default self-start"
                  onClick={handlePageClick}
                >
                  <Document
                    file={block.props.url}
                    onLoadSuccess={onDocumentLoadSuccess}
                    onLoadError={onDocumentLoadError}
                    loading={
                      <div className="flex flex-col items-center justify-center p-12 text-sm text-[var(--notion-text-muted)]">
                        <div className="animate-spin h-6 w-6 border-2 border-[var(--notion-accent)] border-t-transparent rounded-full mb-2" />
                        Loading PDF pages...
                      </div>
                    }
                    error={
                      <div className="p-8 text-center text-red-500 text-xs">
                        {error || 'Failed to load PDF document.'}
                        <div className="mt-3">
                          <button
                            type="button"
                            onClick={() => setViewMode('native')}
                            className="px-3 py-1.5 rounded bg-[var(--notion-accent)] text-white text-xs"
                          >
                            Use native PDF viewer instead
                          </button>
                        </div>
                      </div>
                    }
                  >
                    <Page
                      pageNumber={pageNumber}
                      scale={scale}
                      renderTextLayer={true}
                      renderAnnotationLayer={true}
                    />
                  </Document>

                  {/* Visual Highlight Rects Overlay */}
                  <div className="pointer-events-none absolute inset-0 z-20">
                    {pageHighlights.map((hl) => {
                      const colorCfg =
                        HIGHLIGHT_COLORS.find((c) => c.id === hl.color) ?? HIGHLIGHT_COLORS[0]
                      return (hl.rects ?? []).map((rect, idx) => (
                        <div
                          key={`${hl.id}-${idx}`}
                          style={{
                            left: `${rect.left}%`,
                            top: `${rect.top}%`,
                            width: `${rect.width}%`,
                            height: `${rect.height}%`,
                            backgroundColor: colorCfg.overlay,
                            mixBlendMode: 'multiply'
                          }}
                          className="absolute rounded-[2px]"
                        />
                      ))
                    })}
                  </div>

                  {/* Sticky Note Markers on PDF Page */}
                  {pageStickies.map((sticky) => (
                    <div
                      key={sticky.id}
                      data-pdf-sticky="true"
                      style={{ left: `${sticky.x}%`, top: `${sticky.y}%` }}
                      className="absolute -translate-x-1/2 -translate-y-1/2 z-30"
                    >
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          setActiveStickyPopover(
                            activeStickyPopover === sticky.id ? null : sticky.id
                          )
                        }}
                        className="h-6 w-6 rounded-full bg-amber-400 border border-amber-600 text-xs shadow-md flex items-center justify-center hover:scale-125 transition-transform"
                        title="Sticky note on PDF"
                      >
                        📌
                      </button>

                      {activeStickyPopover === sticky.id && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="absolute left-6 top-0 z-40 w-64 rounded-xl border border-amber-300 bg-amber-50 p-3 shadow-xl dark:border-amber-700 dark:bg-amber-950 text-amber-900 dark:text-amber-100"
                        >
                          <div className="flex items-center justify-between pb-1.5 border-b border-amber-200 dark:border-amber-800 text-xs font-semibold">
                            <span>PDF Sticky Note (p.{sticky.pageNumber})</span>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => removeSticky(sticky.id)}
                                className="p-0.5 rounded text-red-500 hover:bg-amber-200/50"
                                title="Delete note"
                              >
                                <Trash2 size={12} />
                              </button>
                              <button
                                type="button"
                                onClick={() => setActiveStickyPopover(null)}
                                className="p-0.5 rounded hover:bg-amber-200/50"
                              >
                                <X size={12} />
                              </button>
                            </div>
                          </div>
                          <textarea
                            autoFocus
                            value={sticky.text}
                            onChange={(e) => updateStickyText(sticky.id, e.target.value)}
                            rows={3}
                            placeholder="Write note on this page..."
                            className="mt-2 w-full bg-transparent text-xs leading-relaxed outline-none resize-none placeholder:opacity-50"
                          />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Annotations & Highlights Drawer */}
            {showAnnotationsDrawer && (
              <div className="w-72 border-l border-[var(--notion-border)] bg-[var(--notion-surface)] p-3 text-xs overflow-y-auto max-h-[650px] space-y-3">
                <div className="flex items-center justify-between font-semibold border-b border-[var(--notion-border)] pb-2">
                  <span>
                    Annotations ({annotations.highlights.length + annotations.stickies.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowAnnotationsDrawer(false)}
                    className="p-1 rounded hover:bg-[var(--notion-hover)]"
                  >
                    <X size={13} />
                  </button>
                </div>

                <div>
                  <div className="text-[11px] font-semibold text-[var(--notion-text-muted)] uppercase tracking-wider mb-1.5">
                    Highlights ({annotations.highlights.length})
                  </div>
                  {annotations.highlights.length === 0 ? (
                    <div className="text-[11px] text-[var(--notion-text-muted)] italic py-1">
                      Select any text on the PDF to highlight it
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {annotations.highlights.map((hl) => (
                        <div
                          key={hl.id}
                          onClick={() => setPageNumber(hl.pageNumber)}
                          className="group relative p-2 rounded-lg border border-[var(--notion-border)] bg-[var(--notion-surface-elevated)] cursor-pointer hover:border-[var(--notion-accent)] transition-colors"
                        >
                          <div className="flex items-center justify-between text-[10px] text-[var(--notion-text-muted)] mb-1">
                            <span className="font-semibold text-[var(--notion-accent)]">
                              Page {hl.pageNumber}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                removeHighlight(hl.id)
                              }}
                              className="opacity-0 group-hover:opacity-100 p-0.5 rounded text-red-500 hover:bg-red-500/10"
                            >
                              <Trash2 size={11} />
                            </button>
                          </div>
                          <div
                            className={cn(
                              'text-xs rounded px-1.5 py-0.5 leading-snug line-clamp-3',
                              HIGHLIGHT_COLORS.find((c) => c.id === hl.color)?.bg ||
                                'bg-yellow-100 text-yellow-900'
                            )}
                          >
                            "{hl.text}"
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <div className="text-[11px] font-semibold text-[var(--notion-text-muted)] uppercase tracking-wider mb-1.5">
                    Sticky Notes ({annotations.stickies.length})
                  </div>
                  {annotations.stickies.length === 0 ? (
                    <div className="text-[11px] text-[var(--notion-text-muted)] italic py-1">
                      Click "Sticky Note" then click anywhere on a page
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {annotations.stickies.map((st) => (
                        <div
                          key={st.id}
                          onClick={() => {
                            setPageNumber(st.pageNumber)
                            setActiveStickyPopover(st.id)
                          }}
                          className="group p-2 rounded-lg border border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/60 cursor-pointer text-amber-900 dark:text-amber-100"
                        >
                          <div className="flex items-center justify-between text-[10px] opacity-75 mb-0.5">
                            <span className="font-semibold">📌 Page {st.pageNumber}</span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                removeSticky(st.id)
                              }}
                              className="opacity-0 group-hover:opacity-100 p-0.5 rounded text-red-500"
                            >
                              <Trash2 size={11} />
                            </button>
                          </div>
                          <div className="text-xs line-clamp-2">{st.text || 'Empty note'}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )
    }
  }
)
