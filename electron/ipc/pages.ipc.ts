import { randomUUID } from 'node:crypto'
import { ipcMain } from 'electron'
import type Database from 'better-sqlite3'
import { getDatabase } from '../db'
import { extractBlockMetadata } from '../db/blockUtils'
import type {
  BacklinkItem,
  CommentItem,
  CreateCommentInput,
  CreatePageInput,
  FontStyle,
  GetPageResponse,
  GetWorkspaceResponse,
  MovePageInput,
  PageDetail,
  PageSummary,
  SearchResult,
  TrashedPageItem,
  UpdateCommentInput,
  UpdatePageInput,
  Workspace
} from '../../src/shared/types'

interface RawCommentRow {
  id: string
  page_id: string
  block_id: string | null
  parent_id: string | null
  author_name: string
  author_avatar: string | null
  content: string
  is_resolved: number
  created_at: number
  updated_at: number
}

function mapComment(row: RawCommentRow): CommentItem {
  return {
    id: row.id,
    pageId: row.page_id,
    blockId: row.block_id,
    parentId: row.parent_id,
    authorName: row.author_name,
    authorAvatar: row.author_avatar,
    content: row.content,
    isResolved: row.is_resolved === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  }
}

interface RawPageRow {
  id: string
  workspace_id: string
  parent_id: string | null
  title: string
  icon: string | null
  cover_image: string | null
  cover_position: number
  position: number
  blocks_json: string
  plain_text: string
  is_favorite: number
  is_trashed: number
  trashed_at: number | null
  is_full_width: number
  small_text: number
  font_style: string
  created_at: number
  updated_at: number
}

const SUMMARY_COLUMNS = `
  id, workspace_id, parent_id, title, icon, cover_image, cover_position,
  position, plain_text, is_favorite, is_trashed, trashed_at,
  is_full_width, small_text, font_style, created_at, updated_at
`

function toFontStyle(value: string | undefined): FontStyle {
  if (value === 'serif' || value === 'mono') return value
  return 'sans'
}

function mapSummary(row: Omit<RawPageRow, 'blocks_json'>): PageSummary {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    parentId: row.parent_id,
    title: row.title,
    icon: row.icon,
    coverImage: row.cover_image,
    coverPosition: row.cover_position ?? 50,
    position: row.position,
    plainText: row.plain_text,
    isFavorite: row.is_favorite === 1,
    isTrashed: row.is_trashed === 1,
    trashedAt: row.trashed_at,
    isFullWidth: row.is_full_width === 1,
    smallText: row.small_text === 1,
    fontStyle: toFontStyle(row.font_style),
    createdAt: row.created_at,
    updatedAt: row.updated_at
  }
}

function mapDetail(row: RawPageRow): PageDetail {
  return {
    ...mapSummary(row),
    blocksJson: row.blocks_json
  }
}

export function getWorkspaceSnapshot(): GetWorkspaceResponse {
  const { sqlite, dbPath } = getDatabase()
  const wsRow = sqlite
    .prepare('SELECT id, name, icon, created_at FROM workspaces LIMIT 1')
    .get() as { id: string; name: string; icon: string; created_at: number } | undefined

  if (!wsRow) {
    throw new Error('No workspace found in database')
  }

  const pageRows = sqlite
    .prepare(
      `SELECT ${SUMMARY_COLUMNS}
       FROM pages
       WHERE workspace_id = ? AND is_trashed = 0
       ORDER BY position ASC, created_at ASC`
    )
    .all(wsRow.id) as Array<Omit<RawPageRow, 'blocks_json'>>

  const trashedRow = sqlite
    .prepare('SELECT COUNT(*) AS count FROM pages WHERE workspace_id = ? AND is_trashed = 1')
    .get(wsRow.id) as { count: number }

  return {
    workspace: {
      id: wsRow.id,
      name: wsRow.name,
      icon: wsRow.icon,
      createdAt: wsRow.created_at
    },
    pages: pageRows.map(mapSummary),
    trashedCount: trashedRow.count,
    dbPath
  }
}

