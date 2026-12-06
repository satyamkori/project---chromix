import fs from 'fs';
import path from 'path';
import { app } from 'electron';
import initSqlJs, { Database as SqlJsDatabase, SqlValue } from 'sql.js';
import {
  BookmarkFolder,
  BookmarkItem,
  BrowserSettings,
  DownloadItemRecord,
  HistoryItem,
  InstalledExtension,
  PermissionStatus,
  RecentlyClosedTab,
  SearchEngineId,
  SearchEngineOption,
  WebsitePermission,
} from './types';

export const SEARCH_ENGINES: Record<Exclude<SearchEngineId, 'custom'>, SearchEngineOption> = {
  google: {
    id: 'google',
    name: 'Google',
    searchUrl: 'https://www.google.com/search?q=%s',
    homeUrl: 'https://www.google.com',
  },
  duckduckgo: {
    id: 'duckduckgo',
    name: 'DuckDuckGo',
    searchUrl: 'https://duckduckgo.com/?q=%s',
    homeUrl: 'https://duckduckgo.com',
  },
  bing: {
    id: 'bing',
    name: 'Bing',
    searchUrl: 'https://www.bing.com/search?q=%s',
    homeUrl: 'https://www.bing.com',
  },
  brave: {
    id: 'brave',
    name: 'Brave Search',
    searchUrl: 'https://search.brave.com/search?q=%s',
    homeUrl: 'https://search.brave.com',
  },
  yahoo: {
    id: 'yahoo',
    name: 'Yahoo',
    searchUrl: 'https://search.yahoo.com/search?p=%s',
    homeUrl: 'https://search.yahoo.com',
  },
};

export function getDefaultSettings(): BrowserSettings {
  let defaultDownloads = '';
  try {
    defaultDownloads = app.getPath('downloads');
  } catch {
    defaultDownloads = '';
  }

  return {
    search_engine: 'google',
    custom_search_url: 'https://www.google.com/search?q=%s',
    homepage: 'chromix://newtab',
    show_home_button: true,
    show_bookmarks_bar: true,
    startup_behavior: 'new_tab',
    startup_urls: ['chromix://newtab'],
    theme: 'system',
    accent_color: '#3b82f6',
    download_path: defaultDownloads,
    ask_download_location: false,
    do_not_track: true,
    block_third_party_cookies: false,
    cookie_policy: 'allow_all',
    javascript_enabled: true,
    https_only_warning: true,
    clear_data_on_exit: false,
    default_zoom: 1.0,
    font_size: 16,
    newtab_background: 'aurora',
    quick_shortcuts: [
      { id: 'sc-google', title: 'Google', url: 'https://www.google.com' },
      { id: 'sc-github', title: 'GitHub', url: 'https://github.com' },
      { id: 'sc-wikipedia', title: 'Wikipedia', url: 'https://www.wikipedia.org' },
      { id: 'sc-mdn', title: 'MDN Web Docs', url: 'https://developer.mozilla.org' },
    ],
  };
}

export class ChromixDatabase {
  private db!: SqlJsDatabase;
  private dbPath: string;
  private persistTimer: NodeJS.Timeout | null = null;

  constructor(customPath?: string) {
    const userDataDir = customPath || app.getPath('userData');
    fs.mkdirSync(userDataDir, { recursive: true });
    this.dbPath = path.join(userDataDir, 'chromix.sqlite');
  }

  async init(): Promise<void> {
    const wasmPath = path.join(path.dirname(require.resolve('sql.js/dist/sql-wasm.js')), 'sql-wasm.wasm');
    const wasmBinary = fs.readFileSync(wasmPath);
    const SQL = await initSqlJs({ wasmBinary: wasmBinary.buffer.slice(wasmBinary.byteOffset, wasmBinary.byteOffset + wasmBinary.byteLength) });

    if (fs.existsSync(this.dbPath)) {
      try {
        const fileBuffer = fs.readFileSync(this.dbPath);
        this.db = new SQL.Database(new Uint8Array(fileBuffer));
        // Validate integrity by querying sqlite_master
        this.db.exec('SELECT name FROM sqlite_master LIMIT 1;');
      } catch (err) {
        console.error('[ChromixDB] Corrupted database detected, backing up and recreating:', err);
        const backupPath = `${this.dbPath}.corrupt.${Date.now()}`;
        try {
          fs.renameSync(this.dbPath, backupPath);
        } catch {
          // ignore rename failure
        }
        this.db = new SQL.Database();
      }
    } else {
      this.db = new SQL.Database();
    }

    this.createSchema();
    this.ensureDefaultSettings();
    this.persistNow();
  }

