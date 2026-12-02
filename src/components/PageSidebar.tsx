import React, { useEffect, useRef, useState } from 'react';
import {
  RotateCw,
  Copy,
  Trash2,
  Plus,
  FileUp,
  GripVertical,
  Crop,
} from 'lucide-react';
import type { PageDescriptor, SourcePdfRecord } from '../types/pdf';
import { renderPageToCanvas } from '../utils/pdfEngine';

interface PageSidebarProps {
  pages: PageDescriptor[];
  sources: Record<string, SourcePdfRecord>;
  activePageId: string;
  onSelectPage: (pageId: string) => void;
  onRotatePage: (pageId: string, delta: 90 | -90) => void;
  onDuplicatePage: (pageId: string) => void;
  onDeletePage: (pageId: string) => void;
  onInsertBlankAfter: (pageId: string) => void;
  onInsertPdfAfter: (pageId: string) => void;
  onReorderPages: (fromIdx: number, toIdx: number) => void;
  onClearCrop: (pageId: string) => void;
  elementCountByPage: Record<string, number>;
}

const PageThumbnail: React.FC<{
  page: PageDescriptor;
  sourceBytes?: Uint8Array;
}> = ({ page, sourceBytes }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let cancelled = false;
    const canvas = canvasRef.current;
    if (!canvas || !sourceBytes) return;
    const targetScale = 124 / Math.max(page.widthPt, 1);
    renderPageToCanvas(canvas, page, Math.min(0.4, Math.max(0.12, targetScale)), sourceBytes).catch(
      () => {
        if (!cancelled) {
          // ignore cancelled render
        }
      }
    );
    return () => {
      cancelled = true;
    };
  }, [page.id, page.sourcePdfId, page.sourcePageIndex, page.rotation, sourceBytes]);

  return (
    <canvas
      ref={canvasRef}
      className="w-full h-auto block rounded bg-white shadow-sm pointer-events-none"
    />
  );
};

export const PageSidebar: React.FC<PageSidebarProps> = ({
  pages,
  sources,
  activePageId,
  onSelectPage,
  onRotatePage,
  onDuplicatePage,
  onDeletePage,
  onInsertBlankAfter,
  onInsertPdfAfter,
  onReorderPages,
  onClearCrop,
  elementCountByPage,
}) => {
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);

  return (
    <aside className="w-48 lg:w-52 shrink-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col select-none">
      <div className="px-3 py-2.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
        <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Pages ({pages.length})
        </span>
        <div className="flex items-center gap-1">
          <button
            onClick={() => onInsertBlankAfter(activePageId || pages[pages.length - 1]?.id)}
            title="Insert blank page"
            className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => onInsertPdfAfter(activePageId || pages[pages.length - 1]?.id)}
            title="Insert pages from another PDF"
            className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
          >
            <FileUp className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2.5 space-y-2.5">
        {pages.map((pg, idx) => {
          const isActive = pg.id === activePageId;
          const count = elementCountByPage[pg.id] || 0;
          const isOver = overIndex === idx && dragIndex !== null && dragIndex !== idx;

          return (
            <div
              key={pg.id}
              draggable
              onDragStart={() => setDragIndex(idx)}
              onDragOver={(e) => {
                e.preventDefault();
                setOverIndex(idx);
              }}
              onDragLeave={() => {
                if (overIndex === idx) setOverIndex(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (dragIndex !== null && dragIndex !== idx) {
                  onReorderPages(dragIndex, idx);
                }
                setDragIndex(null);
                setOverIndex(null);
              }}
              onDragEnd={() => {
                setDragIndex(null);
                setOverIndex(null);
              }}
              onClick={() => onSelectPage(pg.id)}
              className={`group relative rounded-xl p-2 cursor-pointer border transition-all ${
                isActive
                  ? 'border-brand-500 bg-brand-50/60 dark:bg-brand-950/30 ring-2 ring-brand-500/20'
                  : 'border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 hover:border-slate-300 dark:hover:border-slate-600'
              } ${isOver ? 'border-t-4 border-t-brand-500' : ''}`}
            >
              {/* Thumbnail */}
              <div className="relative overflow-hidden rounded-md border border-slate-200 dark:border-slate-700 bg-white">
                <PageThumbnail page={pg} sourceBytes={sources[pg.sourcePdfId]?.bytes} />
                {pg.cropBox && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onClearCrop(pg.id);
                    }}
                    title="Page cropped — click to clear crop"
                    className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-amber-500/90 text-white text-[9px] font-bold flex items-center gap-0.5"
                  >
                    <Crop className="w-2.5 h-2.5" />
                    Cropped ×
                  </button>
                )}
                {count > 0 && (
                  <span className="absolute top-1 right-1 px-1.5 py-0.5 rounded-full bg-brand-600 text-white text-[9px] font-bold shadow">
                    {count}
                  </span>
                )}
              </div>

              {/* Footer & quick controls */}
              <div className="mt-1.5 flex items-center justify-between">
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  <GripVertical className="w-3 h-3 text-slate-400 cursor-grab" />
                  {idx + 1}
                </span>

                <div className="flex items-center gap-0.5 opacity-75 group-hover:opacity-100 transition">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onRotatePage(pg.id, 90);
                    }}
                    title="Rotate 90° clockwise"
                    className="p-1 rounded hover:bg-slate-200/80 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300"
                  >
                    <RotateCw className="w-3 h-3" />
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onDuplicatePage(pg.id);
                    }}
                    title="Duplicate page"
                    className="p-1 rounded hover:bg-slate-200/80 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300"
                  >
                    <Copy className="w-3 h-3" />
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeletePage(pg.id);
                    }}
                    disabled={pages.length <= 1}
                    title="Delete page"
                    className="p-1 rounded hover:bg-red-100 dark:hover:bg-red-950 text-red-500 disabled:opacity-30"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
};
