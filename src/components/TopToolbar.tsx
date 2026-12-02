import React, { useState, useRef, useEffect } from 'react';
import {
  MousePointer2,
  Type,
  Link2,
  FormInput,
  Image as ImageIcon,
  PenTool,
  Eraser,
  ShieldAlert,
  Highlighter,
  Pencil,
  MessageSquarePlus,
  Shapes,
  Crop,
  Undo2,
  Redo2,
  Search,
  LayoutGrid,
  Wrench,
  Download,
  FilePlus2,
  FolderOpen,
  ChevronDown,
  Moon,
  Sun,
  PanelRight,
  FileText,
  Layers,
  Scissors,
  Stamp,
  Heading,
  Minimize2,
  FileImage,
  Info,
} from 'lucide-react';
import type { EditorTool, ToolkitTab } from '../types/pdf';

interface TopToolbarProps {
  filename: string;
  onChangeFilename: (name: string) => void;
  activeTool: EditorTool;
  onSelectTool: (tool: EditorTool) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onToggleFindReplace: () => void;
  showFindReplace: boolean;
  onOpenSignatureModal: () => void;
  onTriggerImageUpload: () => void;
  onOpenPageOrganizer: () => void;
  onOpenToolkit: (tab: ToolkitTab) => void;
  onOpenCreateModal: () => void;
  onUploadNewPdf: () => void;
  onOpenExportModal: () => void;
  onGoHome: () => void;
  showRightPanel: boolean;
  onToggleRightPanel: () => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  editCount: number;
}

