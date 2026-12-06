import path from 'path';
import crypto from 'crypto';
import {
  app,
  BrowserWindow,
  clipboard,
  dialog,
  Menu,
  MenuItemConstructorOptions,
  Session,
  session,
  WebContents,
  WebContentsView,
} from 'electron';
import { ChromixDatabase, SEARCH_ENGINES } from './database';
import { DownloadManager } from './downloadManager';
import {
  BrowserSettings,
  FindInPageResult,
  OmniboxSuggestion,
  OverlayState,
  PendingPermissionRequest,
  ReaderArticle,
  TabState,
  WindowState,
} from './types';

interface ManagedTab {
  state: TabState;
  view: WebContentsView | null;
  historyStack: string[];
  historyIndex: number;
  findRequestId?: number;
}

interface ManagedWindow {
  windowId: number;
  win: BrowserWindow;
  isIncognito: boolean;
  session: Session;
  tabs: Map<string, ManagedTab>;
  tabOrder: string[];
  activeTabId: string | null;
  insets: { top: number; right: number; bottom: number; left: number };
  overlayView: WebContentsView;
  overlayState: OverlayState;
  isHtmlFullScreen: boolean;
}

export class BrowserManager {
  private windows = new Map<number, ManagedWindow>();
  private db: ChromixDatabase;
  private downloadManager: DownloadManager;
  private isDev: boolean;
  private pendingPermissions = new Map<
    string,
    {
      windowId: number;
      origin: string;
      permission: string;
      callback: (granted: boolean) => void;
    }
  >();
  private configuredSessions = new WeakSet<Session>();
  private sessionSaveTimer: NodeJS.Timeout | null = null;

  constructor(db: ChromixDatabase, downloadManager: DownloadManager, isDev: boolean) {
    this.db = db;
    this.downloadManager = downloadManager;
    this.isDev = isDev;
  }

  private getRendererUrl(hashRoute = ''): string {
    if (this.isDev) {
      return `http://localhost:5173/${hashRoute}`;
    }
    const indexPath = path.join(__dirname, '..', 'dist', 'index.html');
    return `file://${indexPath.replace(/\\/g, '/')}${hashRoute}`;
  }

  private getPreloadPath(): string {
    return path.join(__dirname, 'preload.js');
  }

  private getIconPath(): string {
    return path.resolve(__dirname, '..', 'assets', 'icon.png');
  }

  configureSession(sess: Session, isIncognito: boolean): void {
    if (this.configuredSessions.has(sess)) return;
    this.configuredSessions.add(sess);

    this.downloadManager.attachSession(sess, isIncognito);

    // Permission request handler
    sess.setPermissionRequestHandler((webContents, permission, callback, details) => {
      const targetUrl = details?.requestingUrl || webContents.getURL();
      let origin = '';
      try {
        origin = new URL(targetUrl).origin;
      } catch {
        origin = targetUrl;
      }

      if (!origin || origin.startsWith('chromix://') || origin.startsWith('file://')) {
        callback(false);
        return;
      }

      // Check persisted permission (normal windows; incognito only honors explicit deny or asks)
      if (!isIncognito) {
        const saved = this.db.getPermissionStatus(origin, permission);
        if (saved === 'allow') {
          callback(true);
          return;
        }
        if (saved === 'deny') {
          callback(false);
          return;
        }
      }

      const managedWin = this.findWindowByWebContents(webContents);
      if (!managedWin) {
        callback(false);
        return;
      }

      const requestId = crypto.randomUUID();
      this.pendingPermissions.set(requestId, {
        windowId: managedWin.windowId,
        origin,
        permission,
        callback,
      });

      const payload: PendingPermissionRequest = {
        requestId,
        windowId: managedWin.windowId,
        origin,
        permission,
      };
      managedWin.win.webContents.send('permission:prompt', payload);
      this.setOverlayState(managedWin.windowId, {
        type: 'permission',
        payload: { ...payload },
      });
    });

    sess.setPermissionCheckHandler((webContents, permission, requestingOrigin) => {
      const origin = requestingOrigin || (webContents ? webContents.getURL() : '');
      if (!origin) return false;
      try {
        const parsedOrigin = new URL(origin).origin;
        const saved = this.db.getPermissionStatus(parsedOrigin, permission);
        if (saved === 'allow') return true;
        if (saved === 'deny') return false;
      } catch {
        // ignore
      }
      return false;
    });

    // Privacy headers: Do Not Track & Cookie policies
    sess.webRequest.onBeforeSendHeaders((details, callback) => {
      const settings = this.db.getSettings();
      const headers = { ...details.requestHeaders };

      if (settings.do_not_track) {
        headers['DNT'] = '1';
      }

      if (settings.cookie_policy === 'block_all') {
        delete headers['Cookie'];
        delete headers['cookie'];
      } else if (settings.cookie_policy === 'block_third_party' || settings.block_third_party_cookies) {
        try {
          const reqHost = new URL(details.url).hostname;
          const refUrl = details.referrer || details.requestHeaders['Referer'] || '';
          if (refUrl) {
            const refHost = new URL(refUrl).hostname;
            if (reqHost !== refHost && !reqHost.endsWith(`.${refHost}`) && !refHost.endsWith(`.${reqHost}`)) {
              delete headers['Cookie'];
              delete headers['cookie'];
            }
          }
        } catch {
          // ignore
        }
      }

      callback({ requestHeaders: headers });
    });

    sess.webRequest.onHeadersReceived((details, callback) => {
      const settings = this.db.getSettings();
      const headers = { ...details.responseHeaders };
      if (settings.cookie_policy === 'block_all') {
        delete headers['set-cookie'];
        delete headers['Set-Cookie'];
      }
      callback({ responseHeaders: headers });
    });
  }

  public getWindowIdBySender(wc: WebContents): number | null {
    const mw = this.findWindowByWebContents(wc);
    if (mw) return mw.windowId;
    const bw = BrowserWindow.fromWebContents(wc);
    return bw ? bw.id : null;
  }

  private findWindowByWebContents(wc: WebContents): ManagedWindow | undefined {
    for (const mw of this.windows.values()) {
      if (mw.win.webContents.id === wc.id || mw.overlayView.webContents.id === wc.id) {
        return mw;
      }
      for (const tab of mw.tabs.values()) {
        if (tab.view && tab.view.webContents.id === wc.id) {
          return mw;
        }
      }
    }
    return undefined;
  }

