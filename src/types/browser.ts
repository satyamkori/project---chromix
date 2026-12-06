export * from '../../electron/types';

export interface ChromixAPI {
  // Window
  getWindowState: () => Promise<import('../../electron/types').WindowState>;
  windowMinimize: () => Promise<void>;
  windowMaximize: () => Promise<void>;
  windowClose: () => Promise<void>;
  newWindow: (incognito?: boolean) => Promise<void>;
  toggleFullScreen: () => Promise<void>;
  setChromeInsets: (insets: { top: number; right: number; bottom: number; left: number }) => Promise<void>;

  // Tabs
  createTab: (url?: string, activate?: boolean) => Promise<import('../../electron/types').TabState>;
  closeTab: (tabId: string) => Promise<void>;
  switchTab: (tabId: string) => Promise<void>;
  duplicateTab: (tabId: string) => Promise<import('../../electron/types').TabState | null>;
  reopenClosedTab: () => Promise<import('../../electron/types').TabState | null>;
  reorderTabs: (tabIds: string[]) => Promise<void>;
  pinTab: (tabId: string, pinned: boolean) => Promise<void>;
  muteTab: (tabId: string, muted: boolean) => Promise<void>;

  // Navigation
  navigate: (tabId: string, input: string) => Promise<void>;
  goBack: (tabId: string) => Promise<void>;
  goForward: (tabId: string) => Promise<void>;
  reload: (tabId: string) => Promise<void>;
  stop: (tabId: string) => Promise<void>;
  goHome: (tabId: string) => Promise<void>;

  // Page Actions
  setZoom: (tabId: string, factor: number) => Promise<number>;
  zoomIn: (tabId: string) => Promise<number>;
  zoomOut: (tabId: string) => Promise<number>;
  zoomReset: (tabId: string) => Promise<number>;
  findInPage: (tabId: string, text: string, options?: { forward?: boolean; matchCase?: boolean; findNext?: boolean }) => Promise<void>;
  stopFindInPage: (tabId: string) => Promise<void>;
  printPage: (tabId: string) => Promise<void>;
  savePage: (tabId: string) => Promise<{ saved: boolean; filePath?: string }>;
  viewSource: (tabId: string) => Promise<void>;
  toggleDevTools: (tabId: string) => Promise<void>;
  triggerPiP: (tabId: string) => Promise<{ ok: boolean; reason?: string }>;
  extractReaderMode: (tabId: string) => Promise<import('../../electron/types').ReaderArticle | null>;
  translatePage: (tabId: string, targetLang: string) => Promise<void>;

  // Bookmarks
  getBookmarks: () => Promise<{
    bookmarks: import('../../electron/types').BookmarkItem[];
    folders: import('../../electron/types').BookmarkFolder[];
  }>;
  addBookmark: (data: { title: string; url: string; folder_id?: number | null; favicon?: string }) => Promise<import('../../electron/types').BookmarkItem>;
  updateBookmark: (id: number, data: { title?: string; url?: string; folder_id?: number | null; position?: number }) => Promise<import('../../electron/types').BookmarkItem | null>;
  deleteBookmark: (id: number) => Promise<void>;
  deleteBookmarkByUrl: (url: string) => Promise<void>;
  addBookmarkFolder: (name: string, parentId?: number | null) => Promise<import('../../electron/types').BookmarkFolder>;
  updateBookmarkFolder: (id: number, name: string) => Promise<void>;
  deleteBookmarkFolder: (id: number) => Promise<void>;

  // History
  getHistory: (query?: string, limit?: number) => Promise<import('../../electron/types').HistoryItem[]>;
  getFrequentlyVisited: (limit?: number) => Promise<import('../../electron/types').HistoryItem[]>;
  deleteHistoryItem: (id: number) => Promise<void>;
  clearHistory: () => Promise<void>;
  getRecentlyClosedTabs: () => Promise<import('../../electron/types').RecentlyClosedTab[]>;
  getOmniboxSuggestions: (query: string) => Promise<import('../../electron/types').OmniboxSuggestion[]>;

  // Downloads
  getDownloads: () => Promise<import('../../electron/types').DownloadItemRecord[]>;
  cancelDownload: (id: string) => Promise<void>;
  pauseDownload: (id: string) => Promise<void>;
  resumeDownload: (id: string) => Promise<void>;
  openDownloadFile: (savePath: string) => Promise<{ ok: boolean; error?: string }>;
  showDownloadInFolder: (savePath: string) => Promise<void>;
  clearDownloads: () => Promise<void>;
  retryDownload: (url: string) => Promise<void>;

  // Settings & Data
  getSettings: () => Promise<import('../../electron/types').BrowserSettings>;
  updateSettings: (partial: Partial<import('../../electron/types').BrowserSettings>) => Promise<import('../../electron/types').BrowserSettings>;
  selectDownloadFolder: () => Promise<string | null>;
  selectBackgroundImage: () => Promise<string | null>;
  clearBrowsingData: (options: { history: boolean; cookies: boolean; cache: boolean; downloads: boolean }) => Promise<void>;

  // Permissions
  getPermissions: () => Promise<import('../../electron/types').WebsitePermission[]>;
  setPermission: (origin: string, permission: string, status: import('../../electron/types').PermissionStatus) => Promise<void>;
  deletePermission: (id: number) => Promise<void>;
  respondPermissionRequest: (requestId: string, allow: boolean, remember: boolean) => Promise<void>;

  // Extensions
  getExtensions: () => Promise<import('../../electron/types').InstalledExtension[]>;
  loadUnpackedExtension: () => Promise<import('../../electron/types').InstalledExtension | { error: string } | null>;
  toggleExtension: (id: string, enabled: boolean) => Promise<import('../../electron/types').InstalledExtension[]>;
  removeExtension: (id: string) => Promise<import('../../electron/types').InstalledExtension[]>;
  openExtensionOptions: (id: string) => Promise<void>;

  // Overlay Management (renders floating popups above WebContentsView)
  openOverlay: (state: import('../../electron/types').OverlayState) => Promise<void>;
  closeOverlay: () => Promise<void>;
  getOverlayState: () => Promise<import('../../electron/types').OverlayState>;
  dispatchFromOverlay: (action: string, payload?: unknown) => Promise<void>;

  // Event Subscriptions
  onWindowStateChanged: (cb: (state: import('../../electron/types').WindowState) => void) => () => void;
  onSettingsChanged: (cb: (settings: import('../../electron/types').BrowserSettings) => void) => () => void;
  onBookmarksChanged: (cb: () => void) => () => void;
  onDownloadsChanged: (cb: (downloads: import('../../electron/types').DownloadItemRecord[]) => void) => () => void;
  onFindResult: (cb: (tabId: string, result: import('../../electron/types').FindInPageResult) => void) => () => void;
  onShortcutAction: (cb: (action: string, payload?: unknown) => void) => () => void;
  onPermissionPrompt: (cb: (req: import('../../electron/types').PendingPermissionRequest) => void) => () => void;
  onOverlayStateChanged: (cb: (state: import('../../electron/types').OverlayState) => void) => () => void;
  onOverlayAction: (cb: (action: string, payload?: unknown) => void) => () => void;
}

declare global {
  interface Window {
    chromix: ChromixAPI;
  }
}
