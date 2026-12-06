import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Languages,
  Lock,
  Search,
  Sparkles,
  Star,
} from 'lucide-react';
import { browserService } from '../services/browserService';
import { TabState } from '../types/browser';

interface AddressBarProps {
  tab: TabState | undefined;
  isBookmarked: boolean;
  focusTrigger: number;
  onNavigate: (input: string) => void;
  onToggleReaderMode: () => void;
  onResetZoom: () => void;
}

export const AddressBar: React.FC<AddressBarProps> = ({
  tab,
  isBookmarked,
  focusTrigger,
  onNavigate,
  onToggleReaderMode,
  onResetZoom,
}) => {
  const [inputValue, setInputValue] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const displayUrl = tab?.url === 'chromix://newtab' ? '' : tab?.url || '';

  useEffect(() => {
    if (!isFocused) {
      setInputValue(displayUrl);
    }
  }, [displayUrl, isFocused]);

  useEffect(() => {
    if (focusTrigger > 0) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [focusTrigger]);

  const openOmniboxSuggestions = async (query: string) => {
    if (!wrapperRef.current) return;
    if (!query.trim()) {
      await browserService.closeOverlay();
      return;
    }
    const rect = wrapperRef.current.getBoundingClientRect();
    await browserService.openOverlay({
      type: 'omnibox',
      anchorRect: { x: rect.left, y: rect.top, width: rect.width, height: rect.height },
      payload: { query, tabId: tab?.id },
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = inputValue.trim();
    if (!target) return;
    await browserService.closeOverlay();
    inputRef.current?.blur();
    onNavigate(target);
  };

  const openSiteInfo = async (e: React.MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    await browserService.openOverlay({
      type: 'site-info',
      anchorRect: { x: rect.left, y: rect.top, width: rect.width, height: rect.height },
      payload: { url: tab?.url, securityState: tab?.securityState, title: tab?.title },
    });
  };

  const openBookmarkPopover = async (e: React.MouseEvent<HTMLButtonElement>) => {
    if (!tab) return;
    const rect = e.currentTarget.getBoundingClientRect();
    await browserService.openOverlay({
      type: 'bookmark',
      anchorRect: { x: rect.right - 320, y: rect.top, width: 320, height: rect.height },
      payload: { title: tab.title, url: tab.url, favicon: tab.favicon },
    });
  };

  const openTranslatePopover = async (e: React.MouseEvent<HTMLButtonElement>) => {
    if (!tab || tab.isInternal) return;
    const rect = e.currentTarget.getBoundingClientRect();
    await browserService.openOverlay({
      type: 'translate',
      anchorRect: { x: rect.right - 250, y: rect.top, width: 250, height: rect.height },
      payload: { tabId: tab.id, url: tab.url },
    });
  };

  const securityState = tab?.securityState ?? 'internal';
  const zoomPercent = Math.round((tab?.zoomFactor ?? 1) * 100);

  return (
    <form
      ref={wrapperRef as unknown as React.RefObject<HTMLFormElement>}
      className={`omnibox-wrapper ${isFocused ? 'focused' : ''}`}
      onSubmit={handleSubmit}
    >
      <button
        type="button"
        className={`omnibox-security-btn ${securityState}`}
        onClick={openSiteInfo}
        title="View site security & permissions"
      >
        {securityState === 'secure' && <Lock size={13} />}
        {securityState === 'insecure' && <AlertTriangle size={13} />}
        {securityState === 'internal' && (tab?.url === 'chromix://newtab' ? <Search size={13} /> : <Sparkles size={13} />)}
        {securityState === 'insecure' && <span>Not secure</span>}
        {securityState === 'internal' && tab?.url !== 'chromix://newtab' && <span>CHROMIX</span>}
      </button>

      <input
        ref={inputRef}
        type="text"
        className="omnibox-input"
        value={inputValue}
        placeholder="Search Google or type a URL"
        aria-label="Address bar"
        onFocus={(e) => {
          setIsFocused(true);
          e.currentTarget.select();
          if (inputValue.trim()) {
            openOmniboxSuggestions(inputValue);
          }
        }}
        onBlur={() => {
          setIsFocused(false);
          setTimeout(() => {
            browserService.closeOverlay().catch(() => {});
          }, 160);
        }}
        onChange={(e) => {
          const val = e.target.value;
          setInputValue(val);
          openOmniboxSuggestions(val);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            setInputValue(displayUrl);
            browserService.closeOverlay().catch(() => {});
            inputRef.current?.blur();
          }
        }}
      />

      <div className="omnibox-inline-actions">
        {zoomPercent !== 100 && (
          <button
            type="button"
            className="omnibox-pill-btn active"
            title="Click to reset zoom to 100%"
            onClick={onResetZoom}
          >
            {zoomPercent}%
          </button>
        )}

        {tab && !tab.isInternal && (
          <>
            <button
              type="button"
              className={`omnibox-pill-btn ${tab.isReaderMode ? 'active' : ''}`}
              title={tab.isReaderMode ? 'Exit Reader Mode' : 'Enter Reader Mode'}
              onClick={onToggleReaderMode}
            >
              <BookOpen size={14} />
            </button>

            <button
              type="button"
              className="omnibox-pill-btn"
              title="Translate this page"
              onClick={openTranslatePopover}
            >
              <Languages size={14} />
            </button>
          </>
        )}

        {tab && tab.url !== 'chromix://newtab' && (
          <button
            type="button"
            className={`omnibox-pill-btn ${isBookmarked ? 'active' : ''}`}
            title={isBookmarked ? 'Edit bookmark (Ctrl+D)' : 'Bookmark this tab (Ctrl+D)'}
            onClick={openBookmarkPopover}
          >
            <Star size={15} fill={isBookmarked ? 'currentColor' : 'none'} />
          </button>
        )}
      </div>
    </form>
  );
};
