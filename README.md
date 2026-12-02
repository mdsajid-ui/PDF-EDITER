# PDFCraft Studio — Professional PDF Editor & Creator

A Sejda-inspired, **100% client-side PDF Editor & Creator Studio** built with React, TypeScript, Tailwind CSS, `pdfjs-dist`, and `pdf-lib`. Every PDF is rendered, edited, signed, assembled, and exported directly inside your browser — **zero server uploads, zero watermarks, zero page limits**.

## Live App & Repository

- **GitHub Repository:** https://github.com/mdsajid-ui/PDF-EDITER
- **GitHub Pages URL:** https://mdsajid-ui.github.io/PDF-EDITER/ *(auto-deployed via GitHub Actions on push to `main`)*

## Key Features

### 1. Sejda-Grade PDF Editor
- **In-Place Existing Text Editing (`T`)**: Automatically detects existing PDF text spans with exact coordinates and background color sampling so you can click directly on any existing PDF text and edit it seamlessly in place.
- **Add New Text**: Place formatted text boxes anywhere with Helvetica, Times New Roman, Courier, Caveat, and Dancing Script fonts, size (6–144pt), Bold/Italic/Underline/Strikethrough, alignment, text color, background fill, and automatic high-DPI Unicode/emoji export fallback.
- **Find & Replace (`Ctrl+F`)**: Search across all pages simultaneously, jump through matches, and Replace One or Replace All.
- **Signature Studio (`S`)**: Draw smooth signatures, type in 5 calligraphy styles, or upload a signature scan with automatic white-background removal. Saves reusable signatures locally for 1-click stamping.
- **Interactive AcroForm Builder (`F`)**: Place real fillable PDF form fields — Text Input, Multiline Textarea, Checkboxes, Radio Groups, and Dropdowns — with optional form flattening on export.
- **Hyperlinks (`L`)**: Create real PDF `/Link` annotations pointing to external URLs or internal page jumps.
- **Whiteout (`W`) & Blackout Redaction (`R`)**: Erase unwanted regions with auto-sampled background matching or permanently cover sensitive data with customizable redaction stamps.
- **Annotations & Markup**: Highlight, Underline, Strikethrough, Freehand Pen drawing (`D`), Sticky Notes / Comments (`N`) with a dedicated review panel, and Vector Shapes (`O`: rectangle, ellipse, line, arrow, checkmark, cross, star).
- **Visual Page Crop (`C`)**, 8-handle resize, Shift aspect-ratio lock, layer ordering, arrow-key nudging, and 60-step Undo/Redo (`Ctrl+Z` / `Ctrl+Y`).

### 2. Full PDF Creator Studio
- **Blank Documents**: A4, US Letter, US Legal, A3, A5, Presentation 16:9, Square, Portrait/Landscape, multi-page, custom paper tint.
- **Professional Templates**: Executive Resume/CV, Business Invoice, Certificate of Achievement, Formal Letterhead, Meeting Agenda, Lined Notebook, Engineering Grid, and an Interactive 2-Page Demo PDF.
- **Images to PDF**: Batch convert PNG, JPG, and WebP images into a clean multi-page PDF with fit modes & margins.
- **Markdown / Rich Text to PDF**: Write structured headings, bullet lists, and dividers -> generates a formatted native multi-page PDF.

### 3. Page Management & Document Toolkit
- **Page Sidebar & Full-Screen Organizer**: Drag-and-drop reorder, rotate 90° CW/CCW, duplicate, delete, reverse order, insert blank pages, insert pages from another PDF, and extract selected pages.
- **Merge PDFs**: Combine multiple PDFs in custom order and download or open directly in the editor.
- **Split & Extract**: Extract custom ranges (e.g., `1-3, 5`) or split every N pages into a ZIP archive.
- **Watermarks**: Diagonal, tiled mosaic, top, or bottom watermarks with live preview, opacity, rotation, and page range targeting.
- **Headers, Footers & Page Numbers**: Dynamic `{page}`, `{total}`, `{date}`, and `{filename}` tokens with cover-page skip.
- **Compress & Optimize**: Adjustable quality compression & Grayscale export.
- **PDF to Images**: Export pages at up to 220+ DPI as PNG or JPG (auto-zipped for multi-page exports).
- **Document Properties**: Edit PDF Title, Author, Subject, Keywords, and Creator metadata.

## Local Development

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
npm run preview
```