  private createSchema(): void {
    this.db.exec(`
      PRAGMA foreign_keys = ON;

      CREATE TABLE IF NOT EXISTS bookmark_folders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        parent_id INTEGER DEFAULT NULL,
        position INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS bookmarks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        url TEXT NOT NULL,
        folder_id INTEGER DEFAULT NULL,
        favicon TEXT DEFAULT '',
        position INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (folder_id) REFERENCES bookmark_folders(id) ON DELETE SET NULL
      );

      CREATE INDEX IF NOT EXISTS idx_bookmarks_url ON bookmarks(url);

      CREATE TABLE IF NOT EXISTS browsing_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        url TEXT NOT NULL,
        favicon TEXT DEFAULT '',
        visit_count INTEGER NOT NULL DEFAULT 1,
        visited_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_history_visited_at ON browsing_history(visited_at DESC);
      CREATE INDEX IF NOT EXISTS idx_history_url ON browsing_history(url);

      CREATE TABLE IF NOT EXISTS downloads (
        id TEXT PRIMARY KEY,
        filename TEXT NOT NULL,
        url TEXT NOT NULL,
        save_path TEXT NOT NULL,
        mime_type TEXT DEFAULT '',
        total_bytes INTEGER NOT NULL DEFAULT 0,
        received_bytes INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL,
        error_message TEXT DEFAULT NULL,
        started_at TEXT NOT NULL,
        completed_at TEXT DEFAULT NULL
      );

      CREATE TABLE IF NOT EXISTS browser_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS recently_closed_tabs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        url TEXT NOT NULL,
        favicon TEXT DEFAULT '',
        closed_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS website_permissions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        origin TEXT NOT NULL,
        permission TEXT NOT NULL,
        status TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        UNIQUE(origin, permission)
      );

      CREATE TABLE IF NOT EXISTS extensions_registry (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        version TEXT NOT NULL,
        description TEXT DEFAULT '',
        path TEXT NOT NULL,
        enabled INTEGER NOT NULL DEFAULT 1,
        is_built_in INTEGER NOT NULL DEFAULT 0,
        updated_at TEXT NOT NULL
      );
    `);
  }

  private ensureDefaultSettings(): void {
    const defaults = getDefaultSettings();
    const now = new Date().toISOString();
    const stmt = this.db.prepare('SELECT key FROM browser_settings WHERE key = ?');
    const existingKeys = new Set<string>();
    while (stmt.step()) {
      const row = stmt.getAsObject();
      if (typeof row.key === 'string') existingKeys.add(row.key);
    }
    stmt.free();

    // Load all existing keys properly
    const allRows = this.queryAll<{ key: string }>('SELECT key FROM browser_settings');
    for (const r of allRows) existingKeys.add(r.key);

    for (const [key, val] of Object.entries(defaults)) {
      if (!existingKeys.has(key)) {
        this.run('INSERT OR REPLACE INTO browser_settings (key, value, updated_at) VALUES (?, ?, ?)', [
          key,
          JSON.stringify(val),
          now,
        ]);
      }
    }
  }

  private queryAll<T = Record<string, SqlValue>>(sql: string, params: SqlValue[] = []): T[] {
    const stmt = this.db.prepare(sql);
    stmt.bind(params);
    const results: T[] = [];
    while (stmt.step()) {
      results.push(stmt.getAsObject() as unknown as T);
    }
    stmt.free();
    return results;
  }

  private queryOne<T = Record<string, SqlValue>>(sql: string, params: SqlValue[] = []): T | null {
    const rows = this.queryAll<T>(sql, params);
    return rows.length > 0 ? rows[0] : null;
  }

  private run(sql: string, params: SqlValue[] = []): void {
    this.db.run(sql, params);
    this.schedulePersist();
  }

  private schedulePersist(): void {
    if (this.persistTimer) clearTimeout(this.persistTimer);
    this.persistTimer = setTimeout(() => {
      this.persistNow();
    }, 150);
  }