  async createWindow(isIncognito = false, initialUrls?: string[]): Promise<number> {
    const sess = isIncognito
      ? session.fromPartition(`incognito-${crypto.randomUUID()}`)
      : session.defaultSession;

    this.configureSession(sess, isIncognito);

    const win = new BrowserWindow({
      width: 1360,
      height: 860,
      minWidth: 760,
      minHeight: 540,
      frame: false,
      titleBarStyle: 'hidden',
      backgroundColor: isIncognito ? '#14121d' : '#f1f5f9',
      icon: this.getIconPath(),
      webPreferences: {
        preload: this.getPreloadPath(),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
      },
    });

    const windowId = win.id;

    // Transparent overlay WebContentsView for dropdowns/menus/omnibox above webpage views
    const overlayView = new WebContentsView({
      webPreferences: {
        preload: this.getPreloadPath(),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        transparent: true,
      },
    });
    overlayView.setBackgroundColor('#00000000');

    const managedWin: ManagedWindow = {
      windowId,
      win,
      isIncognito,
      session: sess,
      tabs: new Map(),
      tabOrder: [],
      activeTabId: null,
      insets: { top: 118, right: 0, bottom: 0, left: 0 },
      overlayView,
      overlayState: { type: 'none' },
      isHtmlFullScreen: false,
    };

    this.windows.set(windowId, managedWin);

    await Promise.all([
      win.loadURL(this.getRendererUrl(`?windowId=${windowId}`)),
      overlayView.webContents.loadURL(this.getRendererUrl(`?mode=overlay&windowId=${windowId}`)),
    ]);

    this.attachShortcuts(win.webContents, windowId);
    this.attachShortcuts(overlayView.webContents, windowId);

    win.on('resize', () => this.layoutActiveView(windowId));
    win.on('maximize', () => this.emitWindowState(windowId));
    win.on('unmaximize', () => this.emitWindowState(windowId));
    win.on('enter-full-screen', () => {
      this.layoutActiveView(windowId);
      this.emitWindowState(windowId);
    });
    win.on('leave-full-screen', () => {
      this.layoutActiveView(windowId);
      this.emitWindowState(windowId);
    });
    win.on('blur', () => {
      if (managedWin.overlayState.type !== 'none') {
        this.setOverlayState(windowId, { type: 'none' });
      }
    });

    win.on('closed', () => {
      for (const tab of managedWin.tabs.values()) {
        if (tab.view) {
          try {
            tab.view.webContents.close();
          } catch {
            // ignore
          }
        }
      }
      try {
        overlayView.webContents.close();
      } catch {
        // ignore
      }

      if (isIncognito) {
        sess.clearStorageData().catch(() => {});
        sess.clearCache().catch(() => {});
        const anyOtherIncognito = Array.from(this.windows.values()).some(
          (w) => w.windowId !== windowId && w.isIncognito
        );
        if (!anyOtherIncognito) {
          this.downloadManager.clearIncognitoDownloads();
        }
      }
      this.windows.delete(windowId);
    });

    // Determine startup tabs
    let urlsToOpen = initialUrls;
    if (!urlsToOpen || urlsToOpen.length === 0) {
      if (isIncognito) {
        urlsToOpen = ['chromix://newtab'];
      } else {
        const settings = this.db.getSettings();
        if (settings.startup_behavior === 'restore_session') {
          const raw = this.db.getRawSetting('last_session_tabs');
          if (raw) {
            try {
              const parsed = JSON.parse(raw) as { urls: string[] };
              if (Array.isArray(parsed.urls) && parsed.urls.length > 0) {
                urlsToOpen = parsed.urls;
              }
            } catch {
              // ignore corrupted session JSON
            }
          }
        } else if (settings.startup_behavior === 'custom_urls' && settings.startup_urls.length > 0) {
          urlsToOpen = settings.startup_urls;
        }
      }
    }

    if (!urlsToOpen || urlsToOpen.length === 0) {
      urlsToOpen = ['chromix://newtab'];
    }

    for (let i = 0; i < urlsToOpen.length; i++) {
      await this.createTab(windowId, urlsToOpen[i], i === 0);
    }

    this.emitWindowState(windowId);
    return windowId;
  }

  getWindowState(windowId: number): WindowState | null {
    const mw = this.windows.get(windowId);
    if (!mw || mw.win.isDestroyed()) return null;
    const tabs = mw.tabOrder
      .map((id) => mw.tabs.get(id)?.state)
      .filter((t): t is TabState => Boolean(t));

    return {
      windowId,
      isIncognito: mw.isIncognito,
      isMaximized: mw.win.isMaximized(),
      isFullScreen: mw.win.isFullScreen(),
      tabs,
      activeTabId: mw.activeTabId,
    };
  }

  emitWindowState(windowId: number): void {
    const state = this.getWindowState(windowId);
    const mw = this.windows.get(windowId);
    if (!state || !mw || mw.win.isDestroyed()) return;
    mw.win.webContents.send('window:state-changed', state);
    if (!mw.overlayView.webContents.isDestroyed()) {
      mw.overlayView.webContents.send('window:state-changed', state);
    }
    this.scheduleSaveSession(mw);
  }

  private scheduleSaveSession(mw: ManagedWindow): void {
    if (mw.isIncognito) return;
    if (this.sessionSaveTimer) clearTimeout(this.sessionSaveTimer);
    this.sessionSaveTimer = setTimeout(() => {
      const urls = mw.tabOrder
        .map((id) => mw.tabs.get(id)?.state.url)
        .filter((u): u is string => Boolean(u));
      if (urls.length > 0) {
        this.db.setRawSetting('last_session_tabs', JSON.stringify({ urls }));
      }
    }, 500);
  }

  broadcastSettings(settings: BrowserSettings): void {
    for (const mw of this.windows.values()) {
      if (!mw.win.isDestroyed()) {
        mw.win.webContents.send('settings:changed', settings);
      }
      if (!mw.overlayView.webContents.isDestroyed()) {
        mw.overlayView.webContents.send('settings:changed', settings);
      }
    }
  }

  broadcastBookmarksChanged(): void {
    for (const mw of this.windows.values()) {
      if (!mw.win.isDestroyed()) {
        mw.win.webContents.send('bookmarks:changed');
      }
      if (!mw.overlayView.webContents.isDestroyed()) {
        mw.overlayView.webContents.send('bookmarks:changed');
      }
    }
  }

