import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { app, DownloadItem, Session, shell } from 'electron';
import { ChromixDatabase } from './database';
import { DownloadItemRecord } from './types';

export class DownloadManager {
  private db: ChromixDatabase;
  private activeItems = new Map<string, DownloadItem>();
  private incognitoDownloads = new Map<string, DownloadItemRecord>();
  private attachedSessions = new WeakSet<Session>();
  private onChangeCallback: (downloads: DownloadItemRecord[]) => void;

  constructor(db: ChromixDatabase, onChange: (downloads: DownloadItemRecord[]) => void) {
    this.db = db;
    this.onChangeCallback = onChange;
    // Mark any leftover in-progress downloads from previous crash as failed
    const existing = this.db.getDownloads();
    for (const item of existing) {
      if (item.status === 'in_progress' || item.status === 'paused') {
        this.db.upsertDownload({
          ...item,
          status: 'failed',
          error_message: 'Interrupted by browser restart',
        });
      }
    }
  }

  private getUniqueSavePath(dir: string, filename: string): string {
    const safeName = filename.replace(/[<>:"/\\|?*]+/g, '_') || 'download';
    fs.mkdirSync(dir, { recursive: true });
    const parsed = path.parse(safeName);
    let candidate = path.join(dir, safeName);
    let counter = 1;
    while (fs.existsSync(candidate)) {
      candidate = path.join(dir, `${parsed.name} (${counter})${parsed.ext}`);
      counter += 1;
    }
    return candidate;
  }

  attachSession(sess: Session, isIncognito: boolean): void {
    if (this.attachedSessions.has(sess)) return;
    this.attachedSessions.add(sess);

    sess.on('will-download', (_event, item) => {
      const settings = this.db.getSettings();
      const id = crypto.randomUUID();
      const filename = item.getFilename() || 'download';
      const downloadDir = settings.download_path || app.getPath('downloads');

      if (!settings.ask_download_location) {
        const targetPath = this.getUniqueSavePath(downloadDir, filename);
        item.setSavePath(targetPath);
      }

      const initialRecord: DownloadItemRecord = {
        id,
        filename,
        url: item.getURL(),
        save_path: item.getSavePath() || path.join(downloadDir, filename),
        mime_type: item.getMimeType() || '',
        total_bytes: item.getTotalBytes(),
        received_bytes: item.getReceivedBytes(),
        status: 'in_progress',
        error_message: null,
        started_at: new Date().toISOString(),
        completed_at: null,
      };

      this.activeItems.set(id, item);
      if (isIncognito) {
        this.incognitoDownloads.set(id, initialRecord);
      } else {
        this.db.upsertDownload(initialRecord);
      }
      this.emitChange();

      const updateRecord = (patch: Partial<DownloadItemRecord>) => {
        const current = isIncognito
          ? this.incognitoDownloads.get(id)
          : this.db.getDownloads().find((d) => d.id === id);
        if (!current) return;
        const next: DownloadItemRecord = {
          ...current,
          save_path: item.getSavePath() || current.save_path,
          filename: path.basename(item.getSavePath() || current.filename),
          total_bytes: item.getTotalBytes(),
          received_bytes: item.getReceivedBytes(),
          ...patch,
        };
        if (isIncognito) {
          this.incognitoDownloads.set(id, next);
        } else {
          this.db.upsertDownload(next);
        }
        this.emitChange();
      };

      item.on('updated', (_ev, state) => {
        if (state === 'interrupted') {
          updateRecord({ status: 'failed', error_message: 'Download interrupted' });
        } else if (state === 'progressing') {
          updateRecord({
            status: item.isPaused() ? 'paused' : 'in_progress',
          });
        }
      });

      item.once('done', (_ev, state) => {
        this.activeItems.delete(id);
        if (state === 'completed') {
          updateRecord({
            status: 'completed',
            received_bytes: item.getTotalBytes() || item.getReceivedBytes(),
            completed_at: new Date().toISOString(),
            error_message: null,
          });
        } else if (state === 'cancelled') {
          updateRecord({
            status: 'cancelled',
            completed_at: new Date().toISOString(),
          });
        } else {
          updateRecord({
            status: 'failed',
            error_message: `Download ${state}`,
            completed_at: new Date().toISOString(),
          });
        }
      });
    });
  }

  getAll(): DownloadItemRecord[] {
    const persistent = this.db.getDownloads();
    const incog = Array.from(this.incognitoDownloads.values());
    return [...incog, ...persistent].sort((a, b) => b.started_at.localeCompare(a.started_at));
  }

  clearIncognitoDownloads(): void {
    this.incognitoDownloads.clear();
    this.emitChange();
  }

  cancel(id: string): void {
    const item = this.activeItems.get(id);
    if (item) {
      item.cancel();
    }
  }

  pause(id: string): void {
    const item = this.activeItems.get(id);
    if (item && !item.isPaused()) {
      item.pause();
      this.emitChange();
    }
  }

  resume(id: string): void {
    const item = this.activeItems.get(id);
    if (item && item.canResume()) {
      item.resume();
      this.emitChange();
    }
  }

  async openFile(savePath: string): Promise<{ ok: boolean; error?: string }> {
    if (!savePath || !fs.existsSync(savePath)) {
      return { ok: false, error: 'File no longer exists at download location.' };
    }
    const result = await shell.openPath(savePath);
    return result ? { ok: false, error: result } : { ok: true };
  }

  showInFolder(savePath: string): void {
    if (savePath && fs.existsSync(savePath)) {
      shell.showItemInFolder(savePath);
    } else if (savePath) {
      const dir = path.dirname(savePath);
      if (fs.existsSync(dir)) shell.openPath(dir);
    }
  }

  clearHistory(): void {
    this.db.clearDownloads();
    this.emitChange();
  }

  private emitChange(): void {
    this.onChangeCallback(this.getAll());
  }
}
