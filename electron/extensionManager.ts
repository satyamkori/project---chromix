import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { app, BrowserWindow, dialog, Session, session } from 'electron';
import { ChromixDatabase } from './database';
import { InstalledExtension } from './types';

interface RawManifest {
  name?: string;
  version?: string;
  description?: string;
  manifest_version?: number;
  permissions?: string[];
  host_permissions?: string[];
  options_page?: string;
  options_ui?: { page?: string };
}

export class ExtensionManager {
  private extensions = new Map<string, InstalledExtension>();
  private db: ChromixDatabase;

  constructor(db: ChromixDatabase) {
    this.db = db;
  }

  private getBuiltInExtensionsDir(): string {
    if (app.isPackaged) {
      return path.join(process.resourcesPath, 'extensions');
    }
    return path.resolve(__dirname, '..', 'extensions');
  }

  private async loadIntoSession(sess: Session, extPath: string): Promise<string> {
    const extApi = (sess as unknown as { extensions?: { loadExtension: (p: string, opts?: { allowFileAccess?: boolean }) => Promise<{ id: string }> } }).extensions;
    if (extApi && typeof extApi.loadExtension === 'function') {
      const loaded = await extApi.loadExtension(extPath, { allowFileAccess: false });
      return loaded.id;
    }
    const loaded = await sess.loadExtension(extPath, { allowFileAccess: false });
    return loaded.id;
  }

  private async removeFromSession(sess: Session, electronId: string): Promise<void> {
    const extApi = (sess as unknown as { extensions?: { removeExtension: (id: string) => void } }).extensions;
    if (extApi && typeof extApi.removeExtension === 'function') {
      extApi.removeExtension(electronId);
      return;
    }
    sess.removeExtension(electronId);
  }

  private readManifest(extPath: string): RawManifest {
    const manifestPath = path.join(extPath, 'manifest.json');
    if (!fs.existsSync(manifestPath)) {
      throw new Error('manifest.json not found in selected folder');
    }
    const raw = fs.readFileSync(manifestPath, 'utf-8');
    const parsed = JSON.parse(raw) as RawManifest;
    if (!parsed.name || !parsed.version) {
      throw new Error('Invalid manifest.json: missing required name or version');
    }
    return parsed;
  }

  async init(): Promise<void> {
    // Register built-in sample unpacked extension if not yet registered
    const builtInDir = this.getBuiltInExtensionsDir();
    const samplePath = path.join(builtInDir, 'chromix-focus-reader');
    const records = this.db.getExtensionRecords();
    const recordMap = new Map(records.map((r) => [r.id, r]));

    if (fs.existsSync(path.join(samplePath, 'manifest.json')) && !recordMap.has('chromix-focus-reader')) {
      try {
        const manifest = this.readManifest(samplePath);
        const builtInExt: InstalledExtension = {
          id: 'chromix-focus-reader',
          name: manifest.name || 'CHROMIX Reading Enhancer',
          version: manifest.version || '1.0.0',
          description: manifest.description || '',
          path: samplePath,
          enabled: true,
          permissions: manifest.permissions || [],
          hostPermissions: manifest.host_permissions || [],
          manifestVersion: manifest.manifest_version || 3,
          optionsPage: manifest.options_page || manifest.options_ui?.page,
          isBuiltIn: true,
        };
        this.db.upsertExtensionRecord(builtInExt);
        recordMap.set(builtInExt.id, {
          id: builtInExt.id,
          name: builtInExt.name,
          version: builtInExt.version,
          description: builtInExt.description,
          path: builtInExt.path,
          enabled: 1,
          is_built_in: 1,
        });
      } catch (err) {
        console.error('[ExtensionManager] Failed to register built-in extension:', err);
      }
    }

    for (const rec of recordMap.values()) {
      await this.registerFromRecord(rec);
    }
  }

