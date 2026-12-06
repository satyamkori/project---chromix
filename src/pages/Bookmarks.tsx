import React, { useEffect, useState } from 'react';
import {
  Check,
  Edit2,
  ExternalLink,
  Folder,
  FolderPlus,
  Globe,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { bookmarkService } from '../services/bookmarkService';
import { BookmarkFolder, BookmarkItem } from '../types/browser';

interface BookmarksProps {
  onNavigate: (url: string) => void;
  onOpenNewTab: (url: string) => void;
}

export const Bookmarks: React.FC<BookmarksProps> = ({ onNavigate, onOpenNewTab }) => {
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>([]);
  const [folders, setFolders] = useState<BookmarkFolder[]>([]);
  const [selectedFolder, setSelectedFolder] = useState<'all' | 'root' | number>('all');
  const [query, setQuery] = useState('');
  const [newFolderName, setNewFolderName] = useState('');
  const [addingBookmark, setAddingBookmark] = useState(false);
  const [bmTitle, setBmTitle] = useState('');
  const [bmUrl, setBmUrl] = useState('');
  const [bmFolder, setBmFolder] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editUrl, setEditUrl] = useState('');
  const [editFolder, setEditFolder] = useState<number | null>(null);

  const load = async () => {
    const res = await bookmarkService.getAll();
    setBookmarks(res.bookmarks);
    setFolders(res.folders);
  };

  useEffect(() => {
    load();
    return bookmarkService.onChanged(load);
  }, []);

  const filtered = bookmarks.filter((bm) => {
    const matchesFolder =
      selectedFolder === 'all'
        ? true
        : selectedFolder === 'root'
        ? bm.folder_id === null
        : bm.folder_id === selectedFolder;
    const q = query.trim().toLowerCase();
    const matchesQuery = !q || bm.title.toLowerCase().includes(q) || bm.url.toLowerCase().includes(q);
    return matchesFolder && matchesQuery;
  });

  const handleAddBookmark = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bmTitle.trim() || !bmUrl.trim()) return;
    const url = bmUrl.includes('://') ? bmUrl.trim() : `https://${bmUrl.trim()}`;
    await bookmarkService.add({ title: bmTitle.trim(), url, folder_id: bmFolder });
    setBmTitle('');
    setBmUrl('');
    setAddingBookmark(false);
  };

  const handleAddFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    await bookmarkService.addFolder(newFolderName.trim());
    setNewFolderName('');
  };

  return (
    <div className="page-shell">
      <div className="page-header">
        <div>
          <h1 className="page-title">Bookmarks</h1>
          <p className="page-subtitle">Organize saved pages into folders and quick-access collections.</p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          <div className="search-box">
            <Search size={15} style={{ color: 'var(--text-muted)' }} />
            <input
              type="text"
              placeholder="Search bookmarks..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setAddingBookmark((v) => !v)}
          >
            <Plus size={15} /> Add bookmark
          </button>
        </div>
      </div>

      {addingBookmark && (
        <form
          onSubmit={handleAddBookmark}
          className="card"
          style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 20 }}
        >
          <input
            type="text"
            className="input-control"
            placeholder="Bookmark name"
            value={bmTitle}
            onChange={(e) => setBmTitle(e.target.value)}
            required
          />
          <input
            type="text"
            className="input-control"
            style={{ flex: 1, minWidth: 220 }}
            placeholder="https://example.com"
            value={bmUrl}
            onChange={(e) => setBmUrl(e.target.value)}
            required
          />
          <select
            className="select-control"
            value={bmFolder ?? ''}
            onChange={(e) => setBmFolder(e.target.value ? Number(e.target.value) : null)}
          >
            <option value="">Bookmarks Bar</option>
            {folders.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
          <button type="submit" className="btn btn-primary">
            Save
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => setAddingBookmark(false)}>
            Cancel
          </button>
        </form>
      )}

      <div className="settings-layout">
        <div className="card" style={{ alignSelf: 'start' }}>
          <div className="settings-nav">
            <button
              type="button"
              className={`settings-nav-item ${selectedFolder === 'all' ? 'active' : ''}`}
              onClick={() => setSelectedFolder('all')}
            >
              <Folder size={15} /> All Bookmarks ({bookmarks.length})
            </button>
            <button
              type="button"
              className={`settings-nav-item ${selectedFolder === 'root' ? 'active' : ''}`}
              onClick={() => setSelectedFolder('root')}
            >
              <Folder size={15} /> Bookmarks Bar
            </button>

            {folders.map((f) => (
              <div key={f.id} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <button
                  type="button"
                  className={`settings-nav-item ${selectedFolder === f.id ? 'active' : ''}`}
                  style={{ flex: 1 }}
                  onClick={() => setSelectedFolder(f.id)}
                >
                  <Folder size={15} /> {f.name}
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  title="Delete folder"
                  onClick={() => {
                    if (selectedFolder === f.id) setSelectedFolder('all');
                    bookmarkService.deleteFolder(f.id);
                  }}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
          </div>

          <form onSubmit={handleAddFolder} style={{ display: 'flex', gap: 6, marginTop: 14 }}>
            <input
              type="text"
              className="input-control"
              style={{ flex: 1, minWidth: 0, height: 32 }}
              placeholder="New folder..."
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
            />
            <button type="submit" className="btn btn-sm btn-secondary" title="Create folder">
              <FolderPlus size={14} />
            </button>
          </form>
        </div>

        <div className="card">
          {filtered.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)' }}>
              No bookmarks in this view.
            </div>
          ) : (
            filtered.map((bm) =>
              editingId === bm.id ? (
                <div key={bm.id} className="list-row" style={{ flexWrap: 'wrap' }}>
                  <input
                    type="text"
                    className="input-control"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                  />
                  <input
                    type="text"
                    className="input-control"
                    style={{ flex: 1, minWidth: 180 }}
                    value={editUrl}
                    onChange={(e) => setEditUrl(e.target.value)}
                  />
                  <select
                    className="select-control"
                    value={editFolder ?? ''}
                    onChange={(e) => setEditFolder(e.target.value ? Number(e.target.value) : null)}
                  >
                    <option value="">Bookmarks Bar</option>
                    {folders.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    onClick={async () => {
                      await bookmarkService.update(bm.id, {
                        title: editTitle,
                        url: editUrl,
                        folder_id: editFolder,
                      });
                      setEditingId(null);
                    }}
                  >
                    <Check size={14} />
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-secondary"
                    onClick={() => setEditingId(null)}
                  >
                    <X size={14} />
                  </button>
                </div>
              ) : (
                <div key={bm.id} className="list-row">
                  <button type="button" className="list-row-main" onClick={() => onNavigate(bm.url)}>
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
                  </button>
                  <div style={{ display: 'flex', gap: 4 }}>
                    <button
                      type="button"
                      className="icon-btn"
                      title="Open in new tab"
                      onClick={() => onOpenNewTab(bm.url)}
                    >
                      <ExternalLink size={14} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      title="Edit bookmark"
                      onClick={() => {
                        setEditingId(bm.id);
                        setEditTitle(bm.title);
                        setEditUrl(bm.url);
                        setEditFolder(bm.folder_id);
                      }}
                    >
                      <Edit2 size={14} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      title="Delete bookmark"
                      onClick={() => bookmarkService.delete(bm.id)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              )
            )
          )}
        </div>
      </div>
    </div>
  );
};