  persistNow(): void {
    if (this.persistTimer) {
      clearTimeout(this.persistTimer);
      this.persistTimer = null;
    }
    if (!this.db) return;
    try {
      const data = this.db.export();
      const buffer = Buffer.from(data);
      const tmpPath = `${this.dbPath}.tmp`;
      fs.writeFileSync(tmpPath, buffer);
      fs.renameSync(tmpPath, this.dbPath);
    } catch (err) {
      console.error('[ChromixDB] Failed to persist database:', err);
    }
  }

  close(): void {
    this.persistNow();
    if (this.db) {
      this.db.close();
    }
  }

  // ===================== SETTINGS =====================

  getSettings(): BrowserSettings {
    const defaults = getDefaultSettings();
    const rows = this.queryAll<{ key: string; value: string }>('SELECT key, value FROM browser_settings');
    const merged: Record<string, unknown> = { ...defaults };
    for (const row of rows) {
      if (row.key in defaults) {
        try {
          const parsed = JSON.parse(row.value);
          if (parsed !== undefined && parsed !== null) {
            merged[row.key] = parsed;
          }
        } catch {
          // Corrupted setting value: keep default gracefully
        }
      }
    }
    if (!merged.download_path) {
      merged.download_path = defaults.download_path;
    }
    return merged as unknown as BrowserSettings;
  }

  updateSettings(partial: Partial<BrowserSettings>): BrowserSettings {
    const now = new Date().toISOString();
    const defaults = getDefaultSettings();
    for (const [key, value] of Object.entries(partial)) {
      if (key in defaults && value !== undefined) {
        this.run('INSERT OR REPLACE INTO browser_settings (key, value, updated_at) VALUES (?, ?, ?)', [
          key,
          JSON.stringify(value),
          now,
        ]);
      }
    }
    this.persistNow();
    return this.getSettings();
  }

  getRawSetting(key: string): string | null {
    const row = this.queryOne<{ value: string }>('SELECT value FROM browser_settings WHERE key = ?', [key]);
    return row ? row.value : null;
  }

  setRawSetting(key: string, value: string): void {
    this.run('INSERT OR REPLACE INTO browser_settings (key, value, updated_at) VALUES (?, ?, ?)', [
      key,
      value,
      new Date().toISOString(),
    ]);
    this.persistNow();
  }

  // ===================== BOOKMARKS =====================

  getBookmarks(): { bookmarks: BookmarkItem[]; folders: BookmarkFolder[] } {
    const folders = this.queryAll<BookmarkFolder>(
      'SELECT id, name, parent_id, position, created_at FROM bookmark_folders ORDER BY position ASC, id ASC'
    );
    const bookmarks = this.queryAll<BookmarkItem>(
      'SELECT id, title, url, folder_id, favicon, position, created_at, updated_at FROM bookmarks ORDER BY position ASC, id ASC'
    );
    return { bookmarks, folders };
  }

  addBookmark(data: { title: string; url: string; folder_id?: number | null; favicon?: string }): BookmarkItem {
    const now = new Date().toISOString();
    const maxPos = this.queryOne<{ maxp: number | null }>('SELECT MAX(position) as maxp FROM bookmarks');
    const nextPos = (maxPos?.maxp ?? -1) + 1;
    this.run(
      'INSERT INTO bookmarks (title, url, folder_id, favicon, position, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [data.title || data.url, data.url, data.folder_id ?? null, data.favicon || '', nextPos, now, now]
    );
    const created = this.queryOne<BookmarkItem>('SELECT * FROM bookmarks ORDER BY id DESC LIMIT 1');
    this.persistNow();
    return created!;
  }

  updateBookmark(
    id: number,
    data: { title?: string; url?: string; folder_id?: number | null; position?: number }
  ): BookmarkItem | null {
    const existing = this.queryOne<BookmarkItem>('SELECT * FROM bookmarks WHERE id = ?', [id]);
    if (!existing) return null;
    const now = new Date().toISOString();
    this.run('UPDATE bookmarks SET title = ?, url = ?, folder_id = ?, position = ?, updated_at = ? WHERE id = ?', [
      data.title ?? existing.title,
      data.url ?? existing.url,
      data.folder_id !== undefined ? data.folder_id : existing.folder_id,
      data.position ?? existing.position,
      now,
      id,
    ]);
    this.persistNow();
    return this.queryOne<BookmarkItem>('SELECT * FROM bookmarks WHERE id = ?', [id]);
  }

