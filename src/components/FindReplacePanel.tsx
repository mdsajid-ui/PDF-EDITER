import React from 'react';
import { Search, Replace, ChevronUp, ChevronDown, X } from 'lucide-react';

interface FindReplacePanelProps {
  query: string;
  replacement: string;
  matchCount: number;
  activeMatchIndex: number;
  onChangeQuery: (q: string) => void;
  onChangeReplacement: (r: string) => void;
  onPrevMatch: () => void;
  onNextMatch: () => void;
  onReplaceOne: () => void;
  onReplaceAll: () => void;
  onClose: () => void;
}

export const FindReplacePanel: React.FC<FindReplacePanelProps> = ({
  query,
  replacement,
  matchCount,
  activeMatchIndex,
  onChangeQuery,
  onChangeReplacement,
  onPrevMatch,
  onNextMatch,
  onReplaceOne,
  onReplaceAll,
  onClose,
}) => {
  return (
    <div className="fixed top-28 right-5 z-40 w-80 sm:w-96 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl p-3 animate-modal">
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
          <Search className="w-3.5 h-3.5 text-brand-600" />
          Find &amp; Replace Across All Pages
        </span>
        <button
          onClick={onClose}
          className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="space-y-2">
        <div className="flex items-center gap-1.5">
          <div className="relative flex-1">
            <input
              autoFocus
              type="text"
              value={query}
              onChange={(e) => onChangeQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') onNextMatch();
                if (e.key === 'Escape') onClose();
              }}
              placeholder="Find text in PDF..."
              className="w-full px-2.5 py-1.5 pr-16 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs outline-none focus:border-brand-500"
            />
            <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-semibold text-slate-400">
              {matchCount > 0 ? `${activeMatchIndex + 1}/${matchCount}` : '0/0'}
            </span>
          </div>
          <button
            onClick={onPrevMatch}
            disabled={matchCount === 0}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35"
            title="Previous match"
          >
            <ChevronUp className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={onNextMatch}
            disabled={matchCount === 0}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35"
            title="Next match"
          >
            <ChevronDown className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <input
            type="text"
            value={replacement}
            onChange={(e) => onChangeReplacement(e.target.value)}
            placeholder="Replace with..."
            className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs outline-none focus:border-brand-500"
          />
          <button
            onClick={onReplaceOne}
            disabled={matchCount === 0}
            className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold disabled:opacity-35 transition"
          >
            Replace
          </button>
          <button
            onClick={onReplaceAll}
            disabled={matchCount === 0}
            className="px-2.5 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold disabled:opacity-35 inline-flex items-center gap-1 transition"
          >
            <Replace className="w-3 h-3" />
            All
          </button>
        </div>
      </div>
    </div>
  );
};
