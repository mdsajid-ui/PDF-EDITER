import React, { useRef, useState } from 'react';
import {
  FileText,
  Upload,
  FilePlus2,
  Sparkles,
  Layers,
  Scissors,
  PenTool,
  Image as ImageIcon,
  FileImage,
  ShieldCheck,
  Stamp,
  Minimize2,
  FormInput,
  Type,
  Eraser,
  Moon,
  Sun,
  CheckCircle2,
  Lock,
  Zap,
} from 'lucide-react';
import type { ToolkitTab } from '../types/pdf';

interface HomeScreenProps {
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onUploadPdf: (file: File) => void;
  onOpenCreateModal: (initialTab?: 'blank' | 'templates' | 'images' | 'markdown') => void;
  onLoadDemoPdf: () => void;
  onOpenStandaloneTool: (tab: ToolkitTab) => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  darkMode,
  onToggleDarkMode,
  onUploadPdf,
  onOpenCreateModal,
  onLoadDemoPdf,
  onOpenStandaloneTool,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const pdf = Array.from(files).find(
      (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')
    );
    if (pdf) onUploadPdf(pdf);
  };

  const toolCards: Array<{
    title: string;
    desc: string;
    icon: React.ReactNode;
    accent: string;
    onClick: () => void;
    badge?: string;
  }> = [
    {
      title: 'Edit Existing PDF',
      desc: 'Click existing text to edit in-place, replace words, add images, links & shapes.',
      icon: <Type className="w-5 h-5" />,
      accent: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
      onClick: () => fileInputRef.current?.click(),
      badge: 'Popular',
    },
    {
      title: 'Create New PDF',
      desc: 'Build from scratch, professional templates (Resume, Invoice, Certificate) or Markdown.',
      icon: <FilePlus2 className="w-5 h-5" />,
      accent: 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300',
      onClick: () => onOpenCreateModal('templates'),
      badge: 'Creator',
    },
    {
      title: 'Merge PDFs',
      desc: 'Combine multiple PDF documents in custom page order into one unified file.',
      icon: <Layers className="w-5 h-5" />,
      accent: 'bg-violet-50 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300',
      onClick: () => onOpenStandaloneTool('merge'),
    },
    {
      title: 'Images to PDF',
      desc: 'Convert PNG, JPG, or WebP images into a clean, print-ready multi-page PDF.',
      icon: <ImageIcon className="w-5 h-5" />,
      accent: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
      onClick: () => onOpenCreateModal('images'),
    },
    {
      title: 'Sign PDF',
      desc: 'Draw, type in calligraphy, or upload a signature with automatic background cleanup.',
      icon: <PenTool className="w-5 h-5" />,
      accent: 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
      onClick: () => fileInputRef.current?.click(),
    },
    {
      title: 'Interactive Forms',
      desc: 'Place fillable AcroForm text inputs, checkboxes, radio groups & dropdown menus.',
      icon: <FormInput className="w-5 h-5" />,
      accent: 'bg-cyan-50 text-cyan-700 dark:bg-cyan-950/60 dark:text-cyan-300',
      onClick: () => fileInputRef.current?.click(),
    },
    {
      title: 'Whiteout & Redact',
      desc: 'Erase unwanted marks with color-matched whiteout or black out sensitive info.',
      icon: <Eraser className="w-5 h-5" />,
      accent: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
      onClick: () => fileInputRef.current?.click(),
    },
    {
      title: 'Split & Extract',
      desc: 'Extract exact page ranges or split a large PDF into chunked files in a ZIP.',
      icon: <Scissors className="w-5 h-5" />,
      accent: 'bg-orange-50 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300',
      onClick: () => fileInputRef.current?.click(),
    },
    {
      title: 'PDF to Images',
      desc: 'Export pages as crisp 300-DPI PNG or JPG files individually or as a ZIP archive.',
      icon: <FileImage className="w-5 h-5" />,
      accent: 'bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300',
      onClick: () => fileInputRef.current?.click(),
    },
    {
      title: 'Watermark & Headers',
      desc: 'Stamp tiled/diagonal watermarks, page numbers, dates & Bates headers across pages.',
      icon: <Stamp className="w-5 h-5" />,
      accent: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300',
      onClick: () => fileInputRef.current?.click(),
    },
    {
      title: 'Compress & Optimize',
      desc: 'Shrink heavy PDFs with adjustable image quality & optional grayscale output.',
      icon: <Minimize2 className="w-5 h-5" />,
      accent: 'bg-lime-50 text-lime-700 dark:bg-lime-950/60 dark:text-lime-300',
      onClick: () => fileInputRef.current?.click(),
    },
    {
      title: 'Interactive Demo',
      desc: 'Launch a rich 2-page sample PDF immediately to test every single editing tool.',
      icon: <Sparkles className="w-5 h-5" />,
      accent: 'bg-brand-50 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300',
      onClick: onLoadDemoPdf,
      badge: '1-Click',
    },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-b from-white via-slate-50 to-slate-100 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 backdrop-blur-md bg-white/85 dark:bg-slate-950/85 border-b border-slate-200/80 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 text-white flex items-center justify-center shadow-md shadow-brand-600/25">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold tracking-tight text-lg leading-none">
                  PDFCraft <span className="text-brand-600 dark:text-brand-400">Studio</span>
                </span>
                <span className="hidden sm:inline-flex text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-brand-100 text-brand-700 dark:bg-brand-900/60 dark:text-brand-300">
                  Pro Suite
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight">
                Edit &amp; Create Any PDF — 100% Private Browser Engine
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              onClick={() => onOpenCreateModal('blank')}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
            >
              <FilePlus2 className="w-4 h-4 text-brand-600" />
              Create PDF
            </button>
            <button
              onClick={onLoadDemoPdf}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold rounded-lg bg-brand-600 hover:bg-brand-700 text-white shadow-sm transition"
            >
              <Sparkles className="w-4 h-4" />
              Try Demo PDF
            </button>
            <button
              onClick={onToggleDarkMode}
              title="Toggle theme"
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-600" />}
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 pt-10 pb-16">
        <div className="text-center max-w-3xl mx-auto mb-8">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-50 dark:bg-brand-950/60 border border-brand-200/80 dark:border-brand-800 text-brand-700 dark:text-brand-300 text-xs font-semibold mb-4">
            <ShieldCheck className="w-3.5 h-3.5" />
            Zero Uploads to Servers — Your PDFs Stay 100% Private on Your Device
          </div>
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight mb-3">
            The Complete <span className="text-brand-600 dark:text-brand-400">PDF Editor</span> &amp;{' '}
            <span className="text-brand-600 dark:text-brand-400">Creator</span>
          </h1>
          <p className="text-base sm:text-lg text-slate-600 dark:text-slate-400">
            Edit existing PDF text directly in place, create documents from templates or Markdown,
            fill &amp; build interactive forms, sign, annotate, merge, split, and export with zero limits.
          </p>
        </div>

        {/* Sejda-Style Primary Upload Dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            handleFiles(e.dataTransfer.files);
          }}
          className={`relative rounded-2xl border-2 border-dashed transition-all p-8 sm:p-12 text-center bg-white dark:bg-slate-900/90 shadow-lg shadow-slate-200/60 dark:shadow-none ${
            isDragging
              ? 'border-brand-500 bg-brand-50/70 dark:bg-brand-950/30 scale-[1.01]'
              : 'border-slate-300 dark:border-slate-700 hover:border-brand-400'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf,.pdf"
            className="hidden"
            onChange={(e) => handleFiles(e.target.files)}
          />

          <div className="w-16 h-16 mx-auto rounded-2xl bg-brand-50 dark:bg-brand-950/70 text-brand-600 dark:text-brand-400 flex items-center justify-center mb-4">
            <Upload className="w-8 h-8" />
          </div>

          <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-1.5">
            Drop any PDF file here to start editing
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
            Supports multi-page PDFs, existing text editing, forms, scans, and vector drawings
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-sm shadow-md shadow-brand-600/25 transition active:scale-[0.99]"
            >
              <Upload className="w-4 h-4" />
              Upload PDF File
            </button>
            <button
              onClick={() => onOpenCreateModal('blank')}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-100 font-bold text-sm shadow-sm transition active:scale-[0.99]"
            >
              <FilePlus2 className="w-4 h-4" />
              Create New PDF
            </button>
            <button
              onClick={onLoadDemoPdf}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-brand-200 dark:border-brand-800 bg-brand-50/70 dark:bg-brand-950/40 text-brand-700 dark:text-brand-300 hover:bg-brand-100 dark:hover:bg-brand-900/50 font-semibold text-sm transition"
            >
              <Sparkles className="w-4 h-4" />
              Open Interactive Sample
            </button>
          </div>

          <div className="mt-7 pt-5 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-brand-600" />
              100% Client-Side Privacy
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-brand-600" />
              No Watermarks &amp; No Page Limits
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-brand-600" />
              Real ISO 32000 PDF Export
            </span>
          </div>
        </div>

        {/* All Tools Suite Grid */}
        <section className="mt-12">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                Complete PDF Toolkit
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Everything you need to create, edit, sign, organize &amp; convert PDFs in one workspace
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {toolCards.map((card) => (
              <button
                key={card.title}
                onClick={card.onClick}
                className="group text-left p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-brand-400 dark:hover:border-brand-600 hover:shadow-md transition-all flex flex-col gap-2.5"
              >
                <div className="flex items-center justify-between">
                  <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${card.accent}`}>
                    {card.icon}
                  </div>
                  {card.badge && (
                    <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-brand-100 text-brand-700 dark:bg-brand-900/50 dark:text-brand-300">
                      {card.badge}
                    </span>
                  )}
                </div>
                <div>
                  <h4 className="font-bold text-sm text-slate-900 dark:text-white group-hover:text-brand-600 dark:group-hover:text-brand-400 transition">
                    {card.title}
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                    {card.desc}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800 py-5 text-center text-xs text-slate-500 dark:text-slate-400">
        PDFCraft Studio — Engineered with React, TypeScript, PDF.js &amp; pdf-lib. All processing happens securely inside your browser.
      </footer>
    </div>
  );
};
