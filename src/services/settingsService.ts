import { BrowserSettings, InstalledExtension, PermissionStatus, WebsitePermission } from '../types/browser';

export const settingsService = {
  getSettings: (): Promise<BrowserSettings> => window.chromix.getSettings(),
  updateSettings: (partial: Partial<BrowserSettings>): Promise<BrowserSettings> =>
    window.chromix.updateSettings(partial),
  selectDownloadFolder: (): Promise<string | null> => window.chromix.selectDownloadFolder(),
  selectBackgroundImage: (): Promise<string | null> => window.chromix.selectBackgroundImage(),
  clearBrowsingData: (options: { history: boolean; cookies: boolean; cache: boolean; downloads: boolean }) =>
    window.chromix.clearBrowsingData(options),
  onSettingsChanged: (cb: (settings: BrowserSettings) => void) => window.chromix.onSettingsChanged(cb),

  // Permissions
  getPermissions: (): Promise<WebsitePermission[]> => window.chromix.getPermissions(),
  setPermission: (origin: string, permission: string, status: PermissionStatus) =>
    window.chromix.setPermission(origin, permission, status),
  deletePermission: (id: number) => window.chromix.deletePermission(id),
  respondPermissionRequest: (requestId: string, allow: boolean, remember: boolean) =>
    window.chromix.respondPermissionRequest(requestId, allow, remember),

  // Extensions
  getExtensions: (): Promise<InstalledExtension[]> => window.chromix.getExtensions(),
  loadUnpackedExtension: () => window.chromix.loadUnpackedExtension(),
  toggleExtension: (id: string, enabled: boolean) => window.chromix.toggleExtension(id, enabled),
  removeExtension: (id: string) => window.chromix.removeExtension(id),
  openExtensionOptions: (id: string) => window.chromix.openExtensionOptions(id),
};