  broadcastDownloadsChanged(downloads: ReturnType<DownloadManager['getAll']>): void {
    for (const mw of this.windows.values()) {
      if (!mw.win.isDestroyed()) {
        mw.win.webContents.send('downloads:changed', downloads);
      }
      if (!mw.overlayView.webContents.isDestroyed()) {
        mw.overlayView.webContents.send('downloads:changed', downloads);
      }
    }
  }

  setChromeInsets(windowId: number, insets: { top: number; right: number; bottom: number; left: number }): void {
    const mw = this.windows.get(windowId);
    if (!mw) return;
    mw.insets = insets;
    this.layoutActiveView(windowId);
  }

  private layoutActiveView(windowId: number): void {
    const mw = this.windows.get(windowId);
    if (!mw || mw.win.isDestroyed()) return;

    const [winW, winH] = mw.win.getContentSize();
    const activeTab = mw.activeTabId ? mw.tabs.get(mw.activeTabId) : undefined;

    for (const [tabId, tab] of mw.tabs.entries()) {
      if (!tab.view) continue;
      const shouldShow =
        tabId === mw.activeTabId &&
        !tab.state.isInternal &&
        !tab.state.isReaderMode &&
        !tab.state.errorText;

      if (shouldShow) {
        if (!mw.win.contentView.children.includes(tab.view)) {
          mw.win.contentView.addChildView(tab.view);
        }
        if (mw.isHtmlFullScreen) {
          tab.view.setBounds({ x: 0, y: 0, width: winW, height: winH });
        } else {
          const x = Math.max(0, mw.insets.left);
          const y = Math.max(0, mw.insets.top);
          const width = Math.max(100, winW - mw.insets.left - mw.insets.right);
          const height = Math.max(100, winH - mw.insets.top - mw.insets.bottom);
          tab.view.setBounds({ x, y, width, height });
        }
        tab.view.setVisible(true);
      } else {
        tab.view.setVisible(false);
      }
    }

    // Ensure overlayView stays above active tab view if open
    this.layoutOverlayView(mw, winW, winH);
    void activeTab;
  }

  private layoutOverlayView(mw: ManagedWindow, winW: number, winH: number): void {
    if (mw.overlayState.type === 'none') {
      mw.overlayView.setVisible(false);
      if (mw.win.contentView.children.includes(mw.overlayView)) {
        mw.win.contentView.removeChildView(mw.overlayView);
      }
      return;
    }

    if (!mw.win.contentView.children.includes(mw.overlayView)) {
      mw.win.contentView.addChildView(mw.overlayView);
    }

    if (mw.overlayState.type === 'omnibox' && mw.overlayState.anchorRect) {
      // Position strictly below the address bar so the user keeps typing focus in AddressBar!
      const rect = mw.overlayState.anchorRect;
      mw.overlayView.setBounds({
        x: Math.max(0, Math.round(rect.x - 4)),
        y: Math.max(0, Math.round(rect.y + rect.height + 4)),
        width: Math.min(winW, Math.round(rect.width + 8)),
        height: Math.min(380, Math.max(120, winH - Math.round(rect.y + rect.height + 16))),
      });
    } else {
      // Cover content area below chrome (or full area below tab bar) so clicking outside dismisses popover
      const topY = mw.overlayState.type === 'menu' || mw.overlayState.type === 'downloads' || mw.overlayState.type === 'bookmark' || mw.overlayState.type === 'translate' || mw.overlayState.type === 'site-info'
        ? Math.max(0, Math.round((mw.overlayState.anchorRect?.y ?? 80) + (mw.overlayState.anchorRect?.height ?? 0)))
        : 38;
      mw.overlayView.setBounds({
        x: 0,
        y: topY,
        width: winW,
        height: Math.max(100, winH - topY),
      });
    }
    mw.overlayView.setVisible(true);
  }

  setOverlayState(windowId: number, state: OverlayState): void {
    const mw = this.windows.get(windowId);
    if (!mw || mw.win.isDestroyed()) return;
    mw.overlayState = state;
    const [winW, winH] = mw.win.getContentSize();
    this.layoutOverlayView(mw, winW, winH);
    if (!mw.overlayView.webContents.isDestroyed()) {
      mw.overlayView.webContents.send('overlay:state-changed', state);
    }
    mw.win.webContents.send('overlay:state-changed', state);
  }

  getOverlayState(windowId: number): OverlayState {
    return this.windows.get(windowId)?.overlayState ?? { type: 'none' };
  }

  dispatchFromOverlay(windowId: number, action: string, payload?: unknown): void {
    const mw = this.windows.get(windowId);
    if (!mw || mw.win.isDestroyed()) return;
    mw.win.webContents.send('overlay:action', action, payload);
  }

  private getInternalTitle(url: string): string {
    if (url.startsWith('chromix://newtab')) return 'New Tab';
    if (url.startsWith('chromix://history')) return 'History';
    if (url.startsWith('chromix://downloads')) return 'Downloads';
    if (url.startsWith('chromix://bookmarks')) return 'Bookmarks';
    if (url.startsWith('chromix://settings')) return 'Settings';
    if (url.startsWith('chromix://extensions')) return 'Extensions';
    return 'CHROMIX';
  }

  private getSecurityState(url: string): 'secure' | 'insecure' | 'internal' {
    if (url.startsWith('chromix://') || url.startsWith('view-source:')) return 'internal';
    if (url.startsWith('https://')) return 'secure';
    return 'insecure';
  }

  resolveNavigationInput(rawInput: string): string {
    const trimmed = rawInput.trim();
    if (!trimmed) return 'chromix://newtab';

    if (
      trimmed.startsWith('chromix://') ||
      trimmed.startsWith('http://') ||
      trimmed.startsWith('https://') ||
      trimmed.startsWith('view-source:') ||
      trimmed.startsWith('about:') ||
      trimmed.startsWith('file://')
    ) {
      return trimmed;
    }

    if (/^localhost(:\d+)?(\/.*)?$/i.test(trimmed) || /^\d{1,3}(\.\d{1,3}){3}(:\d+)?(\/.*)?$/.test(trimmed)) {
      return `http://${trimmed}`;
    }

    if (!/\s/.test(trimmed) && /^[^\s.]+\.[^\s]{2,}/.test(trimmed)) {
      return `https://${trimmed}`;
    }

    const settings = this.db.getSettings();
    let template = SEARCH_ENGINES.google.searchUrl;
    if (settings.search_engine === 'custom' && settings.custom_search_url.includes('%s')) {
      template = settings.custom_search_url;
    } else if (settings.search_engine !== 'custom' && SEARCH_ENGINES[settings.search_engine]) {
      template = SEARCH_ENGINES[settings.search_engine].searchUrl;
    }
    return template.replace('%s', encodeURIComponent(trimmed));
  }

