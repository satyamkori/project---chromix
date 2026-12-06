import React, { useState } from 'react';
import {
  Copy,
  Globe,
  Minus,
  Pin,
  Plus,
  RotateCcw,
  ShieldAlert,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { TabState } from '../types/browser';
import { ChromixLogo } from './ChromixLogo';

interface TabBarProps {
  tabs: TabState[];
  activeTabId: string | null;
  isIncognito: boolean;
  isMaximized: boolean;
  onSelectTab: (tabId: string) => void;
  onCloseTab: (tabId: string) => void;
  onNewTab: () => void;
  onReorderTabs: (tabIds: string[]) => void;
  onDuplicateTab: (tabId: string) => void;
  onPinTab: (tabId: string, pinned: boolean) => void;
  onMuteTab: (tabId: string, muted: boolean) => void;
  onReopenClosed: () => void;
  onMinimize: () => void;
  onMaximize: () => void;
  onCloseWindow: () => void;
}

export const TabBar: React.FC<TabBarProps> = ({
  tabs,
  activeTabId,
  isIncognito,
  isMaximized,
  onSelectTab,
  onCloseTab,
  onNewTab,
  onReorderTabs,
  onDuplicateTab,
  onPinTab,
  onMuteTab,
  onReopenClosed,
  onMinimize,
  onMaximize,
  onCloseWindow,
}) => {
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [tabMenu, setTabMenu] = useState<{ tab: TabState; x: number; y: number } | null>(null);

  const handleDrop = (targetId: string) => {
    if (!draggedId || draggedId === targetId) {
      setDraggedId(null);
      setDragOverId(null);
      return;
    }
    const order = tabs.map((t) => t.id);
    const fromIdx = order.indexOf(draggedId);
    const toIdx = order.indexOf(targetId);
    if (fromIdx === -1 || toIdx === -1) return;
    order.splice(fromIdx, 1);
    order.splice(toIdx, 0, draggedId);
    onReorderTabs(order);
    setDraggedId(null);
    setDragOverId(null);
  };

  return (
    <>
      <div className="tabstrip-row" onDoubleClick={(e) => {
        if (e.target === e.currentTarget) onMaximize();
      }}>
        <div className="brand-chip" title="CHROMIX Browser">
          <ChromixLogo size={18} />
          <span>CHROMIX</span>
        </div>

        {isIncognito && (
          <span className="incognito-badge" title="Private browsing session">
            <ShieldAlert size={12} />
            Incognito
          </span>
        )}

        <div className="tabs-container" role="tablist">
          {tabs.map((tab) => {
            const isActive = tab.id === activeTabId;
            return (
              <div
                key={tab.id}
                role="tab"
                aria-selected={isActive}
                draggable
                onDragStart={(e) => {
                  setDraggedId(tab.id);
                  e.dataTransfer.effectAllowed = 'move';
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (draggedId && draggedId !== tab.id) setDragOverId(tab.id);
                }}
                onDragLeave={() => {
                  if (dragOverId === tab.id) setDragOverId(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  handleDrop(tab.id);
                }}
                onDragEnd={() => {
                  setDraggedId(null);
                  setDragOverId(null);
                }}
                onClick={() => onSelectTab(tab.id)}
                onMouseDown={(e) => {
                  if (e.button === 1) {
                    e.preventDefault();
                    onCloseTab(tab.id);
                  }
                }}
                onContextMenu={(e) => {
                  e.preventDefault();
                  setTabMenu({ tab, x: e.clientX, y: e.clientY });
                }}
                className={`tab-item ${isActive ? 'active' : ''} ${tab.isPinned ? 'pinned' : ''} ${
                  dragOverId === tab.id ? 'drag-over' : ''
                }`}
                title={tab.title || tab.url}
              >
                {tab.isLoading ? (
                  <span className="tab-spinner" />
                ) : tab.favicon ? (
                  <img
                    src={tab.favicon}
                    alt=""
                    className="tab-favicon"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).style.display = 'none';
                    }}
                  />
                ) : tab.isInternal ? (
                  <ChromixLogo size={15} />
                ) : (
                  <Globe size={14} style={{ flexShrink: 0, color: 'var(--text-muted)' }} />
                )}

                {!tab.isPinned && <span className="tab-title">{tab.title || 'New Tab'}</span>}

                {(tab.isAudible || tab.isMuted) && !tab.isPinned && (
                  <button
                    type="button"
                    className="tab-audio-btn"
                    title={tab.isMuted ? 'Unmute tab' : 'Mute tab'}
                    onClick={(e) => {
                      e.stopPropagation();
                      onMuteTab(tab.id, !tab.isMuted);
                    }}
                  >
                    {tab.isMuted ? <VolumeX size={12} /> : <Volume2 size={12} />}
                  </button>
                )}

                {!tab.isPinned && (
                  <button
                    type="button"
                    className="tab-close-btn"
                    title="Close tab (Ctrl+W)"
                    onClick={(e) => {
                      e.stopPropagation();
                      onCloseTab(tab.id);
                    }}
                  >
                    <X size={12} />
                  </button>
                )}
              </div>
            );
          })}

          <button
            type="button"
            className="new-tab-btn"
            title="New Tab (Ctrl+T)"
            onClick={onNewTab}
          >
            <Plus size={16} />
          </button>
        </div>

        <div className="window-controls">
          <button type="button" className="win-ctrl-btn" title="Minimize" onClick={onMinimize}>
            <Minus size={14} />
          </button>
          <button
            type="button"
            className="win-ctrl-btn"
            title={isMaximized ? 'Restore' : 'Maximize'}
            onClick={onMaximize}
          >
            <Square size={12} />
          </button>
          <button type="button" className="win-ctrl-btn close" title="Close" onClick={onCloseWindow}>
            <X size={15} />
          </button>
        </div>
      </div>

      {tabMenu && (
        <div
          style={{ position: 'fixed', inset: 0, zIndex: 200 }}
          onClick={() => setTabMenu(null)}
          onContextMenu={(e) => {
            e.preventDefault();
            setTabMenu(null);
          }}
        >
          <div
            className="popover-card menu-list"
            style={{
              left: Math.min(tabMenu.x, window.innerWidth - 240),
              top: tabMenu.y + 4,
              width: 220,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="menu-item"
              onClick={() => {
                onNewTab();
                setTabMenu(null);
              }}
            >
              <span className="menu-item-left"><Plus size={14} /> New tab</span>
            </button>
            <button
              type="button"
              className="menu-item"
              onClick={() => {
                onDuplicateTab(tabMenu.tab.id);
                setTabMenu(null);
              }}
            >
              <span className="menu-item-left"><Copy size={14} /> Duplicate tab</span>
            </button>
            <button
              type="button"
              className="menu-item"
              onClick={() => {
                onPinTab(tabMenu.tab.id, !tabMenu.tab.isPinned);
                setTabMenu(null);
              }}
            >
              <span className="menu-item-left">
                <Pin size={14} /> {tabMenu.tab.isPinned ? 'Unpin tab' : 'Pin tab'}
              </span>
            </button>
            <button
              type="button"
              className="menu-item"
              onClick={() => {
                onMuteTab(tabMenu.tab.id, !tabMenu.tab.isMuted);
                setTabMenu(null);
              }}
            >
              <span className="menu-item-left">
                {tabMenu.tab.isMuted ? <Volume2 size={14} /> : <VolumeX size={14} />}
                {tabMenu.tab.isMuted ? 'Unmute site' : 'Mute site'}
              </span>
            </button>
            <div className="menu-divider" />
            <button
              type="button"
              className="menu-item"
              onClick={() => {
                onReopenClosed();
                setTabMenu(null);
              }}
            >
              <span className="menu-item-left"><RotateCcw size={14} /> Reopen closed tab</span>
            </button>
            <button
              type="button"
              className="menu-item"
              onClick={() => {
                onCloseTab(tabMenu.tab.id);
                setTabMenu(null);
              }}
            >
              <span className="menu-item-left"><X size={14} /> Close tab</span>
            </button>
          </div>
        </div>
      )}
    </>
  );
};