  deleteBookmark(id: number): void {
    this.run('DELETE FROM bookmarks WHERE id = ?', [id]);
    this.persistNow();
  }

  deleteBookmarkByUrl(url: string): void {
    this.run('DELETE FROM bookmarks WHERE url = ?', [url]);
    this.persistNow();
  }

  addBookmarkFolder(name: string, parentId: number | null = null): BookmarkFolder {
    const now = new Date().toISOString();
    const maxPos = this.queryOne<{ maxp: number | null }>('SELECT MAX(position) as maxp FROM bookmark_folders');
    const nextPos = (maxPos?.maxp ?? -1) + 1;
    this.run('INSERT INTO bookmark_folders (name, parent_id, position, created_at) VALUES (?, ?, ?, ?)', [
      name.trim() || 'New Folder',
      parentId,
      nextPos,
      now,
    ]);
    const created = this.queryOne<BookmarkFolder>('SELECT * FROM bookmark_folders ORDER BY id DESC LIMIT 1');
    this.persistNow();
    return created!;
  }

  updateBookmarkFolder(id: number, name: string): void {
    this.run('UPDATE bookmark_folders SET name = ? WHERE id = ?', [name.trim() || 'Folder', id]);
    this.persistNow();
  }

  deleteBookmarkFolder(id: number): void {
    this.run('UPDATE bookmarks SET folder_id = NULL WHERE folder_id = ?', [id]);
    this.run('DELETE FROM bookmark_folders WHERE id = ?', [id]);
    this.persistNow();
  }

  // ===================== HISTORY =====================

  recordHistory(url: string, title: string, favicon = ''): void {
    if (!url || url.startsWith('chromix://') || url.startsWith('about:') || url.startsWith('view-source:')) {
      return;
    }
    const now = new Date().toISOString();
    // Group visits within 5 minutes for the same URL or add fresh timeline entry
    const recent = this.queryOne<HistoryItem>(
      'SELECT * FROM browsing_history WHERE url = ? ORDER BY visited_at DESC LIMIT 1',
      [url]
    );
    if (recent && Date.now() - new Date(recent.visited_at).getTime() < 5 * 60 * 1000) {
      this.run('UPDATE browsing_history SET title = ?, favicon = ?, visit_count = visit_count + 1, visited_at = ? WHERE id = ?', [
        title || recent.title || url,
        favicon || recent.favicon,
        now,
        recent.id,
      ]);
    } else {
      this.run('INSERT INTO browsing_history (title, url, favicon, visit_count, visited_at) VALUES (?, ?, ?, 1, ?)', [
        title || url,
        url,
        favicon,
        now,
      ]);
    }
  }

  updateHistoryMetadata(url: string, title?: string, favicon?: string): void {
    if (!url || url.startsWith('chromix://')) return;
    const latest = this.queryOne<HistoryItem>(
      'SELECT * FROM browsing_history WHERE url = ? ORDER BY visited_at DESC LIMIT 1',
      [url]
    );
    if (!latest) return;
    this.run('UPDATE browsing_history SET title = ?, favicon = ? WHERE id = ?', [
      title || latest.title,
      favicon || latest.favicon,
      latest.id,
    ]);
  }

  getHistory(query = '', limit = 300): HistoryItem[] {
    if (query.trim()) {
      const pattern = `%${query.trim().toLowerCase()}%`;
      return this.queryAll<HistoryItem>(
        'SELECT * FROM browsing_history WHERE LOWER(title) LIKE ? OR LOWER(url) LIKE ? ORDER BY visited_at DESC LIMIT ?',
        [pattern, pattern, limit]
      );
    }
    return this.queryAll<HistoryItem>('SELECT * FROM browsing_history ORDER BY visited_at DESC LIMIT ?', [limit]);
  }

  getFrequentlyVisited(limit = 8): Array<HistoryItem> {
    return this.queryAll<HistoryItem>(
      `SELECT MAX(id) as id, MAX(title) as title, url, MAX(favicon) as favicon, SUM(visit_count) as visit_count, MAX(visited_at) as visited_at
       FROM browsing_history
       GROUP BY url
       ORDER BY visit_count DESC, visited_at DESC
       LIMIT ?`,
      [limit]
    );
  }