export const TopToolbar: React.FC<TopToolbarProps> = ({
  filename,
  onChangeFilename,
  activeTool,
  onSelectTool,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onToggleFindReplace,
  showFindReplace,
  onOpenSignatureModal,
  onTriggerImageUpload,
  onOpenPageOrganizer,
  onOpenToolkit,
  onOpenCreateModal,
  onUploadNewPdf,
  onOpenExportModal,
  onGoHome,
  showRightPanel,
  onToggleRightPanel,
  darkMode,
  onToggleDarkMode,
  editCount,
}) => {
  const [toolsMenuOpen, setToolsMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setToolsMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const primaryTools: Array<{
    id: EditorTool;
    label: string;
    shortcut: string;
    icon: React.ReactNode;
    action?: () => void;
  }> = [
    { id: 'select', label: 'Select', shortcut: 'V', icon: <MousePointer2 className="w-4 h-4" /> },
    { id: 'text', label: 'Text', shortcut: 'T', icon: <Type className="w-4 h-4" /> },
    { id: 'link', label: 'Links', shortcut: 'L', icon: <Link2 className="w-4 h-4" /> },
    { id: 'form', label: 'Forms', shortcut: 'F', icon: <FormInput className="w-4 h-4" /> },
    {
      id: 'image',
      label: 'Images',
      shortcut: 'I',
      icon: <ImageIcon className="w-4 h-4" />,
      action: onTriggerImageUpload,
    },
    {
      id: 'sign',
      label: 'Sign',
      shortcut: 'S',
      icon: <PenTool className="w-4 h-4" />,
      action: onOpenSignatureModal,
    },
    { id: 'whiteout', label: 'Whiteout', shortcut: 'W', icon: <Eraser className="w-4 h-4" /> },
    { id: 'redact', label: 'Redact', shortcut: 'R', icon: <ShieldAlert className="w-4 h-4" /> },
    { id: 'highlight', label: 'Annotate', shortcut: 'H', icon: <Highlighter className="w-4 h-4" /> },
    { id: 'draw', label: 'Draw', shortcut: 'D', icon: <Pencil className="w-4 h-4" /> },
    { id: 'comment', label: 'Note', shortcut: 'N', icon: <MessageSquarePlus className="w-4 h-4" /> },
    { id: 'shape', label: 'Shapes', shortcut: 'O', icon: <Shapes className="w-4 h-4" /> },
    { id: 'crop', label: 'Crop', shortcut: 'C', icon: <Crop className="w-4 h-4" /> },
  ];

  const toolkitItems: Array<{ tab: ToolkitTab; label: string; icon: React.ReactNode; desc: string }> = [
    { tab: 'merge', label: 'Merge PDFs', icon: <Layers className="w-4 h-4 text-violet-600" />, desc: 'Combine multiple PDFs' },
    { tab: 'split', label: 'Split / Extract Pages', icon: <Scissors className="w-4 h-4 text-orange-600" />, desc: 'Extract range or split chunks' },
    { tab: 'watermark', label: 'Watermark', icon: <Stamp className="w-4 h-4 text-indigo-600" />, desc: 'Diagonal or tiled stamps' },
    { tab: 'header-footer', label: 'Header, Footer & Page #', icon: <Heading className="w-4 h-4 text-blue-600" />, desc: 'Bates numbers & dates' },
    { tab: 'compress', label: 'Compress & Optimize', icon: <Minimize2 className="w-4 h-4 text-emerald-600" />, desc: 'Reduce file size' },
    { tab: 'pdf-to-images', label: 'PDF to Images (PNG/JPG)', icon: <FileImage className="w-4 h-4 text-teal-600" />, desc: 'High-DPI images or ZIP' },
    { tab: 'metadata', label: 'Document Properties', icon: <Info className="w-4 h-4 text-slate-600" />, desc: 'Title, author & keywords' },
  ];

  return (
    <header className="z-30 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 shadow-toolbar select-none">
      {/* Row 1: File bar + Actions */}
      <div className="h-12 px-3 flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800/80">
        <div className="flex items-center gap-2 min-w-0">
          <button
            onClick={onGoHome}
            title="Back to Home"
            className="flex items-center gap-1.5 pr-2 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition shrink-0"
          >
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-brand-500 to-brand-700 text-white flex items-center justify-center">
              <FileText className="w-4 h-4" />
            </div>
            <span className="font-extrabold text-sm tracking-tight hidden md:inline">
              PDFCraft
            </span>
          </button>

          <div className="h-5 w-px bg-slate-200 dark:bg-slate-700 hidden sm:block" />

          <input
            type="text"
            value={filename}
            onChange={(e) => onChangeFilename(e.target.value)}
            aria-label="Document filename"
            className="text-xs sm:text-sm font-semibold bg-transparent border border-transparent hover:border-slate-200 dark:hover:border-slate-700 focus:border-brand-500 focus:bg-white dark:focus:bg-slate-800 rounded-md px-2 py-1 outline-none truncate max-w-[160px] sm:max-w-[240px]"
          />

          <div className="hidden lg:flex items-center gap-1 ml-1">
            <button
              onClick={onUploadNewPdf}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition"
              title="Open another PDF"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              Open
            </button>
            <button
              onClick={onOpenCreateModal}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition"
              title="Create new PDF"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              New
            </button>
          </div>
        </div>

        {/* Center/Right Utilities */}
        <div className="flex items-center gap-1.5">
          {/* Undo / Redo */}
          <div className="flex items-center bg-slate-100 dark:bg-slate-800 rounded-lg p-0.5">
            <button
              onClick={onUndo}
              disabled={!canUndo}
              title="Undo (Ctrl+Z)"
              className="p-1.5 rounded-md text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-700 disabled:opacity-35 disabled:pointer-events-none transition"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={onRedo}
              disabled={!canRedo}
              title="Redo (Ctrl+Y)"
              className="p-1.5 rounded-md text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-700 disabled:opacity-35 disabled:pointer-events-none transition"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            onClick={onToggleFindReplace}
            title="Find & Replace (Ctrl+F)"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition ${
              showFindReplace
                ? 'bg-brand-50 border-brand-300 text-brand-700 dark:bg-brand-950/60 dark:border-brand-700 dark:text-brand-300'
                : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Search className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Find &amp; Replace</span>
          </button>

          <button
            onClick={onOpenPageOrganizer}
            title="Page Organizer (Reorder, Rotate, Delete, Extract)"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Pages</span>
          </button>

          {/* More Tools Dropdown */}
          <div className="relative" ref={menuRef}>
            <button
              onClick={() => setToolsMenuOpen((o) => !o)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              <Wrench className="w-3.5 h-3.5 text-brand-600" />
              <span className="hidden sm:inline">Tools</span>
              <ChevronDown className="w-3.5 h-3.5 opacity-60" />
            </button>

            {toolsMenuOpen && (
              <div className="absolute right-0 mt-1.5 w-64 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl py-1.5 z-50 animate-modal">
                <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Document Toolkit
                </div>
                {toolkitItems.map((item) => (
                  <button
                    key={item.tab}
                    onClick={() => {
                      setToolsMenuOpen(false);
                      onOpenToolkit(item.tab);
                    }}
                    className="w-full px-3 py-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800 flex items-start gap-2.5 transition"
                  >
                    <div className="mt-0.5 shrink-0">{item.icon}</div>
                    <div>
                      <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                        {item.label}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {item.desc}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            onClick={onToggleRightPanel}
            title="Toggle Inspector & Comments Panel"
            className={`p-1.5 rounded-lg border transition ${
              showRightPanel
                ? 'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-600 text-brand-600'
                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <PanelRight className="w-4 h-4" />
          </button>

          <button
            onClick={onToggleDarkMode}
            title="Toggle Dark / Light Theme"
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
          </button>

          {/* Signature Sejda "Apply changes" emerald CTA */}
          <button
            onClick={onOpenExportModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs sm:text-sm font-bold shadow-sm shadow-brand-600/25 transition active:scale-[0.98]"
          >
            <Download className="w-4 h-4" />
            <span>Apply changes</span>
            {editCount > 0 && (
              <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-white/20 text-[10px] font-bold">
                {editCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Row 2: Sejda-Style Primary Editing Toolbar */}
      <div className="px-2 py-1.5 flex items-center justify-start lg:justify-center gap-1 overflow-x-auto">
        {primaryTools.map((tool) => {
          const isActive = activeTool === tool.id;
          return (
            <button
              key={tool.id}
              onClick={() => {
                onSelectTool(tool.id);
                tool.action?.();
              }}
              title={`${tool.label} (${tool.shortcut})`}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                isActive
                  ? 'bg-brand-600 text-white shadow-sm shadow-brand-600/25'
                  : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {tool.icon}
              <span>{tool.label}</span>
            </button>
          );
        })}
      </div>
    </header>
  );
};
