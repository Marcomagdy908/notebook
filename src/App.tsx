import { useEffect, useState } from 'react'
import type { BlockNoteEditor } from '@blocknote/core'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import { Sidebar } from '@/components/layout/Sidebar'
import { Topbar } from '@/components/layout/Topbar'
import { PageView } from '@/components/page/PageView'
import { CommandPalette } from '@/components/modals/CommandPalette'
import { TrashModal } from '@/components/modals/TrashModal'
import { CommentsDrawer } from '@/components/comments/CommentsDrawer'

export function App() {
  const initWorkspace = useWorkspaceStore((s) => s.initWorkspace)
  const flushPendingSave = useWorkspaceStore((s) => s.flushPendingSave)
  const createPage = useWorkspaceStore((s) => s.createPage)
  const toggleSidebar = useWorkspaceStore((s) => s.toggleSidebar)
  const toggleTheme = useWorkspaceStore((s) => s.toggleTheme)
  const setCommandPaletteOpen = useWorkspaceStore((s) => s.setCommandPaletteOpen)
  const goBack = useWorkspaceStore((s) => s.goBack)
  const goForward = useWorkspaceStore((s) => s.goForward)
  const zoomIn = useWorkspaceStore((s) => s.zoomIn)
  const zoomOut = useWorkspaceStore((s) => s.zoomOut)
  const resetZoom = useWorkspaceStore((s) => s.resetZoom)
  const isLoadingWorkspace = useWorkspaceStore((s) => s.isLoadingWorkspace)

  const [activeEditor, setActiveEditor] = useState<BlockNoteEditor<any, any, any> | null>(null)

  useEffect(() => {
    void initWorkspace()
  }, [initWorkspace])

  useEffect(() => {
    const handleBeforeUnload = () => {
      void flushPendingSave()
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [flushPendingSave])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey

      if (mod && !e.shiftKey && (e.key.toLowerCase() === 'k' || e.key.toLowerCase() === 'p')) {
        e.preventDefault()
        setCommandPaletteOpen(!useWorkspaceStore.getState().commandPaletteOpen)
        return
      }

      if (mod && !e.shiftKey && e.key.toLowerCase() === 'n') {
        e.preventDefault()
        void createPage({ title: '' })
        return
      }

      if (mod && !e.shiftKey && e.key === '\\') {
        e.preventDefault()
        toggleSidebar()
        return
      }

      if (mod && e.shiftKey && e.key.toLowerCase() === 'l') {
        e.preventDefault()
        toggleTheme()
        return
      }

      if (mod && !e.shiftKey && (e.key === '=' || e.key === '+' || e.code === 'NumpadAdd')) {
        e.preventDefault()
        zoomIn()
        return
      }

      if (mod && e.shiftKey && (e.key === '+' || e.key === '=')) {
        e.preventDefault()
        zoomIn()
        return
      }

      if (mod && !e.shiftKey && (e.key === '-' || e.code === 'NumpadSubtract')) {
        e.preventDefault()
        zoomOut()
        return
      }

      if (mod && !e.shiftKey && (e.key === '0' || e.code === 'Numpad0')) {
        e.preventDefault()
        resetZoom()
        return
      }

      if (e.altKey && e.key === 'ArrowLeft') {
        e.preventDefault()
        void goBack()
        return
      }

      if (e.altKey && e.key === 'ArrowRight') {
        e.preventDefault()
        void goForward()
      }
    }

    const handleWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault()
        if (e.deltaY < 0) zoomIn()
        else if (e.deltaY > 0) zoomOut()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('wheel', handleWheel, { passive: false })
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('wheel', handleWheel)
    }
  }, [createPage, goBack, goForward, resetZoom, setCommandPaletteOpen, toggleSidebar, toggleTheme, zoomIn, zoomOut])

  if (isLoadingWorkspace) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-[var(--notion-bg)] text-sm text-[var(--notion-text-muted)]">
        Loading workspace…
      </div>
    )
  }

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[var(--notion-bg)] text-[var(--notion-text)]">
      <Sidebar />
      <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <Topbar activeEditor={activeEditor} />
        <div className="flex min-h-0 flex-1 overflow-hidden">
          <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
            <PageView onEditorChange={setActiveEditor} />
          </div>
          <CommentsDrawer />
        </div>
      </main>
      <CommandPalette />
      <TrashModal />
    </div>
  )
}