  deleteHistoryItem(id: number): void {
    this.run('DELETE FROM browsing_history WHERE id = ?', [id]);
    this.persistNow();
  }

  clearHistory(): void {
    this.run('DELETE FROM browsing_history');
    this.persistNow();
  }

  // ===================== RECENTLY CLOSED TABS =====================

  addRecentlyClosedTab(tab: { title: string; url: string; favicon?: string }): void {
    if (!tab.url || tab.url === 'chromix://newtab') return;
    this.run('INSERT INTO recently_closed_tabs (title, url, favicon, closed_at) VALUES (?, ?, ?, ?)', [
      tab.title || tab.url,
      tab.url,
      tab.favicon || '',
      new Date().toISOString(),
    ]);
    // Keep last 25 entries
    this.run(
      'DELETE FROM recently_closed_tabs WHERE id NOT IN (SELECT id FROM recently_closed_tabs ORDER BY id DESC LIMIT 25)'
    );
    this.persistNow();
  }

  popRecentlyClosedTab(): RecentlyClosedTab | null {
    const row = this.queryOne<RecentlyClosedTab>('SELECT * FROM recently_closed_tabs ORDER BY id DESC LIMIT 1');
    if (!row) return null;
    this.run('DELETE FROM recently_closed_tabs WHERE id = ?', [row.id]);
    this.persistNow();
    return row;
  }

  getRecentlyClosedTabs(): RecentlyClosedTab[] {
    return this.queryAll<RecentlyClosedTab>('SELECT * FROM recently_closed_tabs ORDER BY id DESC LIMIT 15');
  }

  // ===================== DOWNLOADS =====================

  upsertDownload(record: DownloadItemRecord): void {
    this.run(
      `INSERT OR REPLACE INTO downloads
       (id, filename, url, save_path, mime_type, total_bytes, received_bytes, status, error_message, started_at, completed_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        record.id,
        record.filename,
        record.url,
        record.save_path,
        record.mime_type,
        record.total_bytes,
        record.received_bytes,
        record.status,
        record.error_message,
        record.started_at,
        record.completed_at,
      ]
    );
  }

  getDownloads(): DownloadItemRecord[] {
    return this.queryAll<DownloadItemRecord>('SELECT * FROM downloads ORDER BY started_at DESC');
  }

  clearDownloads(): void {
    this.run("DELETE FROM downloads WHERE status != 'in_progress' AND status != 'paused'");
    this.persistNow();
  }

  // ===================== WEBSITE PERMISSIONS =====================

  getPermissions(): WebsitePermission[] {
    return this.queryAll<WebsitePermission>('SELECT * FROM website_permissions ORDER BY origin ASC, permission ASC');
  }

  getPermissionStatus(origin: string, permission: string): PermissionStatus | null {
    const row = this.queryOne<WebsitePermission>(
      'SELECT * FROM website_permissions WHERE origin = ? AND permission = ?',
      [origin, permission]
    );
    return row ? row.status : null;
  }

  setPermission(origin: string, permission: string, status: PermissionStatus): void {
    this.run(
      `INSERT OR REPLACE INTO website_permissions (origin, permission, status, updated_at)
       VALUES (?, ?, ?, ?)`,
      [origin, permission, status, new Date().toISOString()]
    );
    this.persistNow();
  }

  deletePermission(id: number): void {
    this.run('DELETE FROM website_permissions WHERE id = ?', [id]);
    this.persistNow();
  }

  // ===================== EXTENSIONS REGISTRY =====================

  getExtensionRecords(): Array<{
    id: string;
    name: string;
    version: string;
    description: string;
    path: string;
    enabled: number;
    is_built_in: number;
  }> {
    return this.queryAll('SELECT * FROM extensions_registry ORDER BY is_built_in DESC, name ASC');
  }

  upsertExtensionRecord(ext: InstalledExtension): void {
    this.run(
      `INSERT OR REPLACE INTO extensions_registry (id, name, version, description, path, enabled, is_built_in, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        ext.id,
        ext.name,
        ext.version,
        ext.description,
        ext.path,
        ext.enabled ? 1 : 0,
        ext.isBuiltIn ? 1 : 0,
        new Date().toISOString(),
      ]
    );
    this.persistNow();
  }

  deleteExtensionRecord(id: string): void {
    this.run('DELETE FROM extensions_registry WHERE id = ?', [id]);
    this.persistNow();
  }
}
