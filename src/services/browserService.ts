import {
  FindInPageResult,
  OverlayState,
  ReaderArticle,
  TabState,
  WindowState,
} from '../types/browser';

export const browserService = {
  getWindowState: (): Promise<WindowState> => window.chromix.getWindowState(),
  minimize: () => window.chromix.windowMinimize(),
  maximize: () => window.chromix.windowMaximize(),
  close: () => window.chromix.windowClose(),
  newWindow: (incognito = false) => window.chromix.newWindow(incognito),
  toggleFullScreen: () => window.chromix.toggleFullScreen(),
  setChromeInsets: (insets: { top: number; right: number; bottom: number; left: number }) =>
    window.chromix.setChromeInsets(insets),

  createTab: (url?: string, activate = true): Promise<TabState> => window.chromix.createTab(url, activate),
  closeTab: (tabId: string) => window.chromix.closeTab(tabId),
  switchTab: (tabId: string) => window.chromix.switchTab(tabId),
  duplicateTab: (tabId: string) => window.chromix.duplicateTab(tabId),
  reopenClosedTab: () => window.chromix.reopenClosedTab(),
  reorderTabs: (tabIds: string[]) => window.chromix.reorderTabs(tabIds),
  pinTab: (tabId: string, pinned: boolean) => window.chromix.pinTab(tabId, pinned),
  muteTab: (tabId: string, muted: boolean) => window.chromix.muteTab(tabId, muted),

  navigate: (tabId: string, input: string) => window.chromix.navigate(tabId, input),
  goBack: (tabId: string) => window.chromix.goBack(tabId),
  goForward: (tabId: string) => window.chromix.goForward(tabId),
  reload: (tabId: string) => window.chromix.reload(tabId),
  stop: (tabId: string) => window.chromix.stop(tabId),
  goHome: (tabId: string) => window.chromix.goHome(tabId),

  zoomIn: (tabId: string) => window.chromix.zoomIn(tabId),
  zoomOut: (tabId: string) => window.chromix.zoomOut(tabId),
  zoomReset: (tabId: string) => window.chromix.zoomReset(tabId),
  setZoom: (tabId: string, factor: number) => window.chromix.setZoom(tabId, factor),

  findInPage: (tabId: string, text: string, options?: { forward?: boolean; matchCase?: boolean; findNext?: boolean }) =>
    window.chromix.findInPage(tabId, text, options),
  stopFindInPage: (tabId: string) => window.chromix.stopFindInPage(tabId),
  printPage: (tabId: string) => window.chromix.printPage(tabId),
  savePage: (tabId: string) => window.chromix.savePage(tabId),
  viewSource: (tabId: string) => window.chromix.viewSource(tabId),
  toggleDevTools: (tabId: string) => window.chromix.toggleDevTools(tabId),
  triggerPiP: (tabId: string) => window.chromix.triggerPiP(tabId),
  extractReaderMode: (tabId: string): Promise<ReaderArticle | null> => window.chromix.extractReaderMode(tabId),
  translatePage: (tabId: string, targetLang: string) => window.chromix.translatePage(tabId, targetLang),

  getOmniboxSuggestions: (query: string) => window.chromix.getOmniboxSuggestions(query),
  openOverlay: (state: OverlayState) => window.chromix.openOverlay(state),
  closeOverlay: () => window.chromix.closeOverlay(),
  getOverlayState: () => window.chromix.getOverlayState(),
  dispatchFromOverlay: (action: string, payload?: unknown) => window.chromix.dispatchFromOverlay(action, payload),

  onWindowStateChanged: (cb: (state: WindowState) => void) => window.chromix.onWindowStateChanged(cb),
  onFindResult: (cb: (tabId: string, result: FindInPageResult) => void) => window.chromix.onFindResult(cb),
  onShortcutAction: (cb: (action: string, payload?: unknown) => void) => window.chromix.onShortcutAction(cb),
  onOverlayStateChanged: (cb: (state: OverlayState) => void) => window.chromix.onOverlayStateChanged(cb),
  onOverlayAction: (cb: (action: string, payload?: unknown) => void) => window.chromix.onOverlayAction(cb),
};
