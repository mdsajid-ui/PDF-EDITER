import React, { useState } from 'react';
import { X, Download, CheckCircle2, Loader2, FileCheck2 } from 'lucide-react';
import { formatBytes } from '../../utils/helpers';

interface ExportModalProps {
  filename: string;
  pageCount: number;
  editCount: number;
  onClose: () => void;
  onExport: (opts: {
    filename: string;
    flattenForms: boolean;
    grayscale: boolean;
    compressQuality?: number;
    onProgress: (pct: number, stage: string) => void;
  }) => Promise<number>;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  filename,
  pageCount,
  editCount,
  onClose,
  onExport,
}) => {
  const [outName, setOutName] = useState(
    filename.toLowerCase().endsWith('.pdf') ? filename : `${filename}.pdf`
  );
  const [flattenForms, setFlattenForms] = useState(false);
  const [grayscale, setGrayscale] = useState(false);
  const [compression, setCompression] = useState<'none' | 'balanced' | 'strong'>('none');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState('');
  const [doneBytes, setDoneBytes] = useState<number | null>(null);

  const handleRunExport = async () => {
    setBusy(true);
    setDoneBytes(null);
    setProgress(5);
    try {
      const safeName = outName.trim().toLowerCase().endsWith('.pdf')
        ? outName.trim()
        : `${outName.trim() || 'edited-document'}.pdf`;

      const quality =
        compression === 'strong' ? 0.52 : compression === 'balanced' ? 0.72 : undefined;

      const size = await onExport({
        filename: safeName,
        flattenForms,
        grayscale,
        compressQuality: quality,
        onProgress: (pct, stg) => {
          setProgress(pct);
          setStage(stg);
        },
      });
      setDoneBytes(size);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden animate-modal">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2 className="text-base font-extrabold flex items-center gap-2">
            <FileCheck2 className="w-5 h-5 text-brand-600" />
            Apply Changes &amp; Download PDF
          </h2>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          <div className="p-3 rounded-xl bg-brand-50/70 dark:bg-brand-950/40 border border-brand-200/70 dark:border-brand-800 flex items-center justify-between">
            <span className="font-semibold text-brand-800 dark:text-brand-200">
              Ready to export <strong>{pageCount}</strong> page{pageCount > 1 ? 's' : ''} with{' '}
              <strong>{editCount}</strong> edit{editCount !== 1 ? 's' : ''}
            </span>
          </div>

          <div>
            <label className="block font-bold mb-1">Output Filename</label>
            <input
              type="text"
              value={outName}
              onChange={(e) => setOutName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-medium"
            />
          </div>

          <div>
            <label className="block font-bold mb-1">Quality &amp; Compression</label>
            <select
              value={compression}
              onChange={(e) => setCompression(e.target.value as typeof compression)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-semibold"
            >
              <option value="none">Lossless Vector PDF (Crisp text &amp; original quality)</option>
              <option value="balanced">Balanced Compression (Smaller file size)</option>
              <option value="strong">Maximum Compression (Email / Web friendly)</option>
            </select>
          </div>

          <div className="space-y-2 pt-1">
            <label className="flex items-center gap-2 cursor-pointer font-medium">
              <input
                type="checkbox"
                checked={flattenForms}
                onChange={(e) => setFlattenForms(e.target.checked)}
                className="accent-brand-600"
              />
              Flatten interactive form fields (lock form values permanently)
            </label>
            <label className="flex items-center gap-2 cursor-pointer font-medium">
              <input
                type="checkbox"
                checked={grayscale}
                onChange={(e) => setGrayscale(e.target.checked)}
                className="accent-brand-600"
              />
              Export in Black &amp; White (Grayscale)
            </label>
          </div>

          {busy && (
            <div className="space-y-1.5 pt-2">
              <div className="flex justify-between text-[11px] font-semibold text-slate-500">
                <span>{stage || 'Processing...'}</span>
                <span>{progress}%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                <div
                  className="h-full bg-brand-600 transition-all duration-150"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          {doneBytes !== null && !busy && (
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 flex items-center gap-2 text-emerald-700 dark:text-emerald-300 font-semibold">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              Downloaded successfully! Final size: {formatBytes(doneBytes)}
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 flex justify-end gap-2">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold"
          >
            Close
          </button>
          <button
            disabled={busy}
            onClick={handleRunExport}
            className="px-5 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 disabled:opacity-45 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            Download PDF
          </button>
        </div>
      </div>
    </div>
  );
};
