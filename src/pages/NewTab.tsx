import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  Clock,
  Globe,
  Image as ImageIcon,
  Plus,
  Search,
  ShieldAlert,
  TrendingUp,
  X,
} from 'lucide-react';
import { ChromixLogo } from '../components/ChromixLogo';
import { SEARCH_ENGINE_OPTIONS } from '../database/database';
import { bookmarkService } from '../services/bookmarkService';
import { historyService } from '../services/historyService';
import { settingsService } from '../services/settingsService';
import { BookmarkItem, BrowserSettings, HistoryItem, QuickShortcut } from '../types/browser';

interface NewTabProps {
  settings: BrowserSettings;
  isIncognito: boolean;
  onNavigate: (url: string) => void;
  onOpenNewTab: (url: string) => void;
}

const BACKGROUNDS = [
  { id: 'aurora', label: 'Aurora' },
  { id: 'midnight', label: 'Midnight' },
  { id: 'sunset', label: 'Sunset' },
  { id: 'minimal', label: 'Minimal' },
];

export const NewTab: React.FC<NewTabProps> = ({ settings, isIncognito, onNavigate, onOpenNewTab }) => {
  const [query, setQuery] = useState('');
  const [now, setNow] = useState(() => new Date());
  const [frequent, setFrequent] = useState<HistoryItem[]>([]);
  const [recent, setRecent] = useState<HistoryItem[]>([]);
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>([]);
  const [showBgPicker, setShowBgPicker] = useState(false);
  const [addingShortcut, setAddingShortcut] = useState(false);
  const [scTitle, setScTitle] = useState('');
  const [scUrl, setScUrl] = useState('');

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!isIncognito) {
      historyService.getFrequentlyVisited(6).then(setFrequent).catch(() => {});
      historyService.getHistory('', 6).then(setRecent).catch(() => {});
    }
    bookmarkService.getAll().then((res) => setBookmarks(res.bookmarks.slice(0, 8))).catch(() => {});
  }, [isIncognito]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    onNavigate(query.trim());
  };

  const addShortcut = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!scTitle.trim() || !scUrl.trim()) return;
    const normalized = scUrl.includes('://') ? scUrl.trim() : `https://${scUrl.trim()}`;
    const next: QuickShortcut[] = [
      ...(settings.quick_shortcuts || []),
      { id: `sc-${Date.now()}`, title: scTitle.trim(), url: normalized },
    ];
    await settingsService.updateSettings({ quick_shortcuts: next });
    setScTitle('');
    setScUrl('');
    setAddingShortcut(false);
  };

  const removeShortcut = async (id: string) => {
    const next = (settings.quick_shortcuts || []).filter((s) => s.id !== id);
    await settingsService.updateSettings({ quick_shortcuts: next });
  };

  const isCustomImage = settings.newtab_background?.startsWith('data:image') || settings.newtab_background?.startsWith('http');
  const bgClass = isCustomImage ? '' : `bg-${settings.newtab_background || 'aurora'}`;
  const engineName =
    settings.search_engine === 'custom'
      ? 'Custom Search'
      : SEARCH_ENGINE_OPTIONS[settings.search_engine]?.name || 'Google';

  return (
    <div
      className={`newtab-page ${bgClass}`}
      style={
        isCustomImage
          ? {
              backgroundImage: `linear-gradient(rgba(15,23,42,0.45), rgba(15,23,42,0.55)), url(${settings.newtab_background})`,
              color: '#f8fafc',
            }
          : undefined
      }
    >
      <div className="newtab-top-bar">
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            className="btn btn-sm btn-secondary"
            onClick={() => onOpenNewTab('chromix://bookmarks')}
          >
            <Bookmark size={14} /> Bookmarks
          </button>
          <button
            type="button"
            className="btn btn-sm btn-secondary"
            onClick={() => onOpenNewTab('chromix://history')}
          >
            <Clock size={14} /> History
          </button>
        </div>

        <button
          type="button"
          className="btn btn-sm btn-secondary"
          onClick={() => setShowBgPicker((v) => !v)}
        >
          <ImageIcon size={14} /> Customize
        </button>
      </div>

      {showBgPicker && (
        <div className="card" style={{ width: '100%', maxWidth: 680, marginBottom: 24, padding: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
            <strong style={{ fontSize: 14 }}>New Tab Background</strong>
            <button type="button" className="icon-btn" onClick={() => setShowBgPicker(false)}>
              <X size={15} />
            </button>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {BACKGROUNDS.map((bg) => (
              <button
                key={bg.id}
                type="button"
                className={`btn btn-sm ${
                  settings.newtab_background === bg.id ? 'btn-primary' : 'btn-secondary'
                }`}
                onClick={() => settingsService.updateSettings({ newtab_background: bg.id })}
              >
                {bg.label}
              </button>
            ))}
            <button
              type="button"
              className="btn btn-sm btn-secondary"
              onClick={async () => {
                try {
                  const img = await settingsService.selectBackgroundImage();
                  if (img) await settingsService.updateSettings({ newtab_background: img });
                } catch {
                  // ignore oversized image
                }
              }}
            >
              Upload Custom Image...
            </button>
          </div>
        </div>
      )}

      <div className="newtab-clock">
        <div className="newtab-clock-time">
          {now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </div>
        <div className="newtab-clock-date">
          {now.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
        </div>
      </div>

      <div className="newtab-brand">
        <ChromixLogo size={46} />
        <span className="newtab-wordmark">CHROMIX</span>
      </div>

      {isIncognito && (
        <div
          className="card"
          style={{
            maxWidth: 620,
            width: '100%',
            marginBottom: 20,
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            background: 'rgba(139, 92, 246, 0.14)',
            borderColor: 'rgba(139, 92, 246, 0.35)',
          }}
        >
          <ShieldAlert size={22} style={{ color: '#c4b5fd', flexShrink: 0 }} />
          <div style={{ fontSize: 13 }}>
            <strong>You’ve gone Incognito.</strong> CHROMIX won’t save browsing history, cookies, or site data
            after you close this private window.
          </div>
        </div>
      )}

      <form className="newtab-search-form" onSubmit={handleSearch}>
        <Search size={18} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={`Search ${engineName} or enter a web address`}
          autoFocus
        />
        <button type="submit" className="btn btn-sm btn-primary" style={{ borderRadius: 999 }}>
          Go
        </button>
      </form>

      <div className="newtab-sections">
        {/* Custom Shortcuts */}
        <section>
          <div className="section-heading">
            <h3>Shortcuts</h3>
            <button
              type="button"
              className="btn btn-sm btn-secondary"
              onClick={() => setAddingShortcut((v) => !v)}
            >
              <Plus size={14} /> Add shortcut
            </button>
          </div>

          {addingShortcut && (
            <form
              onSubmit={addShortcut}
              className="card"
              style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 14, padding: 14 }}
            >
              <input
                type="text"
                className="input-control"
                placeholder="Name (e.g. Wikipedia)"
                value={scTitle}
                onChange={(e) => setScTitle(e.target.value)}
                required
              />
              <input
                type="text"
                className="input-control"
                style={{ flex: 1, minWidth: 200 }}
                placeholder="URL (e.g. https://wikipedia.org)"
                value={scUrl}
                onChange={(e) => setScUrl(e.target.value)}
                required
              />
              <button type="submit" className="btn btn-primary">
                Add
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setAddingShortcut(false)}
              >
                Cancel
              </button>
            </form>
          )}

          <div className="tiles-grid">
            {(settings.quick_shortcuts || []).map((sc) => (
              <div
                key={sc.id}
                className="shortcut-tile"
                role="button"
                tabIndex={0}
                onClick={() => onNavigate(sc.url)}
                onKeyDown={(e) => e.key === 'Enter' && onNavigate(sc.url)}
              >
                <button
                  type="button"
                  className="shortcut-remove"
                  title="Remove shortcut"
                  onClick={(e) => {
                    e.stopPropagation();
                    removeShortcut(sc.id);
                  }}
                >
                  <X size={12} />
                </button>
                <div className="shortcut-icon">{sc.title.slice(0, 1).toUpperCase()}</div>
                <span className="shortcut-label">{sc.title}</span>
              </div>
            ))}
          </div>
        </section>

        {/* Frequently & Recently Visited + Quick Bookmarks */}
        <div className="two-col-grid">
          {!isIncognito && (
            <div className="card">
              <div className="section-heading">
                <h3 style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <TrendingUp size={15} /> Frequently Visited
                </h3>
              </div>
              {frequent.length === 0 ? (
                <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: 0 }}>
                  Sites you visit often will appear here automatically.
                </p>
              ) : (
                frequent.map((item) => (
                  <button
                    key={item.url}
                    type="button"
                    className="list-row"
                    style={{ width: '100%' }}
                    onClick={() => onNavigate(item.url)}
                  >
                    <div className="list-row-main">
                      {item.favicon ? (
                        <img
                          src={item.favicon}
                          alt=""
                          width={16}
                          height={16}
                          style={{ borderRadius: 3 }}
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                          }}
                        />
                      ) : (
                        <Globe size={15} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                      )}
                      <div style={{ minWidth: 0 }}>
                        <div className="list-row-title">{item.title}</div>
                        <div className="list-row-sub">{item.url}</div>
                      </div>
                    </div>
                    <span className="badge">{item.visit_count}x</span>
                  </button>
                ))
              )}
            </div>
          )}

          <div className="card">
            <div className="section-heading">
              <h3 style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Bookmark size={15} /> Quick Bookmarks
              </h3>
              <button
                type="button"
                className="btn btn-sm btn-secondary"
                onClick={() => onOpenNewTab('chromix://bookmarks')}
              >
                All
              </button>
            </div>
            {bookmarks.length === 0 ? (
              <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: 0 }}>
                Star your favorite websites to access them quickly from here.
              </p>
            ) : (
              bookmarks.map((bm) => (
                <button
                  key={bm.id}
                  type="button"
                  className="list-row"
                  style={{ width: '100%' }}
                  onClick={() => onNavigate(bm.url)}
                >
                  <div className="list-row-main">
                    {bm.favicon ? (
                      <img
                        src={bm.favicon}
                        alt=""
                        width={16}
                        height={16}
                        style={{ borderRadius: 3 }}
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                        }}
                      />
                    ) : (
                      <Globe size={15} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                    )}
                    <div style={{ minWidth: 0 }}>
                      <div className="list-row-title">{bm.title}</div>
                      <div className="list-row-sub">{bm.url}</div>
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>

          {!isIncognito && recent.length > 0 && (
            <div className="card" style={{ gridColumn: '1 / -1' }}>
              <div className="section-heading">
                <h3 style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Clock size={15} /> Recently Visited
                </h3>
                <button
                  type="button"
                  className="btn btn-sm btn-secondary"
                  onClick={() => onOpenNewTab('chromix://history')}
                >
                  Full History
                </button>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 6 }}>
                {recent.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className="list-row"
                    onClick={() => onNavigate(item.url)}
                  >
                    <div className="list-row-main">
                      {item.favicon ? (
                        <img
                          src={item.favicon}
                          alt=""
                          width={16}
                          height={16}
                          style={{ borderRadius: 3 }}
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                          }}
                        />
                      ) : (
                        <Globe size={15} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                      )}
                      <div style={{ minWidth: 0 }}>
                        <div className="list-row-title">{item.title}</div>
                        <div className="list-row-sub">{item.url}</div>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
