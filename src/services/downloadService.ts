import { DownloadItemRecord } from '../types/browser';

export const downloadService = {
  getAll: (): Promise<DownloadItemRecord[]> => window.chromix.getDownloads(),
  cancel: (id: string) => window.chromix.cancelDownload(id),
  pause: (id: string) => window.chromix.pauseDownload(id),
  resume: (id: string) => window.chromix.resumeDownload(id),
  openFile: (savePath: string) => window.chromix.openDownloadFile(savePath),
  showInFolder: (savePath: string) => window.chromix.showDownloadInFolder(savePath),
  clear: () => window.chromix.clearDownloads(),
  retry: (url: string) => window.chromix.retryDownload(url),
  onChanged: (cb: (downloads: DownloadItemRecord[]) => void) => window.chromix.onDownloadsChanged(cb),
};

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const idx = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const value = bytes / Math.pow(1024, idx);
  return `${value >= 10 || idx === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[idx]}`;
}