  private ensureTabWebView(mw: ManagedWindow, tab: ManagedTab): WebContentsView {
    if (tab.view) return tab.view;

    const settings = this.db.getSettings();
    const view = new WebContentsView({
      webPreferences: {
        session: mw.session,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        webSecurity: true,
        allowRunningInsecureContent: false,
        javascript: settings.javascript_enabled,
        defaultFontSize: settings.font_size,
      },
    });
    view.setBackgroundColor('#ffffff');
    tab.view = view;
    const wc = view.webContents;
    const tabId = tab.state.id;

    wc.setZoomFactor(settings.default_zoom || 1.0);
    tab.state.zoomFactor = settings.default_zoom || 1.0;

    this.attachShortcuts(wc, mw.windowId);

    // Prevent untrusted websites from accessing local files or internal chromix:// pages
    wc.on('will-navigate', (event, targetUrl) => {
      if (targetUrl.startsWith('file://') || targetUrl.startsWith('chromix://')) {
        event.preventDefault();
      }
    });

    wc.setWindowOpenHandler(({ url }) => {
      if (!url || url.startsWith('file://') || url.startsWith('chromix://')) {
        return { action: 'deny' };
      }
      this.createTab(mw.windowId, url, true).catch(() => {});
      return { action: 'deny' };
    });

    wc.on('did-start-loading', () => {
      tab.state.isLoading = true;
      tab.state.loadProgress = 20;
      tab.state.errorText = undefined;
      this.emitWindowState(mw.windowId);
    });

    wc.on('did-stop-loading', () => {
      tab.state.isLoading = false;
      tab.state.loadProgress = 100;
      this.syncNavigationFlags(tab);
      this.emitWindowState(mw.windowId);
    });

    wc.on('did-navigate', (_ev, navUrl) => {
      tab.state.url = navUrl;
      tab.state.isInternal = false;
      tab.state.isReaderMode = false;
      tab.state.securityState = this.getSecurityState(navUrl);
      tab.state.loadProgress = 65;
      this.syncNavigationFlags(tab);
      if (!mw.isIncognito) {
        this.db.recordHistory(navUrl, tab.state.title || navUrl, tab.state.favicon);
      }
      this.emitWindowState(mw.windowId);
    });

    wc.on('did-navigate-in-page', (_ev, navUrl) => {
      tab.state.url = navUrl;
      tab.state.securityState = this.getSecurityState(navUrl);
      this.syncNavigationFlags(tab);
      if (!mw.isIncognito) {
        this.db.recordHistory(navUrl, tab.state.title || navUrl, tab.state.favicon);
      }
      this.emitWindowState(mw.windowId);
    });

    wc.on('page-title-updated', (_ev, title) => {
      if (!tab.state.isInternal) {
        tab.state.title = title || tab.state.url;
        if (!mw.isIncognito) {
          this.db.updateHistoryMetadata(tab.state.url, tab.state.title, undefined);
        }
        this.emitWindowState(mw.windowId);
      }
    });

    wc.on('page-favicon-updated', (_ev, favicons) => {
      if (!tab.state.isInternal && favicons.length > 0) {
        tab.state.favicon = favicons[0];
        if (!mw.isIncognito) {
          this.db.updateHistoryMetadata(tab.state.url, undefined, favicons[0]);
        }
        this.emitWindowState(mw.windowId);
      }
    });

    wc.on('did-fail-load', (_ev, errorCode, errorDescription, validatedURL, isMainFrame) => {
      if (!isMainFrame || errorCode === -3) return; // Ignore ERR_ABORTED
      tab.state.isLoading = false;
      tab.state.loadProgress = 0;
      tab.state.errorText = `${errorDescription} (${errorCode}) - ${validatedURL}`;
      this.emitWindowState(mw.windowId);
    });

    wc.on('media-started-playing', () => {
      tab.state.isAudible = true;
      this.emitWindowState(mw.windowId);
    });

    wc.on('media-paused', () => {
      tab.state.isAudible = false;
      this.emitWindowState(mw.windowId);
    });

    wc.on('found-in-page', (_ev, result) => {
      mw.win.webContents.send('find:result', tabId, result as FindInPageResult);
    });

    wc.on('enter-html-full-screen', () => {
      mw.isHtmlFullScreen = true;
      if (!mw.win.isFullScreen()) mw.win.setFullScreen(true);
      this.layoutActiveView(mw.windowId);
    });

    wc.on('leave-html-full-screen', () => {
      mw.isHtmlFullScreen = false;
      if (mw.win.isFullScreen()) mw.win.setFullScreen(false);
      this.layoutActiveView(mw.windowId);
    });

    wc.on('context-menu', (_ev, params) => {
      this.showPageContextMenu(mw, tab, params);
    });

    return view;
  }

  private syncNavigationFlags(tab: ManagedTab): void {
    if (tab.state.isInternal) {
      tab.state.canGoBack = tab.historyIndex > 0;
      tab.state.canGoForward = tab.historyIndex < tab.historyStack.length - 1;
      return;
    }
    const wcCanBack = tab.view ? tab.view.webContents.navigationHistory.canGoBack() : false;
    const wcCanFwd = tab.view ? tab.view.webContents.navigationHistory.canGoForward() : false;
    tab.state.canGoBack = wcCanBack || tab.historyIndex > 0;
    tab.state.canGoForward = wcCanFwd || tab.historyIndex < tab.historyStack.length - 1;
  }

  async createTab(windowId: number, rawUrl = 'chromix://newtab', activate = true): Promise<TabState> {
    const mw = this.windows.get(windowId);
    if (!mw) throw new Error('Window not found');

    const resolvedUrl = this.resolveNavigationInput(rawUrl);
    const isInternal = resolvedUrl.startsWith('chromix://');
    const id = crypto.randomUUID();
    const settings = this.db.getSettings();

    const state: TabState = {
      id,
      windowId,
      title: isInternal ? this.getInternalTitle(resolvedUrl) : resolvedUrl,
      url: resolvedUrl,
      favicon: '',
      isLoading: !isInternal,
      loadProgress: isInternal ? 100 : 15,
      canGoBack: false,
      canGoForward: false,
      zoomFactor: settings.default_zoom || 1.0,
      isPinned: false,
      isMuted: false,
      isAudible: false,
      isReaderMode: false,
      isInternal,
      securityState: this.getSecurityState(resolvedUrl),
    };

    const tab: ManagedTab = {
      state,
      view: null,
      historyStack: [resolvedUrl],
      historyIndex: 0,
    };

    mw.tabs.set(id, tab);
    mw.tabOrder.push(id);
    if (activate || !mw.activeTabId) {
      mw.activeTabId = id;
    }

    if (!isInternal) {
      const view = this.ensureTabWebView(mw, tab);
      view.webContents.loadURL(resolvedUrl).catch(() => {});
    }

    this.layoutActiveView(windowId);
    this.emitWindowState(windowId);
    return state;
  }