function getAllActiveSummaries(sqlite: Database.Database, workspaceId: string): PageSummary[] {
  const rows = sqlite
    .prepare(
      `SELECT ${SUMMARY_COLUMNS}
       FROM pages
       WHERE workspace_id = ? AND is_trashed = 0
       ORDER BY position ASC, created_at ASC`
    )
    .all(workspaceId) as Array<Omit<RawPageRow, 'blocks_json'>>
  return rows.map(mapSummary)
}

function syncPageLinks(
  sqlite: Database.Database,
  sourcePageId: string,
  linkedPageIds: string[]
): void {
  sqlite.prepare('DELETE FROM page_links WHERE source_page_id = ?').run(sourcePageId)
  if (linkedPageIds.length === 0) return

  const existsStmt = sqlite.prepare('SELECT 1 FROM pages WHERE id = ? LIMIT 1')
  const insertStmt = sqlite.prepare(
    'INSERT OR IGNORE INTO page_links (source_page_id, target_page_id) VALUES (?, ?)'
  )

  for (const targetId of linkedPageIds) {
    if (targetId === sourcePageId) continue
    if (existsStmt.get(targetId)) {
      insertStmt.run(sourcePageId, targetId)
    }
  }
}

function rebalanceSiblingsIfNeeded(
  sqlite: Database.Database,
  workspaceId: string,
  parentId: string | null
): void {
  const siblings = (
    parentId === null
      ? sqlite
          .prepare(
            `SELECT id, position FROM pages
             WHERE workspace_id = ? AND is_trashed = 0 AND parent_id IS NULL
             ORDER BY position ASC, created_at ASC`
          )
          .all(workspaceId)
      : sqlite
          .prepare(
            `SELECT id, position FROM pages
             WHERE workspace_id = ? AND is_trashed = 0 AND parent_id = ?
             ORDER BY position ASC, created_at ASC`
          )
          .all(workspaceId, parentId)
  ) as Array<{ id: string; position: number }>

  let needsRebalance = false
  for (let i = 1; i < siblings.length; i++) {
    if (siblings[i].position - siblings[i - 1].position < 1e-4) {
      needsRebalance = true
      break
    }
  }

  if (!needsRebalance) return

  const updatePos = sqlite.prepare('UPDATE pages SET position = ? WHERE id = ?')
  siblings.forEach((row, idx) => {
    updatePos.run((idx + 1) * 1000, row.id)
  })
}

