import { randomUUID } from 'node:crypto'
import type Database from 'better-sqlite3'
import { extractBlockMetadata } from './blockUtils'

export function seedDefaultWorkspaceIfEmpty(sqlite: Database.Database): void {
  const existing = sqlite.prepare('SELECT id FROM workspaces LIMIT 1').get() as { id: string } | undefined
  if (existing) return

  const now = Date.now()
  const workspaceId = randomUUID()
  const gettingStartedId = randomUUID()
  const shortcutsPageId = randomUUID()
  const scratchpadId = randomUUID()

  const shortcutsBlocks = [
    {
      id: randomUUID(),
      type: 'callout',
      props: { icon: '⚡', color: 'blue' },
      content: [
        {
          type: 'text',
          text: 'Master keyboard shortcuts and Markdown triggers to write at the speed of thought.',
          styles: {}
        }
      ],
      children: []
    },
    {
      id: randomUUID(),
      type: 'heading',
      props: { level: 2 },
      content: [{ type: 'text', text: 'Essential Shortcuts', styles: {} }],
      children: []
    },
    {
      id: randomUUID(),
      type: 'table',
      props: { textColor: 'default' },
      content: {
        type: 'tableContent',
        columnWidths: [220, 320],
        headerRows: 1,
        rows: [
          {
            cells: [
              [{ type: 'text', text: 'Shortcut', styles: { bold: true } }],
              [{ type: 'text', text: 'Action', styles: { bold: true } }]
            ]
          },
          {
            cells: [
              [{ type: 'text', text: 'Ctrl + K', styles: { code: true } }],
              [{ type: 'text', text: 'Open Instant Search & Command Palette', styles: {} }]
            ]
          },
          {
            cells: [
              [{ type: 'text', text: 'Ctrl + N', styles: { code: true } }],
              [{ type: 'text', text: 'Create a new page', styles: {} }]
            ]
          },
          {
            cells: [
              [{ type: 'text', text: 'Ctrl + \\', styles: { code: true } }],
              [{ type: 'text', text: 'Collapse or expand the sidebar', styles: {} }]
            ]
          },
          {
            cells: [
              [{ type: 'text', text: 'Ctrl + Shift + L', styles: { code: true } }],
              [{ type: 'text', text: 'Toggle Light / Dark mode', styles: {} }]
            ]
          },
          {
            cells: [
              [{ type: 'text', text: '/  or  @', styles: { code: true } }],
              [{ type: 'text', text: 'Insert blocks (/page, /callout) or mention pages', styles: {} }]
            ]
          }
        ]
      },
      children: []
    },
    {
      id: randomUUID(),
      type: 'heading',
      props: { level: 2 },
      content: [{ type: 'text', text: 'Markdown Live Shortcuts', styles: {} }],
      children: []
    },
    {
      id: randomUUID(),
      type: 'bulletListItem',
      content: [
        { type: 'text', text: 'Type ', styles: {} },
        { type: 'text', text: '# ', styles: { code: true } },
        { type: 'text', text: 'or ', styles: {} },
        { type: 'text', text: '## ', styles: { code: true } },
        { type: 'text', text: 'for Headings 1–3', styles: {} }
      ],
      children: []
    },
    {
      id: randomUUID(),
      type: 'bulletListItem',
      content: [
        { type: 'text', text: 'Type ', styles: {} },
        { type: 'text', text: '[] ', styles: { code: true } },
        { type: 'text', text: 'for an interactive To-do checklist', styles: {} }
      ],
      children: []
    },
    {
      id: randomUUID(),
      type: 'bulletListItem',
      content: [
        { type: 'text', text: 'Type ', styles: {} },
        { type: 'text', text: '> ', styles: { code: true } },
        { type: 'text', text: 'for a Quote or ', styles: {} },
        { type: 'text', text: '---', styles: { code: true } },
        { type: 'text', text: ' for a Divider', styles: {} }
      ],
      children: []
    },
    {
      id: randomUUID(),
      type: 'bulletListItem',
      content: [
        { type: 'text', text: 'Type ', styles: {} },
        { type: 'text', text: '``` ', styles: { code: true } },
        { type: 'text', text: 'for a syntax-highlighted Code Block', styles: {} }
      ],
      children: []
    }
  ]

  const gettingStartedBlocks = [
    {
      id: randomUUID(),
      type: 'callout',
      props: { icon: '💡', color: 'gray' },
      content: [
        {
          type: 'text',
          text: 'Welcome to Notebook — a fast, local-first desktop workspace stored directly on your device in SQLite with instant FTS5 full-text search.',
          styles: {}
        }
      ],
      children: []
    },
    {
      id: randomUUID(),
      type: 'heading',
      props: { level: 2 },
      content: [{ type: 'text', text: 'Here are the basics', styles: {} }],
      children: []
    },
    {
      id: randomUUID(),
      type: 'checkListItem',
      props: { checked: true },
      content: [{ type: 'text', text: 'Click anywhere and just start typing', styles: {} }],
      children: []
    },
    {
      id: randomUUID(),
      type: 'checkListItem',
      props: { checked: false },
      content: [
        { type: 'text', text: 'Type ', styles: {} },
        { type: 'text', text: '/', styles: { code: true } },
        { type: 'text', text: ' to insert headings, callouts, checklists, tables, code blocks, or ', styles: {} },
        { type: 'text', text: '/page', styles: { code: true } },
        { type: 'text', text: ' sub-pages', styles: {} }
      ],
      children: []
    },
    {
      id: randomUUID(),
      type: 'checkListItem',
      props: { checked: false },
      content: [
        { type: 'text', text: 'Highlight any text to style it, change colors, or turn it into another block type', styles: {} }
      ],
      children: []
    },
    {
      id: randomUUID(),
      type: 'checkListItem',
      props: { checked: false },
      content: [
        { type: 'text', text: 'Use ', styles: {} },
        { type: 'text', text: '@', styles: { code: true } },
        { type: 'text', text: ' or ', styles: {} },
        { type: 'text', text: '[[', styles: { code: true } },
        { type: 'text', text: ' to link pages inline like ', styles: {} },
        {
          type: 'pageMention',
          props: {
            pageId: shortcutsPageId,
            label: 'Quick Tips & Shortcuts',
            icon: '⚡'
          }
        },
        { type: 'text', text: ' with automatic Backlinks', styles: {} }
      ],
      children: []
    },
    {
      id: randomUUID(),
      type: 'divider',
      children: []
    },
    {
      id: randomUUID(),
      type: 'heading',
      props: { level: 2 },
      content: [{ type: 'text', text: 'Sub-pages & Nested Organization', styles: {} }],
      children: []
    },
    {
      id: randomUUID(),
      type: 'subpage',
      props: {
        pageId: shortcutsPageId,
        title: 'Quick Tips & Shortcuts',
        icon: '⚡'
      },
      children: []
    },
    {
      id: randomUUID(),
      type: 'toggleListItem',
      content: [{ type: 'text', text: 'Click the arrow to expand a toggle block', styles: { bold: true } }],
      children: [
        {
          id: randomUUID(),
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: 'You can nest blocks, drag them with the ⋮⋮ handle on the left gutter, and reorder pages in the sidebar tree.',
              styles: {}
            }
          ],
          children: []
        }
      ]
    },
    {
      id: randomUUID(),
      type: 'codeBlock',
      props: { language: 'typescript' },
      content: [
        {
          type: 'text',
          text: '// Local-first & offline by design\nconst workspace = await window.notebookAPI.getWorkspace()\nconsole.log(`Loaded ${workspace.pages.length} pages from SQLite`)'
        }
      ],
      children: []
    },
    {
      id: randomUUID(),
      type: 'quote',
      content: [
        {
          type: 'text',
          text: '“Simplicity is about subtracting the obvious and adding the meaningful.” — John Maeda',
          styles: {}
        }
      ],
      children: []
    }
  ]

  const scratchpadBlocks = [
    {
      id: randomUUID(),
      type: 'paragraph',
      content: [
        {
          type: 'text',
          text: 'Capture quick thoughts, meeting notes, or drag and drop images right into this page.',
          styles: {}
        }
      ],
      children: []
    },
    {
      id: randomUUID(),
      type: 'checkListItem',
      props: { checked: false },
      content: [{ type: 'text', text: 'Outline today’s priorities', styles: {} }],
      children: []
    }
  ]

  const insertWorkspace = sqlite.prepare(
    'INSERT INTO workspaces (id, name, icon, created_at) VALUES (?, ?, ?, ?)'
  )
  const insertPage = sqlite.prepare(`
    INSERT INTO pages (
      id, workspace_id, parent_id, title, icon, cover_image, cover_position,
      position, blocks_json, plain_text, is_favorite, is_trashed, trashed_at,
      is_full_width, small_text, font_style, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)
  const insertLink = sqlite.prepare(
    'INSERT OR IGNORE INTO page_links (source_page_id, target_page_id) VALUES (?, ?)'
  )

  const pagesToSeed = [
    {
      id: gettingStartedId,
      parentId: null,
      title: 'Getting Started',
      icon: '👋',
      coverImage: 'gradient:sunrise',
      position: 1000,
      blocks: gettingStartedBlocks,
      isFavorite: 1
    },
    {
      id: shortcutsPageId,
      parentId: gettingStartedId,
      title: 'Quick Tips & Shortcuts',
      icon: '⚡',
      coverImage: 'gradient:ocean',
      position: 1000,
      blocks: shortcutsBlocks,
      isFavorite: 0
    },
    {
      id: scratchpadId,
      parentId: null,
      title: 'Daily Scratchpad',
      icon: '📝',
      coverImage: null,
      position: 2000,
      blocks: scratchpadBlocks,
      isFavorite: 0
    }
  ]

  const tx = sqlite.transaction(() => {
    insertWorkspace.run(workspaceId, 'My Workspace', '📓', now)

    for (const p of pagesToSeed) {
      const blocksJson = JSON.stringify(p.blocks)
      const { plainText } = extractBlockMetadata(blocksJson)
      insertPage.run(
        p.id,
        workspaceId,
        p.parentId,
        p.title,
        p.icon,
        p.coverImage,
        50,
        p.position,
        blocksJson,
        plainText,
        p.isFavorite,
        0,
        null,
        0,
        0,
        'sans',
        now,
        now
      )
    }

    for (const p of pagesToSeed) {
      const blocksJson = JSON.stringify(p.blocks)
      const { linkedPageIds } = extractBlockMetadata(blocksJson)
      for (const targetId of linkedPageIds) {
        if (targetId !== p.id) {
          insertLink.run(p.id, targetId)
        }
      }
    }
  })

  tx()
}

