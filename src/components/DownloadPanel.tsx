import React from 'react';
import {
  CheckCircle2,
  FileDown,
  FolderOpen,
  Pause,
  Play,
  RotateCcw,
  X,
  XCircle,
} from 'lucide-react';
import { downloadService, formatBytes } from '../services/downloadService';
import { DownloadItemRecord } from '../types/browser';

interface DownloadPanelProps {
  downloads: DownloadItemRecord[];
  compact?: boolean;
  onOpenFullPage?: () => void;
}

export const DownloadPanel: React.FC<DownloadPanelProps> = ({
  downloads,
  compact = false,
  onOpenFullPage,
}) => {
  const items = compact ? downloads.slice(0, 6) : downloads;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {items.length === 0 ? (
        <div style={{ padding: '20px 12px', textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
          No downloads yet.
        </div>
      ) : (
        items.map((item) => {
          const pct =
            item.total_bytes > 0
              ? Math.min(100, Math.round((item.received_bytes / item.total_bytes) * 100))
              : item.status === 'completed'
              ? 100
              : 0;
          const isActive = item.status === 'in_progress' || item.status === 'paused';

          return (
            <div
              key={item.id}
              style={{
                padding: '10px 12px',
                borderRadius: 10,
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
                  {item.status === 'completed' ? (
                    <CheckCircle2 size={18} style={{ color: 'var(--success)', flexShrink: 0 }} />
                  ) : item.status === 'failed' || item.status === 'cancelled' ? (
                    <XCircle size={18} style={{ color: 'var(--danger)', flexShrink: 0 }} />
                  ) : (
                    <FileDown size={18} style={{ color: 'var(--accent)', flexShrink: 0 }} />
                  )}

                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div className="list-row-title">{item.filename}</div>
                    <div className="list-row-sub">
                      {item.status === 'completed' && `${formatBytes(item.total_bytes || item.received_bytes)} • Completed`}
                      {item.status === 'in_progress' &&
                        `${formatBytes(item.received_bytes)}${
                          item.total_bytes ? ` / ${formatBytes(item.total_bytes)} (${pct}%)` : ''
                        }`}
                      {item.status === 'paused' && `Paused • ${pct}%`}
                      {item.status === 'cancelled' && 'Cancelled'}
                      {item.status === 'failed' && (item.error_message || 'Download failed')}
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                  {item.status === 'in_progress' && (
                    <button
                      type="button"
                      className="icon-btn"
                      title="Pause"
                      onClick={() => downloadService.pause(item.id)}
                    >
                      <Pause size={14} />
                    </button>
                  )}
                  {item.status === 'paused' && (
                    <button
                      type="button"
                      className="icon-btn"
                      title="Resume"
                      onClick={() => downloadService.resume(item.id)}
                    >
                      <Play size={14} />
                    </button>
                  )}
                  {isActive && (
                    <button
                      type="button"
                      className="icon-btn"
                      title="Cancel"
                      onClick={() => downloadService.cancel(item.id)}
                    >
                      <X size={14} />
                    </button>
                  )}
                  {item.status === 'completed' && (
                    <>
                      <button
                        type="button"
                        className="btn btn-sm btn-secondary"
                        onClick={() => downloadService.openFile(item.save_path)}
                      >
                        Open
                      </button>
                      <button
                        type="button"
                        className="icon-btn"
                        title="Show in folder"
                        onClick={() => downloadService.showInFolder(item.save_path)}
                      >
                        <FolderOpen size={14} />
                      </button>
                    </>
                  )}
                  {(item.status === 'failed' || item.status === 'cancelled') && (
                    <button
                      type="button"
                      className="icon-btn"
                      title="Retry download"
                      onClick={() => downloadService.retry(item.url)}
                    >
                      <RotateCcw size={14} />
                    </button>
                  )}
                </div>
              </div>

              {isActive && (
                <div className="progress-bar-bg">
                  <div className="progress-bar-fill" style={{ width: `${pct}%` }} />
                </div>
              )}
            </div>
          );
        })
      )}

      {onOpenFullPage && (
        <button
          type="button"
          className="btn btn-secondary"
          style={{ width: '100%', marginTop: 4 }}
          onClick={onOpenFullPage}
        >
          Show all downloads
        </button>
      )}
    </div>
  );
};
