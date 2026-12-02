import React from 'react';
import {
  Bold,
  Italic,
  Underline,
  Strikethrough,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Trash2,
  Copy,
  ArrowUpToLine,
  ArrowDownToLine,
  Square,
  Circle,
  Minus,
  ArrowRight,
  Check,
  X,
  Star,
  Highlighter,
  Type,
  ExternalLink,
  FileText,
  Sparkles,
} from 'lucide-react';
import type {
  EditorElement,
  EditorTool,
  FontFamilyKey,
  FormElement,
  FormFieldKind,
  HighlightElement,
  LinkElement,
  ShapeElement,
  ShapeKind,
  TextElement,
  ToolDefaults,
  WhiteoutElement,
  RedactElement,
  DrawElement,
} from '../types/pdf';

interface PropertyBarProps {
  activeTool: EditorTool;
  selectedElement: EditorElement | null;
  defaults: ToolDefaults;
  onChangeDefaults: (patch: Partial<ToolDefaults>) => void;
  onUpdateElement: (id: string, patch: Partial<EditorElement>) => void;
  onDeleteElement: (id: string) => void;
  onDuplicateElement: (id: string) => void;
  onBringToFront: (id: string) => void;
  onSendToBack: (id: string) => void;
  pageCount: number;
  showTextHints: boolean;
  onToggleTextHints: () => void;
}

const FONT_FAMILIES: Array<{ value: FontFamilyKey; label: string }> = [
  { value: 'Helvetica', label: 'Helvetica (Sans)' },
  { value: 'Times', label: 'Times New Roman (Serif)' },
  { value: 'Courier', label: 'Courier (Mono)' },
  { value: 'Caveat', label: 'Caveat (Handwriting)' },
  { value: 'Dancing Script', label: 'Dancing Script (Cursive)' },
];

const COLOR_PRESETS = [
  '#0f172a',
  '#dc2626',
  '#16a34a',
  '#2563eb',
  '#9333ea',
  '#ea580c',
  '#ffffff',
];

const HIGHLIGHT_PRESETS = ['#fde047', '#86efac', '#f9a8d4', '#93c5fd', '#fdba74'];