  async closeTab(windowId: number, tabId: string): Promise<void> {
    const mw = this.windows.get(windowId);
    if (!mw) return;
    const tab = mw.tabs.get(tabId);
    if (!tab) return;

    if (!mw.isIncognito && tab.state.url && tab.state.url !== 'chromix://newtab') {
      this.db.addRecentlyClosedTab({
        title: tab.state.title,
        url: tab.state.url,
        favicon: tab.state.favicon,
      });
    }

    const idx = mw.tabOrder.indexOf(tabId);
    mw.tabOrder = mw.tabOrder.filter((id) => id !== tabId);
    mw.tabs.delete(tabId);

    if (tab.view) {
      if (mw.win.contentView.children.includes(tab.view)) {
        mw.win.contentView.removeChildView(tab.view);
      }
      try {
        tab.view.webContents.close();
      } catch {
        // ignore
      }
    }

    if (mw.tabOrder.length === 0) {
      // Open a fresh New Tab so closing the last tab keeps the browser ready
      await this.createTab(windowId, 'chromix://newtab', true);
      return;
    }

    if (mw.activeTabId === tabId) {
      const nextIdx = Math.min(idx, mw.tabOrder.length - 1);
      mw.activeTabId = mw.tabOrder[nextIdx];
    }

    this.layoutActiveView(windowId);
    this.emitWindowState(windowId);
  }

  switchTab(windowId: number, tabId: string): void {
    const mw = this.windows.get(windowId);
    if (!mw || !mw.tabs.has(tabId)) return;
    mw.activeTabId = tabId;
    this.setOverlayState(windowId, { type: 'none' });
    this.layoutActiveView(windowId);
    this.emitWindowState(windowId);
  }

  async duplicateTab(windowId: number, tabId: string): Promise<TabState | null> {
    const mw = this.windows.get(windowId);
    const tab = mw?.tabs.get(tabId);
    if (!mw || !tab) return null;
    return this.createTab(windowId, tab.state.url, true);
  }

  async reopenClosedTab(windowId: number): Promise<TabState | null> {
    const mw = this.windows.get(windowId);
    if (!mw || mw.isIncognito) return null;
    const recent = this.db.popRecentlyClosedTab();
    if (!recent) return null;
    return this.createTab(windowId, recent.url, true);
  }

  reorderTabs(windowId: number, tabIds: string[]): void {
    const mw = this.windows.get(windowId);
    if (!mw) return;
    const valid = tabIds.filter((id) => mw.tabs.has(id));
    for (const id of mw.tabOrder) {
      if (!valid.includes(id)) valid.push(id);
    }
    mw.tabOrder = valid;
    this.emitWindowState(windowId);
  }

  pinTab(windowId: number, tabId: string, pinned: boolean): void {
    const mw = this.windows.get(windowId);
    const tab = mw?.tabs.get(tabId);
    if (!mw || !tab) return;
    tab.state.isPinned = pinned;
    // Move pinned tabs before unpinned tabs
    mw.tabOrder.sort((a, b) => {
      const ta = mw.tabs.get(a)?.state.isPinned ? 0 : 1;
      const tb = mw.tabs.get(b)?.state.isPinned ? 0 : 1;
      return ta - tb;
    });
    this.emitWindowState(windowId);
  }

  muteTab(windowId: number, tabId: string, muted: boolean): void {
    const mw = this.windows.get(windowId);
    const tab = mw?.tabs.get(tabId);
    if (!mw || !tab) return;
    tab.state.isMuted = muted;
    if (tab.view) {
      tab.view.webContents.setAudioMuted(muted);
    }
    this.emitWindowState(windowId);
  }

  async navigate(windowId: number, tabId: string, input: string): Promise<void> {
    const mw = this.windows.get(windowId);
    const tab = mw?.tabs.get(tabId);
    if (!mw || !tab) return;

    const targetUrl = this.resolveNavigationInput(input);
    const isInternal = targetUrl.startsWith('chromix://');

    // Update virtual history stack when transitioning to/from internal pages
    if (tab.historyStack[tab.historyIndex] !== targetUrl) {
      tab.historyStack = tab.historyStack.slice(0, tab.historyIndex + 1);
      tab.historyStack.push(targetUrl);
      tab.historyIndex = tab.historyStack.length - 1;
    }

    tab.state.url = targetUrl;
    tab.state.isInternal = isInternal;
    tab.state.isReaderMode = false;
    tab.state.errorText = undefined;
    tab.state.securityState = this.getSecurityState(targetUrl);

    if (isInternal) {
      tab.state.title = this.getInternalTitle(targetUrl);
      tab.state.favicon = '';
      tab.state.isLoading = false;
      tab.state.loadProgress = 100;
      this.syncNavigationFlags(tab);
      this.layoutActiveView(windowId);
      this.emitWindowState(windowId);
    } else {
      tab.state.isLoading = true;
      tab.state.loadProgress = 20;
      const view = this.ensureTabWebView(mw, tab);
      this.layoutActiveView(windowId);
      this.emitWindowState(windowId);
      view.webContents.loadURL(targetUrl).catch(() => {});
    }
  }

  goBack(windowId: number, tabId: string): void {
    const mw = this.windows.get(windowId);
    const tab = mw?.tabs.get(tabId);
    if (!mw || !tab) return;

    if (!tab.state.isInternal && tab.view && tab.view.webContents.navigationHistory.canGoBack()) {
      tab.view.webContents.navigationHistory.goBack();
      return;
    }

    if (tab.historyIndex > 0) {
      tab.historyIndex -= 1;
      const prevUrl = tab.historyStack[tab.historyIndex];
      this.loadHistorySlot(mw, tab, prevUrl);
    }
  }

  goForward(windowId: number, tabId: string): void {
    const mw = this.windows.get(windowId);
    const tab = mw?.tabs.get(tabId);
    if (!mw || !tab) return;

    if (!tab.state.isInternal && tab.view && tab.view.webContents.navigationHistory.canGoForward()) {
      tab.view.webContents.navigationHistory.goForward();
      return;
    }

    if (tab.historyIndex < tab.historyStack.length - 1) {
      tab.historyIndex += 1;
      const nextUrl = tab.historyStack[tab.historyIndex];
      this.loadHistorySlot(mw, tab, nextUrl);
    }
  }

