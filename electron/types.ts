export type ThemeMode = 'light' | 'dark' | 'system';
export type StartupBehavior = 'new_tab' | 'restore_session' | 'custom_urls';
export type CookiePolicy = 'allow_all' | 'block_third_party' | 'block_all';
export type SearchEngineId = 'google' | 'duckduckgo' | 'bing' | 'brave' | 'yahoo' | 'custom';
export type PermissionType = 'media' | 'camera' | 'microphone' | 'geolocation' | 'notifications' | 'clipboard-read' | 'fullscreen';
export type PermissionStatus = 'allow' | 'deny' | 'ask';

export interface SearchEngineOption {
  id: SearchEngineId;
  name: string;
  searchUrl: string; // uses %s placeholder
  homeUrl: string;
}

export interface QuickShortcut {
  id: string;
  title: string;
  url: string;
}

export interface BrowserSettings {
  search_engine: SearchEngineId;
  custom_search_url: string;
  homepage: string;
  show_home_button: boolean;
  show_bookmarks_bar: boolean;
  startup_behavior: StartupBehavior;
  startup_urls: string[];
  theme: ThemeMode;
  accent_color: string;
  download_path: string;
  ask_download_location: boolean;
  do_not_track: boolean;
  block_third_party_cookies: boolean;
  cookie_policy: CookiePolicy;
  javascript_enabled: boolean;
  https_only_warning: boolean;
  clear_data_on_exit: boolean;
  default_zoom: number; // e.g., 1.0
  font_size: number; // e.g., 16
  newtab_background: string; // preset key or data/file URL
  quick_shortcuts: QuickShortcut[];
}

export interface TabState {
  id: string;
  windowId: number;
  title: string;
  url: string;
  favicon: string;
  isLoading: boolean;
  loadProgress: number; // 0-100
  canGoBack: boolean;
  canGoForward: boolean;
  zoomFactor: number;
  isPinned: boolean;
  isMuted: boolean;
  isAudible: boolean;
  isReaderMode: boolean;
  isInternal: boolean;
  securityState: 'secure' | 'insecure' | 'internal';
  errorText?: string;
}

export interface WindowState {
  windowId: number;
  isIncognito: boolean;
  isMaximized: boolean;
  isFullScreen: boolean;
  tabs: TabState[];
  activeTabId: string | null;
}

export interface BookmarkFolder {
  id: number;
  name: string;
  parent_id: number | null;
  position: number;
  created_at: string;
}

export interface BookmarkItem {
  id: number;
  title: string;
  url: string;
  folder_id: number | null;
  favicon: string;
  position: number;
  created_at: string;
  updated_at: string;
}

export interface HistoryItem {
  id: number;
  title: string;
  url: string;
  favicon: string;
  visit_count: number;
  visited_at: string;
}

export interface DownloadItemRecord {
  id: string;
  filename: string;
  url: string;
  save_path: string;
  mime_type: string;
  total_bytes: number;
  received_bytes: number;
  status: 'in_progress' | 'paused' | 'completed' | 'cancelled' | 'failed';
  error_message: string | null;
  started_at: string;
  completed_at: string | null;
}

export interface RecentlyClosedTab {
  id: number;
  title: string;
  url: string;
  favicon: string;
  closed_at: string;
}

export interface WebsitePermission {
  id: number;
  origin: string;
  permission: string;
  status: PermissionStatus;
  updated_at: string;
}

export interface PendingPermissionRequest {
  requestId: string;
  windowId: number;
  origin: string;
  permission: string;
}

export interface InstalledExtension {
  id: string;
  electronId?: string;
  name: string;
  version: string;
  description: string;
  path: string;
  enabled: boolean;
  permissions: string[];
  hostPermissions: string[];
  manifestVersion: number;
  optionsPage?: string;
  isBuiltIn: boolean;
  error?: string;
}

export interface FindInPageResult {
  requestId: number;
  activeMatchOrdinal: number;
  matches: number;
  finalUpdate: boolean;
}

export interface ReaderArticle {
  title: string;
  byline: string;
  siteName: string;
  contentHtml: string;
  textLength: number;
  url: string;
}

export interface OmniboxSuggestion {
  id: string;
  type: 'search' | 'url' | 'bookmark' | 'history';
  title: string;
  url: string;
  favicon?: string;
}

export type OverlayType =
  | 'none'
  | 'omnibox'
  | 'menu'
  | 'downloads'
  | 'bookmark'
  | 'site-info'
  | 'permission'
  | 'translate';

export interface OverlayState {
  type: OverlayType;
  anchorRect?: { x: number; y: number; width: number; height: number };
  payload?: Record<string, unknown>;
}
