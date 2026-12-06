import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  Clock,
  Code2,
  Download,
  ExternalLink,
  History,
  Languages,
  Lock,
  Maximize2,
  Plus,
  Printer,
  Puzzle,
  Save,
  Search,
  Settings,
  Shield,
  ShieldAlert,
  Star,
  Terminal,
  Trash2,
} from 'lucide-react';
import { bookmarkService } from '../services/bookmarkService';
import { browserService } from '../services/browserService';
import { downloadService } from '../services/downloadService';
import { settingsService } from '../services/settingsService';
import {
  BookmarkFolder,
  BookmarkItem,
  DownloadItemRecord,
  OmniboxSuggestion,
  OverlayState,
  PermissionStatus,
  WindowState,
} from '../types/browser';
import { DownloadPanel } from './DownloadPanel';

interface OverlayManagerProps {
  windowState: WindowState | null;
}

const LANGUAGES = [
  { code: 'en', name: 'English' },
  { code: 'es', name: 'Spanish' },
  { code: 'fr', name: 'French' },
  { code: 'de', name: 'German' },
  { code: 'hi', name: 'Hindi' },
  { code: 'ja', name: 'Japanese' },
  { code: 'zh-CN', name: 'Chinese (Simplified)' },
  { code: 'ar', name: 'Arabic' },
  { code: 'pt', name: 'Portuguese' },
];

