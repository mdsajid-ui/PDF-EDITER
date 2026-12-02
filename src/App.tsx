import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ZoomIn,
  ZoomOut,
  Maximize2,
  CheckCircle2,
  AlertCircle,
  Info,
  X,
} from 'lucide-react';
import type {
  CropBox,
  DetectedTextRun,
  DocumentSnapshot,
  EditorElement,
  EditorTool,
  HeaderFooterConfig,
  ImageElement,
  PageDescriptor,
  PdfMetadata,
  SignatureElement,
  SourcePdfRecord,
  TextElement,
  ToastMessage,
  ToolDefaults,
  ToolkitTab,
  WatermarkConfig,
} from './types/pdf';
import {
  downloadUint8Array,
  fileToDataUrl,
  fileToUint8Array,
  formatBytes,
  normalizeImageToPng,
  parsePageRange,
  uid,
} from './utils/helpers';
import {
  clearSourcePdfCache,
  extractDetectedTextRuns,
  loadSourcePdf,
} from './utils/pdfEngine';
import { createBlankPdf, createTemplatePdf } from './utils/pdfCreator';
import { exportEditedPdf } from './utils/pdfExporter';

import { HomeScreen } from './components/HomeScreen';
import { TopToolbar } from './components/TopToolbar';
import { PropertyBar } from './components/PropertyBar';
import { PageSidebar } from './components/PageSidebar';
import { PdfCanvasPage } from './components/PdfCanvasPage';
import { FindReplacePanel } from './components/FindReplacePanel';
import { CommentsSidebar } from './components/CommentsSidebar';
import { CreatePdfModal } from './components/modals/CreatePdfModal';
import { SignatureModal } from './components/modals/SignatureModal';
import { PageOrganizerModal } from './components/modals/PageOrganizerModal';
import { ToolkitModal } from './components/modals/ToolkitModal';
import { ExportModal } from './components/modals/ExportModal';

const DEFAULT_WATERMARK: WatermarkConfig = {
  enabled: false,
  text: 'CONFIDENTIAL',
  fontSize: 48,
  color: '#64748b',
  opacity: 0.22,
  rotation: 45,
  position: 'center',
  pageRange: 'all',
};

const DEFAULT_HEADER_FOOTER: HeaderFooterConfig = {
  enabled: false,
  headerLeft: '',
  headerCenter: '',
  headerRight: '',
  footerLeft: '',
  footerCenter: 'Page {page} of {total}',
  footerRight: '',
  fontSize: 10,
  color: '#475569',
  marginPt: 26,
  skipFirstPage: false,
};

const DEFAULT_METADATA: PdfMetadata = {
  title: '',
  author: '',
  subject: '',
  keywords: '',
  creator: 'PDFCraft Studio',
};

const DEFAULT_TOOL_DEFAULTS: ToolDefaults = {
  fontFamily: 'Helvetica',
  fontSize: 14,
  bold: false,
  italic: false,
  underline: false,
  strikethrough: false,
  textColor: '#0f172a',
  textBgColor: 'transparent',
  textAlign: 'left',
  shapeKind: 'rectangle',
  strokeColor: '#1fa164',
  strokeWidth: 2,
  fillColor: 'transparent',
  dashed: false,
  highlightColor: '#fde047',
  markupKind: 'highlight',
  drawColor: '#0f172a',
  drawWidth: 2.5,
  whiteoutColor: '#ffffff',
  redactLabel: 'REDACTED',
  formFieldKind: 'text',
  opacity: 1,
};

