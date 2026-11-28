import fs from 'node:fs'
import path from 'node:path'
import Database from 'better-sqlite3'
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import * as schema from './schema'
import { seedDefaultWorkspaceIfEmpty } from './seed'

let sqliteInstance: Database.Database | null = null
let drizzleInstance: BetterSQLite3Database<typeof schema> | null = null
let activeDbPath = ''

function initializeSchema(sqlite: Database.Database): void {
  sqlite.pragma('journal_mode = WAL')
  sqlite.pragma('foreign_keys = ON')
  sqlite.pragma('synchronous = NORMAL')

  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS workspaces (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      icon TEXT NOT NULL DEFAULT '📓',
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS pages (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
      parent_id TEXT REFERENCES pages(id) ON DELETE SET NULL,
      title TEXT NOT NULL DEFAULT '',
      icon TEXT,
      cover_image TEXT,
      cover_position REAL NOT NULL DEFAULT 50,
      position REAL NOT NULL DEFAULT 1000,
      blocks_json TEXT NOT NULL DEFAULT '[]',
      plain_text TEXT NOT NULL DEFAULT '',
      is_favorite INTEGER NOT NULL DEFAULT 0,
      is_trashed INTEGER NOT NULL DEFAULT 0,
      trashed_at INTEGER,
      is_full_width INTEGER NOT NULL DEFAULT 0,
      small_text INTEGER NOT NULL DEFAULT 0,
      font_style TEXT NOT NULL DEFAULT 'sans',
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_pages_tree
      ON pages(workspace_id, is_trashed, parent_id, position);

    CREATE INDEX IF NOT EXISTS idx_pages_trashed
      ON pages(is_trashed, trashed_at);

    CREATE TABLE IF NOT EXISTS page_links (
      source_page_id TEXT NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
      target_page_id TEXT NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
      PRIMARY KEY (source_page_id, target_page_id)
    );

    CREATE INDEX IF NOT EXISTS idx_page_links_target
      ON page_links(target_page_id);

    CREATE TABLE IF NOT EXISTS comments (
      id TEXT PRIMARY KEY,
      page_id TEXT NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
      block_id TEXT,
      parent_id TEXT REFERENCES comments(id) ON DELETE CASCADE,
      author_name TEXT NOT NULL DEFAULT 'You',
      author_avatar TEXT,
      content TEXT NOT NULL,
      is_resolved INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_comments_page
      ON comments(page_id, is_resolved, created_at);

    CREATE INDEX IF NOT EXISTS idx_comments_block
      ON comments(page_id, block_id);

    CREATE VIRTUAL TABLE IF NOT EXISTS pages_fts USING fts5(
      page_id UNINDEXED,
      title,
      plain_text,
      tokenize = 'unicode61 remove_diacritics 2'
    );

    CREATE TRIGGER IF NOT EXISTS pages_ai AFTER INSERT ON pages BEGIN
      INSERT INTO pages_fts(rowid, page_id, title, plain_text)
      VALUES (new.rowid, new.id, new.title, new.plain_text);
    END;

    CREATE TRIGGER IF NOT EXISTS pages_au AFTER UPDATE OF title, plain_text ON pages BEGIN
      DELETE FROM pages_fts WHERE rowid = old.rowid;
      INSERT INTO pages_fts(rowid, page_id, title, plain_text)
      VALUES (new.rowid, new.id, new.title, new.plain_text);
    END;

    CREATE TRIGGER IF NOT EXISTS pages_ad AFTER DELETE ON pages BEGIN
      DELETE FROM pages_fts WHERE rowid = old.rowid;
    END;
  `)

  // Ensure FTS5 index stays consistent if rows were inserted before triggers existed
  const counts = sqlite
    .prepare(
      `SELECT
        (SELECT COUNT(*) FROM pages) AS page_count,
        (SELECT COUNT(*) FROM pages_fts) AS fts_count`
    )
    .get() as { page_count: number; fts_count: number }

  if (counts.page_count !== counts.fts_count) {
    sqlite.exec(`
      DELETE FROM pages_fts;
      INSERT INTO pages_fts(rowid, page_id, title, plain_text)
      SELECT rowid, id, title, plain_text FROM pages;
    `)
  }
}

export function initDatabase(dbPath: string): {
  sqlite: Database.Database
  db: BetterSQLite3Database<typeof schema>
  dbPath: string
} {
  if (sqliteInstance) {
    sqliteInstance.close()
    sqliteInstance = null
    drizzleInstance = null
  }

  fs.mkdirSync(path.dirname(dbPath), { recursive: true })
  const sqlite = new Database(dbPath)
  initializeSchema(sqlite)
  seedDefaultWorkspaceIfEmpty(sqlite)

  sqliteInstance = sqlite
  drizzleInstance = drizzle(sqlite, { schema })
  activeDbPath = dbPath

  return { sqlite, db: drizzleInstance, dbPath }
}

export function getDatabase(): {
  sqlite: Database.Database
  db: BetterSQLite3Database<typeof schema>
  dbPath: string
} {
  if (!sqliteInstance || !drizzleInstance) {
    throw new Error('Database not initialized')
  }
  return { sqlite: sqliteInstance, db: drizzleInstance, dbPath: activeDbPath }
}

export function closeDatabase(): void {
  if (sqliteInstance) {
    sqliteInstance.close()
    sqliteInstance = null
    drizzleInstance = null
  }
}

