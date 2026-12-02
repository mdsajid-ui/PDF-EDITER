import React, { useState } from 'react';
import {
  Layers,
  MessageSquare,
  Info,
  Trash2,
  CheckCircle2,
  Type,
  Image as ImageIcon,
  PenTool,
  Shapes,
  Eraser,
  ShieldAlert,
  Link2,
  FormInput,
  Highlighter,
  Pencil,
} from 'lucide-react';
import type {
  CommentElement,
  EditorElement,
  HeaderFooterConfig,
  PageDescriptor,
  PdfMetadata,
  WatermarkConfig,
} from '../types/pdf';

interface CommentsSidebarProps {
  pages: PageDescriptor[];
  elements: EditorElement[];
  selectedElementId: string | null;
  onSelectElement: (id: string) => void;
  onUpdateElement: (id: string, patch: Partial<EditorElement>) => void;
  onDeleteElement: (id: string) => void;
  onJumpToPage: (pageId: string) => void;
  metadata: PdfMetadata;
  watermark: WatermarkConfig;
  headerFooter: HeaderFooterConfig;
  onOpenToolkitTab: (tab: 'watermark' | 'header-footer' | 'metadata') => void;
}

export const CommentsSidebar: React.FC<CommentsSidebarProps> = ({
  pages,
  elements,
  selectedElementId,
  onSelectElement,
  onUpdateElement,
  onDeleteElement,
  onJumpToPage,
  metadata,
  watermark,
  headerFooter,
  onOpenToolkitTab,
}) => {
  const [tab, setTab] = useState<'layers' | 'comments' | 'info'>('layers');

  const comments = elements.filter((e): e is CommentElement => e.type === 'comment');
  const pageIndexMap = new Map(pages.map((p, i) => [p.id, i + 1]));

  const iconForType = (type: EditorElement['type']) => {
    switch (type) {
      case 'text':
        return <Type className="w-3.5 h-3.5 text-brand-600" />;
      case 'image':
        return <ImageIcon className="w-3.5 h-3.5 text-blue-600" />;
      case 'signature':
        return <PenTool className="w-3.5 h-3.5 text-rose-600" />;
      case 'shape':
        return <Shapes className="w-3.5 h-3.5 text-indigo-600" />;
      case 'whiteout':
        return <Eraser className="w-3.5 h-3.5 text-slate-500" />;
      case 'redact':
        return <ShieldAlert className="w-3.5 h-3.5 text-red-600" />;
      case 'link':
        return <Link2 className="w-3.5 h-3.5 text-sky-600" />;
      case 'form':
        return <FormInput className="w-3.5 h-3.5 text-cyan-600" />;
      case 'highlight':
        return <Highlighter className="w-3.5 h-3.5 text-amber-500" />;
      case 'draw':
        return <Pencil className="w-3.5 h-3.5 text-violet-600" />;
      case 'comment':
        return <MessageSquare className="w-3.5 h-3.5 text-amber-500" />;
    }
  };

  const labelForEl = (el: EditorElement) => {
    switch (el.type) {
      case 'text':
        return el.text.slice(0, 28) || 'Text box';
      case 'form':
        return `Form: ${el.fieldName}`;
      case 'link':
        return el.linkKind === 'url' ? el.url : `Jump to Page ${el.targetPage}`;
      case 'comment':
        return el.content.slice(0, 28) || 'Sticky note';
      case 'shape':
        return `Shape (${el.shapeKind})`;
      default:
        return el.type.charAt(0).toUpperCase() + el.type.slice(1);
    }
  };

  return (
    <aside className="w-64 lg:w-72 shrink-0 bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 flex flex-col">
      {/* Tabs */}
      <div className="grid grid-cols-3 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold">
        <button
          onClick={() => setTab('layers')}
          className={`py-2.5 flex items-center justify-center gap-1 border-b-2 transition ${
            tab === 'layers'
              ? 'border-brand-600 text-brand-600 dark:text-brand-400'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          Edits ({elements.length})
        </button>
        <button
          onClick={() => setTab('comments')}
          className={`py-2.5 flex items-center justify-center gap-1 border-b-2 transition ${
            tab === 'comments'
              ? 'border-brand-600 text-brand-600 dark:text-brand-400'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <MessageSquare className="w-3.5 h-3.5" />
          Notes ({comments.length})
        </button>
        <button
          onClick={() => setTab('info')}
          className={`py-2.5 flex items-center justify-center gap-1 border-b-2 transition ${
            tab === 'info'
              ? 'border-brand-600 text-brand-600 dark:text-brand-400'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <Info className="w-3.5 h-3.5" />
          Info
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-3">
        {tab === 'layers' && (
          <div className="space-y-1.5">
            {elements.length === 0 ? (
              <div className="text-center py-10 text-xs text-slate-400">
                No edits yet. Use any tool from the top bar to edit text, sign, annotate, or add forms.
              </div>
            ) : (
              [...elements].reverse().map((el) => {
                const pgNum = pageIndexMap.get(el.pageId) || 1;
                const isSel = selectedElementId === el.id;
                return (
                  <div
                    key={el.id}
                    onClick={() => {
                      onSelectElement(el.id);
                      onJumpToPage(el.pageId);
                    }}
                    className={`group flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border cursor-pointer transition ${
                      isSel
                        ? 'border-brand-500 bg-brand-50/70 dark:bg-brand-950/40'
                        : 'border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {iconForType(el.type)}
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate text-slate-800 dark:text-slate-100">
                          {labelForEl(el)}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          Page {pgNum}
                          {el.type === 'text' && el.isReplacement ? ' • Edited PDF Text' : ''}
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteElement(el.id);
                      }}
                      className="p-1 rounded opacity-0 group-hover:opacity-100 hover:bg-red-100 dark:hover:bg-red-950 text-red-500 transition"
                      title="Delete"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        )}

        {tab === 'comments' && (
          <div className="space-y-2.5">
            {comments.length === 0 ? (
              <div className="text-center py-10 text-xs text-slate-400">
                No sticky notes yet. Select the <strong>Note</strong> tool and click anywhere on the PDF.
              </div>
            ) : (
              comments.map((c) => {
                const pgNum = pageIndexMap.get(c.pageId) || 1;
                return (
                  <div
                    key={c.id}
                    onClick={() => {
                      onSelectElement(c.id);
                      onJumpToPage(c.pageId);
                    }}
                    className={`p-2.5 rounded-xl border transition cursor-pointer ${
                      selectedElementId === c.id
                        ? 'border-amber-400 bg-amber-50/70 dark:bg-amber-950/30'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                        Page {pgNum} • {c.createdAt}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onUpdateElement(c.id, { resolved: !c.resolved });
                          }}
                          title="Mark resolved"
                          className={`p-0.5 rounded ${c.resolved ? 'text-emerald-600' : 'text-slate-400 hover:text-emerald-600'}`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteElement(c.id);
                          }}
                          className="p-0.5 rounded text-slate-400 hover:text-red-500"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <textarea
                      value={c.content}
                      onChange={(e) => onUpdateElement(c.id, { content: e.target.value })}
                      rows={3}
                      className={`w-full text-xs rounded-lg p-2 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none focus:border-amber-400 resize-none ${
                        c.resolved ? 'line-through opacity-60' : ''
                      }`}
                    />
                  </div>
                );
              })
            )}
          </div>
        )}

        {tab === 'info' && (
          <div className="space-y-3 text-xs">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700 space-y-1.5">
              <div className="font-bold text-slate-700 dark:text-slate-200 mb-1">Document Summary</div>
              <div className="flex justify-between">
                <span className="text-slate-500">Total Pages</span>
                <span className="font-semibold">{pages.length}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Active Edits</span>
                <span className="font-semibold">{elements.length}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Title</span>
                <span className="font-semibold truncate max-w-[130px]">{metadata.title || '—'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Author</span>
                <span className="font-semibold truncate max-w-[130px]">{metadata.author || '—'}</span>
              </div>
              <button
                onClick={() => onOpenToolkitTab('metadata')}
                className="w-full mt-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold text-brand-600 transition"
              >
                Edit Properties
              </button>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-700 dark:text-slate-200">Watermark</span>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    watermark.enabled
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-slate-200 dark:bg-slate-700 text-slate-500'
                  }`}
                >
                  {watermark.enabled ? 'ACTIVE' : 'OFF'}
                </span>
              </div>
              <button
                onClick={() => onOpenToolkitTab('watermark')}
                className="w-full py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold transition"
              >
                Configure Watermark
              </button>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-700 dark:text-slate-200">Header &amp; Footer</span>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    headerFooter.enabled
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-slate-200 dark:bg-slate-700 text-slate-500'
                  }`}
                >
                  {headerFooter.enabled ? 'ACTIVE' : 'OFF'}
                </span>
              </div>
              <button
                onClick={() => onOpenToolkitTab('header-footer')}
                className="w-full py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold transition"
              >
                Configure Page Numbers
              </button>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