export default function App() {
  const [darkMode, setDarkMode] = useState(false);

  // Core document state
  const [sources, setSources] = useState<Record<string, SourcePdfRecord>>({});
  const [filename, setFilename] = useState('document.pdf');
  const [pages, setPages] = useState<PageDescriptor[]>([]);
  const [elements, setElements] = useState<EditorElement[]>([]);
  const [watermark, setWatermark] = useState<WatermarkConfig>(DEFAULT_WATERMARK);
  const [headerFooter, setHeaderFooter] = useState<HeaderFooterConfig>(DEFAULT_HEADER_FOOTER);
  const [metadata, setMetadata] = useState<PdfMetadata>(DEFAULT_METADATA);

  // Detected existing PDF text per pageId
  const [detectedRunsByPage, setDetectedRunsByPage] = useState<Record<string, DetectedTextRun[]>>({});

  // Undo/Redo history stack
  const [history, setHistory] = useState<DocumentSnapshot[]>([]);
  const [historyIndex, setHistoryIndex] = useState<number>(-1);

  // Editor UI state
  const [activeTool, setActiveTool] = useState<EditorTool>('text');
  const [defaults, setDefaults] = useState<ToolDefaults>(DEFAULT_TOOL_DEFAULTS);
  const [selectedElementId, setSelectedElementId] = useState<string | null>(null);
  const [activePageId, setActivePageId] = useState<string>('');
  const [scale, setScale] = useState<number>(1.15);
  const [showTextHints, setShowTextHints] = useState<boolean>(true);
  const [showRightPanel, setShowRightPanel] = useState<boolean>(true);

  // Find & Replace
  const [showFindReplace, setShowFindReplace] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [replaceText, setReplaceText] = useState('');
  const [activeMatchIdx, setActiveMatchIdx] = useState(0);

  // Modals
  const [createModalTab, setCreateModalTab] = useState<'blank' | 'templates' | 'images' | 'markdown' | null>(null);
  const [showSignatureModal, setShowSignatureModal] = useState(false);
  const [showPageOrganizer, setShowPageOrganizer] = useState(false);
  const [toolkitTab, setToolkitTab] = useState<ToolkitTab | null>(null);
  const [showExportModal, setShowExportModal] = useState(false);

  // Toasts
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Hidden file inputs
  const openPdfInputRef = useRef<HTMLInputElement>(null);
  const insertPdfInputRef = useRef<HTMLInputElement>(null);
  const insertPdfAfterPageIdRef = useRef<string>('');
  const imageInputRef = useRef<HTMLInputElement>(null);
  const workspaceScrollRef = useRef<HTMLDivElement>(null);

  const hasDocument = pages.length > 0;

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  const notify = useCallback(
    (type: ToastMessage['type'], title: string, detail?: string) => {
      const id = uid('toast');
      setToasts((prev) => [...prev.slice(-3), { id, type, title, detail }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    []
  );

  // Snapshot management for Undo/Redo
  const pushSnapshot = useCallback(
    (next: DocumentSnapshot) => {
      setHistory((prev) => {
        const sliced = prev.slice(0, historyIndex + 1);
        const updated = [...sliced, next].slice(-60);
        setHistoryIndex(updated.length - 1);
        return updated;
      });
    },
    [historyIndex]
  );

  const commitState = useCallback(
    (patch: Partial<DocumentSnapshot>) => {
      const nextPages = patch.pages ?? pages;
      const nextElements = patch.elements ?? elements;
      const nextWm = patch.watermark ?? watermark;
      const nextHf = patch.headerFooter ?? headerFooter;
      const nextMeta = patch.metadata ?? metadata;

      if (patch.pages) setPages(patch.pages);
      if (patch.elements) setElements(patch.elements);
      if (patch.watermark) setWatermark(patch.watermark);
      if (patch.headerFooter) setHeaderFooter(patch.headerFooter);
      if (patch.metadata) setMetadata(patch.metadata);

      pushSnapshot({
        pages: nextPages,
        elements: nextElements,
        watermark: nextWm,
        headerFooter: nextHf,
        metadata: nextMeta,
      });
    },
    [pages, elements, watermark, headerFooter, metadata, pushSnapshot]
  );

  const handleUndo = useCallback(() => {
    if (historyIndex <= 0) return;
    const prevIdx = historyIndex - 1;
    const snap = history[prevIdx];
    if (!snap) return;
    setPages(snap.pages);
    setElements(snap.elements);
    setWatermark(snap.watermark);
    setHeaderFooter(snap.headerFooter);
    setMetadata(snap.metadata);
    setHistoryIndex(prevIdx);
    setSelectedElementId(null);
  }, [history, historyIndex]);

  const handleRedo = useCallback(() => {
    if (historyIndex >= history.length - 1) return;
    const nextIdx = historyIndex + 1;
    const snap = history[nextIdx];
    if (!snap) return;
    setPages(snap.pages);
    setElements(snap.elements);
    setWatermark(snap.watermark);
    setHeaderFooter(snap.headerFooter);
    setMetadata(snap.metadata);
    setHistoryIndex(nextIdx);
    setSelectedElementId(null);
  }, [history, historyIndex]);

  // Extract existing PDF text runs lazily whenever pages or rotations change
  useEffect(() => {
    let cancelled = false;
    const runExtraction = async () => {
      for (const pg of pages) {
        const src = sources[pg.sourcePdfId];
        if (!src) continue;
        try {
          const runs = await extractDetectedTextRuns(pg, src.bytes);
          if (!cancelled) {
            setDetectedRunsByPage((prev) => ({ ...prev, [pg.id]: runs }));
          }
        } catch {
          // ignore extraction failure on scanned pages
        }
      }
    };
    if (pages.length > 0) {
      runExtraction();
    }
    return () => {
      cancelled = true;
    };
  }, [pages, sources]);

  // Load any PDF byte array as the active document
  const openPdfBytes = useCallback(
    async (bytes: Uint8Array, name: string) => {
      try {
        clearSourcePdfCache();
        const { record, pages: loadedPages } = await loadSourcePdf(bytes, name);
        const initialMeta: PdfMetadata = {
          ...DEFAULT_METADATA,
          title: name.replace(/\.pdf$/i, ''),
        };

        setSources({ [record.id]: record });
        setFilename(name);
        setPages(loadedPages);
        setElements([]);
        setDetectedRunsByPage({});
        setWatermark(DEFAULT_WATERMARK);
        setHeaderFooter(DEFAULT_HEADER_FOOTER);
        setMetadata(initialMeta);
        setSelectedElementId(null);
        setActivePageId(loadedPages[0]?.id || '');
        setActiveTool('text');

        const snap: DocumentSnapshot = {
          pages: loadedPages,
          elements: [],
          watermark: DEFAULT_WATERMARK,
          headerFooter: DEFAULT_HEADER_FOOTER,
          metadata: initialMeta,
        };
        setHistory([snap]);
        setHistoryIndex(0);

        // Fit scale nicely to viewport width
        const firstW = loadedPages[0]?.widthPt || 595;
        const ideal = Math.min(1.25, Math.max(0.75, (window.innerWidth - 540) / firstW));
        setScale(Math.round(ideal * 20) / 20);

        notify('success', `Opened "${name}"`, `${loadedPages.length} page(s) ready to edit`);
      } catch (err) {
        console.error(err);
        notify(
          'error',
          'Could not open PDF',
          err instanceof Error ? err.message : 'File may be corrupted or encrypted'
        );
      }
    },
    [notify]
  );

  const handleUploadFile = async (file: File) => {
    const bytes = await fileToUint8Array(file);
    await openPdfBytes(bytes, file.name);
  };

  const handleLoadDemoPdf = async () => {
    const { bytes, filename: demoName } = await createTemplatePdf('demo');
    await openPdfBytes(bytes, demoName);
  };

  // Element CRUD
  const handleAddElement = useCallback(
    (el: EditorElement) => {
      const next = [...elements, el];
      commitState({ elements: next });
    },
    [elements, commitState]
  );

  const handleUpdateElement = useCallback(
    (id: string, patch: Partial<EditorElement>, commitHistory = true) => {
      setElements((prev) => {
        const next = prev.map((el) => (el.id === id ? ({ ...el, ...patch } as EditorElement) : el));
        if (commitHistory) {
          pushSnapshot({
            pages,
            elements: next,
            watermark,
            headerFooter,
            metadata,
          });
        }
        return next;
      });
    },
    [pages, watermark, headerFooter, metadata, pushSnapshot]
  );

  const handleDeleteElement = useCallback(
    (id: string) => {
      const next = elements.filter((e) => e.id !== id);
      commitState({ elements: next });
      if (selectedElementId === id) setSelectedElementId(null);
    },
    [elements, selectedElementId, commitState]
  );

  const handleDuplicateElement = useCallback(
    (id: string) => {
      const target = elements.find((e) => e.id === id);
      if (!target) return;
      const copy: EditorElement = {
        ...target,
        id: uid(target.type.slice(0, 3)),
        x: target.x + 16,
        y: target.y + 16,
        ...(target.type === 'text' ? { isReplacement: false, sourceRunId: undefined, coverBox: undefined } : {}),
      } as EditorElement;
      const next = [...elements, copy];
      commitState({ elements: next });
      setSelectedElementId(copy.id);
    },
    [elements, commitState]
  );

  const handleBringToFront = useCallback(
    (id: string) => {
      const target = elements.find((e) => e.id === id);
      if (!target) return;
      const next = [...elements.filter((e) => e.id !== id), target];
      commitState({ elements: next });
    },
    [elements, commitState]
  );

  const handleSendToBack = useCallback(
    (id: string) => {
      const target = elements.find((e) => e.id === id);
      if (!target) return;
      const next = [target, ...elements.filter((e) => e.id !== id)];
      commitState({ elements: next });
    },
    [elements, commitState]
  );

  // Place image or signature onto the currently active page
  const handleInsertImageFile = async (file: File | undefined) => {
    if (!file || pages.length === 0) return;
    try {
      const raw = await fileToDataUrl(file);
      const norm = await normalizeImageToPng(raw);
      const targetPage = pages.find((p) => p.id === activePageId) || pages[0];
      const maxW = targetPage.widthPt * 0.42;
      const ratio = norm.width / Math.max(1, norm.height);
      const w = Math.min(maxW, norm.width * 0.6);
      const h = w / ratio;

      const imgEl: ImageElement = {
        id: uid('img'),
        pageId: targetPage.id,
        type: 'image',
        x: (targetPage.widthPt - w) / 2,
        y: Math.min(120, targetPage.heightPt * 0.2),
        width: w,
        height: h,
        dataUrl: norm.dataUrl,
        mimeType: norm.mimeType,
        aspectRatio: ratio,
        opacity: 1,
      };
      handleAddElement(imgEl);
      setSelectedElementId(imgEl.id);
      setActiveTool('select');
      notify('success', 'Image inserted', 'Drag corners to resize or move freely');
    } catch {
      notify('error', 'Failed to insert image');
    }
  };

  const handlePlaceSignature = (dataUrl: string) => {
    if (pages.length === 0) return;
    const targetPage = pages.find((p) => p.id === activePageId) || pages[0];
    const img = new Image();
    img.onload = () => {
      const ratio = (img.naturalWidth || 300) / Math.max(1, img.naturalHeight || 100);
      const w = 165;
      const h = Math.max(36, w / ratio);
      const sigEl: SignatureElement = {
        id: uid('sig'),
        pageId: targetPage.id,
        type: 'signature',
        x: (targetPage.widthPt - w) / 2,
        y: targetPage.heightPt * 0.65,
        width: w,
        height: h,
        dataUrl,
        opacity: 1,
      };
      handleAddElement(sigEl);
      setSelectedElementId(sigEl.id);
      setActiveTool('select');
      notify('success', 'Signature placed', 'Drag into position on the signature line');
    };
    img.src = dataUrl;
  };

  // Page management operations
  const handleRotatePage = (pageId: string, delta: 90 | -90) => {
    const next = pages.map((pg) => {
      if (pg.id !== pageId) return pg;
      const nextRot = (((pg.rotation + delta) % 360) + 360) % 360 as 0 | 90 | 180 | 270;
      const swap = nextRot === 90 || nextRot === 270;
      return {
        ...pg,
        rotation: nextRot,
        widthPt: swap ? pg.baseHeightPt : pg.baseWidthPt,
        heightPt: swap ? pg.baseWidthPt : pg.baseHeightPt,
        cropBox: undefined,
      };
    });
    commitState({ pages: next });
  };

  const handleDuplicatePage = (pageId: string) => {
    const idx = pages.findIndex((p) => p.id === pageId);
    if (idx === -1) return;
    const orig = pages[idx];
    const newPageId = uid('pg');
    const clone: PageDescriptor = { ...orig, id: newPageId };
    const nextPages = [...pages.slice(0, idx + 1), clone, ...pages.slice(idx + 1)];

    // Clone overlays on that page too
    const clonedEls = elements
      .filter((e) => e.pageId === pageId)
      .map((e) => ({ ...e, id: uid(e.type.slice(0, 3)), pageId: newPageId }));

    commitState({ pages: nextPages, elements: [...elements, ...clonedEls] });
    notify('info', `Duplicated page ${idx + 1}`);
  };

  const handleDeletePages = (pageIds: string[]) => {
    const toRemove = new Set(pageIds);
    const remaining = pages.filter((p) => !toRemove.has(p.id));
    if (remaining.length === 0) return;
    const remainingEls = elements.filter((e) => !toRemove.has(e.pageId));
    commitState({ pages: remaining, elements: remainingEls });
    if (toRemove.has(activePageId)) setActivePageId(remaining[0].id);
    notify('info', `Removed ${pageIds.length} page(s)`);
  };

  const handleInsertBlankAfter = async (afterPageId: string) => {
    const refPage = pages.find((p) => p.id === afterPageId) || pages[pages.length - 1];
    const orientation = refPage && refPage.widthPt > refPage.heightPt ? 'landscape' : 'portrait';
    const blankBytes = await createBlankPdf({ size: 'A4', orientation, pageCount: 1 });
    const { record, pages: newPages } = await loadSourcePdf(blankBytes, 'blank-page.pdf');
    setSources((prev) => ({ ...prev, [record.id]: record }));
    const idx = pages.findIndex((p) => p.id === afterPageId);
    const insertAt = idx === -1 ? pages.length : idx + 1;
    const next = [...pages.slice(0, insertAt), ...newPages, ...pages.slice(insertAt)];
    commitState({ pages: next });
    setActivePageId(newPages[0].id);
    notify('success', 'Blank page inserted');
  };

  const handleInsertExternalPdf = async (file: File | undefined) => {
    if (!file) return;
    try {
      const bytes = await fileToUint8Array(file);
      const { record, pages: newPages } = await loadSourcePdf(bytes, file.name);
      setSources((prev) => ({ ...prev, [record.id]: record }));
      const idx = pages.findIndex((p) => p.id === insertPdfAfterPageIdRef.current);
      const insertAt = idx === -1 ? pages.length : idx + 1;
      const next = [...pages.slice(0, insertAt), ...newPages, ...pages.slice(insertAt)];
      commitState({ pages: next });
      notify('success', `Inserted ${newPages.length} page(s) from "${file.name}"`);
    } catch {
      notify('error', 'Failed to insert PDF');
    }
  };

  const handleReorderPages = (fromIdx: number, toIdx: number) => {
    const next = [...pages];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    commitState({ pages: next });
  };

  const handleReverseAllPages = () => {
    commitState({ pages: [...pages].reverse() });
    notify('info', 'Reversed page order');
  };

  const handleSetCropBox = (pageId: string, crop: CropBox | undefined) => {
    const next = pages.map((p) => (p.id === pageId ? { ...p, cropBox: crop } : p));
    commitState({ pages: next });
    if (crop) {
      setActiveTool('select');
      notify('success', 'Page crop area set', 'Crop will be applied on PDF export (click badge in sidebar to clear)');
    }
  };

  const scrollToPage = (pageId: string) => {
    setActivePageId(pageId);
    const el = document.getElementById(`page-container-${pageId}`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // Find & Replace across all detected text runs!
  const allMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const replacedIds = new Set(
      elements
        .filter((e): e is TextElement => e.type === 'text' && Boolean(e.sourceRunId))
        .map((e) => e.sourceRunId!)
    );
    const matches: Array<{ pageId: string; run: DetectedTextRun }> = [];
    for (const pg of pages) {
      const runs = detectedRunsByPage[pg.id] || [];
      for (const run of runs) {
        if (replacedIds.has(run.id)) continue;
        if (run.text.toLowerCase().includes(q)) {
          matches.push({ pageId: pg.id, run });
        }
      }
    }
    return matches;
  }, [searchQuery, pages, detectedRunsByPage, elements]);

  const activeMatch = allMatches[activeMatchIdx % Math.max(1, allMatches.length)] || null;

  const replaceRuns = (targets: Array<{ pageId: string; run: DetectedTextRun }>) => {
    if (!searchQuery.trim() || targets.length === 0) return;
    const regex = new RegExp(searchQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
    const added: TextElement[] = targets.map(({ pageId, run }) => ({
      id: uid('txt'),
      pageId,
      type: 'text',
      x: run.x,
      y: run.y,
      width: Math.max(run.width + 40, 120),
      height: Math.max(run.height + 4, run.fontSize * 1.45),
      text: run.text.replace(regex, replaceText),
      fontFamily: run.fontFamily,
      fontSize: run.fontSize,
      bold: run.bold,
      italic: run.italic,
      underline: false,
      strikethrough: false,
      color: '#0f172a',
      backgroundColor: '#ffffff',
      align: 'left',
      lineHeight: 1.2,
      opacity: 1,
      isReplacement: true,
      sourceRunId: run.id,
      coverBox: { x: run.x, y: run.y, width: run.width, height: run.height },
    }));
    commitState({ elements: [...elements, ...added] });
    notify('success', `Replaced ${added.length} occurrence(s)`);
  };

  // Global keyboard shortcuts
  useEffect(() => {
    if (!hasDocument) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        if (!isInput) {
          e.preventDefault();
          handleUndo();
        }
        return;
      }
      if (
        ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') ||
        ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'z')
      ) {
        if (!isInput) {
          e.preventDefault();
          handleRedo();
        }
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setShowFindReplace(true);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd' && selectedElementId && !isInput) {
        e.preventDefault();
        handleDuplicateElement(selectedElementId);
        return;
      }

      if (isInput) return;

      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedElementId) {
        e.preventDefault();
        handleDeleteElement(selectedElementId);
        return;
      }
      if (e.key === 'Escape') {
        setSelectedElementId(null);
        setActiveTool('select');
        return;
      }

      // Arrow key nudging for selected element
      if (
        selectedElementId &&
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)
      ) {
        e.preventDefault();
        const el = elements.find((x) => x.id === selectedElementId);
        if (!el) return;
        const step = e.shiftKey ? 10 : 1.5;
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        handleUpdateElement(el.id, { x: el.x + dx, y: el.y + dy }, true);
        return;
      }

      // Single-key tool shortcuts
      const k = e.key.toLowerCase();
      const map: Record<string, EditorTool> = {
        v: 'select',
        t: 'text',
        l: 'link',
        f: 'form',
        w: 'whiteout',
        r: 'redact',
        h: 'highlight',
        d: 'draw',
        n: 'comment',
        o: 'shape',
        c: 'crop',
      };
      if (map[k]) {
        setActiveTool(map[k]);
      } else if (k === 's') {
        setActiveTool('sign');
        setShowSignatureModal(true);
      } else if (k === 'i') {
        setActiveTool('image');
        imageInputRef.current?.click();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    hasDocument,
    selectedElementId,
    elements,
    handleUndo,
    handleRedo,
    handleDeleteElement,
    handleDuplicateElement,
    handleUpdateElement,
  ]);

  const selectedElement = useMemo(
    () => elements.find((e) => e.id === selectedElementId) || null,
    [elements, selectedElementId]
  );

  const elementCountByPage = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const el of elements) {
      counts[el.pageId] = (counts[el.pageId] || 0) + 1;
    }
    return counts;
  }, [elements]);

  const watermarkPageIndices = useMemo(
    () => new Set(parsePageRange(watermark.pageRange, pages.length)),
    [watermark.pageRange, pages.length]
  );

  const handleExportPdf = async (opts: {
    filename: string;
    flattenForms: boolean;
    grayscale: boolean;
    compressQuality?: number;
    onProgress: (pct: number, stage: string) => void;
  }): Promise<number> => {
    const bytes = await exportEditedPdf({
      sources,
      pages,
      elements,
      watermark,
      headerFooter,
      metadata,
      options: opts,
    });
    downloadUint8Array(bytes, opts.filename);
    notify('success', `Exported "${opts.filename}"`, formatBytes(bytes.byteLength));
    return bytes.byteLength;
  };

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Hidden Global Inputs */}
      <input
        ref={openPdfInputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleUploadFile(f);
          e.target.value = '';
        }}
      />
      <input
        ref={insertPdfInputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={(e) => {
          handleInsertExternalPdf(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          handleInsertImageFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />

      {!hasDocument ? (
        <div className="flex-1 overflow-y-auto">
          <HomeScreen
            darkMode={darkMode}
            onToggleDarkMode={() => setDarkMode((d) => !d)}
            onUploadPdf={handleUploadFile}
            onOpenCreateModal={(tab) => setCreateModalTab(tab || 'templates')}
            onLoadDemoPdf={handleLoadDemoPdf}
            onOpenStandaloneTool={(tab) => setToolkitTab(tab)}
          />
        </div>
      ) : (
        <>
          <TopToolbar
            filename={filename}
            onChangeFilename={setFilename}
            activeTool={activeTool}
            onSelectTool={setActiveTool}
            canUndo={historyIndex > 0}
            canRedo={historyIndex < history.length - 1}
            onUndo={handleUndo}
            onRedo={handleRedo}
            onToggleFindReplace={() => setShowFindReplace((s) => !s)}
            showFindReplace={showFindReplace}
            onOpenSignatureModal={() => setShowSignatureModal(true)}
            onTriggerImageUpload={() => imageInputRef.current?.click()}
            onOpenPageOrganizer={() => setShowPageOrganizer(true)}
            onOpenToolkit={(tab) => setToolkitTab(tab)}
            onOpenCreateModal={() => setCreateModalTab('templates')}
            onUploadNewPdf={() => openPdfInputRef.current?.click()}
            onOpenExportModal={() => setShowExportModal(true)}
            onGoHome={() => {
              setPages([]);
              setElements([]);
              setSelectedElementId(null);
            }}
            showRightPanel={showRightPanel}
            onToggleRightPanel={() => setShowRightPanel((p) => !p)}
            darkMode={darkMode}
            onToggleDarkMode={() => setDarkMode((d) => !d)}
            editCount={elements.length}
          />

          <PropertyBar
            activeTool={activeTool}
            selectedElement={selectedElement}
            defaults={defaults}
            onChangeDefaults={(patch) => setDefaults((prev) => ({ ...prev, ...patch }))}
            onUpdateElement={(id, patch) => handleUpdateElement(id, patch, true)}
            onDeleteElement={handleDeleteElement}
            onDuplicateElement={handleDuplicateElement}
            onBringToFront={handleBringToFront}
            onSendToBack={handleSendToBack}
            pageCount={pages.length}
            showTextHints={showTextHints}
            onToggleTextHints={() => setShowTextHints((h) => !h)}
          />

          {/* Main 3-Pane Studio Workspace */}
          <div className="flex-1 min-h-0 flex relative">
            <PageSidebar
              pages={pages}
              sources={sources}
              activePageId={activePageId}
              onSelectPage={scrollToPage}
              onRotatePage={handleRotatePage}
              onDuplicatePage={handleDuplicatePage}
              onDeletePage={(id) => handleDeletePages([id])}
              onInsertBlankAfter={handleInsertBlankAfter}
              onInsertPdfAfter={(id) => {
                insertPdfAfterPageIdRef.current = id;
                insertPdfInputRef.current?.click();
              }}
              onReorderPages={handleReorderPages}
              onClearCrop={(id) => handleSetCropBox(id, undefined)}
              elementCountByPage={elementCountByPage}
            />

            {/* Scrollable Center Canvas */}
            <main
              ref={workspaceScrollRef}
              onClick={(e) => {
                if (e.target === e.currentTarget) setSelectedElementId(null);
              }}
              className="flex-1 overflow-auto workspace-bg px-4 sm:px-8 pt-6 pb-24 relative"
            >
              {pages.map((pg, idx) => (
                <PdfCanvasPage
                  key={pg.id}
                  page={pg}
                  pageNumber={idx + 1}
                  totalPages={pages.length}
                  filename={filename}
                  sourceBytes={sources[pg.sourcePdfId]?.bytes}
                  scale={scale}
                  activeTool={activeTool}
                  defaults={defaults}
                  elements={elements.filter((el) => el.pageId === pg.id)}
                  detectedRuns={detectedRunsByPage[pg.id] || []}
                  showTextHints={showTextHints}
                  selectedElementId={selectedElementId}
                  searchQuery={showFindReplace ? searchQuery : ''}
                  activeMatchRunId={activeMatch?.run.id || null}
                  watermark={watermark}
                  headerFooter={headerFooter}
                  isPageInWatermarkRange={watermarkPageIndices.has(idx)}
                  onSelectElement={(id) => {
                    setSelectedElementId(id);
                    setActivePageId(pg.id);
                  }}
                  onAddElement={(el) => {
                    setActivePageId(pg.id);
                    handleAddElement(el);
                  }}
                  onUpdateElement={handleUpdateElement}
                  onDeleteElement={handleDeleteElement}
                  onSetCropBox={handleSetCropBox}
                  onQuickRotate={() => handleRotatePage(pg.id, 90)}
                  onQuickInsertBlank={() => handleInsertBlankAfter(pg.id)}
                  onQuickDeletePage={() => handleDeletePages([pg.id])}
                  canDeletePage={pages.length > 1}
                />
              ))}

              {/* Floating Bottom Zoom Pill */}
              <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-slate-900/90 dark:bg-slate-800/95 text-white shadow-xl backdrop-blur-md text-xs font-semibold">
                <button
                  onClick={() => setScale((s) => Math.max(0.45, Math.round((s - 0.15) * 100) / 100))}
                  title="Zoom out"
                  className="p-1 rounded-full hover:bg-white/15"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="w-12 text-center tabular-nums">{Math.round(scale * 100)}%</span>
                <button
                  onClick={() => setScale((s) => Math.min(2.6, Math.round((s + 0.15) * 100) / 100))}
                  title="Zoom in"
                  className="p-1 rounded-full hover:bg-white/15"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                <div className="w-px h-3.5 bg-white/20 mx-1" />
                <button
                  onClick={() => {
                    const firstW = pages[0]?.widthPt || 595;
                    const avail = (workspaceScrollRef.current?.clientWidth || 800) - 80;
                    setScale(Math.max(0.5, Math.min(2.2, Math.round((avail / firstW) * 20) / 20)));
                  }}
                  title="Fit page width"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full hover:bg-white/15 text-[11px]"
                >
                  <Maximize2 className="w-3 h-3" />
                  Fit
                </button>
              </div>
            </main>

            {showRightPanel && (
              <CommentsSidebar
                pages={pages}
                elements={elements}
                selectedElementId={selectedElementId}
                onSelectElement={setSelectedElementId}
                onUpdateElement={(id, patch) => handleUpdateElement(id, patch, true)}
                onDeleteElement={handleDeleteElement}
                onJumpToPage={scrollToPage}
                metadata={metadata}
                watermark={watermark}
                headerFooter={headerFooter}
                onOpenToolkitTab={(t) => setToolkitTab(t)}
              />
            )}
          </div>

          {/* Floating Find & Replace Bar */}
          {showFindReplace && (
            <FindReplacePanel
              query={searchQuery}
              replacement={replaceText}
              matchCount={allMatches.length}
              activeMatchIndex={allMatches.length > 0 ? activeMatchIdx % allMatches.length : 0}
              onChangeQuery={(q) => {
                setSearchQuery(q);
                setActiveMatchIdx(0);
              }}
              onChangeReplacement={setReplaceText}
              onPrevMatch={() => {
                if (allMatches.length === 0) return;
                const nextIdx = (activeMatchIdx - 1 + allMatches.length) % allMatches.length;
                setActiveMatchIdx(nextIdx);
                scrollToPage(allMatches[nextIdx].pageId);
              }}
              onNextMatch={() => {
                if (allMatches.length === 0) return;
                const nextIdx = (activeMatchIdx + 1) % allMatches.length;
                setActiveMatchIdx(nextIdx);
                scrollToPage(allMatches[nextIdx].pageId);
              }}
              onReplaceOne={() => {
                if (activeMatch) replaceRuns([activeMatch]);
              }}
              onReplaceAll={() => replaceRuns(allMatches)}
              onClose={() => setShowFindReplace(false)}
            />
          )}
        </>
      )}

      {/* MODALS */}
      {createModalTab && (
        <CreatePdfModal
          initialTab={createModalTab}
          onClose={() => setCreateModalTab(null)}
          onCreatedPdf={(bytes, name) => openPdfBytes(bytes, name)}
        />
      )}

      {showSignatureModal && (
        <SignatureModal
          onClose={() => setShowSignatureModal(false)}
          onApplySignature={handlePlaceSignature}
        />
      )}

      {showPageOrganizer && (
        <PageOrganizerModal
          pages={pages}
          sources={sources}
          filename={filename}
          onClose={() => setShowPageOrganizer(false)}
          onRotatePage={handleRotatePage}
          onDuplicatePage={handleDuplicatePage}
          onDeletePages={handleDeletePages}
          onInsertBlankAfter={handleInsertBlankAfter}
          onReorderPages={handleReorderPages}
          onReverseAll={handleReverseAllPages}
        />
      )}

      {toolkitTab && (
        <ToolkitModal
          initialTab={toolkitTab}
          hasDocument={hasDocument}
          filename={filename}
          pages={pages}
          sources={sources}
          watermark={watermark}
          headerFooter={headerFooter}
          metadata={metadata}
          onChangeWatermark={(wm) => commitState({ watermark: wm })}
          onChangeHeaderFooter={(hf) => commitState({ headerFooter: hf })}
          onChangeMetadata={(meta) => commitState({ metadata: meta })}
          onOpenMergedInEditor={(bytes, name) => openPdfBytes(bytes, name)}
          onExportCompressed={async (quality, grayscale) => {
            const base = filename.replace(/\.pdf$/i, '');
            await handleExportPdf({
              filename: `${base}_compressed.pdf`,
              flattenForms: false,
              grayscale,
              compressQuality: quality,
              onProgress: () => {},
            });
          }}
          onClose={() => setToolkitTab(null)}
          onNotify={notify}
        />
      )}

      {showExportModal && (
        <ExportModal
          filename={filename}
          pageCount={pages.length}
          editCount={elements.length}
          onClose={() => setShowExportModal(false)}
          onExport={handleExportPdf}
        />
      )}

      {/* Toast Stack */}
      <div className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="pointer-events-auto flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-800 text-white shadow-xl border border-slate-700/80 max-w-xs animate-modal"
          >
            {t.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />}
            {t.type === 'error' && <AlertCircle className="w-4 h-4 text-rose-400 mt-0.5 shrink-0" />}
            {t.type === 'info' && <Info className="w-4 h-4 text-sky-400 mt-0.5 shrink-0" />}
            <div className="text-xs flex-1">
              <div className="font-bold">{t.title}</div>
              {t.detail && <div className="text-slate-300 text-[11px] mt-0.5">{t.detail}</div>}
            </div>
            <button
              onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
              className="text-slate-400 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
