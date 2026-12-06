import React, { useEffect, useState } from 'react';
import { Clock, ExternalLink, Globe, RotateCcw, Search, Trash2 } from 'lucide-react';
import { historyService } from '../services/historyService';
import { HistoryItem, RecentlyClosedTab } from '../types/browser';

interface HistoryProps {
  onNavigate: (url: string) => void;
  onOpenNewTab: (url: string) => void;
}

export const History: React.FC<HistoryProps> = ({ onNavigate, onOpenNewTab }) => {
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [recentClosed, setRecentClosed] = useState<RecentlyClosedTab[]>([]);

  const load = async (q = query) => {
    const [hist, closed] = await Promise.all([
      historyService.getHistory(q, 300),
      historyService.getRecentlyClosed(),
    ]);
    setItems(hist);
    setRecentClosed(closed);
  };

  useEffect(() => {
    load('');
  }, []);

  const groupLabel = (iso: string) => {
    const d = new Date(iso);
    const today = new Date();
    const yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);
    if (d.toDateString() === today.toDateString()) return 'Today';
    if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
    return d.toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' });
  };

  const grouped = items.reduce<Record<string, HistoryItem[]>>((acc, item) => {
    const label = groupLabel(item.visited_at);
    if (!acc[label]) acc[label] = [];
    acc[label].push(item);
    return acc;
  }, {});

  return (
    <div className="page-shell">
      <div className="page-header">
        <div>
          <h1 className="page-title">History</h1>
          <p className="page-subtitle">Search, reopen, or clear your saved browsing history.</p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
          <div className="search-box">
            <Search size={15} style={{ color: 'var(--text-muted)' }} />
            <input
              type="text"
              placeholder="Search history..."
              value={query}
              onChange={(e) => {
                const val = e.target.value;
                setQuery(val);
                load(val);
              }}
            />
          </div>
          <button
            type="button"
            className="btn btn-danger"
            onClick={async () => {
              await historyService.clearAll();
              load(query);
            }}
          >
            <Trash2 size={15} /> Clear browsing history
          </button>
        </div>
      </div>

      {recentClosed.length > 0 && !query && (
        <div className="card" style={{ marginBottom: 20 }}>
          <div className="section-heading">
            <h3 style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <RotateCcw size={15} /> Recently Closed Tabs
            </h3>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {recentClosed.slice(0, 6).map((tab) => (
              <button
                key={tab.id}
                type="button"
                className="btn btn-sm btn-secondary"
                onClick={() => onOpenNewTab(tab.url)}
              >
                {tab.title}
              </button>
            ))}
          </div>
        </div>
      )}

      {items.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 48, color: 'var(--text-muted)' }}>
          <Clock size={34} style={{ marginBottom: 10, opacity: 0.6 }} />
          <div>{query ? 'No matching history entries found.' : 'No browsing history recorded yet.'}</div>
        </div>
      ) : (
        Object.entries(grouped).map(([dateLabel, rows]) => (
          <div key={dateLabel} className="card" style={{ marginBottom: 16 }}>
            <div style={{ fontSize: 13.5, fontWeight: 600, marginBottom: 8, color: 'var(--text-secondary)' }}>
              {dateLabel}
            </div>
            {rows.map((item) => (
              <div key={item.id} className="list-row">
                <button type="button" className="list-row-main" onClick={() => onNavigate(item.url)}>
                  <span style={{ fontSize: 11.5, color: 'var(--text-muted)', minWidth: 56 }}>
                    {new Date(item.visited_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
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
                </button>
                <div style={{ display: 'flex', gap: 4 }}>
                  <button
                    type="button"
                    className="icon-btn"
                    title="Open in new tab"
                    onClick={() => onOpenNewTab(item.url)}
                  >
                    <ExternalLink size={14} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    title="Delete entry"
                    onClick={async () => {
                      await historyService.deleteItem(item.id);
                      load(query);
                    }}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ))
      )}
    </div>
  );
};
