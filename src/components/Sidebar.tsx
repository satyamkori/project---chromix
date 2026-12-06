import React, { useEffect, useState } from 'react';
import { Bookmark, Clock, Globe, Trash2, X } from 'lucide-react';
import { bookmarkService } from '../services/bookmarkService';
import { historyService } from '../services/historyService';
import { BookmarkItem, HistoryItem } from '../types/browser';

interface SidebarProps {
  onOpenUrl: (url: string) => void;
  onClose: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ onOpenUrl, onClose }) => {
  const [tab, setTab] = useState<'bookmarks' | 'history'>('bookmarks');
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>([]);
  const [history, setHistory] = useState<HistoryItem[]>([]);

  const refresh = async () => {
    const bm = await bookmarkService.getAll();
    setBookmarks(bm.bookmarks);
    const hist = await historyService.getHistory('', 60);
    setHistory(hist);
  };

  useEffect(() => {
    refresh();
    const unsub = bookmarkService.onChanged(() => {
      refresh();
    });
    return unsub;
  }, []);

  return (
    <aside className="sidebar-panel" aria-label="Side panel">
      <div className="sidebar-header">
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            type="button"
            className={`btn btn-sm ${tab === 'bookmarks' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setTab('bookmarks')}
          >
            <Bookmark size={13} />
            Bookmarks
          </button>
          <button
            type="button"
            className={`btn btn-sm ${tab === 'history' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setTab('history')}
          >
            <Clock size={13} />
            History
          </button>
        </div>
        <button type="button" className="icon-btn" title="Close side panel" onClick={onClose}>
          <X size={16} />
        </button>
      </div>

      <div className="sidebar-body">
        {tab === 'bookmarks' ? (
          bookmarks.length === 0 ? (
            <p style={{ fontSize: 13, color: 'var(--text-muted)', padding: '16px 8px' }}>
              No bookmarks saved yet. Click the Star icon in the address bar to add one.
            </p>
          ) : (
            bookmarks.map((bm) => (
              <div key={bm.id} className="list-row">
                <button type="button" className="list-row-main" onClick={() => onOpenUrl(bm.url)}>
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
                    <Globe size={15} style={{ flexShrink: 0, color: 'var(--text-muted)' }} />
                  )}
                  <div style={{ minWidth: 0 }}>
                    <div className="list-row-title">{bm.title}</div>
                    <div className="list-row-sub">{bm.url}</div>
                  </div>
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  title="Remove bookmark"
                  onClick={() => bookmarkService.delete(bm.id)}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))
          )
        ) : history.length === 0 ? (
          <p style={{ fontSize: 13, color: 'var(--text-muted)', padding: '16px 8px' }}>
            Your browsing history is empty.
          </p>
        ) : (
          history.map((h) => (
            <div key={h.id} className="list-row">
              <button type="button" className="list-row-main" onClick={() => onOpenUrl(h.url)}>
                {h.favicon ? (
                  <img
                    src={h.favicon}
                    alt=""
                    width={16}
                    height={16}
                    style={{ borderRadius: 3 }}
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                  />
                ) : (
                  <Globe size={15} style={{ flexShrink: 0, color: 'var(--text-muted)' }} />
                )}
                <div style={{ minWidth: 0 }}>
                  <div className="list-row-title">{h.title}</div>
                  <div className="list-row-sub">{h.url}</div>
                </div>
              </button>
            </div>
          ))
        )}
      </div>
    </aside>
  );
};