  private async registerFromRecord(rec: {
    id: string;
    name: string;
    version: string;
    description: string;
    path: string;
    enabled: number;
    is_built_in: number;
  }): Promise<void> {
    let manifest: RawManifest = {};
    let error: string | undefined;
    if (fs.existsSync(path.join(rec.path, 'manifest.json'))) {
      try {
        manifest = this.readManifest(rec.path);
      } catch (err) {
        error = err instanceof Error ? err.message : 'Failed to parse manifest';
      }
    } else {
      error = 'Extension folder missing on disk';
    }

    const item: InstalledExtension = {
      id: rec.id,
      name: manifest.name || rec.name,
      version: manifest.version || rec.version,
      description: manifest.description || rec.description,
      path: rec.path,
      enabled: rec.enabled === 1,
      permissions: manifest.permissions || [],
      hostPermissions: manifest.host_permissions || [],
      manifestVersion: manifest.manifest_version || 3,
      optionsPage: manifest.options_page || manifest.options_ui?.page,
      isBuiltIn: rec.is_built_in === 1,
      error,
    };

    if (item.enabled && !error) {
      try {
        item.electronId = await this.loadIntoSession(session.defaultSession, item.path);
      } catch (err) {
        item.error = err instanceof Error ? err.message : 'Failed to load extension into Chromium session';
      }
    }

    this.extensions.set(item.id, item);
  }

  list(): InstalledExtension[] {
    return Array.from(this.extensions.values());
  }

  async loadUnpackedFromDialog(parentWin?: BrowserWindow): Promise<InstalledExtension | { error: string } | null> {
    const res = await dialog.showOpenDialog(parentWin ?? BrowserWindow.getFocusedWindow()!, {
      title: 'Select Unpacked Chromium Extension Folder',
      properties: ['openDirectory'],
    });
    if (res.canceled || res.filePaths.length === 0) return null;

    const extPath = res.filePaths[0];
    try {
      const manifest = this.readManifest(extPath);
      const id = 'ext-' + crypto.createHash('sha1').update(extPath).digest('hex').slice(0, 12);
      const electronId = await this.loadIntoSession(session.defaultSession, extPath);
      const installed: InstalledExtension = {
        id,
        electronId,
        name: manifest.name!,
        version: manifest.version!,
        description: manifest.description || '',
        path: extPath,
        enabled: true,
        permissions: manifest.permissions || [],
        hostPermissions: manifest.host_permissions || [],
        manifestVersion: manifest.manifest_version || 3,
        optionsPage: manifest.options_page || manifest.options_ui?.page,
        isBuiltIn: false,
      };
      this.extensions.set(id, installed);
      this.db.upsertExtensionRecord(installed);
      return installed;
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Failed to load unpacked extension' };
    }
  }

  async toggle(id: string, enabled: boolean): Promise<InstalledExtension[]> {
    const ext = this.extensions.get(id);
    if (!ext) return this.list();

    if (enabled && !ext.enabled) {
      try {
        ext.electronId = await this.loadIntoSession(session.defaultSession, ext.path);
        ext.enabled = true;
        ext.error = undefined;
      } catch (err) {
        ext.error = err instanceof Error ? err.message : 'Failed to enable extension';
      }
    } else if (!enabled && ext.enabled) {
      if (ext.electronId) {
        try {
          await this.removeFromSession(session.defaultSession, ext.electronId);
        } catch (err) {
          console.error('[ExtensionManager] Error unloading extension:', err);
        }
      }
      ext.electronId = undefined;
      ext.enabled = false;
    }

    this.db.upsertExtensionRecord(ext);
    return this.list();
  }

  async remove(id: string): Promise<InstalledExtension[]> {
    const ext = this.extensions.get(id);
    if (!ext) return this.list();

    if (ext.electronId) {
      try {
        await this.removeFromSession(session.defaultSession, ext.electronId);
      } catch {
        // ignore
      }
    }
    this.extensions.delete(id);
    this.db.deleteExtensionRecord(id);
    return this.list();
  }
}