  private loadHistorySlot(mw: ManagedWindow, tab: ManagedTab, targetUrl: string): void {
    const isInternal = targetUrl.startsWith('chromix://');
    tab.state.url = targetUrl;
    tab.state.isInternal = isInternal;
    tab.state.isReaderMode = false;
    tab.state.securityState = this.getSecurityState(targetUrl);
    if (isInternal) {
      tab.state.title = this.getInternalTitle(targetUrl);
      tab.state.favicon = '';
      tab.state.isLoading = false;
      tab.state.loadProgress = 100;
    } else {
      const view = this.ensureTabWebView(mw, tab);
      view.webContents.loadURL(targetUrl).catch(() => {});
    }
    this.syncNavigationFlags(tab);
    this.layoutActiveView(mw.windowId);
    this.emitWindowState(mw.windowId);
  }

  reload(windowId: number, tabId: string): void {
    const mw = this.windows.get(windowId);
    const tab = mw?.tabs.get(tabId);
    if (!mw || !tab) return;
    if (tab.state.isInternal) {
      this.emitWindowState(windowId);
      return;
    }
    if (tab.view) {
      tab.view.webContents.reload();
    }
  }

  stop(windowId: number, tabId: string): void {
    const mw = this.windows.get(windowId);
    const tab = mw?.tabs.get(tabId);
    if (!mw || !tab || !tab.view) return;
    tab.view.webContents.stop();
    tab.state.isLoading = false;
    tab.state.loadProgress = 0;
    this.emitWindowState(windowId);
  }

  goHome(windowId: number, tabId: string): void {
    const settings = this.db.getSettings();
    this.navigate(windowId, tabId, settings.homepage || 'chromix://newtab').catch(() => {});
  }

  setZoom(windowId: number, tabId: string, factor: number): number {
    const mw = this.windows.get(windowId);
    const tab = mw?.tabs.get(tabId);
    if (!mw || !tab) return 1.0;
    const clamped = Math.min(3.0, Math.max(0.25, Number(factor.toFixed(2))));
    tab.state.zoomFactor = clamped;
    if (tab.view) {
      tab.view.webContents.setZoomFactor(clamped);
    }
    this.emitWindowState(windowId);
    return clamped;
  }

  findInPage(
    windowId: number,
    tabId: string,
    text: string,
    options?: { forward?: boolean; matchCase?: boolean; findNext?: boolean }
  ): void {
    const mw = this.windows.get(windowId);
    const tab = mw?.tabs.get(tabId);
    if (!mw || !tab || !tab.view || tab.state.isInternal) return;
    if (!text) {
      tab.view.webContents.stopFindInPage('clearSelection');
      return;
    }
    tab.findRequestId = tab.view.webContents.findInPage(text, {
      forward: options?.forward ?? true,
      matchCase: options?.matchCase ?? false,
      findNext: options?.findNext ?? false,
    });
  }

  stopFindInPage(windowId: number, tabId: string): void {
    const mw = this.windows.get(windowId);
    const tab = mw?.tabs.get(tabId);
    if (!mw || !tab || !tab.view) return;
    tab.view.webContents.stopFindInPage('clearSelection');
  }

  printPage(windowId: number, tabId: string): void {
    const mw = this.windows.get(windowId);
    const tab = mw?.tabs.get(tabId);
    if (!mw || !tab) return;
    if (tab.view && !tab.state.isInternal) {
      tab.view.webContents.print({});
    } else {
      mw.win.webContents.print({});
    }
  }

