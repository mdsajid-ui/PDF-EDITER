import React, { useRef, useState } from 'react';
import {
  X,
  FilePlus2,
  LayoutTemplate,
  Image as ImageIcon,
  FileCode2,
  Upload,
  Trash2,
  ArrowUp,
  ArrowDown,
  Loader2,
} from 'lucide-react';
import {
  PAGE_SIZES,
  PageSizeKey,
  TemplateId,
  createBlankPdf,
  createPdfFromImages,
  createPdfFromMarkdown,
  createTemplatePdf,
} from '../../utils/pdfCreator';
import { fileToDataUrl } from '../../utils/helpers';

interface CreatePdfModalProps {
  initialTab?: 'blank' | 'templates' | 'images' | 'markdown';
  onClose: () => void;
  onCreatedPdf: (bytes: Uint8Array, filename: string) => void;
}

const TEMPLATES: Array<{
  id: TemplateId;
  title: string;
  desc: string;
  badge: string;
  color: string;
}> = [
  {
    id: 'resume',
    title: 'Executive Resume / CV',
    desc: 'Modern header banner, experience timeline, skills & education blocks.',
    badge: 'Career',
    color: 'from-slate-800 to-emerald-800',
  },
  {
    id: 'invoice',
    title: 'Business Invoice',
    desc: 'Itemized billing table, client details, totals & payment terms.',
    badge: 'Finance',
    color: 'from-emerald-600 to-teal-700',
  },
  {
    id: 'certificate',
    title: 'Certificate of Achievement',
    desc: 'Landscape classic gold-framed award certificate with signature lines.',
    badge: 'Award',
    color: 'from-amber-600 to-emerald-800',
  },
  {
    id: 'letterhead',
    title: 'Formal Letterhead',
    desc: 'Clean corporate header & footer ready for official correspondence.',
    badge: 'Business',
    color: 'from-blue-800 to-slate-900',
  },
  {
    id: 'agenda',
    title: 'Meeting Agenda & Notes',
    desc: 'Structured time-slotted meeting plan with action item lines.',
    badge: 'Productivity',
    color: 'from-indigo-600 to-cyan-700',
  },
  {
    id: 'lined',
    title: 'Lined Notebook Paper',
    desc: 'Classic ruled notebook sheet with red margin line for handwriting.',
    badge: 'Notes',
    color: 'from-sky-500 to-blue-600',
  },
  {
    id: 'grid',
    title: 'Engineering Grid Paper',
    desc: 'Precision 20pt graph paper for diagrams, sketches & wireframes.',
    badge: 'Design',
    color: 'from-slate-600 to-slate-800',
  },
  {
    id: 'demo',
    title: 'Interactive Demo PDF',
    desc: '2-page guided sample PDF designed to test every editing tool.',
    badge: 'Sample',
    color: 'from-brand-500 to-brand-700',
  },
];

const DEFAULT_MD = `# Project Proposal

## Executive Overview
Welcome to **PDFCraft Studio**! Everything you write here is converted into a crisp, native multi-page PDF with real selectable vector text.

## Key Deliverables
- Interactive client-side PDF editing & in-place text replacement
- Digital signatures, AcroForm builder, and whiteout / redaction
- Zero server uploads — 100% private browser document engine

---

### Next Steps
Click **Generate & Open in Editor** below to create this PDF and customize it further with images, shapes, or signatures.`;