export const OverlayManager: React.FC<OverlayManagerProps> = ({ windowState }) => {
  const [overlay, setOverlay] = useState<OverlayState>({ type: 'none' });
  const [suggestions, setSuggestions] = useState<OmniboxSuggestion[]>([]);
  const [downloads, setDownloads] = useState<DownloadItemRecord[]>([]);
  const [folders, setFolders] = useState<BookmarkFolder[]>([]);
  const [existingBookmark, setExistingBookmark] = useState<BookmarkItem | null>(null);
  const [bmTitle, setBmTitle] = useState('');
  const [bmUrl, setBmUrl] = useState('');
  const [bmFolderId, setBmFolderId] = useState<number | null>(null);
  const [rememberPerm, setRememberPerm] = useState(true);
  const [sitePerms, setSitePerms] = useState<Record<string, PermissionStatus>>({});

  useEffect(() => {
    browserService.getOverlayState().then(setOverlay).catch(() => {});
    const unsub = browserService.onOverlayStateChanged((next) => {
      setOverlay(next);
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (overlay.type === 'omnibox') {
      const q = String(overlay.payload?.query || '');
      browserService.getOmniboxSuggestions(q).then(setSuggestions).catch(() => {});
    } else if (overlay.type === 'downloads') {
      downloadService.getAll().then(setDownloads).catch(() => {});
      return downloadService.onChanged(setDownloads);
    } else if (overlay.type === 'bookmark') {
      const url = String(overlay.payload?.url || '');
      const title = String(overlay.payload?.title || url);
      bookmarkService.getAll().then(({ bookmarks, folders: f }) => {
        setFolders(f);
        const found = bookmarks.find((b) => b.url === url) || null;
        setExistingBookmark(found);
        setBmTitle(found ? found.title : title);
        setBmUrl(found ? found.url : url);
        setBmFolderId(found ? found.folder_id : null);
      });
    } else if (overlay.type === 'site-info') {
      const rawUrl = String(overlay.payload?.url || '');
      try {
        const origin = new URL(rawUrl).origin;
        settingsService.getPermissions().then((list) => {
          const map: Record<string, PermissionStatus> = {};
          for (const item of list) {
            if (item.origin === origin) map[item.permission] = item.status;
          }
          setSitePerms(map);
        });
      } catch {
        setSitePerms({});
      }
    }
  }, [overlay]);

  if (overlay.type === 'none') return null;

  const activeTabId = windowState?.activeTabId || (overlay.payload?.tabId as string | undefined) || '';

  const close = () => browserService.closeOverlay();

  if (overlay.type === 'omnibox') {
    return (
      <div className="overlay-omnibox-card">
        {suggestions.map((s) => (
          <button
            key={s.id}
            type="button"
            className="omnibox-suggestion-row"
            onMouseDown={(e) => {
              e.preventDefault();
              if (activeTabId) {
                browserService.navigate(activeTabId, s.url);
              }
              close();
            }}
          >
            {s.type === 'search' && <Search size={15} style={{ color: 'var(--accent)', flexShrink: 0 }} />}
            {s.type === 'url' && <ExternalLink size={15} style={{ color: 'var(--accent)', flexShrink: 0 }} />}
            {s.type === 'bookmark' && <Star size={15} style={{ color: '#f59e0b', flexShrink: 0 }} />}
            {s.type === 'history' && <Clock size={15} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />}
            <div className="omnibox-suggestion-main">
              <div className="omnibox-suggestion-title">{s.title}</div>
              <div className="omnibox-suggestion-url">{s.url}</div>
            </div>
          </button>
        ))}
      </div>
    );
  }

  const anchorLeft = Math.max(12, Math.min(window.innerWidth - 360, overlay.anchorRect?.x ?? 16));

  return (
    <div className="overlay-backdrop" onClick={close}>
      {overlay.type === 'menu' && (
        <div
          className="popover-card menu-list"
          style={{ right: 12, top: 6 }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            className="menu-item"
            onClick={() => {
              browserService.createTab('chromix://newtab', true);
              close();
            }}
          >
            <span className="menu-item-left"><Plus size={15} /> New tab</span>
            <span className="menu-shortcut">Ctrl+T</span>
          </button>
          <button
            type="button"
            className="menu-item"
            onClick={() => {
              browserService.newWindow(false);
              close();
            }}
          >
            <span className="menu-item-left"><Maximize2 size={15} /> New window</span>
            <span className="menu-shortcut">Ctrl+N</span>
          </button>
          <button
            type="button"
            className="menu-item"
            onClick={() => {
              browserService.newWindow(true);
              close();
            }}
          >
            <span className="menu-item-left"><ShieldAlert size={15} /> New Incognito window</span>
            <span className="menu-shortcut">Ctrl+Shift+N</span>
          </button>

          <div className="menu-divider" />

          <div className="menu-zoom-row">
            <span>Zoom</span>
            <div className="menu-zoom-controls">
              <button
                type="button"
                className="btn-chip"
                onClick={() => activeTabId && browserService.zoomOut(activeTabId)}
              >
                -
              </button>
              <span style={{ minWidth: 44, textAlign: 'center', fontSize: 12 }}>
                {Math.round((Number(overlay.payload?.zoomFactor) || 1) * 100)}%
              </span>
              <button
                type="button"
                className="btn-chip"
                onClick={() => activeTabId && browserService.zoomIn(activeTabId)}
              >
                +
              </button>
              <button
                type="button"
                className="btn-chip"
                title="Fullscreen (F11)"
                onClick={() => {
                  browserService.toggleFullScreen();
                  close();
                }}
              >
                <Maximize2 size={12} />
              </button>
            </div>
          </div>

          <div className="menu-divider" />

          <button
            type="button"
            className="menu-item"
            onClick={() => {
              browserService.createTab('chromix://bookmarks', true);
              close();
            }}
          >
            <span className="menu-item-left"><Bookmark size={15} /> Bookmarks</span>
            <span className="menu-shortcut">Ctrl+D</span>
          </button>
          <button
            type="button"
            className="menu-item"
            onClick={() => {
              browserService.createTab('chromix://history', true);
              close();
            }}
          >
            <span className="menu-item-left"><History size={15} /> History</span>
            <span className="menu-shortcut">Ctrl+H</span>
          </button>
          <button
            type="button"
            className="menu-item"
            onClick={() => {
              browserService.createTab('chromix://downloads', true);
              close();
            }}
          >
            <span className="menu-item-left"><Download size={15} /> Downloads</span>
            <span className="menu-shortcut">Ctrl+J</span>
          </button>
          <button
            type="button"
            className="menu-item"
            onClick={() => {
              browserService.createTab('chromix://extensions', true);
              close();
            }}
          >
            <span className="menu-item-left"><Puzzle size={15} /> Extensions</span>
          </button>

          <div className="menu-divider" />

          <button
            type="button"
            className="menu-item"
            onClick={() => {
              browserService.dispatchFromOverlay('open-find');
              close();
            }}
          >
            <span className="menu-item-left"><Search size={15} /> Find in page...</span>
            <span className="menu-shortcut">Ctrl+F</span>
          </button>
          <button
            type="button"
            className="menu-item"
            onClick={() => {
              if (activeTabId) browserService.printPage(activeTabId);
              close();
            }}
          >
            <span className="menu-item-left"><Printer size={15} /> Print...</span>
            <span className="menu-shortcut">Ctrl+P</span>
          </button>
          <button
            type="button"
            className="menu-item"
            onClick={() => {
              if (activeTabId) browserService.savePage(activeTabId);
              close();
            }}
          >
            <span className="menu-item-left"><Save size={15} /> Save page as...</span>
            <span className="menu-shortcut">Ctrl+S</span>
          </button>
          <button
            type="button"
            className="menu-item"
            onClick={() => {
              if (activeTabId) browserService.viewSource(activeTabId);
              close();
            }}
          >
            <span className="menu-item-left"><Code2 size={15} /> View page source</span>
            <span className="menu-shortcut">Ctrl+U</span>
          </button>
          <button
            type="button"
            className="menu-item"
            onClick={() => {
              if (activeTabId) browserService.toggleDevTools(activeTabId);
              close();
            }}
          >
            <span className="menu-item-left"><Terminal size={15} /> Developer Tools</span>
            <span className="menu-shortcut">F12</span>
          </button>

          <div className="menu-divider" />

          <button
            type="button"
            className="menu-item"
            onClick={() => {
              settingsService.updateSettings({
                show_bookmarks_bar: !Boolean(overlay.payload?.showBookmarksBar),
              });
              close();
            }}
          >
            <span className="menu-item-left">
              <Star size={15} /> {overlay.payload?.showBookmarksBar ? 'Hide bookmarks bar' : 'Show bookmarks bar'}
            </span>
            <span className="menu-shortcut">Ctrl+Shift+B</span>
          </button>
          <button
            type="button"
            className="menu-item"
            onClick={() => {
              browserService.createTab('chromix://settings', true);
              close();
            }}
          >
            <span className="menu-item-left"><Settings size={15} /> Settings</span>
          </button>
        </div>
      )}

      {overlay.type === 'downloads' && (
        <div
          className="popover-card"
          style={{ right: 16, top: 6, width: 370, maxHeight: 460, overflowY: 'auto', padding: 14 }}
          onClick={(e) => e.stopPropagation()}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
            <strong style={{ fontSize: 14 }}>Recent Downloads</strong>
            <button
              type="button"
              className="btn btn-sm btn-secondary"
              onClick={() => {
                browserService.createTab('chromix://downloads', true);
                close();
              }}
            >
              Open Page
            </button>
          </div>
          <DownloadPanel
            downloads={downloads}
            compact
            onOpenFullPage={() => {
              browserService.createTab('chromix://downloads', true);
              close();
            }}
          />
        </div>
      )}

      {overlay.type === 'bookmark' && (
        <div
          className="popover-card"
          style={{ right: 70, top: 6, width: 330, padding: 16 }}
          onClick={(e) => e.stopPropagation()}
        >
          <h4 style={{ margin: '0 0 12px', fontSize: 15 }}>
            {existingBookmark ? 'Edit Bookmark' : 'Add Bookmark'}
          </h4>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <label style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
              Name
              <input
                type="text"
                className="input-control"
                style={{ width: '100%', marginTop: 4 }}
                value={bmTitle}
                onChange={(e) => setBmTitle(e.target.value)}
              />
            </label>
            <label style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
              URL
              <input
                type="text"
                className="input-control"
                style={{ width: '100%', marginTop: 4 }}
                value={bmUrl}
                onChange={(e) => setBmUrl(e.target.value)}
              />
            </label>
            <label style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
              Folder
              <select
                className="select-control"
                style={{ width: '100%', marginTop: 4 }}
                value={bmFolderId ?? ''}
                onChange={(e) => setBmFolderId(e.target.value ? Number(e.target.value) : null)}
              >
                <option value="">Bookmarks Bar</option>
                {folders.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </label>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6 }}>
              {existingBookmark ? (
                <button
                  type="button"
                  className="btn btn-sm btn-danger"
                  onClick={async () => {
                    await bookmarkService.delete(existingBookmark.id);
                    close();
                  }}
                >
                  <Trash2 size={13} /> Remove
                </button>
              ) : (
                <span />
              )}
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="btn btn-sm btn-secondary" onClick={close}>
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  onClick={async () => {
                    if (existingBookmark) {
                      await bookmarkService.update(existingBookmark.id, {
                        title: bmTitle,
                        url: bmUrl,
                        folder_id: bmFolderId,
                      });
                    } else {
                      await bookmarkService.add({
                        title: bmTitle,
                        url: bmUrl,
                        folder_id: bmFolderId,
                        favicon: String(overlay.payload?.favicon || ''),
                      });
                    }
                    close();
                  }}
                >
                  Save
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {overlay.type === 'site-info' && (
        <div
          className="popover-card"
          style={{ left: anchorLeft, top: 6, width: 320, padding: 16 }}
          onClick={(e) => e.stopPropagation()}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
            {overlay.payload?.securityState === 'secure' ? (
              <Lock size={18} style={{ color: 'var(--success)' }} />
            ) : (
              <Shield size={18} style={{ color: 'var(--warning)' }} />
            )}
            <div>
              <div style={{ fontWeight: 600, fontSize: 14 }}>
                {overlay.payload?.securityState === 'secure'
                  ? 'Connection is secure'
                  : overlay.payload?.securityState === 'internal'
                  ? 'Internal CHROMIX page'
                  : 'Connection is not secure'}
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--text-muted)', wordBreak: 'break-all' }}>
                {String(overlay.payload?.url || '')}
              </div>
            </div>
          </div>

          {overlay.payload?.securityState !== 'internal' && (() => {
            let origin = '';
            try {
              origin = new URL(String(overlay.payload?.url || '')).origin;
            } catch {
              origin = '';
            }
            if (!origin) return null;
            return (
              <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 10, marginTop: 8 }}>
                <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 8 }}>Site Permissions</div>
                {['media', 'geolocation', 'notifications'].map((perm) => (
                  <div
                    key={perm}
                    style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}
                  >
                    <span style={{ fontSize: 12.5, textTransform: 'capitalize' }}>
                      {perm === 'media' ? 'Camera & Mic' : perm}
                    </span>
                    <select
                      className="select-control"
                      style={{ height: 28, fontSize: 12 }}
                      value={sitePerms[perm] || 'ask'}
                      onChange={async (e) => {
                        const status = e.target.value as PermissionStatus;
                        setSitePerms((prev) => ({ ...prev, [perm]: status }));
                        await settingsService.setPermission(origin, perm, status);
                      }}
                    >
                      <option value="ask">Ask</option>
                      <option value="allow">Allow</option>
                      <option value="deny">Block</option>
                    </select>
                  </div>
                ))}
              </div>
            );
          })()}
        </div>
      )}

      {overlay.type === 'translate' && (
        <div
          className="popover-card"
          style={{ right: 90, top: 6, width: 250, padding: 12 }}
          onClick={(e) => e.stopPropagation()}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
            <Languages size={16} style={{ color: 'var(--accent)' }} />
            <strong style={{ fontSize: 13.5 }}>Translate Page</strong>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {LANGUAGES.map((lang) => (
              <button
                key={lang.code}
                type="button"
                className="menu-item"
                onClick={async () => {
                  if (activeTabId) await browserService.translatePage(activeTabId, lang.code);
                  close();
                }}
              >
                <span>{lang.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {overlay.type === 'permission' && (
        <div
          className="popover-card"
          style={{ left: 24, top: 12, width: 350, padding: 16 }}
          onClick={(e) => e.stopPropagation()}
        >
          <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 6 }}>
            {String(overlay.payload?.origin || 'Website')} wants permission
          </div>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 12 }}>
            Requested access: <strong>{String(overlay.payload?.permission || '')}</strong>
          </div>
          {!windowState?.isIncognito && (
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, marginBottom: 12 }}>
              <input
                type="checkbox"
                checked={rememberPerm}
                onChange={(e) => setRememberPerm(e.target.checked)}
              />
              Remember this decision for this site
            </label>
          )}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button
              type="button"
              className="btn btn-sm btn-secondary"
              onClick={() =>
                settingsService.respondPermissionRequest(
                  String(overlay.payload?.requestId || ''),
                  false,
                  rememberPerm
                )
              }
            >
              Block
            </button>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() =>
                settingsService.respondPermissionRequest(
                  String(overlay.payload?.requestId || ''),
                  true,
                  rememberPerm
                )
              }
            >
              Allow
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
