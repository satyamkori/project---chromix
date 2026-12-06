import { contextBridge, ipcRenderer } from 'electron';

function subscribe<T extends unknown[]>(channel: string, cb: (...args: T) => void): () => void {
  const listener = (_event: Electron.IpcRendererEvent, ...args: unknown[]) => {
    cb(...(args as T));
  };
  ipcRenderer.on(channel, listener);
  return () => {
    ipcRenderer.removeListener(channel, listener);
  };
}

const chromixApi = {
  // Window
  getWindowState: () => ipcRenderer.invoke('window:get-state'),
  windowMinimize: () => ipcRenderer.invoke('window:minimize'),
  windowMaximize: () => ipcRenderer.invoke('window:maximize'),
  windowClose: () => ipcRenderer.invoke('window:close'),
  newWindow: (incognito = false) => ipcRenderer.invoke('window:new', incognito),
  toggleFullScreen: () => ipcRenderer.invoke('window:toggle-fullscreen'),
  setChromeInsets: (insets: { top: number; right: number; bottom: number; left: number }) =>
    ipcRenderer.invoke('window:set-insets', insets),

  // Tabs
  createTab: (url?: string, activate = true) => ipcRenderer.invoke('tab:create', url, activate),
  closeTab: (tabId: string) => ipcRenderer.invoke('tab:close', tabId),
  switchTab: (tabId: string) => ipcRenderer.invoke('tab:switch', tabId),
  duplicateTab: (tabId: string) => ipcRenderer.invoke('tab:duplicate', tabId),
  reopenClosedTab: () => ipcRenderer.invoke('tab:reopen-closed'),
  reorderTabs: (tabIds: string[]) => ipcRenderer.invoke('tab:reorder', tabIds),
  pinTab: (tabId: string, pinned: boolean) => ipcRenderer.invoke('tab:pin', tabId, pinned),
  muteTab: (tabId: string, muted: boolean) => ipcRenderer.invoke('tab:mute', tabId, muted),

  // Navigation
  navigate: (tabId: string, input: string) => ipcRenderer.invoke('nav:go', tabId, input),
  goBack: (tabId: string) => ipcRenderer.invoke('nav:back', tabId),
  goForward: (tabId: string) => ipcRenderer.invoke('nav:forward', tabId),
  reload: (tabId: string) => ipcRenderer.invoke('nav:reload', tabId),
  stop: (tabId: string) => ipcRenderer.invoke('nav:stop', tabId),
  goHome: (tabId: string) => ipcRenderer.invoke('nav:home', tabId),

  // Page Actions
  setZoom: (tabId: string, factor: number) => ipcRenderer.invoke('page:set-zoom', tabId, factor),
  zoomIn: (tabId: string) => ipcRenderer.invoke('page:zoom-in', tabId),
  zoomOut: (tabId: string) => ipcRenderer.invoke('page:zoom-out', tabId),
  zoomReset: (tabId: string) => ipcRenderer.invoke('page:zoom-reset', tabId),
  findInPage: (tabId: string, text: string, options?: { forward?: boolean; matchCase?: boolean; findNext?: boolean }) =>
    ipcRenderer.invoke('page:find', tabId, text, options),
  stopFindInPage: (tabId: string) => ipcRenderer.invoke('page:stop-find', tabId),
  printPage: (tabId: string) => ipcRenderer.invoke('page:print', tabId),
  savePage: (tabId: string) => ipcRenderer.invoke('page:save', tabId),
  viewSource: (tabId: string) => ipcRenderer.invoke('page:view-source', tabId),
  toggleDevTools: (tabId: string) => ipcRenderer.invoke('page:toggle-devtools', tabId),
  triggerPiP: (tabId: string) => ipcRenderer.invoke('page:pip', tabId),
  extractReaderMode: (tabId: string) => ipcRenderer.invoke('page:reader', tabId),
  translatePage: (tabId: string, targetLang: string) => ipcRenderer.invoke('page:translate', tabId, targetLang),

  // Bookmarks
  getBookmarks: () => ipcRenderer.invoke('bookmarks:get'),
  addBookmark: (data: { title: string; url: string; folder_id?: number | null; favicon?: string }) =>
    ipcRenderer.invoke('bookmarks:add', data),
  updateBookmark: (id: number, data: { title?: string; url?: string; folder_id?: number | null; position?: number }) =>
    ipcRenderer.invoke('bookmarks:update', id, data),
  deleteBookmark: (id: number) => ipcRenderer.invoke('bookmarks:delete', id),
  deleteBookmarkByUrl: (url: string) => ipcRenderer.invoke('bookmarks:delete-by-url', url),
  addBookmarkFolder: (name: string, parentId?: number | null) =>
    ipcRenderer.invoke('bookmarks:add-folder', name, parentId),
  updateBookmarkFolder: (id: number, name: string) => ipcRenderer.invoke('bookmarks:update-folder', id, name),
  deleteBookmarkFolder: (id: number) => ipcRenderer.invoke('bookmarks:delete-folder', id),

  // History
  getHistory: (query?: string, limit?: number) => ipcRenderer.invoke('history:get', query, limit),
  getFrequentlyVisited: (limit?: number) => ipcRenderer.invoke('history:frequent', limit),
  deleteHistoryItem: (id: number) => ipcRenderer.invoke('history:delete', id),
  clearHistory: () => ipcRenderer.invoke('history:clear'),
  getRecentlyClosedTabs: () => ipcRenderer.invoke('history:recently-closed'),
  getOmniboxSuggestions: (query: string) => ipcRenderer.invoke('omnibox:suggestions', query),

  // Downloads
  getDownloads: () => ipcRenderer.invoke('downloads:get'),
  cancelDownload: (id: string) => ipcRenderer.invoke('downloads:cancel', id),
  pauseDownload: (id: string) => ipcRenderer.invoke('downloads:pause', id),
  resumeDownload: (id: string) => ipcRenderer.invoke('downloads:resume', id),
  openDownloadFile: (savePath: string) => ipcRenderer.invoke('downloads:open-file', savePath),
  showDownloadInFolder: (savePath: string) => ipcRenderer.invoke('downloads:show-in-folder', savePath),
  clearDownloads: () => ipcRenderer.invoke('downloads:clear'),
  retryDownload: (url: string) => ipcRenderer.invoke('downloads:retry', url),

  // Settings & Data
  getSettings: () => ipcRenderer.invoke('settings:get'),
  updateSettings: (partial: Record<string, unknown>) => ipcRenderer.invoke('settings:update', partial),
  selectDownloadFolder: () => ipcRenderer.invoke('settings:select-download-folder'),
  selectBackgroundImage: () => ipcRenderer.invoke('settings:select-background-image'),
  clearBrowsingData: (options: { history: boolean; cookies: boolean; cache: boolean; downloads: boolean }) =>
    ipcRenderer.invoke('privacy:clear-data', options),

  // Permissions
  getPermissions: () => ipcRenderer.invoke('permissions:get'),
  setPermission: (origin: string, permission: string, status: string) =>
    ipcRenderer.invoke('permissions:set', origin, permission, status),
  deletePermission: (id: number) => ipcRenderer.invoke('permissions:delete', id),
  respondPermissionRequest: (requestId: string, allow: boolean, remember: boolean) =>
    ipcRenderer.invoke('permissions:respond', requestId, allow, remember),

  // Extensions
  getExtensions: () => ipcRenderer.invoke('extensions:get'),
  loadUnpackedExtension: () => ipcRenderer.invoke('extensions:load-unpacked'),
  toggleExtension: (id: string, enabled: boolean) => ipcRenderer.invoke('extensions:toggle', id, enabled),
  removeExtension: (id: string) => ipcRenderer.invoke('extensions:remove', id),
  openExtensionOptions: (id: string) => ipcRenderer.invoke('extensions:open-options', id),

  // Overlay
  openOverlay: (state: unknown) => ipcRenderer.invoke('overlay:open', state),
  closeOverlay: () => ipcRenderer.invoke('overlay:close'),
  getOverlayState: () => ipcRenderer.invoke('overlay:get'),
  dispatchFromOverlay: (action: string, payload?: unknown) => ipcRenderer.invoke('overlay:dispatch', action, payload),

  // Events
  onWindowStateChanged: (cb: (state: unknown) => void) => subscribe('window:state-changed', cb),
  onSettingsChanged: (cb: (settings: unknown) => void) => subscribe('settings:changed', cb),
  onBookmarksChanged: (cb: () => void) => subscribe('bookmarks:changed', cb),
  onDownloadsChanged: (cb: (downloads: unknown) => void) => subscribe('downloads:changed', cb),
  onFindResult: (cb: (tabId: string, result: unknown) => void) => subscribe('find:result', cb),
  onShortcutAction: (cb: (action: string, payload?: unknown) => void) => subscribe('shortcut:action', cb),
  onPermissionPrompt: (cb: (req: unknown) => void) => subscribe('permission:prompt', cb),
  onOverlayStateChanged: (cb: (state: unknown) => void) => subscribe('overlay:state-changed', cb),
  onOverlayAction: (cb: (action: string, payload?: unknown) => void) => subscribe('overlay:action', cb),
};

contextBridge.exposeInMainWorld('chromix', chromixApi);