export const CreatePdfModal: React.FC<CreatePdfModalProps> = ({
  initialTab = 'templates',
  onClose,
  onCreatedPdf,
}) => {
  const [tab, setTab] = useState<'blank' | 'templates' | 'images' | 'markdown'>(initialTab);
  const [busy, setBusy] = useState(false);

  // Blank options
  const [size, setSize] = useState<PageSizeKey>('A4');
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('portrait');
  const [pageCount, setPageCount] = useState(1);
  const [bgColor, setBgColor] = useState('#ffffff');
  const [docName, setDocName] = useState('new-document.pdf');

  // Images options
  const [images, setImages] = useState<Array<{ id: string; name: string; dataUrl: string }>>([]);
  const [imgPageSize, setImgPageSize] = useState<'fit' | PageSizeKey>('A4');
  const [imgMargin, setImgMargin] = useState(24);
  const imgInputRef = useRef<HTMLInputElement>(null);

  // Markdown options
  const [mdTitle, setMdTitle] = useState('Project Proposal');
  const [mdBody, setMdBody] = useState(DEFAULT_MD);
  const [mdSize, setMdSize] = useState<PageSizeKey>('A4');

  const handleCreateBlank = async () => {
    setBusy(true);
    try {
      const bytes = await createBlankPdf({ size, orientation, pageCount, backgroundColor: bgColor });
      const finalName = docName.toLowerCase().endsWith('.pdf') ? docName : `${docName}.pdf`;
      onCreatedPdf(bytes, finalName);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const handleCreateTemplate = async (id: TemplateId) => {
    setBusy(true);
    try {
      const { bytes, filename } = await createTemplatePdf(id);
      onCreatedPdf(bytes, filename);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const handleUploadImages = async (files: FileList | null) => {
    if (!files) return;
    const loaded: Array<{ id: string; name: string; dataUrl: string }> = [];
    for (const file of Array.from(files)) {
      if (!file.type.startsWith('image/')) continue;
      const dataUrl = await fileToDataUrl(file);
      loaded.push({ id: `${Date.now()}_${Math.random()}`, name: file.name, dataUrl });
    }
    setImages((prev) => [...prev, ...loaded]);
  };

  const handleCreateFromImages = async () => {
    if (images.length === 0) return;
    setBusy(true);
    try {
      const bytes = await createPdfFromImages(images, {
        pageSize: imgPageSize,
        marginPt: imgMargin,
      });
      onCreatedPdf(bytes, 'images-document.pdf');
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const handleCreateFromMarkdown = async () => {
    setBusy(true);
    try {
      const bytes = await createPdfFromMarkdown(mdTitle, mdBody, mdSize);
      const slug = (mdTitle || 'document').toLowerCase().replace(/[^a-z0-9]+/g, '-');
      onCreatedPdf(bytes, `${slug}.pdf`);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-3xl max-h-[90vh] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl flex flex-col overflow-hidden animate-modal">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <FilePlus2 className="w-5 h-5 text-brand-600" />
              PDF Creator Studio
            </h2>
            <p className="text-xs text-slate-500">
              Create a brand-new PDF from scratch, templates, images, or Markdown text
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="px-5 pt-3 border-b border-slate-200 dark:border-slate-800 flex gap-2 overflow-x-auto">
          {[
            { id: 'templates', label: 'Templates', icon: <LayoutTemplate className="w-4 h-4" /> },
            { id: 'blank', label: 'Blank Document', icon: <FilePlus2 className="w-4 h-4" /> },
            { id: 'images', label: 'Images to PDF', icon: <ImageIcon className="w-4 h-4" /> },
            { id: 'markdown', label: 'Text / Markdown to PDF', icon: <FileCode2 className="w-4 h-4" /> },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id as typeof tab)}
              className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold border-b-2 whitespace-nowrap transition ${
                tab === t.id
                  ? 'border-brand-600 text-brand-600 dark:text-brand-400'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {tab === 'templates' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  disabled={busy}
                  onClick={() => handleCreateTemplate(tpl.id)}
                  className="group text-left rounded-xl border border-slate-200 dark:border-slate-700 hover:border-brand-500 overflow-hidden bg-slate-50/50 dark:bg-slate-800/40 hover:shadow-md transition flex flex-col"
                >
                  <div className={`h-14 bg-gradient-to-r ${tpl.color} px-4 flex items-center justify-between`}>
                    <span className="text-white font-bold text-sm">{tpl.title}</span>
                    <span className="px-2 py-0.5 rounded-full bg-white/20 text-white text-[10px] font-bold">
                      {tpl.badge}
                    </span>
                  </div>
                  <div className="p-3.5 flex-1 flex flex-col justify-between">
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {tpl.desc}
                    </p>
                    <span className="mt-2.5 text-[11px] font-bold text-brand-600 dark:text-brand-400 group-hover:underline">
                      Use Template &amp; Edit →
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}

          {tab === 'blank' && (
            <div className="space-y-4 max-w-lg mx-auto">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Document Name
                </label>
                <input
                  type="text"
                  value={docName}
                  onChange={(e) => setDocName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Page Size
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {(Object.keys(PAGE_SIZES) as PageSizeKey[]).map((key) => {
                    const spec = PAGE_SIZES[key];
                    return (
                      <button
                        key={key}
                        onClick={() => setSize(key)}
                        className={`p-2.5 rounded-xl border text-left transition ${
                          size === key
                            ? 'border-brand-600 bg-brand-50 dark:bg-brand-950/40'
                            : 'border-slate-200 dark:border-slate-700 hover:border-slate-300'
                        }`}
                      >
                        <div className="text-xs font-bold">{spec.label}</div>
                        <div className="text-[10px] text-slate-500">{spec.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Orientation
                  </label>
                  <select
                    value={orientation}
                    onChange={(e) => setOrientation(e.target.value as 'portrait' | 'landscape')}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold"
                  >
                    <option value="portrait">Portrait</option>
                    <option value="landscape">Landscape</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Pages
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={pageCount}
                    onChange={(e) => setPageCount(Math.max(1, Math.min(50, Number(e.target.value) || 1)))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Paper Color
                  </label>
                  <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
                    <input
                      type="color"
                      value={bgColor}
                      onChange={(e) => setBgColor(e.target.value)}
                      className="w-6 h-6 border-0 bg-transparent cursor-pointer"
                    />
                    <span className="text-xs font-mono uppercase">{bgColor}</span>
                  </div>
                </div>
              </div>

              <button
                disabled={busy}
                onClick={handleCreateBlank}
                className="w-full py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-sm shadow-sm flex items-center justify-center gap-2 transition"
              >
                {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                Create Blank PDF &amp; Open Editor
              </button>
            </div>
          )}

          {tab === 'images' && (
            <div className="space-y-4">
              <div
                onClick={() => imgInputRef.current?.click()}
                className="border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-brand-500 rounded-xl p-6 text-center cursor-pointer transition"
              >
                <input
                  ref={imgInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => handleUploadImages(e.target.files)}
                />
                <Upload className="w-7 h-7 mx-auto text-brand-600 mb-2" />
                <div className="text-sm font-bold">Click to add PNG, JPG, or WebP images</div>
                <div className="text-xs text-slate-500 mt-0.5">Each image becomes a high-resolution PDF page</div>
              </div>

              {images.length > 0 && (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 max-h-52 overflow-y-auto p-1">
                    {images.map((img, idx) => (
                      <div
                        key={img.id}
                        className="relative rounded-lg border border-slate-200 dark:border-slate-700 p-1.5 bg-slate-50 dark:bg-slate-800"
                      >
                        <img
                          src={img.dataUrl}
                          alt={img.name}
                          className="w-full h-24 object-contain bg-white rounded"
                        />
                        <div className="mt-1 flex items-center justify-between text-[10px]">
                          <span className="truncate font-semibold max-w-[70px]">{idx + 1}. {img.name}</span>
                          <div className="flex items-center gap-0.5">
                            <button
                              disabled={idx === 0}
                              onClick={() => {
                                const next = [...images];
                                [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                                setImages(next);
                              }}
                              className="p-0.5 hover:bg-slate-200 rounded disabled:opacity-30"
                            >
                              <ArrowUp className="w-3 h-3" />
                            </button>
                            <button
                              disabled={idx === images.length - 1}
                              onClick={() => {
                                const next = [...images];
                                [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
                                setImages(next);
                              }}
                              className="p-0.5 hover:bg-slate-200 rounded disabled:opacity-30"
                            >
                              <ArrowDown className="w-3 h-3" />
                            </button>
                            <button
                              onClick={() => setImages((prev) => prev.filter((i) => i.id !== img.id))}
                              className="p-0.5 text-red-500 hover:bg-red-100 rounded"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <label className="text-xs font-semibold flex items-center gap-2">
                      Page Fit:
                      <select
                        value={imgPageSize}
                        onChange={(e) => setImgPageSize(e.target.value as 'fit' | PageSizeKey)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                      >
                        <option value="fit">Fit Page to Image</option>
                        <option value="A4">A4 Standard</option>
                        <option value="Letter">US Letter</option>
                      </select>
                    </label>
                    <label className="text-xs font-semibold flex items-center gap-2">
                      Margin (pt):
                      <input
                        type="number"
                        min={0}
                        max={80}
                        value={imgMargin}
                        onChange={(e) => setImgMargin(Number(e.target.value) || 0)}
                        className="w-16 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-center"
                      />
                    </label>
                    <button
                      disabled={busy}
                      onClick={handleCreateFromImages}
                      className="ml-auto px-5 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      Convert {images.length} Image{images.length > 1 ? 's' : ''} to PDF
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {tab === 'markdown' && (
            <div className="space-y-3">
              <div className="flex gap-3">
                <div className="flex-1">
                  <label className="block text-xs font-bold mb-1">Document Title</label>
                  <input
                    type="text"
                    value={mdTitle}
                    onChange={(e) => setMdTitle(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                  />
                </div>
                <div className="w-36">
                  <label className="block text-xs font-bold mb-1">Page Size</label>
                  <select
                    value={mdSize}
                    onChange={(e) => setMdSize(e.target.value as PageSizeKey)}
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold"
                  >
                    <option value="A4">A4</option>
                    <option value="Letter">US Letter</option>
                    <option value="Legal">US Legal</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">
                  Content (Supports # Headings, - Bullet Lists, --- Dividers)
                </label>
                <textarea
                  rows={11}
                  value={mdBody}
                  onChange={(e) => setMdBody(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-xs leading-relaxed outline-none focus:border-brand-500"
                />
              </div>
              <div className="flex justify-end">
                <button
                  disabled={busy}
                  onClick={handleCreateFromMarkdown}
                  className="px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold inline-flex items-center gap-2"
                >
                  {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                  Generate &amp; Open in Editor
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