  async savePage(windowId: number, tabId: string): Promise<{ saved: boolean; filePath?: string }> {
    const mw = this.windows.get(windowId);
    const tab = mw?.tabs.get(tabId);
    if (!mw || !tab || !tab.view || tab.state.isInternal) {
      return { saved: false };
    }
    const safeTitle = (tab.state.title || 'webpage').replace(/[<>:"/\\|?*]+/g, '_').slice(0, 60);
    const res = await dialog.showSaveDialog(mw.win, {
      title: 'Save Webpage As',
      defaultPath: path.join(app.getPath('downloads'), `${safeTitle}.html`),
      filters: [
        { name: 'Webpage, Complete', extensions: ['html', 'htm'] },
      ],
    });
    if (res.canceled || !res.filePath) return { saved: false };
    await tab.view.webContents.savePage(res.filePath, 'HTMLComplete');
    return { saved: true, filePath: res.filePath };
  }

  async viewSource(windowId: number, tabId: string): Promise<void> {
    const mw = this.windows.get(windowId);
    const tab = mw?.tabs.get(tabId);
    if (!mw || !tab || tab.state.isInternal) return;
    const url = tab.state.url;
    if (!url.startsWith('view-source:')) {
      await this.createTab(windowId, `view-source:${url}`, true);
    }
  }

  toggleDevTools(windowId: number, tabId: string): void {
    const mw = this.windows.get(windowId);
    const tab = mw?.tabs.get(tabId);
    if (!mw || !tab) return;
    const wc = tab.view && !tab.state.isInternal ? tab.view.webContents : mw.win.webContents;
    if (wc.isDevToolsOpened()) {
      wc.closeDevTools();
    } else {
      wc.openDevTools({ mode: 'right' });
    }
  }

  async triggerPiP(windowId: number, tabId: string): Promise<{ ok: boolean; reason?: string }> {
    const mw = this.windows.get(windowId);
    const tab = mw?.tabs.get(tabId);
    if (!mw || !tab || !tab.view || tab.state.isInternal) {
      return { ok: false, reason: 'Open a webpage containing a video first.' };
    }
    try {
      const result = await tab.view.webContents.executeJavaScript(`
        (async () => {
          if (document.pictureInPictureElement) {
            await document.exitPictureInPicture();
            return { ok: true, exited: true };
          }
          const videos = Array.from(document.querySelectorAll('video'));
          if (videos.length === 0) return { ok: false, reason: 'No video element found on this page.' };
          const playing = videos.find(v => !v.paused && !v.ended) || videos[0];
          if (!document.pictureInPictureEnabled) return { ok: false, reason: 'Picture-in-Picture is disabled on this page.' };
          await playing.requestPictureInPicture();
          return { ok: true };
        })()
      `, true);
      return result;
    } catch (err) {
      return { ok: false, reason: err instanceof Error ? err.message : 'Unable to enter Picture-in-Picture.' };
    }
  }

  async extractReaderMode(windowId: number, tabId: string): Promise<ReaderArticle | null> {
    const mw = this.windows.get(windowId);
    const tab = mw?.tabs.get(tabId);
    if (!mw || !tab || !tab.view || tab.state.isInternal) return null;

    if (tab.state.isReaderMode) {
      tab.state.isReaderMode = false;
      this.layoutActiveView(windowId);
      this.emitWindowState(windowId);
      return null;
    }

    try {
      const article = await tab.view.webContents.executeJavaScript(`
        (() => {
          const title = document.querySelector('h1')?.innerText?.trim() || document.title || '';
          const byline = document.querySelector('[rel="author"], .author, .byline, meta[name="author"]')?.getAttribute?.('content')
            || document.querySelector('[rel="author"], .author, .byline')?.innerText?.trim() || '';
          const siteName = document.querySelector('meta[property="og:site_name"]')?.getAttribute('content') || location.hostname;
          const candidates = Array.from(document.querySelectorAll('article, main, [role="main"], .post-content, .article-body, .entry-content'));
          let root = candidates.sort((a, b) => (b.innerText?.length || 0) - (a.innerText?.length || 0))[0] || document.body;
          const clone = root.cloneNode(true);
          clone.querySelectorAll('script, style, nav, header, footer, aside, iframe, form, button, .ads, .advertisement').forEach(el => el.remove());
          const blocks = [];
          clone.querySelectorAll('h1, h2, h3, h4, p, ul, ol, blockquote, pre').forEach(el => {
            const text = el.innerText?.trim();
            if (!text || text.length < 2) return;
            const tag = el.tagName.toLowerCase();
            if (tag === 'ul' || tag === 'ol' || tag === 'pre' || tag === 'blockquote') {
              blocks.push('<' + tag + '>' + el.innerHTML + '</' + tag + '>');
            } else {
              const safe = text.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
              blocks.push('<' + tag + '>' + safe + '</' + tag + '>');
            }
          });
          const html = blocks.join('');
          return {
            title,
            byline,
            siteName,
            contentHtml: html || '<p>' + (clone.innerText || '').slice(0, 8000).replace(/\\n+/g, '</p><p>') + '</p>',
            textLength: (clone.innerText || '').length,
            url: location.href
          };
        })()
      `, true);

      tab.state.isReaderMode = true;
      this.layoutActiveView(windowId);
      this.emitWindowState(windowId);
      return article as ReaderArticle;
    } catch {
      return null;
    }
  }

  async translatePage(windowId: number, tabId: string, targetLang: string): Promise<void> {
    const mw = this.windows.get(windowId);
    const tab = mw?.tabs.get(tabId);
    if (!mw || !tab || tab.state.isInternal) return;
    const url = tab.state.url;
    const translatedUrl = `https://translate.google.com/translate?sl=auto&tl=${encodeURIComponent(
      targetLang
    )}&u=${encodeURIComponent(url)}`;
    await this.navigate(windowId, tabId, translatedUrl);
  }

  getOmniboxSuggestions(query: string): OmniboxSuggestion[] {
    const q = query.trim();
    if (!q) return [];
    const lower = q.toLowerCase();
    const suggestions: OmniboxSuggestion[] = [];
    const seenUrls = new Set<string>();

    // Search suggestion
    const settings = this.db.getSettings();
    const engineName =
      settings.search_engine === 'custom'
        ? 'Custom Search'
        : SEARCH_ENGINES[settings.search_engine]?.name || 'Google';

    suggestions.push({
      id: 'search-query',
      type: 'search',
      title: `${q} — Search with ${engineName}`,
      url: this.resolveNavigationInput(q),
    });

    if (/^[^\s.]+\.[^\s]{2,}/.test(q) || q.startsWith('http://') || q.startsWith('https://')) {
      const resolved = this.resolveNavigationInput(q);
      suggestions.push({
        id: 'direct-url',
        type: 'url',
        title: resolved,
        url: resolved,
      });
      seenUrls.add(resolved);
    }

    // Bookmarks match
    const { bookmarks } = this.db.getBookmarks();
    for (const bm of bookmarks) {
      if (bm.title.toLowerCase().includes(lower) || bm.url.toLowerCase().includes(lower)) {
        if (!seenUrls.has(bm.url)) {
          seenUrls.add(bm.url);
          suggestions.push({
            id: `bm-${bm.id}`,
            type: 'bookmark',
            title: bm.title,
            url: bm.url,
            favicon: bm.favicon,
          });
        }
      }
      if (suggestions.length >= 6) break;
    }

    // History match
    const history = this.db.getHistory(q, 10);
    for (const h of history) {
      if (!seenUrls.has(h.url)) {
        seenUrls.add(h.url);
        suggestions.push({
          id: `hist-${h.id}`,
          type: 'history',
          title: h.title,
          url: h.url,
          favicon: h.favicon,
        });
      }
      if (suggestions.length >= 8) break;
    }

    return suggestions;
  }

  respondPermissionRequest(requestId: string, allow: boolean, remember: boolean): void {
    const pending = this.pendingPermissions.get(requestId);
    if (!pending) return;
    this.pendingPermissions.delete(requestId);
    pending.callback(allow);
    if (remember) {
      const mw = this.windows.get(pending.windowId);
      if (!mw?.isIncognito) {
        this.db.setPermission(pending.origin, pending.permission, allow ? 'allow' : 'deny');
      }
    }
    this.setOverlayState(pending.windowId, { type: 'none' });
  }

  getWindow(windowId: number): ManagedWindow | undefined {
    return this.windows.get(windowId);
  }

  private showPageContextMenu(mw: ManagedWindow, tab: ManagedTab, params: Electron.ContextMenuParams): void {
    const template: MenuItemConstructorOptions[] = [];

    if (params.linkURL) {
      template.push(
        {
          label: 'Open link in new tab',
          click: () => this.createTab(mw.windowId, params.linkURL, true),
        },
        {
          label: 'Copy link address',
          click: () => clipboard.writeText(params.linkURL),
        },
        { type: 'separator' }
      );
    }

    if (params.mediaType === 'image' && params.srcURL) {
      template.push(
        {
          label: 'Open image in new tab',
          click: () => this.createTab(mw.windowId, params.srcURL, true),
        },
        {
          label: 'Save image as...',
          click: () => tab.view?.webContents.downloadURL(params.srcURL),
        },
        {
          label: 'Copy image address',
          click: () => clipboard.writeText(params.srcURL),
        },
        { type: 'separator' }
      );
    }

    if (params.mediaType === 'video') {
      template.push(
        {
          label: 'Picture-in-Picture',
          click: () => this.triggerPiP(mw.windowId, tab.state.id),
        },
        { type: 'separator' }
      );
    }

    if (params.isEditable) {
      template.push(
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' },
        { type: 'separator' }
      );
    } else if (params.selectionText) {
      const shortSel = params.selectionText.trim().slice(0, 28);
      template.push(
        { role: 'copy' },
        {
          label: `Search for "${shortSel}${params.selectionText.length > 28 ? '...' : ''}"`,
          click: () => this.createTab(mw.windowId, params.selectionText.trim(), true),
        },
        { type: 'separator' }
      );
    }

    template.push(
      {
        label: 'Back',
        enabled: tab.state.canGoBack,
        click: () => this.goBack(mw.windowId, tab.state.id),
      },
      {
        label: 'Forward',
        enabled: tab.state.canGoForward,
        click: () => this.goForward(mw.windowId, tab.state.id),
      },
      {
        label: 'Reload',
        click: () => this.reload(mw.windowId, tab.state.id),
      },
      { type: 'separator' },
      {
        label: 'Save as...',
        click: () => this.savePage(mw.windowId, tab.state.id),
      },
      {
        label: 'Print...',
        click: () => this.printPage(mw.windowId, tab.state.id),
      },
      {
        label: 'Translate to English',
        click: () => this.translatePage(mw.windowId, tab.state.id, 'en'),
      },
      { type: 'separator' },
      {
        label: 'View page source',
        click: () => this.viewSource(mw.windowId, tab.state.id),
      },
      {
        label: 'Inspect element',
        click: () => tab.view?.webContents.inspectElement(params.x, params.y),
      }
    );

    const menu = Menu.buildFromTemplate(template);
    menu.popup({ window: mw.win });
  }

  private attachShortcuts(wc: WebContents, windowId: number): void {
    wc.on('before-input-event', (event, input) => {
      if (input.type !== 'keyDown') return;
      const mw = this.windows.get(windowId);
      if (!mw) return;

      const ctrl = input.control || input.meta;
      const shift = input.shift;
      const key = input.key.toLowerCase();

      if (input.key === 'F5') {
        event.preventDefault();
        if (mw.activeTabId) this.reload(windowId, mw.activeTabId);
        return;
      }
      if (input.key === 'F11') {
        event.preventDefault();
        mw.win.setFullScreen(!mw.win.isFullScreen());
        return;
      }
      if (input.key === 'F12') {
        event.preventDefault();
        if (mw.activeTabId) this.toggleDevTools(windowId, mw.activeTabId);
        return;
      }
      if (input.key === 'Escape') {
        if (mw.overlayState.type !== 'none') {
          event.preventDefault();
          this.setOverlayState(windowId, { type: 'none' });
          return;
        }
        mw.win.webContents.send('shortcut:action', 'escape');
        return;
      }

      if (!ctrl) return;

      if (key === 't' && !shift) {
        event.preventDefault();
        this.createTab(windowId, 'chromix://newtab', true);
      } else if (key === 't' && shift) {
        event.preventDefault();
        this.reopenClosedTab(windowId);
      } else if (key === 'w' && !shift) {
        event.preventDefault();
        if (mw.activeTabId) this.closeTab(windowId, mw.activeTabId);
      } else if (key === 'n' && !shift) {
        event.preventDefault();
        this.createWindow(false);
      } else if (key === 'n' && shift) {
        event.preventDefault();
        this.createWindow(true);
      } else if (key === 'l' && !shift) {
        event.preventDefault();
        mw.win.webContents.focus();
        mw.win.webContents.send('shortcut:action', 'focus-address-bar');
      } else if (key === 'r' && !shift) {
        event.preventDefault();
        if (mw.activeTabId) this.reload(windowId, mw.activeTabId);
      } else if (key === 'd' && !shift) {
        event.preventDefault();
        mw.win.webContents.send('shortcut:action', 'bookmark-current');
      } else if (key === 'h' && !shift) {
        event.preventDefault();
        this.createTab(windowId, 'chromix://history', true);
      } else if (key === 'j' && !shift) {
        event.preventDefault();
        this.createTab(windowId, 'chromix://downloads', true);
      } else if (key === 'b' && shift) {
        event.preventDefault();
        const cur = this.db.getSettings();
        const next = this.db.updateSettings({ show_bookmarks_bar: !cur.show_bookmarks_bar });
        this.broadcastSettings(next);
      } else if (key === 'f' && !shift) {
        event.preventDefault();
        mw.win.webContents.focus();
        mw.win.webContents.send('shortcut:action', 'open-find');
      } else if (key === 'p' && !shift) {
        event.preventDefault();
        if (mw.activeTabId) this.printPage(windowId, mw.activeTabId);
      } else if (key === 's' && !shift) {
        event.preventDefault();
        if (mw.activeTabId) this.savePage(windowId, mw.activeTabId);
      } else if (key === 'u' && !shift) {
        event.preventDefault();
        if (mw.activeTabId) this.viewSource(windowId, mw.activeTabId);
      } else if (input.key === 'Tab') {
        event.preventDefault();
        if (mw.tabOrder.length > 1 && mw.activeTabId) {
          const curIdx = mw.tabOrder.indexOf(mw.activeTabId);
          const delta = shift ? -1 : 1;
          const nextIdx = (curIdx + delta + mw.tabOrder.length) % mw.tabOrder.length;
          this.switchTab(windowId, mw.tabOrder[nextIdx]);
        }
      } else if (input.key === '=' || input.key === '+') {
        event.preventDefault();
        if (mw.activeTabId) {
          const cur = mw.tabs.get(mw.activeTabId)?.state.zoomFactor ?? 1.0;
          this.setZoom(windowId, mw.activeTabId, cur + 0.1);
        }
      } else if (input.key === '-' || input.key === '_') {
        event.preventDefault();
        if (mw.activeTabId) {
          const cur = mw.tabs.get(mw.activeTabId)?.state.zoomFactor ?? 1.0;
          this.setZoom(windowId, mw.activeTabId, cur - 0.1);
        }
      } else if (input.key === '0') {
        event.preventDefault();
        if (mw.activeTabId) this.setZoom(windowId, mw.activeTabId, 1.0);
      }
    });
  }
}
