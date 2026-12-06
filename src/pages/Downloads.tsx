import React, { useEffect, useState } from 'react';
import { Search, Trash2 } from 'lucide-react';
import { DownloadPanel } from '../components/DownloadPanel';
import { downloadService } from '../services/downloadService';
import { DownloadItemRecord } from '../types/browser';

export const Downloads: React.FC = () => {
  const [downloads, setDownloads] = useState<DownloadItemRecord[]>([]);
  const [query, setQuery] = useState('');

  useEffect(() => {
    downloadService.getAll().then(setDownloads);
    return downloadService.onChanged(setDownloads);
  }, []);

  const filtered = downloads.filter(
    (d) =>
      d.filename.toLowerCase().includes(query.toLowerCase()) ||
      d.url.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div className="page-shell">
      <div className="page-header">
        <div>
          <h1 className="page-title">Downloads</h1>
          <p className="page-subtitle">Manage active, completed, and failed file downloads.</p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
          <div className="search-box">
            <Search size={15} style={{ color: 'var(--text-muted)' }} />
            <input
              type="text"
              placeholder="Search downloads..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => downloadService.clear()}
          >
            <Trash2 size={15} /> Clear finished
          </button>
        </div>
      </div>

      <div className="card">
        <DownloadPanel downloads={filtered} />
      </div>
    </div>
  );
};
