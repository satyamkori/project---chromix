import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookmarksBar } from './components/BookmarksBar';
import { BrowserView } from './components/BrowserView';
import { FindBar } from './components/FindBar';
import { OverlayManager } from './components/OverlayManager';
import { Sidebar } from './components/Sidebar';
import { TabBar } from './components/TabBar';
import { Toolbar } from './components/Toolbar';
import { bookmarkService } from './services/bookmarkService';
import { browserService } from './services/browserService';
import { downloadService } from './services/downloadService';
import { settingsService } from './services/settingsService';
import {
  BookmarkFolder,
  BookmarkItem,
  BrowserSettings,
  DownloadItemRecord,
  FindInPageResult,
  ReaderArticle,
  WindowState,
} from './types/browser';

const DEFAULT_SETTINGS_FALLBACK: BrowserSettings = {
  search_engine: 'google',
  custom_search_url: 'https://www.google.com/search?q=%s',
  homepage: 'chromix://newtab',
  show_home_button: true,
  show_bookmarks_bar: true,
  startup_behavior: 'new_tab',
  startup_urls: ['chromix://newtab'],
  theme: 'system',
  accent_color: '#3b82f6',
  download_path: '',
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
  quick_shortcuts: [],
};

function applyTheme(settings: BrowserSettings, isIncognito: boolean): void {
  const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  const resolved =
    isIncognito || settings.theme === 'dark' || (settings.theme === 'system' && prefersDark)
      ? 'dark'
      : 'light';

  document.documentElement.setAttribute('data-theme', resolved);
  document.documentElement.setAttribute('data-incognito', isIncognito ? 'true' : 'false');
  if (!isIncognito && settings.accent_color) {
    document.documentElement.style.setProperty('--accent', settings.accent_color);
  } else {
    document.documentElement.style.removeProperty('--accent');
  }
}

