import React, { useEffect, useRef, useState } from 'react';
import {
  ExternalLink,
  MessageSquare,
  RotateCw,
  Trash2,
  Plus,
} from 'lucide-react';
import type {
  CommentElement,
  CropBox,
  DetectedTextRun,
  DrawElement,
  DrawPoint,
  EditorElement,
  EditorTool,
  FontFamilyKey,
  FormElement,
  HeaderFooterConfig,
  HighlightElement,
  ImageElement,
  LinkElement,
  PageDescriptor,
  RedactElement,
  ShapeElement,
  SignatureElement,
  TextElement,
  ToolDefaults,
  WatermarkConfig,
  WhiteoutElement,
} from '../types/pdf';
import { formatTokenString, uid } from '../utils/helpers';
import { renderPageToCanvas, sampleBackgroundColor } from '../utils/pdfEngine';

interface PdfCanvasPageProps {
  page: PageDescriptor;
  pageNumber: number;
  totalPages: number;
  filename: string;
  sourceBytes?: Uint8Array;
  scale: number;
  activeTool: EditorTool;
  defaults: ToolDefaults;
  elements: EditorElement[];
  detectedRuns: DetectedTextRun[];
  showTextHints: boolean;
  selectedElementId: string | null;
  searchQuery: string;
  activeMatchRunId: string | null;
  watermark: WatermarkConfig;
  headerFooter: HeaderFooterConfig;
  isPageInWatermarkRange: boolean;
  onSelectElement: (id: string | null) => void;
  onAddElement: (el: EditorElement) => void;
  onUpdateElement: (id: string, patch: Partial<EditorElement>, commitHistory?: boolean) => void;
  onDeleteElement: (id: string) => void;
  onSetCropBox: (pageId: string, crop: CropBox | undefined) => void;
  onQuickRotate: () => void;
  onQuickInsertBlank: () => void;
  onQuickDeletePage: () => void;
  canDeletePage: boolean;
  onVisible?: (pageId: string) => void;
}

const FONT_CSS: Record<FontFamilyKey, string> = {
  Helvetica: 'Inter, Helvetica, Arial, sans-serif',
  Times: 'Merriweather, Georgia, "Times New Roman", serif',
  Courier: '"JetBrains Mono", "Courier New", monospace',
  Caveat: '"Caveat", cursive',
  'Dancing Script': '"Dancing Script", cursive',
};

type ResizeHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

