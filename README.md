# Notebook

A local-first, offline-capable Notion-style desktop notebook built with **Electron**, **React**, **TypeScript**, **BlockNote**, **PDF.js (`react-pdf`)**, and **SQLite + FTS5** (`better-sqlite3`).

---

## Features

- **Workspace & Nested Pages**: Collapsible resizable sidebar, Favorites, infinite page nesting with drag-and-drop reordering, page icons & cover images (with vertical reposition), breadcrumbs, back/forward history, and Trash with restore/permanent delete.
- **Block-Based Rich Text Editor**:
  - Slash commands (`/`) for headings, checklists, toggles, code blocks with syntax highlighting, tables, callouts, bookmarks, sub-pages (`/page`), sticky notes (`/sticky`), and PDF documents (`/pdf`).
  - Page mentions (`@` or `[[`) with automatic **Backlinks**.
  - **High-Contrast Text Highlighting**: Highlight single words or selections with `Ctrl+Shift+H`, one-click color swatches (`Yellow`, `Green`, `Blue`, `Pink`, `Orange`) in the floating toolbar, or `/highlight` slash commands.
- **Interactive PDF Reader & Annotator**:
  - Embed PDFs via `/pdf` or drag-and-drop directly onto any page.
  - Multi-page navigation, zoom controls, native PDF view toggle, and download/replace actions.
  - Highlight selected text or single-click words in **Pen** mode with high-contrast overlays, and pin **Sticky Notes** directly onto PDF pages.
- **Sticky Notes**: Pinned post-it cards with 6 high-contrast color themes, tilt control, pushpin toggle, and per-note comment threads.
- **Threaded Comments**: Slide-out Comments Drawer backed by SQLite (`comments` table) with Open/Resolved tabs, nested replies, and block-scoped filtering.
- **Instant Full-Text Search (`Ctrl+K`)**: SQLite FTS5 indexing across page titles, block text, sticky notes, and PDF annotations.
- **Zoom & Font Controls**: Topbar zoom (`70%`–`180%`, `Ctrl++` / `Ctrl+-` / `Ctrl+0` / `Ctrl+Wheel`), font family (`Default`, `Serif`, `Mono`), font size (`12px`–`24px`), compact text, and full-width mode.
- **Backup & Export**: Export pages to Markdown or HTML, import Markdown files, and export/open portable `.notebook` SQLite database backups.

---

## Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Ctrl + K` / `Ctrl + P` | Open Instant Search & Command Palette |
| `Ctrl + N` | Create new page |
| `Ctrl + \` | Toggle sidebar |
| `Ctrl + Shift + H` | Highlight selection or word at cursor |
| `Ctrl + Shift + L` | Toggle Light / Dark theme |
| `Ctrl + +` / `Ctrl + -` / `Ctrl + 0` | Zoom in / Zoom out / Reset zoom (`Ctrl + Wheel` also works) |
| `Alt + Left` / `Alt + Right` | Navigate back / forward |

---

## Tech Stack

- **Desktop**: Electron, `electron-vite`, `electron-builder`
- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Zustand, `@blocknote/react`, `@radix-ui/*`, `@dnd-kit/*`, `cmdk`, `lucide-react`, `react-pdf`
- **Database & Storage**: `better-sqlite3`, Drizzle ORM, SQLite FTS5, custom `media://` local asset protocol

---

## Development

```bash
npm install
npm run dev
```

### Typecheck & Build

```bash
npm run typecheck
npm run build
```

### Packaging for Windows

- **Standalone portable `.exe`** (`dist/Notebook.exe`):
  ```bash
  npm run dist:win
  ```
- **Web Installer** (`dist/nsis-web/Notebook-Web-Setup.exe` + `notebook-0.1.0-x64.nsis.7z`):
  ```bash
  npm run dist:web
  ```