export const PropertyBar: React.FC<PropertyBarProps> = ({
  activeTool,
  selectedElement,
  defaults,
  onChangeDefaults,
  onUpdateElement,
  onDeleteElement,
  onDuplicateElement,
  onBringToFront,
  onSendToBack,
  pageCount,
  showTextHints,
  onToggleTextHints,
}) => {
  const mode = selectedElement ? selectedElement.type : activeTool;

  const renderCommonActions = () => {
    if (!selectedElement) return null;
    return (
      <div className="flex items-center gap-1 ml-auto pl-3 border-l border-slate-200 dark:border-slate-700">
        <div className="flex items-center gap-1.5 mr-1">
          <span className="text-[11px] text-slate-500">Opacity</span>
          <input
            type="range"
            min={0.1}
            max={1}
            step={0.05}
            value={selectedElement.opacity ?? 1}
            onChange={(e) =>
              onUpdateElement(selectedElement.id, { opacity: parseFloat(e.target.value) })
            }
            className="w-16 accent-brand-600"
          />
        </div>
        <button
          onClick={() => onBringToFront(selectedElement.id)}
          title="Bring to front"
          className="p-1.5 rounded hover:bg-slate-200/70 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300"
        >
          <ArrowUpToLine className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={() => onSendToBack(selectedElement.id)}
          title="Send to back"
          className="p-1.5 rounded hover:bg-slate-200/70 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300"
        >
          <ArrowDownToLine className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={() => onDuplicateElement(selectedElement.id)}
          title="Duplicate (Ctrl+D)"
          className="p-1.5 rounded hover:bg-slate-200/70 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300"
        >
          <Copy className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={() => onDeleteElement(selectedElement.id)}
          title="Delete (Del)"
          className="p-1.5 rounded hover:bg-red-100 dark:hover:bg-red-950 text-red-600 dark:text-red-400"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  };

  return (
    <div className="min-h-[42px] px-3 py-1 bg-slate-50 dark:bg-slate-900/90 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2 overflow-x-auto text-xs select-none">
      {/* TEXT PROPERTIES */}
      {(mode === 'text') && (() => {
        const tEl = selectedElement?.type === 'text' ? (selectedElement as TextElement) : null;
        const fontFamily = tEl ? tEl.fontFamily : defaults.fontFamily;
        const fontSize = tEl ? tEl.fontSize : defaults.fontSize;
        const bold = tEl ? tEl.bold : defaults.bold;
        const italic = tEl ? tEl.italic : defaults.italic;
        const underline = tEl ? tEl.underline : defaults.underline;
        const strikethrough = tEl ? tEl.strikethrough : defaults.strikethrough;
        const color = tEl ? tEl.color : defaults.textColor;
        const bgColor = tEl ? tEl.backgroundColor : defaults.textBgColor;
        const align = tEl ? tEl.align : defaults.textAlign;

        const updateText = (patch: Partial<TextElement>, defPatch: Partial<ToolDefaults>) => {
          onChangeDefaults(defPatch);
          if (tEl) onUpdateElement(tEl.id, patch);
        };

        return (
          <>
            <select
              value={fontFamily}
              onChange={(e) =>
                updateText(
                  { fontFamily: e.target.value as FontFamilyKey },
                  { fontFamily: e.target.value as FontFamilyKey }
                )
              }
              className="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium"
            >
              {FONT_FAMILIES.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </select>

            <input
              type="number"
              min={6}
              max={144}
              value={Math.round(fontSize)}
              onChange={(e) => {
                const v = Math.max(6, Math.min(144, Number(e.target.value) || 12));
                updateText({ fontSize: v }, { fontSize: v });
              }}
              className="w-14 px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-center"
              title="Font size (pt)"
            />

            <div className="flex items-center bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md p-0.5">
              <button
                onClick={() => updateText({ bold: !bold }, { bold: !bold })}
                className={`p-1 rounded ${bold ? 'bg-brand-100 text-brand-700 dark:bg-brand-900 dark:text-brand-300' : 'hover:bg-slate-100 dark:hover:bg-slate-700'}`}
                title="Bold"
              >
                <Bold className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => updateText({ italic: !italic }, { italic: !italic })}
                className={`p-1 rounded ${italic ? 'bg-brand-100 text-brand-700 dark:bg-brand-900 dark:text-brand-300' : 'hover:bg-slate-100 dark:hover:bg-slate-700'}`}
                title="Italic"
              >
                <Italic className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => updateText({ underline: !underline }, { underline: !underline })}
                className={`p-1 rounded ${underline ? 'bg-brand-100 text-brand-700 dark:bg-brand-900 dark:text-brand-300' : 'hover:bg-slate-100 dark:hover:bg-slate-700'}`}
                title="Underline"
              >
                <Underline className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => updateText({ strikethrough: !strikethrough }, { strikethrough: !strikethrough })}
                className={`p-1 rounded ${strikethrough ? 'bg-brand-100 text-brand-700 dark:bg-brand-900 dark:text-brand-300' : 'hover:bg-slate-100 dark:hover:bg-slate-700'}`}
                title="Strikethrough"
              >
                <Strikethrough className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex items-center bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md p-0.5">
              {(['left', 'center', 'right'] as const).map((al) => (
                <button
                  key={al}
                  onClick={() => updateText({ align: al }, { textAlign: al })}
                  className={`p-1 rounded ${align === al ? 'bg-brand-100 text-brand-700 dark:bg-brand-900 dark:text-brand-300' : 'hover:bg-slate-100 dark:hover:bg-slate-700'}`}
                  title={`Align ${al}`}
                >
                  {al === 'left' && <AlignLeft className="w-3.5 h-3.5" />}
                  {al === 'center' && <AlignCenter className="w-3.5 h-3.5" />}
                  {al === 'right' && <AlignRight className="w-3.5 h-3.5" />}
                </button>
              ))}
            </div>

            <label className="flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 cursor-pointer">
              <span className="text-[11px] text-slate-500">Color</span>
              <input
                type="color"
                value={color}
                onChange={(e) => updateText({ color: e.target.value }, { textColor: e.target.value })}
                className="w-4 h-4 border-0 p-0 bg-transparent cursor-pointer"
              />
            </label>

            <div className="flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
              <span className="text-[11px] text-slate-500">Fill</span>
              <button
                onClick={() => updateText({ backgroundColor: 'transparent' }, { textBgColor: 'transparent' })}
                className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${bgColor === 'transparent' ? 'bg-brand-100 text-brand-700' : 'text-slate-500 hover:bg-slate-100'}`}
              >
                None
              </button>
              <input
                type="color"
                value={bgColor === 'transparent' ? '#ffffff' : bgColor}
                onChange={(e) =>
                  updateText({ backgroundColor: e.target.value }, { textBgColor: e.target.value })
                }
                className="w-4 h-4 border-0 p-0 bg-transparent cursor-pointer"
                title="Background fill color"
              />
            </div>

            <button
              onClick={onToggleTextHints}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-semibold transition ${
                showTextHints
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-700 dark:bg-emerald-950/60 dark:border-emerald-700 dark:text-emerald-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
              title="Highlight clickable existing PDF text blocks"
            >
              <Sparkles className="w-3 h-3" />
              Existing Text Boxes: {showTextHints ? 'ON' : 'OFF'}
            </button>
          </>
        );
      })()}

      {/* SHAPE PROPERTIES */}
      {mode === 'shape' && (() => {
        const sEl = selectedElement?.type === 'shape' ? (selectedElement as ShapeElement) : null;
        const kind = sEl ? sEl.shapeKind : defaults.shapeKind;
        const strokeColor = sEl ? sEl.strokeColor : defaults.strokeColor;
        const fillColor = sEl ? sEl.fillColor : defaults.fillColor;
        const strokeWidth = sEl ? sEl.strokeWidth : defaults.strokeWidth;
        const dashed = sEl ? Boolean(sEl.dashed) : defaults.dashed;

        const updateShape = (patch: Partial<ShapeElement>, defPatch: Partial<ToolDefaults>) => {
          onChangeDefaults(defPatch);
          if (sEl) onUpdateElement(sEl.id, patch);
        };

        const shapes: Array<{ id: ShapeKind; label: string; icon: React.ReactNode }> = [
          { id: 'rectangle', label: 'Rect', icon: <Square className="w-3.5 h-3.5" /> },
          { id: 'ellipse', label: 'Ellipse', icon: <Circle className="w-3.5 h-3.5" /> },
          { id: 'line', label: 'Line', icon: <Minus className="w-3.5 h-3.5" /> },
          { id: 'arrow', label: 'Arrow', icon: <ArrowRight className="w-3.5 h-3.5" /> },
          { id: 'check', label: 'Check', icon: <Check className="w-3.5 h-3.5" /> },
          { id: 'cross', label: 'Cross', icon: <X className="w-3.5 h-3.5" /> },
          { id: 'star', label: 'Star', icon: <Star className="w-3.5 h-3.5" /> },
        ];

        return (
          <>
            <div className="flex items-center gap-0.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md p-0.5">
              {shapes.map((sh) => (
                <button
                  key={sh.id}
                  onClick={() => updateShape({ shapeKind: sh.id }, { shapeKind: sh.id })}
                  className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium ${
                    kind === sh.id
                      ? 'bg-brand-600 text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  {sh.icon}
                  <span className="hidden md:inline">{sh.label}</span>
                </button>
              ))}
            </div>

            <label className="flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
              <span className="text-[11px] text-slate-500">Stroke</span>
              <input
                type="color"
                value={strokeColor}
                onChange={(e) => updateShape({ strokeColor: e.target.value }, { strokeColor: e.target.value })}
                className="w-4 h-4 border-0 bg-transparent cursor-pointer"
              />
            </label>

            <div className="flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
              <span className="text-[11px] text-slate-500">Fill</span>
              <button
                onClick={() => updateShape({ fillColor: 'transparent' }, { fillColor: 'transparent' })}
                className={`px-1.5 py-0.5 rounded text-[10px] ${fillColor === 'transparent' ? 'bg-brand-100 text-brand-700 font-semibold' : 'text-slate-500'}`}
              >
                None
              </button>
              <input
                type="color"
                value={fillColor === 'transparent' ? '#dbeafe' : fillColor}
                onChange={(e) => updateShape({ fillColor: e.target.value }, { fillColor: e.target.value })}
                className="w-4 h-4 border-0 bg-transparent cursor-pointer"
              />
            </div>

            <div className="flex items-center gap-1.5 px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
              <span className="text-[11px] text-slate-500">Width</span>
              <input
                type="number"
                min={1}
                max={20}
                value={strokeWidth}
                onChange={(e) => {
                  const v = Math.max(1, Math.min(20, Number(e.target.value) || 2));
                  updateShape({ strokeWidth: v }, { strokeWidth: v });
                }}
                className="w-10 text-center bg-transparent outline-none font-semibold"
              />
            </div>

            <button
              onClick={() => updateShape({ dashed: !dashed }, { dashed: !dashed })}
              className={`px-2 py-1 rounded-md border text-[11px] font-semibold ${
                dashed
                  ? 'bg-brand-100 border-brand-300 text-brand-700'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              Dashed
            </button>
          </>
        );
      })()}

      {/* HIGHLIGHT / MARKUP PROPERTIES */}
      {mode === 'highlight' && (() => {
        const hEl = selectedElement?.type === 'highlight' ? (selectedElement as HighlightElement) : null;
        const mk = hEl ? hEl.markupKind : defaults.markupKind;
        const col = hEl ? hEl.color : defaults.highlightColor;
        const updateH = (patch: Partial<HighlightElement>, defPatch: Partial<ToolDefaults>) => {
          onChangeDefaults(defPatch);
          if (hEl) onUpdateElement(hEl.id, patch);
        };
        return (
          <>
            <div className="flex items-center gap-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md p-0.5">
              {(['highlight', 'underline', 'strikethrough'] as const).map((k) => (
                <button
                  key={k}
                  onClick={() => updateH({ markupKind: k }, { markupKind: k })}
                  className={`px-2.5 py-1 rounded capitalize text-[11px] font-semibold ${
                    mk === k ? 'bg-brand-600 text-white' : 'hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  {k}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1.5">
              {HIGHLIGHT_PRESETS.map((c) => (
                <button
                  key={c}
                  onClick={() => updateH({ color: c }, { highlightColor: c })}
                  style={{ backgroundColor: c }}
                  className={`w-5 h-5 rounded-full border-2 ${col === c ? 'border-slate-900 scale-110' : 'border-slate-300'}`}
                />
              ))}
              <input
                type="color"
                value={col}
                onChange={(e) => updateH({ color: e.target.value }, { highlightColor: e.target.value })}
                className="w-5 h-5 border-0 bg-transparent cursor-pointer"
              />
            </div>
            <span className="text-slate-500 hidden md:inline">Drag across any text to mark up</span>
          </>
        );
      })()}

      {/* FREEHAND DRAW PROPERTIES */}
      {mode === 'draw' && (() => {
        const dEl = selectedElement?.type === 'draw' ? (selectedElement as DrawElement) : null;
        const col = dEl ? dEl.strokeColor : defaults.drawColor;
        const width = dEl ? dEl.strokeWidth : defaults.drawWidth;
        const updateD = (patch: Partial<DrawElement>, defPatch: Partial<ToolDefaults>) => {
          onChangeDefaults(defPatch);
          if (dEl) onUpdateElement(dEl.id, patch);
        };
        return (
          <>
            <span className="font-semibold text-slate-600 dark:text-slate-300">Freehand Ink:</span>
            <div className="flex items-center gap-1">
              {COLOR_PRESETS.slice(0, 6).map((c) => (
                <button
                  key={c}
                  onClick={() => updateD({ strokeColor: c }, { drawColor: c })}
                  style={{ backgroundColor: c }}
                  className={`w-5 h-5 rounded-full border-2 ${col === c ? 'border-brand-500 scale-110' : 'border-slate-300'}`}
                />
              ))}
              <input
                type="color"
                value={col}
                onChange={(e) => updateD({ strokeColor: e.target.value }, { drawColor: e.target.value })}
                className="w-5 h-5 cursor-pointer"
              />
            </div>
            <div className="flex items-center gap-1.5 ml-2">
              <span className="text-slate-500">Thickness:</span>
              <input
                type="range"
                min={1}
                max={16}
                step={0.5}
                value={width}
                onChange={(e) => {
                  const v = parseFloat(e.target.value);
                  updateD({ strokeWidth: v }, { drawWidth: v });
                }}
                className="w-24 accent-brand-600"
              />
              <span className="font-semibold w-8">{width}px</span>
            </div>
          </>
        );
      })()}

      {/* WHITEOUT PROPERTIES */}
      {mode === 'whiteout' && (() => {
        const wEl = selectedElement?.type === 'whiteout' ? (selectedElement as WhiteoutElement) : null;
        const col = wEl ? wEl.fillColor : defaults.whiteoutColor;
        return (
          <>
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              Whiteout Eraser:
            </span>
            <label className="flex items-center gap-1.5 px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
              <span className="text-slate-500">Cover Color</span>
              <input
                type="color"
                value={col}
                onChange={(e) => {
                  onChangeDefaults({ whiteoutColor: e.target.value });
                  if (wEl) onUpdateElement(wEl.id, { fillColor: e.target.value });
                }}
                className="w-5 h-5 cursor-pointer"
              />
            </label>
            <span className="text-slate-500">Drag a box over content to cleanly cover it</span>
          </>
        );
      })()}

      {/* REDACT PROPERTIES */}
      {mode === 'redact' && (() => {
        const rEl = selectedElement?.type === 'redact' ? (selectedElement as RedactElement) : null;
        const label = rEl ? rEl.label ?? '' : defaults.redactLabel;
        return (
          <>
            <span className="font-semibold text-rose-600 dark:text-rose-400">Blackout Redact:</span>
            <input
              type="text"
              placeholder="Optional stamp (e.g. REDACTED)"
              value={label}
              onChange={(e) => {
                onChangeDefaults({ redactLabel: e.target.value });
                if (rEl) onUpdateElement(rEl.id, { label: e.target.value });
              }}
              className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs w-48"
            />
            <span className="text-slate-500">Drag over sensitive text to permanently obscure it</span>
          </>
        );
      })()}

      {/* LINK PROPERTIES */}
      {mode === 'link' && (() => {
        const lEl = selectedElement?.type === 'link' ? (selectedElement as LinkElement) : null;
        if (!lEl) {
          return (
            <span className="text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
              <ExternalLink className="w-3.5 h-3.5 text-brand-600" />
              Drag a rectangle over text or an area to add a clickable URL or internal page jump link
            </span>
          );
        }
        return (
          <>
            <div className="flex items-center bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md p-0.5">
              <button
                onClick={() => onUpdateElement(lEl.id, { linkKind: 'url' })}
                className={`px-2 py-1 rounded text-[11px] font-semibold ${lEl.linkKind === 'url' ? 'bg-brand-600 text-white' : ''}`}
              >
                External URL
              </button>
              <button
                onClick={() => onUpdateElement(lEl.id, { linkKind: 'page' })}
                className={`px-2 py-1 rounded text-[11px] font-semibold ${lEl.linkKind === 'page' ? 'bg-brand-600 text-white' : ''}`}
              >
                Go to Page
              </button>
            </div>
            {lEl.linkKind === 'url' ? (
              <input
                type="url"
                value={lEl.url}
                placeholder="https://example.com"
                onChange={(e) => onUpdateElement(lEl.id, { url: e.target.value })}
                className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 w-64 text-xs"
              />
            ) : (
              <label className="flex items-center gap-1.5">
                <span className="text-slate-500">Target Page:</span>
                <input
                  type="number"
                  min={1}
                  max={Math.max(1, pageCount)}
                  value={lEl.targetPage}
                  onChange={(e) =>
                    onUpdateElement(lEl.id, {
                      targetPage: Math.max(1, Math.min(pageCount, Number(e.target.value) || 1)),
                    })
                  }
                  className="w-16 px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-center font-semibold"
                />
              </label>
            )}
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(lEl.showBorder)}
                onChange={(e) => onUpdateElement(lEl.id, { showBorder: e.target.checked })}
                className="accent-brand-600"
              />
              <span>Visible Border</span>
            </label>
          </>
        );
      })()}

      {/* FORM PROPERTIES */}
      {mode === 'form' && (() => {
        const fEl = selectedElement?.type === 'form' ? (selectedElement as FormElement) : null;
        const kind = fEl ? fEl.fieldKind : defaults.formFieldKind;
        const kinds: Array<{ id: FormFieldKind; label: string }> = [
          { id: 'text', label: 'Text Field' },
          { id: 'textarea', label: 'Multiline' },
          { id: 'checkbox', label: 'Checkbox' },
          { id: 'radio', label: 'Radio' },
          { id: 'dropdown', label: 'Dropdown' },
        ];
        return (
          <>
            <div className="flex items-center bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md p-0.5">
              {kinds.map((k) => (
                <button
                  key={k.id}
                  onClick={() => {
                    onChangeDefaults({ formFieldKind: k.id });
                    if (fEl) onUpdateElement(fEl.id, { fieldKind: k.id });
                  }}
                  className={`px-2 py-1 rounded text-[11px] font-semibold ${
                    kind === k.id ? 'bg-brand-600 text-white' : 'hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  {k.label}
                </button>
              ))}
            </div>
            {fEl ? (
              <>
                <input
                  type="text"
                  value={fEl.fieldName}
                  onChange={(e) => onUpdateElement(fEl.id, { fieldName: e.target.value })}
                  placeholder="Field name"
                  className="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 w-32"
                />
                {(fEl.fieldKind === 'text' || fEl.fieldKind === 'textarea') && (
                  <input
                    type="text"
                    value={fEl.value}
                    onChange={(e) => onUpdateElement(fEl.id, { value: e.target.value })}
                    placeholder="Default text value"
                    className="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 w-40"
                  />
                )}
                {(fEl.fieldKind === 'checkbox' || fEl.fieldKind === 'radio') && (
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={fEl.checked}
                      onChange={(e) => onUpdateElement(fEl.id, { checked: e.target.checked })}
                      className="accent-brand-600"
                    />
                    <span>Checked</span>
                  </label>
                )}
                {fEl.fieldKind === 'dropdown' && (
                  <input
                    type="text"
                    value={fEl.options.join(', ')}
                    onChange={(e) =>
                      onUpdateElement(fEl.id, {
                        options: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                      })
                    }
                    placeholder="Option 1, Option 2, Option 3"
                    className="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 w-52"
                  />
                )}
              </>
            ) : (
              <span className="text-slate-500">Click anywhere on a page to place an interactive PDF form field</span>
            )}
          </>
        );
      })()}

      {/* SELECT / OTHER MODES */}
      {(mode === 'select' || mode === 'comment' || mode === 'crop' || mode === 'image' || mode === 'sign' || mode === 'signature') && (
        <span className="text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
          {mode === 'select' && (
            <>
              <FileText className="w-3.5 h-3.5 text-brand-600" />
              Click any overlay element to select, move, resize, or double-click text to edit. Switch to{' '}
              <strong className="text-slate-900 dark:text-white">Text (T)</strong> to edit existing PDF text directly.
            </>
          )}
          {mode === 'comment' && (
            <>
              <Highlighter className="w-3.5 h-3.5 text-amber-500" />
              Click anywhere on the page to drop a sticky comment note.
            </>
          )}
          {mode === 'crop' && (
            <>
              <Type className="w-3.5 h-3.5 text-brand-600" />
              Drag a crop rectangle on any page to set its crop margins (exported directly into the PDF CropBox).
            </>
          )}
          {(mode === 'image' || mode === 'sign' || mode === 'signature') && (
            <span>Drag handles to resize or move freely. Hold Shift to keep proportions crisp.</span>
          )}
        </span>
      )}

      {renderCommonActions()}
    </div>
  );
};
