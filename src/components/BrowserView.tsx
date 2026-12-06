import React from 'react';
import { AlertCircle, BookOpen, RotateCw } from 'lucide-react';
import { Bookmarks } from '../pages/Bookmarks';
import { Downloads } from '../pages/Downloads';
import { Extensions } from '../pages/Extensions';
import { History } from '../pages/History';
import { NewTab } from '../pages/NewTab';
import { Settings } from '../pages/Settings';
import { BrowserSettings, ReaderArticle, TabState } from '../types/browser';

interface BrowserViewProps {
  tab: TabState | undefined;
  settings: BrowserSettings;
  isIncognito: boolean;
  readerArticle: ReaderArticle | null;
  onNavigate: (url: string) => void;
  onOpenNewTab: (url: string) => void;
  onReload: () => void;
  onExitReaderMode: () => void;
}

export const BrowserView: React.FC<BrowserViewProps> = ({
  tab,
  settings,
  isIncognito,
  readerArticle,
  onNavigate,
  onOpenNewTab,
  onReload,
  onExitReaderMode,
}) => {
  if (!tab) return <div className="browser-viewport" />;

  if (tab.isReaderMode && readerArticle) {
    return (
      <div className="browser-viewport">
        <div className="reader-container">
          <div className="reader-toolbar">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-muted)', fontSize: 13 }}>
              <BookOpen size={16} />
              <span>Reader Mode • {readerArticle.siteName}</span>
            </div>
            <button type="button" className="btn btn-sm btn-secondary" onClick={onExitReaderMode}>
              Exit Reader Mode
            </button>
          </div>
          <h1 style={{ fontSize: 32, lineHeight: 1.2, marginBottom: 10 }}>{readerArticle.title}</h1>
          {readerArticle.byline && (
            <p style={{ color: 'var(--text-muted)', fontSize: 14, marginBottom: 24 }}>{readerArticle.byline}</p>
          )}
          <div
            className="reader-content"
            dangerouslySetInnerHTML={{ __html: readerArticle.contentHtml }}
          />
        </div>
      </div>
    );
  }

  if (tab.isInternal) {
    const url = tab.url;
    return (
      <div className="browser-viewport">
        {url.startsWith('chromix://newtab') && (
          <NewTab
            settings={settings}
            isIncognito={isIncognito}
            onNavigate={onNavigate}
            onOpenNewTab={onOpenNewTab}
          />
        )}
        {url.startsWith('chromix://history') && (
          <History onNavigate={onNavigate} onOpenNewTab={onOpenNewTab} />
        )}
        {url.startsWith('chromix://downloads') && <Downloads />}
        {url.startsWith('chromix://bookmarks') && (
          <Bookmarks onNavigate={onNavigate} onOpenNewTab={onOpenNewTab} />
        )}
        {url.startsWith('chromix://settings') && <Settings settings={settings} />}
        {url.startsWith('chromix://extensions') && <Extensions />}
      </div>
    );
  }

  // When an external URL is loaded, the native Electron WebContentsView sits cleanly above this viewport.
  // If load failed (e.g. offline/DNS error), show helpful error state behind/or let user reload.
  return (
    <div className="browser-viewport">
      {tab.errorText && (
        <div className="page-shell" style={{ maxWidth: 560, paddingTop: 90 }}>
          <div className="card" style={{ padding: 28, textAlign: 'center' }}>
            <AlertCircle size={40} style={{ color: 'var(--warning)', marginBottom: 12 }} />
            <h2 style={{ margin: '0 0 8px' }}>This site can’t be reached</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: 13.5, marginBottom: 20 }}>
              {tab.errorText}
            </p>
            <button type="button" className="btn btn-primary" onClick={onReload}>
              <RotateCw size={15} /> Try again
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
