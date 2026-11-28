import { integer, primaryKey, real, sqliteTable, text, type AnySQLiteColumn } from 'drizzle-orm/sqlite-core'

export const workspaces = sqliteTable('workspaces', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  icon: text('icon').notNull().default('📓'),
  createdAt: integer('created_at').notNull()
})

export const pages = sqliteTable('pages', {
  id: text('id').primaryKey(),
  workspaceId: text('workspace_id')
    .notNull()
    .references(() => workspaces.id, { onDelete: 'cascade' }),
  parentId: text('parent_id').references((): AnySQLiteColumn => pages.id, {
    onDelete: 'set null'
  }),
  title: text('title').notNull().default(''),
  icon: text('icon'),
  coverImage: text('cover_image'),
  coverPosition: real('cover_position').notNull().default(50),
  position: real('position').notNull().default(1000),
  blocksJson: text('blocks_json').notNull().default('[]'),
  plainText: text('plain_text').notNull().default(''),
  isFavorite: integer('is_favorite').notNull().default(0),
  isTrashed: integer('is_trashed').notNull().default(0),
  trashedAt: integer('trashed_at'),
  isFullWidth: integer('is_full_width').notNull().default(0),
  smallText: integer('small_text').notNull().default(0),
  fontStyle: text('font_style').notNull().default('sans'),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull()
})

export const pageLinks = sqliteTable(
  'page_links',
  {
    sourcePageId: text('source_page_id')
      .notNull()
      .references(() => pages.id, { onDelete: 'cascade' }),
    targetPageId: text('target_page_id')
      .notNull()
      .references(() => pages.id, { onDelete: 'cascade' })
  },
  (table) => [primaryKey({ columns: [table.sourcePageId, table.targetPageId] })]
)

export const comments = sqliteTable('comments', {
  id: text('id').primaryKey(),
  pageId: text('page_id')
    .notNull()
    .references(() => pages.id, { onDelete: 'cascade' }),
  blockId: text('block_id'),
  parentId: text('parent_id').references((): AnySQLiteColumn => comments.id, {
    onDelete: 'cascade'
  }),
  authorName: text('author_name').notNull().default('You'),
  authorAvatar: text('author_avatar'),
  content: text('content').notNull(),
  isResolved: integer('is_resolved').notNull().default(0),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull()
})

