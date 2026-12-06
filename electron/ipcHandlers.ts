import fs from 'fs';
import path from 'path';
import { app, dialog, ipcMain, IpcMainInvokeEvent, session } from 'electron';
import { BrowserManager } from './browserManager';
import { ChromixDatabase } from './database';
import { DownloadManager } from './downloadManager';
import { ExtensionManager } from './extensionManager';
import { BrowserSettings, OverlayState, PermissionStatus } from './types';

function assertSenderTrusted(event: IpcMainInvokeEvent, browserManager: BrowserManager): number {
  const winId = browserManager.getWindowIdBySender(event.sender);
  if (winId === null) {
    throw new Error('Unauthorized IPC sender');
  }
  const mw = browserManager.getWindow(winId);
  if (!mw) {
    throw new Error('Unknown window');
  }
  // Ensure sender is ONLY our browser chrome window or overlayView, NEVER an external website tab!
  if (event.sender.id !== mw.win.webContents.id && event.sender.id !== mw.overlayView.webContents.id) {
    throw new Error('Forbidden: untrusted webContents cannot invoke browser IPC');
  }
  return winId;
}

export function registerIpcHandlers(
  db: ChromixDatabase,
  browserManager: BrowserManager,
  downloadManager: DownloadManager,
  extensionManager: ExtensionManager
): void {
  // ===== Window =====
  ipcMain.handle('window:get-state', (event) => {
    const winId = assertSenderTrusted(event, browserManager);
    return browserManager.getWindowState(winId);
  });

  ipcMain.handle('window:minimize', (event) => {
    const winId = assertSenderTrusted(event, browserManager);
    browserManager.getWindow(winId)?.win.minimize();
  });

  ipcMain.handle('window:maximize', (event) => {
    const winId = assertSenderTrusted(event, browserManager);
    const win = browserManager.getWindow(winId)?.win;
    if (!win) return;
    if (win.isMaximized()) win.unmaximize();
    else win.maximize();
  });

  ipcMain.handle('window:close', (event) => {
    const winId = assertSenderTrusted(event, browserManager);
    browserManager.getWindow(winId)?.win.close();
  });

  ipcMain.handle('window:new', async (event, incognito = false) => {
    assertSenderTrusted(event, browserManager);
    await browserManager.createWindow(Boolean(incognito));
  });

  ipcMain.handle('window:toggle-fullscreen', (event) => {
    const winId = assertSenderTrusted(event, browserManager);
    const win = browserManager.getWindow(winId)?.win;
    if (win) win.setFullScreen(!win.isFullScreen());
  });

  ipcMain.handle('window:set-insets', (event, insets: { top: number; right: number; bottom: number; left: number }) => {
    const winId = assertSenderTrusted(event, browserManager);
    if (
      !insets ||
      typeof insets.top !== 'number' ||
      typeof insets.right !== 'number' ||
      typeof insets.bottom !== 'number' ||
      typeof insets.left !== 'number'
    ) {
      return;
    }
    browserManager.setChromeInsets(winId, insets);
  });

  // ===== Tabs =====
  ipcMain.handle('tab:create', async (event, url?: string, activate = true) => {
    const winId = assertSenderTrusted(event, browserManager);
    return browserManager.createTab(winId, typeof url === 'string' ? url : 'chromix://newtab', Boolean(activate));
  });

  ipcMain.handle('tab:close', async (event, tabId: string) => {
    const winId = assertSenderTrusted(event, browserManager);
    if (typeof tabId === 'string') await browserManager.closeTab(winId, tabId);
  });

  ipcMain.handle('tab:switch', (event, tabId: string) => {
    const winId = assertSenderTrusted(event, browserManager);
    if (typeof tabId === 'string') browserManager.switchTab(winId, tabId);
  });

  ipcMain.handle('tab:duplicate', async (event, tabId: string) => {
    const winId = assertSenderTrusted(event, browserManager);
    if (typeof tabId !== 'string') return null;
    return browserManager.duplicateTab(winId, tabId);
  });

  ipcMain.handle('tab:reopen-closed', async (event) => {
    const winId = assertSenderTrusted(event, browserManager);
    return browserManager.reopenClosedTab(winId);
  });

  ipcMain.handle('tab:reorder', (event, tabIds: string[]) => {
    const winId = assertSenderTrusted(event, browserManager);
    if (Array.isArray(tabIds)) browserManager.reorderTabs(winId, tabIds.filter((id) => typeof id === 'string'));
  });

  ipcMain.handle('tab:pin', (event, tabId: string, pinned: boolean) => {
    const winId = assertSenderTrusted(event, browserManager);
    if (typeof tabId === 'string') browserManager.pinTab(winId, tabId, Boolean(pinned));
  });

  ipcMain.handle('tab:mute', (event, tabId: string, muted: boolean) => {
    const winId = assertSenderTrusted(event, browserManager);
    if (typeof tabId === 'string') browserManager.muteTab(winId, tabId, Boolean(muted));
  });

  // ===== Navigation =====
  ipcMain.handle('nav:go', async (event, tabId: string, input: string) => {
    const winId = assertSenderTrusted(event, browserManager);
    if (typeof tabId === 'string' && typeof input === 'string') {
      await browserManager.navigate(winId, tabId, input);
    }
  });

  ipcMain.handle('nav:back', (event, tabId: string) => {
    const winId = assertSenderTrusted(event, browserManager);
    if (typeof tabId === 'string') browserManager.goBack(winId, tabId);
  });

  ipcMain.handle('nav:forward', (event, tabId: string) => {
    const winId = assertSenderTrusted(event, browserManager);
    if (typeof tabId === 'string') browserManager.goForward(winId, tabId);
  });

  ipcMain.handle('nav:reload', (event, tabId: string) => {
    const winId = assertSenderTrusted(event, browserManager);
    if (typeof tabId === 'string') browserManager.reload(winId, tabId);
  });

  ipcMain.handle('nav:stop', (event, tabId: string) => {
    const winId = assertSenderTrusted(event, browserManager);
    if (typeof tabId === 'string') browserManager.stop(winId, tabId);
  });

  ipcMain.handle('nav:home', (event, tabId: string) => {
    const winId = assertSenderTrusted(event, browserManager);
    if (typeof tabId === 'string') browserManager.goHome(winId, tabId);
  });

  // ===== Page Actions =====
  ipcMain.handle('page:set-zoom', (event, tabId: string, factor: number) => {
    const winId = assertSenderTrusted(event, browserManager);
    if (typeof tabId !== 'string' || typeof factor !== 'number') return 1.0;
    return browserManager.setZoom(winId, tabId, factor);
  });

  ipcMain.handle('page:zoom-in', (event, tabId: string) => {
    const winId = assertSenderTrusted(event, browserManager);
    const mw = browserManager.getWindow(winId);
    const cur = mw?.tabs.get(tabId)?.state.zoomFactor ?? 1.0;
    return browserManager.setZoom(winId, tabId, cur + 0.1);
  });

  ipcMain.handle('page:zoom-out', (event, tabId: string) => {
    const winId = assertSenderTrusted(event, browserManager);
    const mw = browserManager.getWindow(winId);
    const cur = mw?.tabs.get(tabId)?.state.zoomFactor ?? 1.0;
    return browserManager.setZoom(winId, tabId, cur - 0.1);
  });

  ipcMain.handle('page:zoom-reset', (event, tabId: string) => {
    const winId = assertSenderTrusted(event, browserManager);
    return browserManager.setZoom(winId, tabId, 1.0);
  });

  ipcMain.handle(
    'page:find',
    (event, tabId: string, text: string, options?: { forward?: boolean; matchCase?: boolean; findNext?: boolean }) => {
      const winId = assertSenderTrusted(event, browserManager);
      if (typeof tabId === 'string' && typeof text === 'string') {
        browserManager.findInPage(winId, tabId, text, options);
      }
    }
  );

  ipcMain.handle('page:stop-find', (event, tabId: string) => {
    const winId = assertSenderTrusted(event, browserManager);
    if (typeof tabId === 'string') browserManager.stopFindInPage(winId, tabId);
  });

  ipcMain.handle('page:print', (event, tabId: string) => {
    const winId = assertSenderTrusted(event, browserManager);
    if (typeof tabId === 'string') browserManager.printPage(winId, tabId);
  });

  ipcMain.handle('page:save', async (event, tabId: string) => {
    const winId = assertSenderTrusted(event, browserManager);
    if (typeof tabId !== 'string') return { saved: false };
    return browserManager.savePage(winId, tabId);
  });

  ipcMain.handle('page:view-source', async (event, tabId: string) => {
    const winId = assertSenderTrusted(event, browserManager);
    if (typeof tabId === 'string') await browserManager.viewSource(winId, tabId);
  });

  ipcMain.handle('page:toggle-devtools', (event, tabId: string) => {
    const winId = assertSenderTrusted(event, browserManager);
    if (typeof tabId === 'string') browserManager.toggleDevTools(winId, tabId);
  });

  ipcMain.handle('page:pip', async (event, tabId: string) => {
    const winId = assertSenderTrusted(event, browserManager);
    if (typeof tabId !== 'string') return { ok: false };
    return browserManager.triggerPiP(winId, tabId);
  });

  ipcMain.handle('page:reader', async (event, tabId: string) => {
    const winId = assertSenderTrusted(event, browserManager);
    if (typeof tabId !== 'string') return null;
    return browserManager.extractReaderMode(winId, tabId);
  });

  ipcMain.handle('page:translate', async (event, tabId: string, targetLang: string) => {
    const winId = assertSenderTrusted(event, browserManager);
    if (typeof tabId === 'string' && typeof targetLang === 'string') {
      await browserManager.translatePage(winId, tabId, targetLang);
    }
  });

  // ===== Bookmarks =====
  ipcMain.handle('bookmarks:get', (event) => {
    assertSenderTrusted(event, browserManager);
    return db.getBookmarks();
  });

  ipcMain.handle(
    'bookmarks:add',
    (event, data: { title: string; url: string; folder_id?: number | null; favicon?: string }) => {
      assertSenderTrusted(event, browserManager);
      const item = db.addBookmark(data);
      browserManager.broadcastBookmarksChanged();
      return item;
    }
  );

  ipcMain.handle(
    'bookmarks:update',
    (event, id: number, data: { title?: string; url?: string; folder_id?: number | null; position?: number }) => {
      assertSenderTrusted(event, browserManager);
      const item = db.updateBookmark(id, data);
      browserManager.broadcastBookmarksChanged();
      return item;
    }
  );

  ipcMain.handle('bookmarks:delete', (event, id: number) => {
    assertSenderTrusted(event, browserManager);
    db.deleteBookmark(id);
    browserManager.broadcastBookmarksChanged();
  });

  ipcMain.handle('bookmarks:delete-by-url', (event, url: string) => {
    assertSenderTrusted(event, browserManager);
    if (typeof url === 'string') {
      db.deleteBookmarkByUrl(url);
      browserManager.broadcastBookmarksChanged();
    }
  });

  ipcMain.handle('bookmarks:add-folder', (event, name: string, parentId?: number | null) => {
    assertSenderTrusted(event, browserManager);
    const folder = db.addBookmarkFolder(name, parentId ?? null);
    browserManager.broadcastBookmarksChanged();
    return folder;
  });

  ipcMain.handle('bookmarks:update-folder', (event, id: number, name: string) => {
    assertSenderTrusted(event, browserManager);
    db.updateBookmarkFolder(id, name);
    browserManager.broadcastBookmarksChanged();
  });

  ipcMain.handle('bookmarks:delete-folder', (event, id: number) => {
    assertSenderTrusted(event, browserManager);
    db.deleteBookmarkFolder(id);
    browserManager.broadcastBookmarksChanged();
  });

  // ===== History =====
  ipcMain.handle('history:get', (event, query = '', limit = 300) => {
    assertSenderTrusted(event, browserManager);
    return db.getHistory(typeof query === 'string' ? query : '', typeof limit === 'number' ? limit : 300);
  });

  ipcMain.handle('history:frequent', (event, limit = 8) => {
    assertSenderTrusted(event, browserManager);
    return db.getFrequentlyVisited(typeof limit === 'number' ? limit : 8);
  });

  ipcMain.handle('history:delete', (event, id: number) => {
    assertSenderTrusted(event, browserManager);
    if (typeof id === 'number') db.deleteHistoryItem(id);
  });

  ipcMain.handle('history:clear', (event) => {
    assertSenderTrusted(event, browserManager);
    db.clearHistory();
  });

  ipcMain.handle('history:recently-closed', (event) => {
    assertSenderTrusted(event, browserManager);
    return db.getRecentlyClosedTabs();
  });

  ipcMain.handle('omnibox:suggestions', (event, query: string) => {
    assertSenderTrusted(event, browserManager);
    return browserManager.getOmniboxSuggestions(typeof query === 'string' ? query : '');
  });

  // ===== Downloads =====
  ipcMain.handle('downloads:get', (event) => {
    assertSenderTrusted(event, browserManager);
    return downloadManager.getAll();
  });

  ipcMain.handle('downloads:cancel', (event, id: string) => {
    assertSenderTrusted(event, browserManager);
    if (typeof id === 'string') downloadManager.cancel(id);
  });

  ipcMain.handle('downloads:pause', (event, id: string) => {
    assertSenderTrusted(event, browserManager);
    if (typeof id === 'string') downloadManager.pause(id);
  });

  ipcMain.handle('downloads:resume', (event, id: string) => {
    assertSenderTrusted(event, browserManager);
    if (typeof id === 'string') downloadManager.resume(id);
  });

  ipcMain.handle('downloads:open-file', async (event, savePath: string) => {
    assertSenderTrusted(event, browserManager);
    if (typeof savePath !== 'string') return { ok: false, error: 'Invalid path' };
    return downloadManager.openFile(savePath);
  });

  ipcMain.handle('downloads:show-in-folder', (event, savePath: string) => {
    assertSenderTrusted(event, browserManager);
    if (typeof savePath === 'string') downloadManager.showInFolder(savePath);
  });

  ipcMain.handle('downloads:clear', (event) => {
    assertSenderTrusted(event, browserManager);
    downloadManager.clearHistory();
  });

  ipcMain.handle('downloads:retry', (event, url: string) => {
    const winId = assertSenderTrusted(event, browserManager);
    const mw = browserManager.getWindow(winId);
    if (mw && typeof url === 'string' && (url.startsWith('http://') || url.startsWith('https://'))) {
      mw.session.downloadURL(url);
    }
  });

  // ===== Settings & Privacy =====
  ipcMain.handle('settings:get', (event) => {
    assertSenderTrusted(event, browserManager);
    return db.getSettings();
  });

  ipcMain.handle('settings:update', (event, partial: Partial<BrowserSettings>) => {
    assertSenderTrusted(event, browserManager);
    const updated = db.updateSettings(partial);
    browserManager.broadcastSettings(updated);
    return updated;
  });

  ipcMain.handle('settings:select-download-folder', async (event) => {
    const winId = assertSenderTrusted(event, browserManager);
    const win = browserManager.getWindow(winId)?.win;
    const res = await dialog.showOpenDialog(win!, {
      title: 'Choose Default Download Folder',
      properties: ['openDirectory'],
    });
    if (res.canceled || res.filePaths.length === 0) return null;
    return res.filePaths[0];
  });

  ipcMain.handle('settings:select-background-image', async (event) => {
    const winId = assertSenderTrusted(event, browserManager);
    const win = browserManager.getWindow(winId)?.win;
    const res = await dialog.showOpenDialog(win!, {
      title: 'Choose New Tab Background Image',
      filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif'] }],
      properties: ['openFile'],
    });
    if (res.canceled || res.filePaths.length === 0) return null;
    const filePath = res.filePaths[0];
    const stat = fs.statSync(filePath);
    if (stat.size > 8 * 1024 * 1024) {
      throw new Error('Selected image exceeds 8 MB limit');
    }
    const ext = path.extname(filePath).toLowerCase().replace('.', '') || 'png';
    const mime = ext === 'jpg' ? 'jpeg' : ext;
    const base64 = fs.readFileSync(filePath).toString('base64');
    return `data:image/${mime};base64,${base64}`;
  });

  ipcMain.handle(
    'privacy:clear-data',
    async (event, options: { history: boolean; cookies: boolean; cache: boolean; downloads: boolean }) => {
      assertSenderTrusted(event, browserManager);
      if (options.history) db.clearHistory();
      if (options.downloads) downloadManager.clearHistory();
      if (options.cookies) {
        await session.defaultSession.clearStorageData({
          storages: ['cookies', 'localstorage', 'indexdb', 'serviceworkers'],
        });
      }
      if (options.cache) {
        await session.defaultSession.clearCache();
      }
    }
  );

  // ===== Permissions =====
  ipcMain.handle('permissions:get', (event) => {
    assertSenderTrusted(event, browserManager);
    return db.getPermissions();
  });

  ipcMain.handle('permissions:set', (event, origin: string, permission: string, status: PermissionStatus) => {
    assertSenderTrusted(event, browserManager);
    if (typeof origin === 'string' && typeof permission === 'string') {
      db.setPermission(origin, permission, status);
    }
  });

  ipcMain.handle('permissions:delete', (event, id: number) => {
    assertSenderTrusted(event, browserManager);
    if (typeof id === 'number') db.deletePermission(id);
  });

  ipcMain.handle('permissions:respond', (event, requestId: string, allow: boolean, remember: boolean) => {
    assertSenderTrusted(event, browserManager);
    browserManager.respondPermissionRequest(requestId, Boolean(allow), Boolean(remember));
  });

  // ===== Extensions =====
  ipcMain.handle('extensions:get', (event) => {
    assertSenderTrusted(event, browserManager);
    return extensionManager.list();
  });

  ipcMain.handle('extensions:load-unpacked', async (event) => {
    const winId = assertSenderTrusted(event, browserManager);
    const win = browserManager.getWindow(winId)?.win;
    return extensionManager.loadUnpackedFromDialog(win);
  });

  ipcMain.handle('extensions:toggle', async (event, id: string, enabled: boolean) => {
    assertSenderTrusted(event, browserManager);
    return extensionManager.toggle(id, Boolean(enabled));
  });

  ipcMain.handle('extensions:remove', async (event, id: string) => {
    assertSenderTrusted(event, browserManager);
    return extensionManager.remove(id);
  });

  ipcMain.handle('extensions:open-options', async (event, id: string) => {
    const winId = assertSenderTrusted(event, browserManager);
    const ext = extensionManager.list().find((e) => e.id === id);
    if (ext && ext.electronId && ext.optionsPage) {
      await browserManager.createTab(winId, `chrome-extension://${ext.electronId}/${ext.optionsPage}`, true);
    }
  });

  // ===== Overlay =====
  ipcMain.handle('overlay:open', (event, state: OverlayState) => {
    const winId = assertSenderTrusted(event, browserManager);
    browserManager.setOverlayState(winId, state);
  });

  ipcMain.handle('overlay:close', (event) => {
    const winId = assertSenderTrusted(event, browserManager);
    browserManager.setOverlayState(winId, { type: 'none' });
  });

  ipcMain.handle('overlay:get', (event) => {
    const winId = assertSenderTrusted(event, browserManager);
    return browserManager.getOverlayState(winId);
  });

  ipcMain.handle('overlay:dispatch', (event, action: string, payload?: unknown) => {
    const winId = assertSenderTrusted(event, browserManager);
    if (typeof action === 'string') {
      browserManager.dispatchFromOverlay(winId, action, payload);
    }
  });
}
