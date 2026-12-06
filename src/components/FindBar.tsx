import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, X } from 'lucide-react';
import { FindInPageResult } from '../types/browser';

interface FindBarProps {
  result: FindInPageResult | null;
  onFind: (text: string, options?: { forward?: boolean; matchCase?: boolean; findNext?: boolean }) => void;
  onClose: () => void;
}

export const FindBar: React.FC<FindBarProps> = ({ result, onFind, onClose }) => {
  const [query, setQuery] = useState('');
  const [matchCase, setMatchCase] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  const triggerFind = (forward: boolean, findNext: boolean, nextQuery = query, nextCase = matchCase) => {
    onFind(nextQuery, { forward, matchCase: nextCase, findNext });
  };

  return (
    <div className="find-bar">
      <input
        ref={inputRef}
        type="text"
        className="find-input"
        placeholder="Find in page..."
        value={query}
        onChange={(e) => {
          const val = e.target.value;
          setQuery(val);
          triggerFind(true, false, val, matchCase);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            triggerFind(!e.shiftKey, true);
          } else if (e.key === 'Escape') {
            e.preventDefault();
            onClose();
          }
        }}
      />

      <span className="find-count">
        {query
          ? result
            ? `${result.activeMatchOrdinal} / ${result.matches}`
            : '0 / 0'
          : ''}
      </span>

      <button
        type="button"
        className={`btn-chip ${matchCase ? 'active' : ''}`}
        style={matchCase ? { borderColor: 'var(--accent)', color: 'var(--accent)' } : undefined}
        title="Match case"
        onClick={() => {
          const next = !matchCase;
          setMatchCase(next);
          if (query) triggerFind(true, false, query, next);
        }}
      >
        Aa
      </button>

      <button
        type="button"
        className="icon-btn"
        title="Previous match (Shift+Enter)"
        onClick={() => query && triggerFind(false, true)}
      >
        <ChevronUp size={16} />
      </button>

      <button
        type="button"
        className="icon-btn"
        title="Next match (Enter)"
        onClick={() => query && triggerFind(true, true)}
      >
        <ChevronDown size={16} />
      </button>

      <button type="button" className="icon-btn" title="Close find bar (Esc)" onClick={onClose}>
        <X size={16} />
      </button>
    </div>
  );
};