export const PdfCanvasPage: React.FC<PdfCanvasPageProps> = ({
  page,
  pageNumber,
  totalPages,
  filename,
  sourceBytes,
  scale,
  activeTool,
  defaults,
  elements,
  detectedRuns,
  showTextHints,
  selectedElementId,
  searchQuery,
  activeMatchRunId,
  watermark,
  headerFooter,
  isPageInWatermarkRange,
  onSelectElement,
  onAddElement,
  onUpdateElement,
  onDeleteElement,
  onSetCropBox,
  onQuickRotate,
  onQuickInsertBlank,
  onQuickDeletePage,
  canDeletePage,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);

  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [draftRect, setDraftRect] = useState<{
    x: number;
    y: number;
    width: number;
    height: number;
  } | null>(null);
  const [draftPath, setDraftPath] = useState<DrawPoint[] | null>(null);

  // Track pointer interactions (move, resize, draw-box, freehand)
  const interactionRef = useRef<{
    kind: 'move' | 'resize' | 'create-box' | 'freehand';
    elementId?: string;
    handle?: ResizeHandle;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
    startPtX: number;
    startPtY: number;
    points?: DrawPoint[];
    moved?: boolean;
  } | null>(null);

  // Render PDF page whenever source/rotation/scale changes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !sourceBytes) return;
    renderPageToCanvas(canvas, page, scale, sourceBytes).catch((err) => {
      console.error('Page render error:', err);
    });
  }, [page.id, page.sourcePdfId, page.sourcePageIndex, page.rotation, scale, sourceBytes]);

  // Clear inline editing if selection moves away
  useEffect(() => {
    if (editingTextId && selectedElementId !== editingTextId) {
      setEditingTextId(null);
    }
  }, [selectedElementId, editingTextId]);

  const toPagePt = (clientX: number, clientY: number): { x: number; y: number } => {
    const rect = overlayRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: Math.max(0, Math.min(page.widthPt, (clientX - rect.left) / scale)),
      y: Math.max(0, Math.min(page.heightPt, (clientY - rect.top) / scale)),
    };
  };

  // Set of detected text runs already replaced by an active TextElement
  const replacedRunIds = new Set(
    elements
      .filter((e): e is TextElement => e.type === 'text' && Boolean(e.sourceRunId))
      .map((e) => e.sourceRunId!)
  );

  // Click on an existing PDF text span -> Sejda-style instant in-place edit!
  const handleClickDetectedRun = (e: React.MouseEvent, run: DetectedTextRun) => {
    e.stopPropagation();
    const bgHex = sampleBackgroundColor(
      canvasRef.current,
      run.x,
      run.y,
      run.width,
      run.height,
      page.widthPt,
      page.heightPt
    );

    const newTextEl: TextElement = {
      id: uid('txt'),
      pageId: page.id,
      type: 'text',
      x: run.x,
      y: run.y,
      width: Math.max(run.width + 24, 90),
      height: Math.max(run.height + 4, run.fontSize * 1.45),
      text: run.text,
      fontFamily: run.fontFamily,
      fontSize: run.fontSize,
      bold: run.bold,
      italic: run.italic,
      underline: false,
      strikethrough: false,
      color: '#0f172a',
      backgroundColor: bgHex,
      align: 'left',
      lineHeight: 1.2,
      opacity: 1,
      isReplacement: true,
      sourceRunId: run.id,
      coverBox: { x: run.x, y: run.y, width: run.width, height: run.height },
    };

    onAddElement(newTextEl);
    onSelectElement(newTextEl.id);
    setEditingTextId(newTextEl.id);
  };

  // Pointer down on blank page area
  const handleOverlayMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    const pt = toPagePt(e.clientX, e.clientY);

    if (activeTool === 'select') {
      onSelectElement(null);
      setEditingTextId(null);
      return;
    }

    if (activeTool === 'text') {
      // Create new text box right where user clicked
      const newEl: TextElement = {
        id: uid('txt'),
        pageId: page.id,
        type: 'text',
        x: Math.max(4, Math.min(page.widthPt - 140, pt.x)),
        y: Math.max(4, Math.min(page.heightPt - 30, pt.y - defaults.fontSize * 0.5)),
        width: 190,
        height: Math.max(28, defaults.fontSize * 1.65),
        text: 'Type your text...',
        fontFamily: defaults.fontFamily,
        fontSize: defaults.fontSize,
        bold: defaults.bold,
        italic: defaults.italic,
        underline: defaults.underline,
        strikethrough: defaults.strikethrough,
        color: defaults.textColor,
        backgroundColor: defaults.textBgColor,
        align: defaults.textAlign,
        lineHeight: 1.25,
        opacity: 1,
      };
      onAddElement(newEl);
      onSelectElement(newEl.id);
      setEditingTextId(newEl.id);
      return;
    }

    if (activeTool === 'comment') {
      const note: CommentElement = {
        id: uid('cmt'),
        pageId: page.id,
        type: 'comment',
        x: pt.x - 12,
        y: pt.y - 12,
        width: 26,
        height: 26,
        author: 'Reviewer',
        content: 'Add your review note here...',
        color: '#f59e0b',
        createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        opacity: 1,
      };
      onAddElement(note);
      onSelectElement(note.id);
      return;
    }

    if (activeTool === 'form') {
      const kind = defaults.formFieldKind;
      const isBox = kind === 'checkbox' || kind === 'radio';
      const w = isBox ? 20 : kind === 'textarea' ? 220 : 170;
      const h = isBox ? 20 : kind === 'textarea' ? 68 : 26;
      const fieldEl: FormElement = {
        id: uid('frm'),
        pageId: page.id,
        type: 'form',
        fieldKind: kind,
        fieldName: `${kind}_${Math.floor(Math.random() * 900 + 100)}`,
        placeholder: kind === 'dropdown' ? 'Select option...' : 'Enter value...',
        value: '',
        checked: false,
        options: ['Option 1', 'Option 2', 'Option 3'],
        radioGroup: 'radio_group_1',
        fontSize: 11,
        borderColor: '#2563eb',
        backgroundColor: '#eff6ff',
        x: Math.max(4, Math.min(page.widthPt - w, pt.x - w / 2)),
        y: Math.max(4, Math.min(page.heightPt - h, pt.y - h / 2)),
        width: w,
        height: h,
        opacity: 1,
      };
      onAddElement(fieldEl);
      onSelectElement(fieldEl.id);
      return;
    }

    if (activeTool === 'draw') {
      const startPoints: DrawPoint[] = [{ x: pt.x, y: pt.y }];
      setDraftPath(startPoints);
      interactionRef.current = {
        kind: 'freehand',
        startClientX: e.clientX,
        startClientY: e.clientY,
        origX: pt.x,
        origY: pt.y,
        origW: 0,
        origH: 0,
        startPtX: pt.x,
        startPtY: pt.y,
        points: startPoints,
      };
      return;
    }

    // Drag-to-create tools: whiteout, redact, highlight, shape, link, crop
    if (
      activeTool === 'whiteout' ||
      activeTool === 'redact' ||
      activeTool === 'highlight' ||
      activeTool === 'shape' ||
      activeTool === 'link' ||
      activeTool === 'crop'
    ) {
      setDraftRect({ x: pt.x, y: pt.y, width: 2, height: 2 });
      interactionRef.current = {
        kind: 'create-box',
        startClientX: e.clientX,
        startClientY: e.clientY,
        origX: pt.x,
        origY: pt.y,
        origW: 0,
        origH: 0,
        startPtX: pt.x,
        startPtY: pt.y,
      };
    }
  };

  // Start dragging an existing element
  const startMove = (e: React.MouseEvent, el: EditorElement) => {
    if (e.button !== 0) return;
    if (editingTextId === el.id) return; // Allow cursor selection inside textarea
    e.stopPropagation();
    onSelectElement(el.id);

    interactionRef.current = {
      kind: 'move',
      elementId: el.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: el.x,
      origY: el.y,
      origW: el.width,
      origH: el.height,
      startPtX: 0,
      startPtY: 0,
      moved: false,
    };
  };

  // Start resizing an element
  const startResize = (e: React.MouseEvent, el: EditorElement, handle: ResizeHandle) => {
    e.stopPropagation();
    e.preventDefault();
    interactionRef.current = {
      kind: 'resize',
      elementId: el.id,
      handle,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: el.x,
      origY: el.y,
      origW: el.width,
      origH: el.height,
      startPtX: 0,
      startPtY: 0,
      moved: false,
    };
  };

  // Global mousemove & mouseup listeners for silky-smooth dragging even outside page boundaries
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      const act = interactionRef.current;
      if (!act) return;

      const dxPt = (e.clientX - act.startClientX) / scale;
      const dyPt = (e.clientY - act.startClientY) / scale;

      if (act.kind === 'move' && act.elementId) {
        if (Math.abs(dxPt) > 0.5 || Math.abs(dyPt) > 0.5) act.moved = true;
        const nx = Math.max(-20, Math.min(page.widthPt - 10, act.origX + dxPt));
        const ny = Math.max(-20, Math.min(page.heightPt - 10, act.origY + dyPt));
        onUpdateElement(act.elementId, { x: nx, y: ny }, false);
      } else if (act.kind === 'resize' && act.elementId && act.handle) {
        act.moved = true;
        let nx = act.origX;
        let ny = act.origY;
        let nw = act.origW;
        let nh = act.origH;
        const minDim = 12;

        if (act.handle.includes('e')) nw = Math.max(minDim, act.origW + dxPt);
        if (act.handle.includes('s')) nh = Math.max(minDim, act.origH + dyPt);
        if (act.handle.includes('w')) {
          const nextW = Math.max(minDim, act.origW - dxPt);
          nx = act.origX + (act.origW - nextW);
          nw = nextW;
        }
        if (act.handle.includes('n')) {
          const nextH = Math.max(minDim, act.origH - dyPt);
          ny = act.origY + (act.origH - nextH);
          nh = nextH;
        }

        // Preserve aspect ratio if holding Shift on corner handles
        if (e.shiftKey && act.handle.length === 2 && act.origH > 0) {
          const ratio = act.origW / act.origH;
          nh = Math.max(minDim, nw / ratio);
        }

        onUpdateElement(act.elementId, { x: nx, y: ny, width: nw, height: nh }, false);
      } else if (act.kind === 'create-box') {
        const cur = toPagePt(e.clientX, e.clientY);
        const x = Math.min(act.startPtX, cur.x);
        const y = Math.min(act.startPtY, cur.y);
        const width = Math.abs(cur.x - act.startPtX);
        const height = Math.abs(cur.y - act.startPtY);
        setDraftRect({ x, y, width, height });
      } else if (act.kind === 'freehand' && act.points) {
        const cur = toPagePt(e.clientX, e.clientY);
        const last = act.points[act.points.length - 1];
        if (!last || Math.hypot(cur.x - last.x, cur.y - last.y) >= 1.5) {
          act.points.push({ x: cur.x, y: cur.y });
          setDraftPath([...act.points]);
        }
      }
    };

    const handleMouseUp = () => {
      const act = interactionRef.current;
      if (!act) return;
      interactionRef.current = null;

      if ((act.kind === 'move' || act.kind === 'resize') && act.elementId && act.moved) {
        // Commit final position to undo history
        const target = elements.find((el) => el.id === act.elementId);
        if (target) {
          onUpdateElement(
            target.id,
            { x: target.x, y: target.y, width: target.width, height: target.height },
            true
          );
        }
      }

      if (act.kind === 'create-box' && draftRect) {
        const w = Math.max(draftRect.width, activeTool === 'shape' ? 48 : 30);
        const h = Math.max(draftRect.height, activeTool === 'highlight' ? 16 : 24);
        const rect = { x: draftRect.x, y: draftRect.y, width: w, height: h };
        setDraftRect(null);

        if (activeTool === 'crop') {
          if (draftRect.width > 30 && draftRect.height > 30) {
            onSetCropBox(page.id, rect);
          }
          return;
        }

        if (activeTool === 'whiteout') {
          const bgColor =
            defaults.whiteoutColor === '#ffffff'
              ? sampleBackgroundColor(
                  canvasRef.current,
                  rect.x,
                  rect.y,
                  rect.width,
                  rect.height,
                  page.widthPt,
                  page.heightPt
                )
              : defaults.whiteoutColor;
          const el: WhiteoutElement = {
            id: uid('wht'),
            pageId: page.id,
            type: 'whiteout',
            ...rect,
            fillColor: bgColor,
            opacity: 1,
          };
          onAddElement(el);
          onSelectElement(el.id);
        } else if (activeTool === 'redact') {
          const el: RedactElement = {
            id: uid('red'),
            pageId: page.id,
            type: 'redact',
            ...rect,
            fillColor: '#000000',
            label: defaults.redactLabel,
            opacity: 1,
          };
          onAddElement(el);
          onSelectElement(el.id);
        } else if (activeTool === 'highlight') {
          const el: HighlightElement = {
            id: uid('hl'),
            pageId: page.id,
            type: 'highlight',
            ...rect,
            color: defaults.highlightColor,
            markupKind: defaults.markupKind,
            opacity: defaults.markupKind === 'highlight' ? 0.38 : 0.92,
          };
          onAddElement(el);
          onSelectElement(el.id);
        } else if (activeTool === 'shape') {
          const el: ShapeElement = {
            id: uid('shp'),
            pageId: page.id,
            type: 'shape',
            ...rect,
            shapeKind: defaults.shapeKind,
            strokeColor: defaults.strokeColor,
            strokeWidth: defaults.strokeWidth,
            fillColor: defaults.fillColor,
            dashed: defaults.dashed,
            opacity: 1,
          };
          onAddElement(el);
          onSelectElement(el.id);
        } else if (activeTool === 'link') {
          const el: LinkElement = {
            id: uid('lnk'),
            pageId: page.id,
            type: 'link',
            ...rect,
            linkKind: 'url',
            url: 'https://',
            targetPage: 1,
            showBorder: false,
            opacity: 1,
          };
          onAddElement(el);
          onSelectElement(el.id);
        }
      }

      if (act.kind === 'freehand' && act.points && act.points.length >= 2) {
        const xs = act.points.map((p) => p.x);
        const ys = act.points.map((p) => p.y);
        const minX = Math.min(...xs);
        const minY = Math.min(...ys);
        const maxX = Math.max(...xs);
        const maxY = Math.max(...ys);
        const pad = defaults.drawWidth + 2;
        const bx = Math.max(0, minX - pad);
        const by = Math.max(0, minY - pad);
        const bw = Math.max(14, maxX - minX + pad * 2);
        const bh = Math.max(14, maxY - minY + pad * 2);

        const relPoints = act.points.map((p) => ({ x: p.x - bx, y: p.y - by }));
        const drawEl: DrawElement = {
          id: uid('drw'),
          pageId: page.id,
          type: 'draw',
          x: bx,
          y: by,
          width: bw,
          height: bh,
          points: relPoints,
          strokeColor: defaults.drawColor,
          strokeWidth: defaults.drawWidth,
          opacity: 1,
        };
        setDraftPath(null);
        onAddElement(drawEl);
      } else if (act.kind === 'freehand') {
        setDraftPath(null);
      }
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [scale, page.id, page.widthPt, page.heightPt, activeTool, defaults, draftRect, elements]);

  const pageWidthPx = page.widthPt * scale;
  const pageHeightPx = page.heightPt * scale;

  const cursorClass =
    activeTool === 'select'
      ? 'cursor-default'
      : activeTool === 'text'
      ? 'cursor-text'
      : activeTool === 'draw'
      ? 'cursor-crosshair'
      : 'cursor-crosshair';

  const renderShapeSvg = (el: ShapeElement) => {
    const sw = el.strokeWidth * scale;
    const stroke = el.strokeColor;
    const fill = el.fillColor === 'transparent' ? 'none' : el.fillColor;
    const dash = el.dashed ? `${6 * scale} ${4 * scale}` : undefined;
    const w = el.width * scale;
    const h = el.height * scale;

    return (
      <svg width="100%" height="100%" viewBox={`0 0 ${w} ${h}`} className="overflow-visible pointer-events-none">
        {el.shapeKind === 'rectangle' && (
          <rect x={sw / 2} y={sw / 2} width={Math.max(1, w - sw)} height={Math.max(1, h - sw)} fill={fill} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />
        )}
        {el.shapeKind === 'rounded-rect' && (
          <rect x={sw / 2} y={sw / 2} width={Math.max(1, w - sw)} height={Math.max(1, h - sw)} rx={8 * scale} fill={fill} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />
        )}
        {el.shapeKind === 'ellipse' && (
          <ellipse cx={w / 2} cy={h / 2} rx={Math.max(1, (w - sw) / 2)} ry={Math.max(1, (h - sw) / 2)} fill={fill} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />
        )}
        {el.shapeKind === 'line' && (
          <line x1={0} y1={h / 2} x2={w} y2={h / 2} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} strokeLinecap="round" />
        )}
        {el.shapeKind === 'arrow' && (() => {
          const head = Math.min(18 * scale, Math.max(8 * scale, w * 0.22));
          return (
            <g stroke={stroke} strokeWidth={sw} strokeLinecap="round" fill="none">
              <line x1={0} y1={h / 2} x2={w} y2={h / 2} />
              <polyline points={`${w - head},${h / 2 - head * 0.55} ${w},${h / 2} ${w - head},${h / 2 + head * 0.55}`} />
            </g>
          );
        })()}
        {el.shapeKind === 'check' && (
          <polyline
            points={`${w * 0.14},${h * 0.52} ${w * 0.42},${h * 0.82} ${w * 0.88},${h * 0.18}`}
            fill="none"
            stroke={stroke}
            strokeWidth={Math.max(2 * scale, sw)}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
        {el.shapeKind === 'cross' && (
          <g stroke={stroke} strokeWidth={Math.max(2 * scale, sw)} strokeLinecap="round">
            <line x1={w * 0.15} y1={h * 0.15} x2={w * 0.85} y2={h * 0.85} />
            <line x1={w * 0.15} y1={h * 0.85} x2={w * 0.85} y2={h * 0.15} />
          </g>
        )}
        {el.shapeKind === 'star' && (() => {
          const cx = w / 2;
          const cy = h / 2;
          const outer = Math.min(w, h) / 2 - sw;
          const inner = outer * 0.42;
          const pts: string[] = [];
          for (let i = 0; i < 10; i++) {
            const ang = -Math.PI / 2 + (i * Math.PI) / 5;
            const r = i % 2 === 0 ? outer : inner;
            pts.push(`${cx + r * Math.cos(ang)},${cy + r * Math.sin(ang)}`);
          }
          return <polygon points={pts.join(' ')} fill={fill} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />;
        })()}
      </svg>
    );
  };

  const renderHandles = (el: EditorElement) => {
    const handles: Array<{ id: ResizeHandle; cls: string }> = [
      { id: 'nw', cls: '-top-1.5 -left-1.5 cursor-nwse-resize' },
      { id: 'n', cls: '-top-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize' },
      { id: 'ne', cls: '-top-1.5 -right-1.5 cursor-nesw-resize' },
      { id: 'e', cls: 'top-1/2 -translate-y-1/2 -right-1.5 cursor-ew-resize' },
      { id: 'se', cls: '-bottom-1.5 -right-1.5 cursor-nwse-resize' },
      { id: 's', cls: '-bottom-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize' },
      { id: 'sw', cls: '-bottom-1.5 -left-1.5 cursor-nesw-resize' },
      { id: 'w', cls: 'top-1/2 -translate-y-1/2 -left-1.5 cursor-ew-resize' },
    ];
    return (
      <>
        {handles.map((h) => (
          <div
            key={h.id}
            onMouseDown={(e) => startResize(e, el, h.id)}
            className={`absolute w-3 h-3 rounded-full bg-white border-2 border-brand-600 shadow-sm z-30 ${h.cls}`}
          />
        ))}
        {/* Floating quick delete pill */}
        <button
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onDeleteElement(el.id);
          }}
          title="Delete element"
          className="absolute -top-7 right-0 px-1.5 py-0.5 rounded bg-slate-900/90 hover:bg-red-600 text-white text-[10px] font-semibold flex items-center gap-0.5 shadow z-30"
        >
          <Trash2 className="w-2.5 h-2.5" />
          Delete
        </button>
      </>
    );
  };

  const normalizedQuery = searchQuery.trim().toLowerCase();

  return (
    <div id={`page-container-${page.id}`} className="flex flex-col items-center mb-8">
      {/* Sejda-style Page Header Strip */}
      <div
        className="flex items-center justify-between mb-1.5 px-1 text-xs text-slate-500 dark:text-slate-400"
        style={{ width: Math.max(pageWidthPx, 240) }}
      >
        <span className="font-semibold">
          Page {pageNumber} <span className="font-normal opacity-75">of {totalPages}</span>
          <span className="ml-2 text-[10px] opacity-65">
            ({Math.round(page.widthPt)} × {Math.round(page.heightPt)} pt)
          </span>
        </span>
        <div className="flex items-center gap-1">
          <button
            onClick={onQuickRotate}
            title="Rotate page 90°"
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded hover:bg-white dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-slate-200 transition"
          >
            <RotateCw className="w-3 h-3" />
            Rotate
          </button>
          <button
            onClick={onQuickInsertBlank}
            title="Insert blank page after"
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded hover:bg-white dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-slate-200 transition"
          >
            <Plus className="w-3 h-3" />
            Insert Page
          </button>
          {canDeletePage && (
            <button
              onClick={onQuickDeletePage}
              title="Delete page"
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded hover:bg-red-50 dark:hover:bg-red-950/60 hover:text-red-600 transition"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {/* Main Page Canvas + Interactive Overlays */}
      <div
        className="relative bg-white shadow-page rounded-[2px] overflow-hidden"
        style={{ width: pageWidthPx, height: pageHeightPx }}
      >
        <canvas ref={canvasRef} className="block select-none pointer-events-none" />

        {/* Live Watermark Preview */}
        {watermark.enabled && watermark.text.trim() && isPageInWatermarkRange && (
          <div className="absolute inset-0 pointer-events-none overflow-hidden z-[5]">
            {watermark.position === 'tiled' ? (
              <div className="w-full h-full grid grid-cols-3 grid-rows-4 place-items-center">
                {Array.from({ length: 12 }).map((_, idx) => (
                  <span
                    key={idx}
                    style={{
                      fontSize: watermark.fontSize * scale * 0.72,
                      color: watermark.color,
                      opacity: watermark.opacity,
                      transform: `rotate(${-watermark.rotation}deg)`,
                    }}
                    className="font-bold whitespace-nowrap select-none"
                  >
                    {watermark.text}
                  </span>
                ))}
              </div>
            ) : (
              <div
                className={`w-full h-full flex justify-center ${
                  watermark.position === 'top'
                    ? 'items-start pt-8'
                    : watermark.position === 'bottom'
                    ? 'items-end pb-8'
                    : 'items-center'
                }`}
              >
                <span
                  style={{
                    fontSize: watermark.fontSize * scale,
                    color: watermark.color,
                    opacity: watermark.opacity,
                    transform: `rotate(${-watermark.rotation}deg)`,
                  }}
                  className="font-bold whitespace-nowrap select-none"
                >
                  {watermark.text}
                </span>
              </div>
            )}
          </div>
        )}

        {/* Live Header & Footer Preview */}
        {headerFooter.enabled && !(headerFooter.skipFirstPage && pageNumber === 1) && (
          <div
            className="absolute inset-0 pointer-events-none z-[6]"
            style={{
              padding: headerFooter.marginPt * scale * 0.65,
              fontSize: headerFooter.fontSize * scale,
              color: headerFooter.color,
            }}
          >
            <div className="flex justify-between items-start">
              <span>{formatTokenString(headerFooter.headerLeft, pageNumber, totalPages, filename)}</span>
              <span>{formatTokenString(headerFooter.headerCenter, pageNumber, totalPages, filename)}</span>
              <span>{formatTokenString(headerFooter.headerRight, pageNumber, totalPages, filename)}</span>
            </div>
            <div
              className="absolute left-0 right-0 bottom-0 flex justify-between items-end"
              style={{ padding: headerFooter.marginPt * scale * 0.65 }}
            >
              <span>{formatTokenString(headerFooter.footerLeft, pageNumber, totalPages, filename)}</span>
              <span>{formatTokenString(headerFooter.footerCenter, pageNumber, totalPages, filename)}</span>
              <span>{formatTokenString(headerFooter.footerRight, pageNumber, totalPages, filename)}</span>
            </div>
          </div>
        )}

        {/* Crop Mask Preview */}
        {page.cropBox && (
          <div className="absolute inset-0 pointer-events-none z-[18]">
            <div
              className="absolute border-2 border-dashed border-amber-500 bg-amber-400/10"
              style={{
                left: page.cropBox.x * scale,
                top: page.cropBox.y * scale,
                width: page.cropBox.width * scale,
                height: page.cropBox.height * scale,
                boxShadow: '0 0 0 9999px rgba(15, 23, 42, 0.35)',
              }}
            />
          </div>
        )}

        {/* Interactive Workspace Overlay */}
        <div
          ref={overlayRef}
          onMouseDown={handleOverlayMouseDown}
          className={`absolute inset-0 z-10 ${cursorClass}`}
        >
          {/* Sejda-Style Detected Existing PDF Text Layer (visible in Text tool OR when searching) */}
          {(activeTool === 'text' || normalizedQuery.length > 0) &&
            detectedRuns.map((run) => {
              if (replacedRunIds.has(run.id)) return null;
              const isMatch =
                normalizedQuery.length > 0 && run.text.toLowerCase().includes(normalizedQuery);
              const isActiveMatch = activeMatchRunId === run.id;

              if (activeTool !== 'text' && !isMatch) return null;

              return (
                <div
                  key={run.id}
                  onMouseDown={(e) => {
                    if (activeTool === 'text') {
                      e.stopPropagation();
                    }
                  }}
                  onClick={(e) => {
                    if (activeTool === 'text') {
                      handleClickDetectedRun(e, run);
                    }
                  }}
                  title={
                    activeTool === 'text'
                      ? `Click to edit existing PDF text: "${run.text}"`
                      : `Match: "${run.text}"`
                  }
                  style={{
                    left: run.x * scale,
                    top: run.y * scale,
                    width: Math.max(run.width * scale, 10),
                    height: Math.max(run.height * scale, 10),
                  }}
                  className={`absolute rounded-[2px] transition-colors ${
                    isActiveMatch
                      ? 'bg-orange-400/45 ring-2 ring-orange-500 z-[12]'
                      : isMatch
                      ? 'bg-yellow-300/45 ring-1 ring-amber-400 z-[11]'
                      : showTextHints
                      ? 'border border-dashed border-brand-500/45 hover:border-brand-600 hover:bg-brand-400/15 cursor-text z-[11]'
                      : 'hover:border hover:border-dashed hover:border-brand-500 hover:bg-brand-400/15 cursor-text z-[11]'
                  }`}
                />
              );
            })}

          {/* All User-Created & Edited Overlay Elements */}
          {elements.map((el) => {
            const isSelected = selectedElementId === el.id;
            const isEditingThis = editingTextId === el.id;

            const baseStyle: React.CSSProperties = {
              left: el.x * scale,
              top: el.y * scale,
              width: el.width * scale,
              height: el.height * scale,
              opacity: el.opacity ?? 1,
              transform: el.rotation ? `rotate(${el.rotation}deg)` : undefined,
            };

            return (
              <React.Fragment key={el.id}>
                {/* Original covered box background patch for replaced PDF text */}
                {el.type === 'text' && el.isReplacement && el.coverBox && (
                  <div
                    className="absolute pointer-events-none z-[13]"
                    style={{
                      left: (el.coverBox.x - 1.5) * scale,
                      top: (el.coverBox.y - 1.5) * scale,
                      width: (el.coverBox.width + 3) * scale,
                      height: (el.coverBox.height + 3) * scale,
                      backgroundColor:
                        el.backgroundColor && el.backgroundColor !== 'transparent'
                          ? el.backgroundColor
                          : '#ffffff',
                    }}
                  />
                )}

                <div
                  onMouseDown={(e) => startMove(e, el)}
                  onDoubleClick={(e) => {
                    if (el.type === 'text') {
                      e.stopPropagation();
                      onSelectElement(el.id);
                      setEditingTextId(el.id);
                    }
                  }}
                  style={baseStyle}
                  className={`absolute z-[15] group ${
                    isSelected
                      ? 'ring-2 ring-brand-500 shadow-sm z-[22]'
                      : 'hover:ring-1 hover:ring-brand-400/70'
                  } ${isEditingThis ? 'cursor-text' : 'cursor-move'}`}
                >
                  {/* TEXT ELEMENT */}
                  {el.type === 'text' && (() => {
                    const tEl = el as TextElement;
                    const textStyle: React.CSSProperties = {
                      fontFamily: FONT_CSS[tEl.fontFamily] || FONT_CSS.Helvetica,
                      fontSize: tEl.fontSize * scale,
                      fontWeight: tEl.bold ? 700 : 400,
                      fontStyle: tEl.italic ? 'italic' : 'normal',
                      textDecoration: [
                        tEl.underline ? 'underline' : '',
                        tEl.strikethrough ? 'line-through' : '',
                      ]
                        .filter(Boolean)
                        .join(' '),
                      color: tEl.color,
                      backgroundColor:
                        tEl.backgroundColor === 'transparent' ? 'transparent' : tEl.backgroundColor,
                      textAlign: tEl.align,
                      lineHeight: tEl.lineHeight || 1.25,
                    };

                    if (isEditingThis) {
                      return (
                        <textarea
                          autoFocus
                          value={tEl.text}
                          onChange={(e) =>
                            onUpdateElement(tEl.id, { text: e.target.value }, false)
                          }
                          onBlur={() => {
                            onUpdateElement(tEl.id, { text: tEl.text }, true);
                            setEditingTextId(null);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Escape') {
                              setEditingTextId(null);
                            }
                          }}
                          style={textStyle}
                          className="w-full h-full resize-none outline-none bg-transparent overflow-hidden p-0 m-0"
                        />
                      );
                    }

                    return (
                      <div
                        style={textStyle}
                        className="w-full h-full whitespace-pre-wrap break-words overflow-hidden select-none"
                      >
                        {tEl.text || <span className="opacity-40 italic">Empty text</span>}
                      </div>
                    );
                  })()}

                  {/* IMAGE & SIGNATURE */}
                  {(el.type === 'image' || el.type === 'signature') && (
                    <img
                      src={(el as ImageElement | SignatureElement).dataUrl}
                      alt={el.type}
                      draggable={false}
                      style={{
                        borderRadius:
                          el.type === 'image' && el.borderRadius ? el.borderRadius * scale : 0,
                      }}
                      className="w-full h-full object-fill pointer-events-none select-none"
                    />
                  )}

                  {/* WHITEOUT */}
                  {el.type === 'whiteout' && (
                    <div
                      style={{ backgroundColor: (el as WhiteoutElement).fillColor }}
                      className="w-full h-full border border-dashed border-slate-300/60"
                    />
                  )}

                  {/* REDACT */}
                  {el.type === 'redact' && (
                    <div
                      style={{ backgroundColor: (el as RedactElement).fillColor }}
                      className="w-full h-full flex items-center justify-center overflow-hidden"
                    >
                      {(el as RedactElement).label && (
                        <span
                          style={{ fontSize: Math.min(12, Math.max(7, el.height * 0.45)) * scale }}
                          className="text-white font-bold tracking-widest uppercase select-none"
                        >
                          {(el as RedactElement).label}
                        </span>
                      )}
                    </div>
                  )}

                  {/* HIGHLIGHT / MARKUP */}
                  {el.type === 'highlight' && (() => {
                    const hEl = el as HighlightElement;
                    if (hEl.markupKind === 'underline') {
                      return (
                        <div className="w-full h-full flex items-end">
                          <div
                            style={{
                              backgroundColor: hEl.color,
                              height: Math.max(2, hEl.height * 0.16 * scale),
                            }}
                            className="w-full"
                          />
                        </div>
                      );
                    }
                    if (hEl.markupKind === 'strikethrough') {
                      return (
                        <div className="w-full h-full flex items-center">
                          <div
                            style={{
                              backgroundColor: hEl.color,
                              height: Math.max(2, hEl.height * 0.16 * scale),
                            }}
                            className="w-full"
                          />
                        </div>
                      );
                    }
                    return (
                      <div
                        style={{ backgroundColor: hEl.color, mixBlendMode: 'multiply' }}
                        className="w-full h-full rounded-[2px]"
                      />
                    );
                  })()}

                  {/* VECTOR SHAPES */}
                  {el.type === 'shape' && renderShapeSvg(el as ShapeElement)}

                  {/* FREEHAND DRAW PATH */}
                  {el.type === 'draw' && (() => {
                    const dEl = el as DrawElement;
                    const pathD = dEl.points
                      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x * scale} ${p.y * scale}`)
                      .join(' ');
                    return (
                      <svg width="100%" height="100%" className="overflow-visible pointer-events-none">
                        <path
                          d={pathD}
                          fill="none"
                          stroke={dEl.strokeColor}
                          strokeWidth={dEl.strokeWidth * scale}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    );
                  })()}

                  {/* HYPERLINK */}
                  {el.type === 'link' && (() => {
                    const lEl = el as LinkElement;
                    return (
                      <div className="w-full h-full bg-blue-500/15 border border-dashed border-blue-500 flex items-center justify-center relative">
                        <span className="px-1.5 py-0.5 rounded bg-blue-600 text-white text-[9px] font-bold inline-flex items-center gap-1 max-w-full truncate shadow-sm">
                          <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                          {lEl.linkKind === 'url' ? lEl.url || 'Set URL' : `Page ${lEl.targetPage}`}
                        </span>
                      </div>
                    );
                  })()}

                  {/* INTERACTIVE ACROFORM FIELD */}
                  {el.type === 'form' && (() => {
                    const fEl = el as FormElement;
                    return (
                      <div
                        style={{
                          backgroundColor: fEl.backgroundColor,
                          borderColor: fEl.borderColor,
                          fontSize: fEl.fontSize * scale,
                        }}
                        className="w-full h-full border rounded-[2px] flex items-center px-1.5 overflow-hidden text-slate-800"
                      >
                        {fEl.fieldKind === 'checkbox' && (
                          <button
                            onMouseDown={(e) => e.stopPropagation()}
                            onClick={(e) => {
                              e.stopPropagation();
                              onUpdateElement(fEl.id, { checked: !fEl.checked }, true);
                            }}
                            className="w-full h-full flex items-center justify-center font-bold text-blue-700"
                          >
                            {fEl.checked ? '✓' : ''}
                          </button>
                        )}
                        {fEl.fieldKind === 'radio' && (
                          <button
                            onMouseDown={(e) => e.stopPropagation()}
                            onClick={(e) => {
                              e.stopPropagation();
                              onUpdateElement(fEl.id, { checked: !fEl.checked }, true);
                            }}
                            className="w-full h-full flex items-center justify-center"
                          >
                            <span
                              className={`w-2.5 h-2.5 rounded-full border border-blue-600 ${
                                fEl.checked ? 'bg-blue-600' : 'bg-white'
                              }`}
                            />
                          </button>
                        )}
                        {(fEl.fieldKind === 'text' || fEl.fieldKind === 'textarea') && (
                          <span className="truncate opacity-80">
                            {fEl.value || <span className="italic opacity-60">{fEl.placeholder}</span>}
                          </span>
                        )}
                        {fEl.fieldKind === 'dropdown' && (
                          <div className="w-full flex items-center justify-between">
                            <span className="truncate">{fEl.value || fEl.options[0] || 'Select...'}</span>
                            <span className="text-[9px] ml-1 opacity-60">▼</span>
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {/* STICKY COMMENT PIN */}
                  {el.type === 'comment' && (() => {
                    const cEl = el as CommentElement;
                    return (
                      <div
                        title={`${cEl.author}: ${cEl.content}`}
                        style={{ backgroundColor: cEl.color || '#f59e0b' }}
                        className="w-full h-full rounded-full shadow-md flex items-center justify-center text-white border-2 border-white"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                      </div>
                    );
                  })()}

                  {/* Selection Resize Handles */}
                  {isSelected && !isEditingThis && renderHandles(el)}
                </div>
              </React.Fragment>
            );
          })}

          {/* Live Drag-to-Create Draft Preview */}
          {draftRect && (
            <div
              className="absolute pointer-events-none z-30 border-2 border-dashed border-brand-600 bg-brand-400/15"
              style={{
                left: draftRect.x * scale,
                top: draftRect.y * scale,
                width: draftRect.width * scale,
                height: draftRect.height * scale,
              }}
            />
          )}

          {/* Live Freehand Stroke Preview */}
          {draftPath && draftPath.length >= 2 && (
            <svg className="absolute inset-0 w-full h-full pointer-events-none z-30">
              <path
                d={draftPath
                  .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x * scale} ${p.y * scale}`)
                  .join(' ')}
                fill="none"
                stroke={defaults.drawColor}
                strokeWidth={defaults.drawWidth * scale}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          )}
        </div>
      </div>
    </div>
  );
};
