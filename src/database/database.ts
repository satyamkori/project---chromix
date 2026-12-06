// Renderer-side database documentation, search engine registry, and schema reference.
// Actual SQLite persistence runs securely in the Electron main process (electron/database.ts)
// and is accessed via validated IPC calls exposed through preload.ts.

import { SearchEngineId, SearchEngineOption } from '../types/browser';

export const DATABASE_TABLES = [
  'bookmarks',
  'bookmark_folders',
  'browsing_history',
  'downloads',
  'browser_settings',
  'recently_closed_tabs',
  'website_permissions',
  'extensions_registry',
] as const;

export const SEARCH_ENGINE_OPTIONS: Record<Exclude<SearchEngineId, 'custom'>, SearchEngineOption> = {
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