export const App: React.FC = () => {
  const isOverlayMode = useMemo(
    () => new URLSearchParams(window.location.search).get('mode') === 'overlay',
    []
  );

  const [windowState, setWindowState] = useState<WindowState | null>(null);
  const [settings, setSettings] = useState<BrowserSettings>(DEFAULT_SETTINGS_FALLBACK);
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>([]);
  const [folders, setFolders] = useState<BookmarkFolder[]>([]);
  const [downloads, setDownloads] = useState<DownloadItemRecord[]>([]);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [findOpen, setFindOpen] = useState(false);
  const [findResult, setFindResult] = useState<FindInPageResult | null>(null);
  const [addressFocusTrigger, setAddressFocusTrigger] = useState(0);
  const [readerArticles, setReaderArticles] = useState<Record<string, ReaderArticle>>({});
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const headerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOverlayMode) {
      document.documentElement.classList.add('overlay-mode');
    }
  }, [isOverlayMode]);

  useEffect(() => {
    browserService.getWindowState().then(setWindowState).catch(() => {});
    settingsService.getSettings().then(setSettings).catch(() => {});

    const unsubWin = browserService.onWindowStateChanged(setWindowState);
    const unsubSet = settingsService.onSettingsChanged(setSettings);

    return () => {
      unsubWin();
      unsubSet();
    };
  }, []);

  useEffect(() => {
    applyTheme(settings, Boolean(windowState?.isIncognito));
  }, [settings, windowState?.isIncognito]);

  useEffect(() => {
    if (isOverlayMode) return;

    const refreshBookmarks = () => {
      bookmarkService
        .getAll()
        .then((res) => {
          setBookmarks(res.bookmarks);
          setFolders(res.folders);
        })
        .catch(() => {});
    };
    refreshBookmarks();
    downloadService.getAll().then(setDownloads).catch(() => {});

    const unsubBm = bookmarkService.onChanged(refreshBookmarks);
    const unsubDl = downloadService.onChanged(setDownloads);
    const unsubFind = browserService.onFindResult((tabId, res) => {
      if (tabId === windowState?.activeTabId) setFindResult(res);
    });

    return () => {
      unsubBm();
      unsubDl();
      unsubFind();
    };
  }, [isOverlayMode, windowState?.activeTabId]);

  const activeTab = useMemo(
    () => windowState?.tabs.find((t) => t.id === windowState.activeTabId),
    [windowState]
  );

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3000);
  }, []);

  useEffect(() => {
    if (isOverlayMode) return;

    const handleAction = (action: string) => {
      if (action === 'focus-address-bar') {
        setAddressFocusTrigger((n) => n + 1);
      } else if (action === 'open-find') {
        setFindOpen(true);
      } else if (action === 'bookmark-current' && activeTab && activeTab.url !== 'chromix://newtab') {
        browserService.openOverlay({
          type: 'bookmark',
          anchorRect: { x: window.innerWidth - 360, y: 46, width: 320, height: 34 },
          payload: { title: activeTab.title, url: activeTab.url, favicon: activeTab.favicon },
        });
      } else if (action === 'escape') {
        if (findOpen && activeTab) {
          setFindOpen(false);
          setFindResult(null);
          browserService.stopFindInPage(activeTab.id);
        }
      }
    };

    const unsubShort = browserService.onShortcutAction(handleAction);
    const unsubOverlayAct = browserService.onOverlayAction(handleAction);
    return () => {
      unsubShort();
      unsubOverlayAct();
    };
  }, [isOverlayMode, activeTab, findOpen]);

  // Synchronize WebContentsView insets whenever header height or sidebar changes
  useEffect(() => {
    if (isOverlayMode) return;

    const syncInsets = () => {
      const top = headerRef.current ? Math.ceil(headerRef.current.getBoundingClientRect().height) : 118;
      const right = sidebarOpen ? 340 : 0;
      browserService.setChromeInsets({ top, right, bottom: 0, left: 0 }).catch(() => {});
    };

    syncInsets();
    const observer = new ResizeObserver(syncInsets);
    if (headerRef.current) observer.observe(headerRef.current);
    return () => observer.disconnect();
  }, [isOverlayMode, sidebarOpen, settings.show_bookmarks_bar, findOpen, windowState?.isFullScreen]);

  if (isOverlayMode) {
    return <OverlayManager windowState={windowState} />;
  }

  const isCurrentBookmarked = Boolean(activeTab && bookmarks.some((b) => b.url === activeTab.url));

  const handleToggleReaderMode = async () => {
    if (!activeTab) return;
    const article = await browserService.extractReaderMode(activeTab.id);
    if (article) {
      setReaderArticles((prev) => ({ ...prev, [activeTab.id]: article }));
    }
  };

  const handleTriggerPiP = async () => {
    if (!activeTab) return;
    const res = await browserService.triggerPiP(activeTab.id);
    if (!res.ok && res.reason) {
      showToast(res.reason);
    }
  };

  return (
    <div className="browser-shell">
      {!windowState?.isFullScreen && (
        <header ref={headerRef} className="chrome-header">
          <TabBar
            tabs={windowState?.tabs || []}
            activeTabId={windowState?.activeTabId || null}
            isIncognito={Boolean(windowState?.isIncognito)}
            isMaximized={Boolean(windowState?.isMaximized)}
            onSelectTab={(id) => browserService.switchTab(id)}
            onCloseTab={(id) => browserService.closeTab(id)}
            onNewTab={() => browserService.createTab('chromix://newtab', true)}
            onReorderTabs={(ids) => browserService.reorderTabs(ids)}
            onDuplicateTab={(id) => browserService.duplicateTab(id)}
            onPinTab={(id, pinned) => browserService.pinTab(id, pinned)}
            onMuteTab={(id, muted) => browserService.muteTab(id, muted)}
            onReopenClosed={() => browserService.reopenClosedTab()}
            onMinimize={() => browserService.minimize()}
            onMaximize={() => browserService.maximize()}
            onCloseWindow={() => browserService.close()}
          />

          <Toolbar
            tab={activeTab}
            settings={settings}
            downloads={downloads}
            isBookmarked={isCurrentBookmarked}
            isSidebarOpen={sidebarOpen}
            addressFocusTrigger={addressFocusTrigger}
            onBack={() => activeTab && browserService.goBack(activeTab.id)}
            onForward={() => activeTab && browserService.goForward(activeTab.id)}
            onReloadOrStop={() =>
              activeTab &&
              (activeTab.isLoading ? browserService.stop(activeTab.id) : browserService.reload(activeTab.id))
            }
            onHome={() => activeTab && browserService.goHome(activeTab.id)}
            onNavigate={(input) => activeTab && browserService.navigate(activeTab.id, input)}
            onToggleReaderMode={handleToggleReaderMode}
            onResetZoom={() => activeTab && browserService.zoomReset(activeTab.id)}
            onTriggerPiP={handleTriggerPiP}
            onToggleSidebar={() => setSidebarOpen((v) => !v)}
          />

          {settings.show_bookmarks_bar && (
            <BookmarksBar
              bookmarks={bookmarks}
              folders={folders}
              onOpenUrl={(url, newTab) => {
                if (newTab || !activeTab) browserService.createTab(url, true);
                else browserService.navigate(activeTab.id, url);
              }}
              onOpenBookmarksManager={() => browserService.createTab('chromix://bookmarks', true)}
            />
          )}

          {findOpen && activeTab && (
            <FindBar
              result={findResult}
              onFind={(text, opts) => browserService.findInPage(activeTab.id, text, opts)}
              onClose={() => {
                setFindOpen(false);
                setFindResult(null);
                browserService.stopFindInPage(activeTab.id);
              }}
            />
          )}

          {activeTab?.isLoading && (
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${activeTab.loadProgress || 35}%` }} />
            </div>
          )}
        </header>
      )}

      <div className="browser-workspace">
        <BrowserView
          tab={activeTab}
          settings={settings}
          isIncognito={Boolean(windowState?.isIncognito)}
          readerArticle={activeTab ? readerArticles[activeTab.id] || null : null}
          onNavigate={(url) => activeTab && browserService.navigate(activeTab.id, url)}
          onOpenNewTab={(url) => browserService.createTab(url, true)}
          onReload={() => activeTab && browserService.reload(activeTab.id)}
          onExitReaderMode={handleToggleReaderMode}
        />

        {sidebarOpen && (
          <Sidebar
            onOpenUrl={(url) => {
              if (activeTab) browserService.navigate(activeTab.id, url);
              else browserService.createTab(url, true);
            }}
            onClose={() => setSidebarOpen(false)}
          />
        )}
      </div>

      {toastMsg && (
        <div
          style={{
            position: 'fixed',
            bottom: 20,
            left: '50%',
            transform: 'translateX(-50%)',
            padding: '10px 18px',
            borderRadius: 999,
            background: 'var(--bg-surface-elevated)',
            border: '1px solid var(--border-strong)',
            boxShadow: 'var(--shadow-md)',
            fontSize: 13,
            zIndex: 500,
          }}
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
};

export default App;
