import { app, BrowserWindow, session } from 'electron';
import { BrowserManager } from './browserManager';
import { ChromixDatabase } from './database';
import { DownloadManager } from './downloadManager';
import { ExtensionManager } from './extensionManager';
import { registerIpcHandlers } from './ipcHandlers';

let db: ChromixDatabase;
let browserManager: BrowserManager;
let downloadManager: DownloadManager;
let extensionManager: ExtensionManager;

const isDev = !app.isPackaged && process.env.NODE_ENV !== 'production' && !process.argv.includes('--prod');

async function bootstrap(): Promise<void> {
  app.setName('CHROMIX');

  db = new ChromixDatabase();
  await db.init();

  downloadManager = new DownloadManager(db, (downloads) => {
    browserManager?.broadcastDownloadsChanged(downloads);
  });

  extensionManager = new ExtensionManager(db);
  await extensionManager.init();

  browserManager = new BrowserManager(db, downloadManager, isDev);
  registerIpcHandlers(db, browserManager, downloadManager, extensionManager);

  // Support --incognito and optional startup URLs via CLI arguments
  const startIncognito = process.argv.includes('--incognito');
  const cliUrls = process.argv
    .slice(1)
    .filter((arg) => arg.startsWith('http://') || arg.startsWith('https://') || arg.startsWith('chromix://'));
  await browserManager.createWindow(startIncognito, cliUrls.length > 0 ? cliUrls : undefined);

  app.on('activate', async () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      await browserManager.createWindow(false);
    }
  });
}

app.whenReady().then(bootstrap).catch((err) => {
  console.error('[CHROMIX] Fatal startup error:', err);
  app.quit();
});

app.on('before-quit', async () => {
  try {
    const settings = db?.getSettings();
    if (settings?.clear_data_on_exit) {
      await session.defaultSession.clearStorageData({
        storages: ['cookies', 'localstorage', 'indexdb', 'serviceworkers'],
      });
      await session.defaultSession.clearCache();
    }
  } catch {
    // ignore
  }
  db?.close();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
