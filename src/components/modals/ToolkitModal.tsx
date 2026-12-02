import React, { useRef, useState } from 'react';
import {
  X,
  Layers,
  Scissors,
  Stamp,
  Heading,
  Minimize2,
  FileImage,
  Info,
  Upload,
  Trash2,
  ArrowUp,
  ArrowDown,
  Download,
  Loader2,
  ExternalLink,
} from 'lucide-react';
import type {
  HeaderFooterConfig,
  PageDescriptor,
  PdfMetadata,
  SourcePdfRecord,
  ToolkitTab,
  WatermarkConfig,
} from '../../types/pdf';
import { downloadBlob, downloadUint8Array, fileToUint8Array, formatBytes } from '../../utils/helpers';
import {
  exportPagesAsImages,
  extractPagesToPdf,
  mergePdfs,
  splitPdfIntoChunksZip,
} from '../../utils/pdfToolkit';

interface ToolkitModalProps {
  initialTab: ToolkitTab;
  hasDocument: boolean;
  filename: string;
  pages: PageDescriptor[];
  sources: Record<string, SourcePdfRecord>;
  watermark: WatermarkConfig;
  headerFooter: HeaderFooterConfig;
  metadata: PdfMetadata;
  onChangeWatermark: (wm: WatermarkConfig) => void;
  onChangeHeaderFooter: (hf: HeaderFooterConfig) => void;
  onChangeMetadata: (meta: PdfMetadata) => void;
  onOpenMergedInEditor: (bytes: Uint8Array, name: string) => void;
  onExportCompressed: (quality: number, grayscale: boolean) => Promise<void>;
  onClose: () => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, detail?: string) => void;
}

