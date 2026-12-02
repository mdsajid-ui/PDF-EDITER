import React, { useEffect, useRef, useState } from 'react';
import { X, PenTool, Type, Upload, Trash2, RotateCcw, Check } from 'lucide-react';
import type { SavedSignature } from '../../types/pdf';
import {
  fileToDataUrl,
  removeLightBackground,
  trimTransparentCanvas,
  uid,
} from '../../utils/helpers';

interface SignatureModalProps {
  onClose: () => void;
  onApplySignature: (dataUrl: string) => void;
}

const STORAGE_KEY = 'pdfcraft_saved_signatures_v1';

const SIG_FONTS = [
  { id: 'Great Vibes', label: 'Classic Formal', cls: 'font-sig-vibes' },
  { id: 'Dancing Script', label: 'Executive Flow', cls: 'font-sig-dancing' },
  { id: 'Sacramento', label: 'Fine Script', cls: 'font-sig-sacramento' },
  { id: 'Caveat', label: 'Natural Hand', cls: 'font-sig-caveat' },
  { id: 'Pacifico', label: 'Bold Brush', cls: 'font-sig-pacifico' },
];

const INK_COLORS = ['#0f172a', '#1d4ed8', '#b91c1c', '#15803d'];

export const SignatureModal: React.FC<SignatureModalProps> = ({
  onClose,
  onApplySignature,
}) => {
  const [tab, setTab] = useState<'draw' | 'type' | 'upload'>('draw');
  const [inkColor, setInkColor] = useState('#0f172a');
  const [strokeWidth, setStrokeWidth] = useState(3.2);
  const [hasDrawn, setHasDrawn] = useState(false);

  // Typed signature
  const [typedText, setTypedText] = useState('Md Sajid');
  const [selectedFont, setSelectedFont] = useState(SIG_FONTS[0].id);

  // Uploaded signature
  const [uploadedUrl, setUploadedUrl] = useState<string | null>(null);
  const [removeBg, setRemoveBg] = useState(true);
  const fileRef = useRef<HTMLInputElement>(null);

  // Saved signatures library
  const [savedSigs, setSavedSigs] = useState<SavedSignature[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    } catch {
      return [];
    }
  });

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isDrawingRef = useRef(false);
  const lastPtRef = useRef<{ x: number; y: number } | null>(null);

  const persistSaved = (next: SavedSignature[]) => {
    setSavedSigs(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next.slice(0, 8)));
    } catch {
      // ignore storage quota
    }
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = 640;
    canvas.height = 220;
  }, [tab]);

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;
    const pt = getCanvasPoint(e);
    lastPtRef.current = pt;
    setHasDrawn(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !canvasRef.current || !lastPtRef.current) return;
    const ctx = canvasRef.current.getContext('2d')!;
    const pt = getCanvasPoint(e);
    const prev = lastPtRef.current;

    ctx.strokeStyle = inkColor;
    ctx.lineWidth = strokeWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(prev.x, prev.y);
    ctx.quadraticCurveTo(prev.x, prev.y, (prev.x + pt.x) / 2, (prev.y + pt.y) / 2);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();

    lastPtRef.current = pt;
  };

  const handlePointerUp = () => {
    isDrawingRef.current = false;
    lastPtRef.current = null;
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
    setHasDrawn(false);
  };

  const renderTypedSignature = (): string => {
    const canvas = document.createElement('canvas');
    canvas.width = 760;
    canvas.height = 220;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = inkColor;
    ctx.font = `76px "${selectedFont}", cursive`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.fillText(typedText.trim() || 'Signature', canvas.width / 2, canvas.height / 2);
    return trimTransparentCanvas(canvas, 14);
  };

  const handleUploadFile = async (file: File | undefined) => {
    if (!file) return;
    const raw = await fileToDataUrl(file);
    const processed = removeBg ? await removeLightBackground(raw) : raw;
    setUploadedUrl(processed);
  };

  const handleSaveAndUse = () => {
    let dataUrl = '';
    if (tab === 'draw') {
      if (!canvasRef.current || !hasDrawn) return;
      dataUrl = trimTransparentCanvas(canvasRef.current, 12);
    } else if (tab === 'type') {
      if (!typedText.trim()) return;
      dataUrl = renderTypedSignature();
    } else if (tab === 'upload') {
      if (!uploadedUrl) return;
      dataUrl = uploadedUrl;
    }
    if (!dataUrl) return;

    const entry: SavedSignature = {
      id: uid('sig'),
      name: tab === 'type' ? typedText.trim() : `Signature ${savedSigs.length + 1}`,
      dataUrl,
      createdAt: Date.now(),
    };
    persistSaved([entry, ...savedSigs]);
    onApplySignature(dataUrl);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-2xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden animate-modal">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-base font-extrabold flex items-center gap-2">
              <PenTool className="w-5 h-5 text-brand-600" />
              Signature Studio
            </h2>
            <p className="text-xs text-slate-500">
              Draw, type in calligraphy, or upload your signature — saved automatically for reuse
            </p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-5 pt-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex gap-2">
            {[
              { id: 'draw', label: 'Draw', icon: <PenTool className="w-3.5 h-3.5" /> },
              { id: 'type', label: 'Type', icon: <Type className="w-3.5 h-3.5" /> },
              { id: 'upload', label: 'Upload Image', icon: <Upload className="w-3.5 h-3.5" /> },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id as typeof tab)}
                className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold border-b-2 transition ${
                  tab === t.id
                    ? 'border-brand-600 text-brand-600 dark:text-brand-400'
                    : 'border-transparent text-slate-500 hover:text-slate-700'
                }`}
              >
                {t.icon}
                {t.label}
              </button>
            ))}
          </div>

          {tab !== 'upload' && (
            <div className="flex items-center gap-1.5 pb-2">
              {INK_COLORS.map((c) => (
                <button
                  key={c}
                  onClick={() => setInkColor(c)}
                  style={{ backgroundColor: c }}
                  className={`w-5 h-5 rounded-full border-2 ${inkColor === c ? 'border-brand-500 scale-110' : 'border-slate-300'}`}
                />
              ))}
            </div>
          )}
        </div>

        <div className="p-5 space-y-4">
          {tab === 'draw' && (
            <div>
              <div className="relative rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 bg-checker overflow-hidden">
                <canvas
                  ref={canvasRef}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerLeave={handlePointerUp}
                  className="w-full h-48 touch-none cursor-crosshair block"
                />
                {!hasDrawn && (
                  <div className="absolute inset-0 pointer-events-none flex items-center justify-center text-sm text-slate-400 font-medium">
                    Sign smoothly here with mouse, trackpad, or stylus
                  </div>
                )}
              </div>
              <div className="mt-2.5 flex items-center justify-between text-xs">
                <label className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                  Pen Thickness
                  <input
                    type="range"
                    min={1.5}
                    max={8}
                    step={0.5}
                    value={strokeWidth}
                    onChange={(e) => setStrokeWidth(parseFloat(e.target.value))}
                    className="w-28 accent-brand-600"
                  />
                </label>
                <button
                  onClick={clearCanvas}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Clear
                </button>
              </div>
            </div>
          )}

          {tab === 'type' && (
            <div className="space-y-3">
              <input
                type="text"
                value={typedText}
                onChange={(e) => setTypedText(e.target.value)}
                placeholder="Type your full name..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-semibold outline-none focus:border-brand-500"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {SIG_FONTS.map((f) => (
                  <button
                    key={f.id}
                    onClick={() => setSelectedFont(f.id)}
                    className={`p-3 rounded-xl border text-center transition ${
                      selectedFont === f.id
                        ? 'border-brand-600 bg-brand-50/70 dark:bg-brand-950/30 ring-2 ring-brand-500/20'
                        : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 bg-white dark:bg-slate-800'
                    }`}
                  >
                    <div
                      style={{ color: inkColor }}
                      className={`${f.cls} text-3xl leading-snug truncate`}
                    >
                      {typedText || 'Your Signature'}
                    </div>
                    <div className="text-[10px] text-slate-400 mt-1">{f.label}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {tab === 'upload' && (
            <div className="space-y-3">
              <div
                onClick={() => fileRef.current?.click()}
                className="border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-brand-500 rounded-xl p-6 text-center cursor-pointer transition"
              >
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleUploadFile(e.target.files?.[0])}
                />
                {uploadedUrl ? (
                  <img
                    src={uploadedUrl}
                    alt="Uploaded signature"
                    className="max-h-36 mx-auto object-contain bg-checker p-2 rounded-lg"
                  />
                ) : (
                  <>
                    <Upload className="w-7 h-7 mx-auto text-brand-600 mb-2" />
                    <div className="text-sm font-bold">Upload signature scan or photo</div>
                    <div className="text-xs text-slate-500">PNG, JPG, or transparent scan</div>
                  </>
                )}
              </div>
              <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={removeBg}
                  onChange={(e) => setRemoveBg(e.target.checked)}
                  className="accent-brand-600"
                />
                Automatically remove white paper background (transparent ink)
              </label>
            </div>
          )}

          {/* Saved Signatures */}
          {savedSigs.length > 0 && (
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                Saved Signatures (1-Click Stamp)
              </div>
              <div className="flex gap-2 overflow-x-auto pb-1">
                {savedSigs.map((sig) => (
                  <div
                    key={sig.id}
                    className="group relative shrink-0 w-36 h-16 rounded-lg border border-slate-200 dark:border-slate-700 bg-checker p-1.5 flex items-center justify-center cursor-pointer hover:border-brand-500 transition"
                    onClick={() => {
                      onApplySignature(sig.dataUrl);
                      onClose();
                    }}
                  >
                    <img src={sig.dataUrl} alt={sig.name} className="max-h-full max-w-full object-contain" />
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        persistSaved(savedSigs.filter((s) => s.id !== sig.id));
                      }}
                      className="absolute top-1 right-1 p-0.5 rounded bg-white/90 text-red-500 opacity-0 group-hover:opacity-100 shadow"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 flex justify-end gap-2">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            onClick={handleSaveAndUse}
            disabled={(tab === 'draw' && !hasDrawn) || (tab === 'type' && !typedText.trim()) || (tab === 'upload' && !uploadedUrl)}
            className="px-5 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 disabled:opacity-40 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm"
          >
            <Check className="w-4 h-4" />
            Save &amp; Place Signature
          </button>
        </div>
      </div>
    </div>
  );
};
