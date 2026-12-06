import React from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Download,
  Home,
  MoreVertical,
  PanelRight,
  PictureInPicture2,
  RotateCw,
  X,
} from 'lucide-react';
import { browserService } from '../services/browserService';
import { BrowserSettings, DownloadItemRecord, TabState } from '../types/browser';
import { AddressBar } from './AddressBar';

interface ToolbarProps {
  tab: TabState | undefined;
  settings: BrowserSettings;
  downloads: DownloadItemRecord[];
  isBookmarked: boolean;
  isSidebarOpen: boolean;
  addressFocusTrigger: number;
  onBack: () => void;
  onForward: () => void;
  onReloadOrStop: () => void;
  onHome: () => void;
  onNavigate: (input: string) => void;
  onToggleReaderMode: () => void;
  onResetZoom: () => void;
  onTriggerPiP: () => void;
  onToggleSidebar: () => void;
}

export const Toolbar: React.FC<ToolbarProps> = ({
  tab,
  settings,
  downloads,
  isBookmarked,
  isSidebarOpen,
  addressFocusTrigger,
  onBack,
  onForward,
  onReloadOrStop,
  onHome,
  onNavigate,
  onToggleReaderMode,
  onResetZoom,
  onTriggerPiP,
  onToggleSidebar,
}) => {
  const activeDownloads = downloads.filter((d) => d.status === 'in_progress' || d.status === 'paused').length;

  const openDownloadsPopover = async (e: React.MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    await browserService.openOverlay({
      type: 'downloads',
      anchorRect: { x: rect.right - 360, y: rect.top, width: 360, height: rect.height },
    });
  };

  const openMainMenu = async (e: React.MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    await browserService.openOverlay({
      type: 'menu',
      anchorRect: { x: rect.right - 275, y: rect.top, width: 275, height: rect.height },
      payload: { tabId: tab?.id, zoomFactor: tab?.zoomFactor ?? 1.0, showBookmarksBar: settings.show_bookmarks_bar },
    });
  };

  return (
    <div className="toolbar-row">
      <div className="toolbar-nav-group">
        <button
          type="button"
          className="icon-btn"
          title="Back (Alt+Left)"
          disabled={!tab?.canGoBack}
          onClick={onBack}
        >
          <ArrowLeft size={17} />
        </button>
        <button
          type="button"
          className="icon-btn"
          title="Forward (Alt+Right)"
          disabled={!tab?.canGoForward}
          onClick={onForward}
        >
          <ArrowRight size={17} />
        </button>
        <button
          type="button"
          className="icon-btn"
          title={tab?.isLoading ? 'Stop loading' : 'Reload (Ctrl+R)'}
          onClick={onReloadOrStop}
        >
          {tab?.isLoading ? <X size={17} /> : <RotateCw size={16} />}
        </button>
        {settings.show_home_button && (
          <button type="button" className="icon-btn" title="Home" onClick={onHome}>
            <Home size={16} />
          </button>
        )}
      </div>

      <AddressBar
        tab={tab}
        isBookmarked={isBookmarked}
        focusTrigger={addressFocusTrigger}
        onNavigate={onNavigate}
        onToggleReaderMode={onToggleReaderMode}
        onResetZoom={onResetZoom}
      />

      <div className="toolbar-actions-group">
        {tab && !tab.isInternal && (
          <button
            type="button"
            className="icon-btn"
            title="Picture-in-Picture video"
            onClick={onTriggerPiP}
          >
            <PictureInPicture2 size={16} />
          </button>
        )}

        <button
          type="button"
          className="icon-btn"
          title="Downloads (Ctrl+J)"
          onClick={openDownloadsPopover}
        >
          <Download size={17} />
          {activeDownloads > 0 && <span className="download-badge">{activeDownloads}</span>}
        </button>

        <button
          type="button"
          className={`icon-btn ${isSidebarOpen ? 'active' : ''}`}
          title="Toggle Side Panel"
          onClick={onToggleSidebar}
        >
          <PanelRight size={17} />
        </button>

        <button
          type="button"
          className="icon-btn"
          title="Customize and control CHROMIX"
          onClick={openMainMenu}
        >
          <MoreVertical size={17} />
        </button>
      </div>
    </div>
  );
};
