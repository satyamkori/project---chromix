import React from 'react';
import { Folder, Globe, Settings2 } from 'lucide-react';
import { BookmarkFolder, BookmarkItem } from '../types/browser';

interface BookmarksBarProps {
  bookmarks: BookmarkItem[];
  folders: BookmarkFolder[];
  onOpenUrl: (url: string, newTab?: boolean) => void;
  onOpenBookmarksManager: () => void;
}

export const BookmarksBar: React.FC<BookmarksBarProps> = ({
  bookmarks,
  folders,
  onOpenUrl,
  onOpenBookmarksManager,
}) => {
  const rootBookmarks = bookmarks.filter((b) => b.folder_id === null);

  return (
    <div className="bookmarks-bar" aria-label="Bookmarks bar">
      {folders.map((folder) => (
        <button
          key={`folder-${folder.id}`}
          type="button"
          className="bookmark-chip"
          title={`Folder: ${folder.name}`}
          onClick={onOpenBookmarksManager}
        >
          <Folder size={13} style={{ color: 'var(--accent)', flexShrink: 0 }} />
          <span>{folder.name}</span>
        </button>
      ))}

      {rootBookmarks.map((bm) => (
        <button
          key={bm.id}
          type="button"
          className="bookmark-chip"
          title={`${bm.title}\n${bm.url}`}
          onClick={() => onOpenUrl(bm.url, false)}
          onMouseDown={(e) => {
            if (e.button === 1) {
              e.preventDefault();
              onOpenUrl(bm.url, true);
            }
          }}
        >
          {bm.favicon ? (
            <img
              src={bm.favicon}
              alt=""
              width={14}
              height={14}
              style={{ borderRadius: 2, flexShrink: 0 }}
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = 'none';
              }}
            />
          ) : (
            <Globe size={13} style={{ flexShrink: 0, color: 'var(--text-muted)' }} />
          )}
          <span>{bm.title}</span>
        </button>
      ))}

      {rootBookmarks.length === 0 && folders.length === 0 && (
        <span className="bookmarks-empty-hint">
          Bookmarks bar is empty — click the Star icon in the address bar (Ctrl+D) to save pages.
        </span>
      )}

      <button
        type="button"
        className="bookmark-chip"
        style={{ marginLeft: 'auto' }}
        title="Manage Bookmarks"
        onClick={onOpenBookmarksManager}
      >
        <Settings2 size={13} />
        <span>Manage</span>
      </button>
    </div>
  );
};