export const ToolkitModal: React.FC<ToolkitModalProps> = ({
  initialTab,
  hasDocument,
  filename,
  pages,
  sources,
  watermark,
  headerFooter,
  metadata,
  onChangeWatermark,
  onChangeHeaderFooter,
  onChangeMetadata,
  onOpenMergedInEditor,
  onExportCompressed,
  onClose,
  onNotify,
}) => {
  const [tab, setTab] = useState<ToolkitTab>(initialTab);
  const [busy, setBusy] = useState(false);

  // Merge state
  const [mergeList, setMergeList] = useState<Array<{ id: string; name: string; bytes: Uint8Array }>>([]);
  const mergeInputRef = useRef<HTMLInputElement>(null);

  // Split state
  const [splitRange, setSplitRange] = useState('1-2');
  const [splitChunkSize, setSplitChunkSize] = useState(1);

  // PDF to Images state
  const [imgFormat, setImgFormat] = useState<'image/png' | 'image/jpeg'>('image/png');
  const [imgDpi, setImgDpi] = useState<number>(2);
  const [imgRange, setImgRange] = useState('all');
  const [imgProgress, setImgProgress] = useState(0);

  // Compress state
  const [compressQuality, setCompressQuality] = useState(0.68);
  const [compressGray, setCompressGray] = useState(false);

  const tabs: Array<{ id: ToolkitTab; label: string; icon: React.ReactNode; needsDoc?: boolean }> = [
    { id: 'merge', label: 'Merge PDFs', icon: <Layers className="w-4 h-4" /> },
    { id: 'split', label: 'Split / Extract', icon: <Scissors className="w-4 h-4" />, needsDoc: true },
    { id: 'watermark', label: 'Watermark', icon: <Stamp className="w-4 h-4" />, needsDoc: true },
    { id: 'header-footer', label: 'Header & Footer', icon: <Heading className="w-4 h-4" />, needsDoc: true },
    { id: 'compress', label: 'Compress', icon: <Minimize2 className="w-4 h-4" />, needsDoc: true },
    { id: 'pdf-to-images', label: 'PDF to Images', icon: <FileImage className="w-4 h-4" />, needsDoc: true },
    { id: 'metadata', label: 'Properties', icon: <Info className="w-4 h-4" />, needsDoc: true },
  ];

  const handleAddMergeFiles = async (files: FileList | null) => {
    if (!files) return;
    const added: Array<{ id: string; name: string; bytes: Uint8Array }> = [];
    for (const f of Array.from(files)) {
      if (!f.name.toLowerCase().endsWith('.pdf') && f.type !== 'application/pdf') continue;
      added.push({ id: `${Date.now()}_${Math.random()}`, name: f.name, bytes: await fileToUint8Array(f) });
    }
    setMergeList((prev) => [...prev, ...added]);
  };

  const handleRunMerge = async (openInEditor: boolean) => {
    if (mergeList.length < 2) {
      onNotify('info', 'Add at least 2 PDFs to merge');
      return;
    }
    setBusy(true);
    try {
      const mergedBytes = await mergePdfs(mergeList);
      if (openInEditor) {
        onOpenMergedInEditor(mergedBytes, 'merged-document.pdf');
        onClose();
      } else {
        downloadUint8Array(mergedBytes, 'merged-document.pdf');
        onNotify('success', 'Merged PDF downloaded!', formatBytes(mergedBytes.byteLength));
      }
    } catch (e) {
      onNotify('error', 'Merge failed', e instanceof Error ? e.message : 'Invalid PDF');
    } finally {
      setBusy(false);
    }
  };

  const handleExtractRange = async () => {
    setBusy(true);
    try {
      const { bytes, count } = await extractPagesToPdf(sources, pages, splitRange);
      const base = filename.replace(/\.pdf$/i, '');
      downloadUint8Array(bytes, `${base}_pages_${splitRange.replace(/\s+/g, '')}.pdf`);
      onNotify('success', `Extracted ${count} page(s)!`);
    } catch (e) {
      onNotify('error', 'Extraction failed', e instanceof Error ? e.message : '');
    } finally {
      setBusy(false);
    }
  };

  const handleSplitChunks = async () => {
    setBusy(true);
    try {
      const zipBlob = await splitPdfIntoChunksZip(sources, pages, splitChunkSize, filename);
      const base = filename.replace(/\.pdf$/i, '');
      downloadBlob(zipBlob, `${base}_split.zip`);
      onNotify('success', 'Split PDF archive downloaded!');
    } catch (e) {
      onNotify('error', 'Split failed', e instanceof Error ? e.message : '');
    } finally {
      setBusy(false);
    }
  };

  const handleExportImages = async () => {
    setBusy(true);
    setImgProgress(5);
    try {
      const res = await exportPagesAsImages(sources, pages, {
        format: imgFormat,
        dpiScale: imgDpi,
        quality: 0.92,
        rangeStr: imgRange,
        baseFilename: filename,
        onProgress: setImgProgress,
      });
      downloadBlob(res.blob, res.filename);
      onNotify('success', `Exported ${res.count} page image(s)!`, res.filename);
    } catch (e) {
      onNotify('error', 'Image export failed', e instanceof Error ? e.message : '');
    } finally {
      setBusy(false);
      setImgProgress(0);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-4xl max-h-[90vh] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl flex flex-col overflow-hidden animate-modal">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-base font-extrabold">PDFCraft Document Toolkit</h2>
            <p className="text-xs text-slate-500">All-in-one Sejda-grade document operations — 100% client-side</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex flex-1 min-h-0 flex-col sm:flex-row">
          {/* Left Navigation */}
          <nav className="sm:w-52 shrink-0 border-b sm:border-b-0 sm:border-r border-slate-200 dark:border-slate-800 p-2 flex sm:flex-col gap-1 overflow-x-auto bg-slate-50/70 dark:bg-slate-950/40">
            {tabs.map((t) => {
              const disabled = t.needsDoc && !hasDocument;
              return (
                <button
                  key={t.id}
                  disabled={disabled}
                  onClick={() => setTab(t.id)}
                  className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition ${
                    tab === t.id
                      ? 'bg-brand-600 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 disabled:opacity-35'
                  }`}
                >
                  {t.icon}
                  {t.label}
                </button>
              );
            })}
          </nav>

          {/* Right Panel */}
          <div className="flex-1 overflow-y-auto p-5">
            {/* MERGE */}
            {tab === 'merge' && (
              <div className="space-y-4">
                <div>
                  <h3 className="text-sm font-bold">Merge Multiple PDFs</h3>
                  <p className="text-xs text-slate-500">Upload 2 or more PDF files, arrange their order, and combine them into one PDF.</p>
                </div>

                <div
                  onClick={() => mergeInputRef.current?.click()}
                  className="border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-brand-500 rounded-xl p-6 text-center cursor-pointer transition"
                >
                  <input
                    ref={mergeInputRef}
                    type="file"
                    accept="application/pdf,.pdf"
                    multiple
                    className="hidden"
                    onChange={(e) => handleAddMergeFiles(e.target.files)}
                  />
                  <Upload className="w-6 h-6 mx-auto text-brand-600 mb-1.5" />
                  <div className="text-xs font-bold">Click to select PDF files to merge</div>
                </div>

                {mergeList.length > 0 && (
                  <div className="space-y-1.5">
                    {mergeList.map((item, idx) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-xs"
                      >
                        <div className="truncate font-semibold">
                          {idx + 1}. {item.name}{' '}
                          <span className="font-normal text-slate-400">({formatBytes(item.bytes.byteLength)})</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            disabled={idx === 0}
                            onClick={() => {
                              const next = [...mergeList];
                              [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                              setMergeList(next);
                            }}
                            className="p-1 hover:bg-slate-200 rounded disabled:opacity-30"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            disabled={idx === mergeList.length - 1}
                            onClick={() => {
                              const next = [...mergeList];
                              [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
                              setMergeList(next);
                            }}
                            className="p-1 hover:bg-slate-200 rounded disabled:opacity-30"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => setMergeList((p) => p.filter((x) => x.id !== item.id))}
                            className="p-1 text-red-500 hover:bg-red-100 rounded"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap gap-2 pt-2">
                  <button
                    disabled={busy || mergeList.length < 2}
                    onClick={() => handleRunMerge(true)}
                    className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:opacity-40 text-white text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ExternalLink className="w-3.5 h-3.5" />}
                    Merge &amp; Open in Editor
                  </button>
                  <button
                    disabled={busy || mergeList.length < 2}
                    onClick={() => handleRunMerge(false)}
                    className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Merge &amp; Download PDF
                  </button>
                </div>
              </div>
            )}

            {/* SPLIT / EXTRACT */}
            {tab === 'split' && (
              <div className="space-y-5">
                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 space-y-3">
                  <h3 className="text-sm font-bold">Extract Specific Page Range</h3>
                  <p className="text-xs text-slate-500">
                    Current document has <strong>{pages.length}</strong> page(s). Enter ranges like <code>1-3, 5</code>.
                  </p>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={splitRange}
                      onChange={(e) => setSplitRange(e.target.value)}
                      placeholder="e.g. 1-2, 4"
                      className="flex-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                    />
                    <button
                      disabled={busy}
                      onClick={handleExtractRange}
                      className="px-4 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      Extract PDF
                    </button>
                  </div>
                </div>

                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 space-y-3">
                  <h3 className="text-sm font-bold">Split Document Every N Pages (ZIP)</h3>
                  <div className="flex items-center gap-3">
                    <label className="text-xs font-semibold flex items-center gap-2">
                      Pages per file:
                      <input
                        type="number"
                        min={1}
                        max={Math.max(1, pages.length)}
                        value={splitChunkSize}
                        onChange={(e) => setSplitChunkSize(Math.max(1, Number(e.target.value) || 1))}
                        className="w-20 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-center font-bold"
                      />
                    </label>
                    <button
                      disabled={busy}
                      onClick={handleSplitChunks}
                      className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download Split ZIP
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* WATERMARK */}
            {tab === 'watermark' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold">Document Watermark</h3>
                    <p className="text-xs text-slate-500">Live preview appears immediately on all selected pages</p>
                  </div>
                  <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-bold">
                    <input
                      type="checkbox"
                      checked={watermark.enabled}
                      onChange={(e) => onChangeWatermark({ ...watermark, enabled: e.target.checked })}
                      className="w-4 h-4 accent-brand-600"
                    />
                    Enable Watermark
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="sm:col-span-2">
                    <label className="block font-bold mb-1">Watermark Text</label>
                    <input
                      type="text"
                      value={watermark.text}
                      onChange={(e) => onChangeWatermark({ ...watermark, text: e.target.value, enabled: true })}
                      placeholder="CONFIDENTIAL / DRAFT / SAMPLE"
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Layout</label>
                    <select
                      value={watermark.position}
                      onChange={(e) =>
                        onChangeWatermark({
                          ...watermark,
                          position: e.target.value as WatermarkConfig['position'],
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                    >
                      <option value="center">Center Diagonal</option>
                      <option value="tiled">Tiled Mosaic</option>
                      <option value="top">Top Banner</option>
                      <option value="bottom">Bottom Banner</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Pages (e.g. all, 1-3)</label>
                    <input
                      type="text"
                      value={watermark.pageRange}
                      onChange={(e) => onChangeWatermark({ ...watermark, pageRange: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Font Size ({watermark.fontSize}pt)</label>
                    <input
                      type="range"
                      min={16}
                      max={96}
                      value={watermark.fontSize}
                      onChange={(e) => onChangeWatermark({ ...watermark, fontSize: Number(e.target.value) })}
                      className="w-full accent-brand-600"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Opacity ({Math.round(watermark.opacity * 100)}%)</label>
                    <input
                      type="range"
                      min={0.05}
                      max={0.85}
                      step={0.05}
                      value={watermark.opacity}
                      onChange={(e) => onChangeWatermark({ ...watermark, opacity: parseFloat(e.target.value) })}
                      className="w-full accent-brand-600"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Rotation ({watermark.rotation}°)</label>
                    <input
                      type="range"
                      min={-90}
                      max={90}
                      step={5}
                      value={watermark.rotation}
                      onChange={(e) => onChangeWatermark({ ...watermark, rotation: Number(e.target.value) })}
                      className="w-full accent-brand-600"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Color</label>
                    <input
                      type="color"
                      value={watermark.color}
                      onChange={(e) => onChangeWatermark({ ...watermark, color: e.target.value })}
                      className="w-12 h-8 cursor-pointer rounded"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* HEADER & FOOTER */}
            {tab === 'header-footer' && (
              <div className="space-y-4 text-xs">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold">Headers, Footers &amp; Page Numbering</h3>
                    <p className="text-slate-500">
                      Use dynamic tokens: <code>{'{page}'}</code>, <code>{'{total}'}</code>, <code>{'{date}'}</code>, <code>{'{filename}'}</code>
                    </p>
                  </div>
                  <label className="inline-flex items-center gap-2 font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={headerFooter.enabled}
                      onChange={(e) => onChangeHeaderFooter({ ...headerFooter, enabled: e.target.checked })}
                      className="w-4 h-4 accent-brand-600"
                    />
                    Enable
                  </label>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block font-semibold mb-1">Header Left</label>
                    <input
                      type="text"
                      value={headerFooter.headerLeft}
                      onChange={(e) => onChangeHeaderFooter({ ...headerFooter, headerLeft: e.target.value, enabled: true })}
                      placeholder="{filename}"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Header Center</label>
                    <input
                      type="text"
                      value={headerFooter.headerCenter}
                      onChange={(e) => onChangeHeaderFooter({ ...headerFooter, headerCenter: e.target.value, enabled: true })}
                      placeholder="Confidential"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Header Right</label>
                    <input
                      type="text"
                      value={headerFooter.headerRight}
                      onChange={(e) => onChangeHeaderFooter({ ...headerFooter, headerRight: e.target.value, enabled: true })}
                      placeholder="{date}"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold mb-1">Footer Left</label>
                    <input
                      type="text"
                      value={headerFooter.footerLeft}
                      onChange={(e) => onChangeHeaderFooter({ ...headerFooter, footerLeft: e.target.value, enabled: true })}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Footer Center</label>
                    <input
                      type="text"
                      value={headerFooter.footerCenter}
                      onChange={(e) => onChangeHeaderFooter({ ...headerFooter, footerCenter: e.target.value, enabled: true })}
                      placeholder="Page {page} of {total}"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Footer Right</label>
                    <input
                      type="text"
                      value={headerFooter.footerRight}
                      onChange={(e) => onChangeHeaderFooter({ ...headerFooter, footerRight: e.target.value, enabled: true })}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-4 pt-1">
                  <label className="flex items-center gap-2 font-semibold">
                    Font Size:
                    <input
                      type="number"
                      min={7}
                      max={20}
                      value={headerFooter.fontSize}
                      onChange={(e) => onChangeHeaderFooter({ ...headerFooter, fontSize: Number(e.target.value) || 10 })}
                      className="w-16 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-center"
                    />
                  </label>
                  <label className="flex items-center gap-2 font-semibold">
                    Color:
                    <input
                      type="color"
                      value={headerFooter.color}
                      onChange={(e) => onChangeHeaderFooter({ ...headerFooter, color: e.target.value })}
                      className="w-6 h-6 cursor-pointer"
                    />
                  </label>
                  <label className="flex items-center gap-2 font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={headerFooter.skipFirstPage}
                      onChange={(e) => onChangeHeaderFooter({ ...headerFooter, skipFirstPage: e.target.checked })}
                      className="accent-brand-600"
                    />
                    Skip Page 1 (Cover page)
                  </label>
                </div>
              </div>
            )}

            {/* COMPRESS */}
            {tab === 'compress' && (
              <div className="space-y-4 text-xs">
                <div>
                  <h3 className="text-sm font-bold">Compress &amp; Optimize PDF</h3>
                  <p className="text-slate-500">Re-encodes heavy pages with smart JPEG optimization to dramatically shrink file size.</p>
                </div>
                <div>
                  <label className="block font-bold mb-1.5">
                    Image Quality ({Math.round(compressQuality * 100)}%) —{' '}
                    {compressQuality <= 0.55 ? 'Maximum Compression' : compressQuality <= 0.75 ? 'Balanced (Recommended)' : 'High Quality'}
                  </label>
                  <input
                    type="range"
                    min={0.42}
                    max={0.9}
                    step={0.04}
                    value={compressQuality}
                    onChange={(e) => setCompressQuality(parseFloat(e.target.value))}
                    className="w-full accent-brand-600"
                  />
                </div>
                <label className="flex items-center gap-2 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={compressGray}
                    onChange={(e) => setCompressGray(e.target.checked)}
                    className="accent-brand-600"
                  />
                  Convert to Grayscale (Saves even more space for print/scans)
                </label>
                <button
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await onExportCompressed(compressQuality, compressGray);
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold inline-flex items-center gap-2"
                >
                  {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Minimize2 className="w-4 h-4" />}
                  Compress &amp; Download PDF
                </button>
              </div>
            )}

            {/* PDF TO IMAGES */}
            {tab === 'pdf-to-images' && (
              <div className="space-y-4 text-xs">
                <div>
                  <h3 className="text-sm font-bold">Convert PDF Pages to High-DPI Images</h3>
                  <p className="text-slate-500">Single pages download directly; multiple pages bundle cleanly into a ZIP archive.</p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-bold mb-1">Format</label>
                    <select
                      value={imgFormat}
                      onChange={(e) => setImgFormat(e.target.value as 'image/png' | 'image/jpeg')}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                    >
                      <option value="image/png">PNG (Lossless)</option>
                      <option value="image/jpeg">JPG (Compact)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Resolution</label>
                    <select
                      value={imgDpi}
                      onChange={(e) => setImgDpi(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                    >
                      <option value={1.5}>Standard (110 DPI)</option>
                      <option value={2}>Crisp HD (150 DPI)</option>
                      <option value={3}>Print Ultra (220+ DPI)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Pages</label>
                    <input
                      type="text"
                      value={imgRange}
                      onChange={(e) => setImgRange(e.target.value)}
                      placeholder="all or 1-3"
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                    />
                  </div>
                </div>
                {imgProgress > 0 && (
                  <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
                    <div className="h-full bg-brand-600 transition-all" style={{ width: `${imgProgress}%` }} />
                  </div>
                )}
                <button
                  disabled={busy}
                  onClick={handleExportImages}
                  className="px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold inline-flex items-center gap-2"
                >
                  {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileImage className="w-4 h-4" />}
                  Export Images
                </button>
              </div>
            )}

            {/* METADATA */}
            {tab === 'metadata' && (
              <div className="space-y-3 text-xs">
                <h3 className="text-sm font-bold">PDF Metadata &amp; Document Properties</h3>
                {[
                  { key: 'title', label: 'Document Title' },
                  { key: 'author', label: 'Author' },
                  { key: 'subject', label: 'Subject' },
                  { key: 'keywords', label: 'Keywords (comma-separated)' },
                  { key: 'creator', label: 'Creator Application' },
                ].map((field) => (
                  <div key={field.key}>
                    <label className="block font-bold mb-1">{field.label}</label>
                    <input
                      type="text"
                      value={metadata[field.key as keyof PdfMetadata]}
                      onChange={(e) =>
                        onChangeMetadata({ ...metadata, [field.key]: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