function sanitizeFtsQuery(raw: string): string {
  const tokens = raw
    .trim()
    .split(/\s+/)
    .map((t) => t.replace(/["*^():]/g, '').trim())
    .filter((t) => t.length > 0 && !['AND', 'OR', 'NOT', 'NEAR'].includes(t.toUpperCase()))

  if (tokens.length === 0) return ''
  return tokens.map((t) => `"${t}"*`).join(' ')
}

function buildBreadcrumb(
  pageId: string,
  byId: Map<string, { id: string; parent_id: string | null; title: string }>
): string {
  const chain: string[] = []
  let current = byId.get(pageId)
  const visited = new Set<string>()

  while (current && current.parent_id && !visited.has(current.parent_id)) {
    visited.add(current.parent_id)
    const parent = byId.get(current.parent_id)
    if (!parent) break
    chain.unshift(parent.title.trim() || 'Untitled')
    current = parent
  }
  return chain.join(' / ')
}

export function registerPageIpcHandlers(): void {
  ipcMain.handle('pages:getWorkspace', (): GetWorkspaceResponse => {
    return getWorkspaceSnapshot()
  })

  ipcMain.handle(
    'pages:updateWorkspace',
    (_event, input: { name?: string; icon?: string }): Workspace => {
      const { sqlite } = getDatabase()
      const ws = sqlite
        .prepare('SELECT id, name, icon, created_at FROM workspaces LIMIT 1')
        .get() as { id: string; name: string; icon: string; created_at: number } | undefined

      if (!ws) throw new Error('Workspace not found')
      const nextName = input.name !== undefined ? input.name.trim() || 'My Workspace' : ws.name
      const nextIcon = input.icon !== undefined ? input.icon : ws.icon
      sqlite.prepare('UPDATE workspaces SET name = ?, icon = ? WHERE id = ?').run(nextName, nextIcon, ws.id)

      return {
        id: ws.id,
        name: nextName,
        icon: nextIcon,
        createdAt: ws.created_at
      }
    }
  )

  ipcMain.handle('pages:getById', (_event, id: string): GetPageResponse | null => {
    const { sqlite } = getDatabase()
    const row = sqlite
      .prepare('SELECT * FROM pages WHERE id = ? AND is_trashed = 0')
      .get(id) as RawPageRow | undefined

    if (!row) return null

    const backlinkRows = sqlite
      .prepare(
        `SELECT p.id, p.title, p.icon
         FROM page_links l
         JOIN pages p ON p.id = l.source_page_id
         WHERE l.target_page_id = ? AND p.is_trashed = 0
         ORDER BY p.updated_at DESC`
      )
      .all(id) as BacklinkItem[]

    return {
      page: mapDetail(row),
      backlinks: backlinkRows
    }
  })

  ipcMain.handle('pages:create', (_event, input: CreatePageInput = {}): PageDetail => {
    const { sqlite } = getDatabase()
    const ws = sqlite.prepare('SELECT id FROM workspaces LIMIT 1').get() as { id: string } | undefined
    if (!ws) throw new Error('Workspace not found')

    const parentId = input.parentId ?? null
    if (parentId !== null) {
      const parentExists = sqlite
        .prepare('SELECT id FROM pages WHERE id = ? AND is_trashed = 0')
        .get(parentId)
      if (!parentExists) {
        throw new Error('Parent page does not exist')
      }
    }

    let position = input.position
    if (position === undefined) {
      const maxRow = (
        parentId === null
          ? sqlite
              .prepare(
                'SELECT COALESCE(MAX(position), 0) AS maxPos FROM pages WHERE workspace_id = ? AND is_trashed = 0 AND parent_id IS NULL'
              )
              .get(ws.id)
          : sqlite
              .prepare(
                'SELECT COALESCE(MAX(position), 0) AS maxPos FROM pages WHERE workspace_id = ? AND is_trashed = 0 AND parent_id = ?'
              )
              .get(ws.id, parentId)
      ) as { maxPos: number }
      position = maxRow.maxPos + 1000
    }

    const id = randomUUID()
    const now = Date.now()
    const blocksJson =
      input.blocksJson ??
      JSON.stringify([
        {
          id: randomUUID(),
          type: 'paragraph',
          content: [],
          children: []
        }
      ])
    const { plainText, linkedPageIds } = extractBlockMetadata(blocksJson)

    const tx = sqlite.transaction(() => {
      sqlite
        .prepare(
          `INSERT INTO pages (
            id, workspace_id, parent_id, title, icon, cover_image, cover_position,
            position, blocks_json, plain_text, is_favorite, is_trashed, trashed_at,
            is_full_width, small_text, font_style, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, NULL, 0, 0, 'sans', ?, ?)`
        )
        .run(
          id,
          ws.id,
          parentId,
          input.title ?? '',
          input.icon ?? null,
          input.coverImage ?? null,
          50,
          position,
          blocksJson,
          plainText,
          input.isFavorite ? 1 : 0,
          now,
          now
        )
      syncPageLinks(sqlite, id, linkedPageIds)
    })
    tx()

    const created = sqlite.prepare('SELECT * FROM pages WHERE id = ?').get(id) as RawPageRow
    return mapDetail(created)
  })

  ipcMain.handle('pages:update', (_event, input: UpdatePageInput): PageDetail => {
    const { sqlite } = getDatabase()
    const existing = sqlite.prepare('SELECT * FROM pages WHERE id = ?').get(input.id) as
      | RawPageRow
      | undefined

    if (!existing) {
      throw new Error(`Page ${input.id} not found`)
    }

    const now = Date.now()
    const nextTitle = input.title !== undefined ? input.title : existing.title
    const nextIcon = input.icon !== undefined ? input.icon : existing.icon
    const nextCoverImage = input.coverImage !== undefined ? input.coverImage : existing.cover_image
    const nextCoverPosition =
      input.coverPosition !== undefined ? input.coverPosition : existing.cover_position
    const nextBlocksJson = input.blocksJson !== undefined ? input.blocksJson : existing.blocks_json
    const nextIsFavorite =
      input.isFavorite !== undefined ? (input.isFavorite ? 1 : 0) : existing.is_favorite
    const nextIsFullWidth =
      input.isFullWidth !== undefined ? (input.isFullWidth ? 1 : 0) : existing.is_full_width
    const nextSmallText =
      input.smallText !== undefined ? (input.smallText ? 1 : 0) : existing.small_text
    const nextFontStyle =
      input.fontStyle !== undefined ? toFontStyle(input.fontStyle) : existing.font_style

    let nextPlainText = existing.plain_text
    let linkedPageIds: string[] | null = null

    if (input.blocksJson !== undefined) {
      const meta = extractBlockMetadata(nextBlocksJson)
      nextPlainText = meta.plainText
      linkedPageIds = meta.linkedPageIds
    }

    const tx = sqlite.transaction(() => {
      sqlite
        .prepare(
          `UPDATE pages SET
            title = ?,
            icon = ?,
            cover_image = ?,
            cover_position = ?,
            blocks_json = ?,
            plain_text = ?,
            is_favorite = ?,
            is_full_width = ?,
            small_text = ?,
            font_style = ?,
            updated_at = ?
          WHERE id = ?`
        )
        .run(
          nextTitle,
          nextIcon,
          nextCoverImage,
          nextCoverPosition,
          nextBlocksJson,
          nextPlainText,
          nextIsFavorite,
          nextIsFullWidth,
          nextSmallText,
          nextFontStyle,
          now,
          input.id
        )

      if (linkedPageIds !== null) {
        syncPageLinks(sqlite, input.id, linkedPageIds)
      }
    })
    tx()

    const updated = sqlite.prepare('SELECT * FROM pages WHERE id = ?').get(input.id) as RawPageRow
    return mapDetail(updated)
  })

  ipcMain.handle('pages:move', (_event, input: MovePageInput): PageSummary[] => {
    const { sqlite } = getDatabase()
    const page = sqlite
      .prepare('SELECT id, workspace_id FROM pages WHERE id = ? AND is_trashed = 0')
      .get(input.id) as { id: string; workspace_id: string } | undefined

    if (!page) throw new Error('Page not found')
    if (input.parentId === input.id) {
      throw new Error('Cannot move a page inside itself')
    }

    // Prevent cycles when moving into a descendant
    if (input.parentId !== null) {
      let cursor: string | null = input.parentId
      const visited = new Set<string>()
      while (cursor) {
        if (cursor === input.id) {
          throw new Error('Cannot move a page into its own descendant')
        }
        if (visited.has(cursor)) break
        visited.add(cursor)
        const parentRow = sqlite
          .prepare('SELECT parent_id FROM pages WHERE id = ? AND is_trashed = 0')
          .get(cursor) as { parent_id: string | null } | undefined
        if (!parentRow) {
          throw new Error('Target parent page not found')
        }
        cursor = parentRow.parent_id
      }
    }

    const now = Date.now()
    const tx = sqlite.transaction(() => {
      sqlite
        .prepare('UPDATE pages SET parent_id = ?, position = ?, updated_at = ? WHERE id = ?')
        .run(input.parentId, input.position, now, input.id)
      rebalanceSiblingsIfNeeded(sqlite, page.workspace_id, input.parentId)
    })
    tx()

    return getAllActiveSummaries(sqlite, page.workspace_id)
  })

  ipcMain.handle('pages:duplicate', (_event, id: string): PageDetail => {
    const { sqlite } = getDatabase()
    const source = sqlite
      .prepare('SELECT * FROM pages WHERE id = ? AND is_trashed = 0')
      .get(id) as RawPageRow | undefined

    if (!source) throw new Error('Source page not found')

    const nextSibling = (
      source.parent_id === null
        ? sqlite
            .prepare(
              `SELECT position FROM pages
               WHERE workspace_id = ? AND is_trashed = 0 AND parent_id IS NULL AND position > ?
               ORDER BY position ASC LIMIT 1`
            )
            .get(source.workspace_id, source.position)
        : sqlite
            .prepare(
              `SELECT position FROM pages
               WHERE workspace_id = ? AND is_trashed = 0 AND parent_id = ? AND position > ?
               ORDER BY position ASC LIMIT 1`
            )
            .get(source.workspace_id, source.parent_id, source.position)
    ) as { position: number } | undefined

    const position = nextSibling
      ? (source.position + nextSibling.position) / 2
      : source.position + 1000

    const newId = randomUUID()
    const now = Date.now()
    const newTitle = source.title.trim() ? `${source.title} (Copy)` : 'Untitled (Copy)'
    const { plainText, linkedPageIds } = extractBlockMetadata(source.blocks_json)

    const tx = sqlite.transaction(() => {
      sqlite
        .prepare(
          `INSERT INTO pages (
            id, workspace_id, parent_id, title, icon, cover_image, cover_position,
            position, blocks_json, plain_text, is_favorite, is_trashed, trashed_at,
            is_full_width, small_text, font_style, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, NULL, ?, ?, ?, ?, ?)`
        )
        .run(
          newId,
          source.workspace_id,
          source.parent_id,
          newTitle,
          source.icon,
          source.cover_image,
          source.cover_position,
          position,
          source.blocks_json,
          plainText,
          source.is_full_width,
          source.small_text,
          source.font_style,
          now,
          now
        )
      syncPageLinks(sqlite, newId, linkedPageIds)
      rebalanceSiblingsIfNeeded(sqlite, source.workspace_id, source.parent_id)
    })
    tx()

    const duplicated = sqlite.prepare('SELECT * FROM pages WHERE id = ?').get(newId) as RawPageRow
    return mapDetail(duplicated)
  })

  ipcMain.handle(
    'pages:trash',
    (_event, id: string): { trashedIds: string[]; trashedCount: number } => {
      const { sqlite } = getDatabase()
      const target = sqlite.prepare('SELECT id, workspace_id FROM pages WHERE id = ?').get(id) as
        | { id: string; workspace_id: string }
        | undefined

      if (!target) throw new Error('Page not found')

      const descendantRows = sqlite
        .prepare(
          `WITH RECURSIVE tree(id) AS (
            SELECT id FROM pages WHERE id = ?
            UNION ALL
            SELECT p.id FROM pages p JOIN tree t ON p.parent_id = t.id WHERE p.is_trashed = 0
          )
          SELECT id FROM tree`
        )
        .all(id) as Array<{ id: string }>

      const trashedIds = descendantRows.map((r) => r.id)
      const now = Date.now()

      const tx = sqlite.transaction(() => {
        const stmt = sqlite.prepare(
          'UPDATE pages SET is_trashed = 1, trashed_at = ?, is_favorite = 0 WHERE id = ?'
        )
        for (const tid of trashedIds) {
          stmt.run(now, tid)
        }
      })
      tx()

      const countRow = sqlite
        .prepare('SELECT COUNT(*) AS count FROM pages WHERE workspace_id = ? AND is_trashed = 1')
        .get(target.workspace_id) as { count: number }

      return { trashedIds, trashedCount: countRow.count }
    }
  )

  ipcMain.handle(
    'pages:restore',
    (_event, id: string): { pages: PageSummary[]; trashedCount: number } => {
      const { sqlite } = getDatabase()
      const target = sqlite
        .prepare('SELECT id, workspace_id, parent_id, trashed_at FROM pages WHERE id = ?')
        .get(id) as
        | { id: string; workspace_id: string; parent_id: string | null; trashed_at: number | null }
        | undefined

      if (!target) throw new Error('Page not found')

      let nextParentId = target.parent_id
      if (nextParentId !== null) {
        const activeParent = sqlite
          .prepare('SELECT id FROM pages WHERE id = ? AND is_trashed = 0')
          .get(nextParentId)
        if (!activeParent) {
          nextParentId = null
        }
      }

      const descendants = sqlite
        .prepare(
          `WITH RECURSIVE tree(id) AS (
            SELECT id FROM pages WHERE id = ?
            UNION ALL
            SELECT p.id FROM pages p JOIN tree t ON p.parent_id = t.id
            WHERE p.is_trashed = 1 AND (? IS NULL OR p.trashed_at = ?)
          )
          SELECT id FROM tree`
        )
        .all(id, target.trashed_at, target.trashed_at) as Array<{ id: string }>

      const now = Date.now()
      const tx = sqlite.transaction(() => {
        sqlite
          .prepare('UPDATE pages SET parent_id = ?, updated_at = ? WHERE id = ?')
          .run(nextParentId, now, id)

        const stmt = sqlite.prepare(
          'UPDATE pages SET is_trashed = 0, trashed_at = NULL WHERE id = ?'
        )
        for (const row of descendants) {
          stmt.run(row.id)
        }
      })
      tx()

      const countRow = sqlite
        .prepare('SELECT COUNT(*) AS count FROM pages WHERE workspace_id = ? AND is_trashed = 1')
        .get(target.workspace_id) as { count: number }

      return {
        pages: getAllActiveSummaries(sqlite, target.workspace_id),
        trashedCount: countRow.count
      }
    }
  )

  ipcMain.handle(
    'pages:deleteForever',
    (_event, id: string): { deletedIds: string[]; trashedCount: number } => {
      const { sqlite } = getDatabase()
      const target = sqlite.prepare('SELECT id, workspace_id FROM pages WHERE id = ?').get(id) as
        | { id: string; workspace_id: string }
        | undefined

      if (!target) return { deletedIds: [], trashedCount: 0 }

      const descendantRows = sqlite
        .prepare(
          `WITH RECURSIVE tree(id) AS (
            SELECT id FROM pages WHERE id = ?
            UNION ALL
            SELECT p.id FROM pages p JOIN tree t ON p.parent_id = t.id
          )
          SELECT id FROM tree`
        )
        .all(id) as Array<{ id: string }>

      const deletedIds = descendantRows.map((r) => r.id)

      const tx = sqlite.transaction(() => {
        const delStmt = sqlite.prepare('DELETE FROM pages WHERE id = ?')
        for (let i = deletedIds.length - 1; i >= 0; i--) {
          delStmt.run(deletedIds[i])
        }
      })
      tx()

      const countRow = sqlite
        .prepare('SELECT COUNT(*) AS count FROM pages WHERE workspace_id = ? AND is_trashed = 1')
        .get(target.workspace_id) as { count: number }

      return { deletedIds, trashedCount: countRow.count }
    }
  )

  ipcMain.handle('pages:listTrashed', (): TrashedPageItem[] => {
    const { sqlite } = getDatabase()
    const rows = sqlite
      .prepare(
        `SELECT id, parent_id, title, icon, trashed_at, updated_at
         FROM pages
         WHERE is_trashed = 1
         ORDER BY trashed_at DESC, updated_at DESC`
      )
      .all() as Array<{
      id: string
      parent_id: string | null
      title: string
      icon: string | null
      trashed_at: number | null
      updated_at: number
    }>

    return rows.map((r) => ({
      id: r.id,
      parentId: r.parent_id,
      title: r.title,
      icon: r.icon,
      trashedAt: r.trashed_at ?? r.updated_at,
      updatedAt: r.updated_at
    }))
  })

  ipcMain.handle('pages:search', (_event, rawQuery: string): SearchResult[] => {
    const { sqlite } = getDatabase()
    const allMeta = sqlite
      .prepare('SELECT id, parent_id, title FROM pages WHERE is_trashed = 0')
      .all() as Array<{ id: string; parent_id: string | null; title: string }>

    const byId = new Map(allMeta.map((p) => [p.id, p]))
    const trimmed = rawQuery.trim()

    if (!trimmed) {
      const recent = sqlite
        .prepare(
          `SELECT id, title, icon, plain_text, updated_at
           FROM pages
           WHERE is_trashed = 0
           ORDER BY updated_at DESC
           LIMIT 15`
        )
        .all() as Array<{
        id: string
        title: string
        icon: string | null
        plain_text: string
        updated_at: number
      }>

      return recent.map((r) => ({
        pageId: r.id,
        title: r.title || 'Untitled',
        icon: r.icon,
        snippet: r.plain_text.slice(0, 110).replace(/\s+/g, ' ').trim(),
        breadcrumb: buildBreadcrumb(r.id, byId),
        updatedAt: r.updated_at
      }))
    }

    const ftsQuery = sanitizeFtsQuery(trimmed)
    let results: Array<{
      id: string
      title: string
      icon: string | null
      snippet: string
      updated_at: number
    }> = []

    if (ftsQuery) {
      try {
        results = sqlite
          .prepare(
            `SELECT
              p.id,
              p.title,
              p.icon,
              COALESCE(
                NULLIF(snippet(pages_fts, 2, '[[MARK]]', '[[/MARK]]', '…', 20), ''),
                SUBSTR(p.plain_text, 1, 110)
              ) AS snippet,
              p.updated_at
            FROM pages_fts
            JOIN pages p ON p.id = pages_fts.page_id
            WHERE pages_fts MATCH ? AND p.is_trashed = 0
            ORDER BY bm25(pages_fts, 10.0, 1.0), p.updated_at DESC
            LIMIT 25`
          )
          .all(ftsQuery) as typeof results
      } catch {
        results = []
      }
    }

    if (results.length === 0) {
      const likePattern = `%${trimmed}%`
      results = sqlite
        .prepare(
          `SELECT id, title, icon, SUBSTR(plain_text, 1, 110) AS snippet, updated_at
           FROM pages
           WHERE is_trashed = 0 AND (title LIKE ? OR plain_text LIKE ?)
           ORDER BY updated_at DESC
           LIMIT 25`
        )
        .all(likePattern, likePattern) as typeof results
    }

    return results.map((r) => ({
      pageId: r.id,
      title: r.title || 'Untitled',
      icon: r.icon,
      snippet: r.snippet.replace(/\s+/g, ' ').trim(),
      breadcrumb: buildBreadcrumb(r.id, byId),
      updatedAt: r.updated_at
    }))
  })

  // Comments handlers
  ipcMain.handle('comments:listForPage', (_event, pageId: string): CommentItem[] => {
    const { sqlite } = getDatabase()
    const rows = sqlite
      .prepare(
        `SELECT id, page_id, block_id, parent_id, author_name, author_avatar, content, is_resolved, created_at, updated_at
         FROM comments
         WHERE page_id = ?
         ORDER BY created_at ASC`
      )
      .all(pageId) as RawCommentRow[]
    return rows.map(mapComment)
  })

  ipcMain.handle('comments:create', (_event, input: CreateCommentInput): CommentItem => {
    const { sqlite } = getDatabase()
    const id = input.id || randomUUID()
    const now = Date.now()
    const authorName = input.authorName || 'You'
    const authorAvatar = input.authorAvatar ?? null
    const blockId = input.blockId ?? null
    const parentId = input.parentId ?? null
    const content = (input.content || '').trim()

    sqlite
      .prepare(
        `INSERT INTO comments (id, page_id, block_id, parent_id, author_name, author_avatar, content, is_resolved, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
      )
      .run(id, input.pageId, blockId, parentId, authorName, authorAvatar, content, now, now)

    return {
      id,
      pageId: input.pageId,
      blockId,
      parentId,
      authorName,
      authorAvatar,
      content,
      isResolved: false,
      createdAt: now,
      updatedAt: now
    }
  })

  ipcMain.handle('comments:update', (_event, input: UpdateCommentInput): CommentItem => {
    const { sqlite } = getDatabase()
    const existing = sqlite
      .prepare('SELECT * FROM comments WHERE id = ?')
      .get(input.id) as RawCommentRow | undefined

    if (!existing) {
      throw new Error(`Comment not found: ${input.id}`)
    }

    const content = input.content !== undefined ? input.content : existing.content
    const isResolved =
      input.isResolved !== undefined ? (input.isResolved ? 1 : 0) : existing.is_resolved
    const now = Date.now()

    sqlite
      .prepare('UPDATE comments SET content = ?, is_resolved = ?, updated_at = ? WHERE id = ?')
      .run(content, isResolved, now, input.id)

    return {
      id: existing.id,
      pageId: existing.page_id,
      blockId: existing.block_id,
      parentId: existing.parent_id,
      authorName: existing.author_name,
      authorAvatar: existing.author_avatar,
      content,
      isResolved: isResolved === 1,
      createdAt: existing.created_at,
      updatedAt: now
    }
  })

  ipcMain.handle('comments:delete', (_event, id: string): boolean => {
    const { sqlite } = getDatabase()
    sqlite.prepare('DELETE FROM comments WHERE id = ? OR parent_id = ?').run(id, id)
    return true
  })
}

