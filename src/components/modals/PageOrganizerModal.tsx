import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  RotateCw,
  RotateCcw,
  Trash2,
  Copy,
  Plus,
  Download,
  LayoutGrid,
  CheckSquare,
} from 'lucide-react';
import type { PageDescriptor, SourcePdfRecord } from '../../types/pdf';
import { renderPageToCanvas } from '../../utils/pdfEngine';
import { extractPagesToPdf } from '../../utils/pdfToolkit';
import { downloadUint8Array } from '../../utils/helpers';

interface PageOrganizerModalProps {
  pages: PageDescriptor[];
  sources: Record<string, SourcePdfRecord>;
  filename: string;
  onClose: () => void;
  onRotatePage: (pageId: string, delta: 90 | -90) => void;
  onDuplicatePage: (pageId: string) => void;
  onDeletePages: (pageIds: string[]) => void;
  onInsertBlankAfter: (pageId: string) => void;
  onReorderPages: (fromIdx: number, toIdx: number) => void;
  onReverseAll: () => void;
}

const OrganizerThumb: React.FC<{ page: PageDescriptor; bytes?: Uint8Array }> = ({ page, bytes }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!ref.current || !bytes) return;
    const s = 180 / Math.max(page.widthPt, 1);
    renderPageToCanvas(ref.current, page, Math.min(0.45, Math.max(0.16, s)), bytes).catch(() => {});
  }, [page.id, page.rotation, bytes]);
  return <canvas ref={ref} className="w-full h-auto rounded bg-white block pointer-events-none" />;
};

export const PageOrganizerModal: React.FC<PageOrganizerModalProps> = ({
  pages,
  sources,
  filename,
  onClose,
  onRotatePage,
  onDuplicatePage,
  onDeletePages,
  onInsertBlankAfter,
  onReorderPages,
  onReverseAll,
}) => {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [dragIdx, setDragIdx] = useState<number | null>(null);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleExtractSelected = async () => {
    const nums = pages
      .map((p, idx) => (selectedIds.has(p.id) ? idx + 1 : null))
      .filter((n): n is number => n !== null);
    if (nums.length === 0) return;
    const { bytes } = await extractPagesToPdf(sources, pages, nums.join(','));
    const base = filename.replace(/\.pdf$/i, '');
    downloadUint8Array(bytes, `${base}_extracted.pdf`);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-5xl max-h-[90vh] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl flex flex-col overflow-hidden animate-modal">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-base font-extrabold flex items-center gap-2">
              <LayoutGrid className="w-5 h-5 text-brand-600" />
              Page Organizer ({pages.length} Pages)
            </h2>
            <p className="text-xs text-slate-500">
              Drag &amp; drop to reorder pages, or select multiple pages to rotate, delete, or extract
            </p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Bulk Action Bar */}
        <div className="px-5 py-2.5 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2 text-xs">
          <button
            onClick={() =>
              setSelectedIds(
                selectedIds.size === pages.length ? new Set() : new Set(pages.map((p) => p.id))
              )
            }
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
          >
            <CheckSquare className="w-3.5 h-3.5 text-brand-600" />
            {selectedIds.size === pages.length ? 'Deselect All' : 'Select All'}
          </button>

          <button
            onClick={onReverseAll}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold hover:bg-slate-100"
          >
            Reverse Order
          </button>

          {selectedIds.size > 0 && (
            <>
              <span className="text-slate-400">|</span>
              <span className="font-bold text-brand-600">{selectedIds.size} selected:</span>
              <button
                onClick={() => selectedIds.forEach((id) => onRotatePage(id, 90))}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-semibold"
              >
                <RotateCw className="w-3.5 h-3.5" /> Rotate Right
              </button>
              <button
                onClick={handleExtractSelected}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-brand-600 text-white font-semibold hover:bg-brand-700"
              >
                <Download className="w-3.5 h-3.5" /> Extract as PDF
              </button>
              <button
                disabled={selectedIds.size >= pages.length}
                onClick={() => {
                  onDeletePages(Array.from(selectedIds));
                  setSelectedIds(new Set());
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-600 text-white font-semibold hover:bg-red-700 disabled:opacity-35"
              >
                <Trash2 className="w-3.5 h-3.5" /> Delete
              </button>
            </>
          )}
        </div>

        {/* Pages Grid */}
        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {pages.map((pg, idx) => {
            const isSel = selectedIds.has(pg.id);
            return (
              <div
                key={pg.id}
                draggable
                onDragStart={() => setDragIdx(idx)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragIdx !== null && dragIdx !== idx) {
                    onReorderPages(dragIdx, idx);
                  }
                  setDragIdx(null);
                }}
                onClick={() => toggleSelect(pg.id)}
                className={`group rounded-xl border p-2.5 cursor-pointer transition flex flex-col ${
                  isSel
                    ? 'border-brand-600 bg-brand-50/70 dark:bg-brand-950/40 ring-2 ring-brand-500/30'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 hover:border-slate-400'
                }`}
              >
                <div className="relative rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 bg-white">
                  <OrganizerThumb page={pg} bytes={sources[pg.sourcePdfId]?.bytes} />
                  <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-md bg-slate-900/80 text-white text-[10px] font-bold">
                    Page {idx + 1}
                  </span>
                </div>

                <div className="mt-2 flex items-center justify-between">
                  <div className="flex items-center gap-0.5">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onRotatePage(pg.id, -90);
                      }}
                      title="Rotate Left"
                      className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onRotatePage(pg.id, 90);
                      }}
                      title="Rotate Right"
                      className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700"
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onDuplicatePage(pg.id);
                      }}
                      title="Duplicate"
                      className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onInsertBlankAfter(pg.id);
                      }}
                      title="Insert blank after"
                      className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <button
                    disabled={pages.length <= 1}
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeletePages([pg.id]);
                    }}
                    title="Delete page"
                    className="p-1 rounded text-red-500 hover:bg-red-100 disabled:opacity-30"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold"
          >
            Done Organizing
          </button>
        </div>
      </div>
    </div>
  );
};
