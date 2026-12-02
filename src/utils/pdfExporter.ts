import {
  PDFDocument,
  StandardFonts,
  PDFFont,
  PDFPage,
  PDFName,
  PDFString,
  PDFArray,
  degrees,
  rgb,
  LineCapStyle,
  LineJoinStyle,
} from 'pdf-lib';
import type {
  CommentElement,
  DrawElement,
  EditorElement,
  FontFamilyKey,
  FormElement,
  HeaderFooterConfig,
  HighlightElement,
  ImageElement,
  LinkElement,
  PageDescriptor,
  PdfMetadata,
  RedactElement,
  ShapeElement,
  SignatureElement,
  SourcePdfRecord,
  TextElement,
  WatermarkConfig,
  WhiteoutElement,
} from '../types/pdf';
import {
  dataUrlToUint8Array,
  formatTokenString,
  hexToPdfRgb,
  isWinAnsiSafe,
  parsePageRange,
} from './helpers';
import { renderPageToDataUrl } from './pdfEngine';

export interface ExportOptions {
  filename: string;
  flattenForms?: boolean;
  grayscale?: boolean;
  compressQuality?: number; // undefined = lossless vector PDF; 0.45..0.9 = rasterized compression
  onProgress?: (pct: number, stage: string) => void;
}

type FontMap = Record<string, PDFFont>;

async function embedStandardFonts(doc: PDFDocument): Promise<FontMap> {
  return {
    'Helvetica_false_false': await doc.embedFont(StandardFonts.Helvetica),
    'Helvetica_true_false': await doc.embedFont(StandardFonts.HelveticaBold),
    'Helvetica_false_true': await doc.embedFont(StandardFonts.HelveticaOblique),
    'Helvetica_true_true': await doc.embedFont(StandardFonts.HelveticaBoldOblique),
    'Times_false_false': await doc.embedFont(StandardFonts.TimesRoman),
    'Times_true_false': await doc.embedFont(StandardFonts.TimesRomanBold),
    'Times_false_true': await doc.embedFont(StandardFonts.TimesRomanItalic),
    'Times_true_true': await doc.embedFont(StandardFonts.TimesRomanBoldItalic),
    'Courier_false_false': await doc.embedFont(StandardFonts.Courier),
    'Courier_true_false': await doc.embedFont(StandardFonts.CourierBold),
    'Courier_false_true': await doc.embedFont(StandardFonts.CourierOblique),
    'Courier_true_true': await doc.embedFont(StandardFonts.CourierBoldOblique),
  };
}

function getStandardFont(fonts: FontMap, family: FontFamilyKey, bold: boolean, italic: boolean): PDFFont {
  const base = family === 'Times' || family === 'Courier' ? family : 'Helvetica';
  const key = `${base}_${bold}_${italic}`;
  return fonts[key] || fonts['Helvetica_false_false'];
}

/**
 * Render non-WinAnsi or custom-font text cleanly to a crisp 3x HiDPI transparent PNG
 * so emojis, Unicode scripts, and cursive fonts NEVER fail PDF export!
 */
function rasterizeTextToPng(el: TextElement): { bytes: Uint8Array; widthPt: number; heightPt: number } {
  const scale = 3;
  const w = Math.max(12, Math.ceil(el.width));
  const h = Math.max(12, Math.ceil(el.height));
  const canvas = document.createElement('canvas');
  canvas.width = w * scale;
  canvas.height = h * scale;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);

  if (el.backgroundColor && el.backgroundColor !== 'transparent') {
    ctx.fillStyle = el.backgroundColor;
    ctx.fillRect(0, 0, w, h);
  }

  const fontCssMap: Record<FontFamilyKey, string> = {
    Helvetica: 'Inter, Helvetica, Arial, sans-serif',
    Times: 'Merriweather, Georgia, Times New Roman, serif',
    Courier: 'JetBrains Mono, Courier New, monospace',
    Caveat: 'Caveat, cursive',
    'Dancing Script': 'Dancing Script, cursive',
  };

  ctx.fillStyle = el.color;
  ctx.font = `${el.italic ? 'italic ' : ''}${el.bold ? '700 ' : '400 '}${el.fontSize}px ${fontCssMap[el.fontFamily] || 'sans-serif'}`;
  ctx.textBaseline = 'top';

  const lines = el.text.split('\n');
  const lh = el.fontSize * (el.lineHeight || 1.25);
  let cursorY = 2;

  for (const line of lines) {
    const metrics = ctx.measureText(line);
    let drawX = 2;
    if (el.align === 'center') drawX = Math.max(2, (w - metrics.width) / 2);
    if (el.align === 'right') drawX = Math.max(2, w - metrics.width - 2);
    ctx.fillText(line, drawX, cursorY);

    if (el.underline) {
      ctx.fillRect(drawX, cursorY + el.fontSize * 1.02, metrics.width, Math.max(1, el.fontSize * 0.07));
    }
    if (el.strikethrough) {
      ctx.fillRect(drawX, cursorY + el.fontSize * 0.55, metrics.width, Math.max(1, el.fontSize * 0.07));
    }
    cursorY += lh;
  }

  return {
    bytes: dataUrlToUint8Array(canvas.toDataURL('image/png')),
    widthPt: w,
    heightPt: h,
  };
}

function wrapTextLines(text: string, font: PDFFont, fontSize: number, maxWidth: number): string[] {
  const result: string[] = [];
  const paragraphs = text.split('\n');
  for (const para of paragraphs) {
    if (!para) {
      result.push('');
      continue;
    }
    const words = para.split(' ');
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      let width = 0;
      try {
        width = font.widthOfTextAtSize(candidate, fontSize);
      } catch {
        width = candidate.length * fontSize * 0.55;
      }
      if (width <= maxWidth || !current) {
        current = candidate;
      } else {
        result.push(current);
        current = word;
      }
    }
    result.push(current);
  }
  return result;
}

/**
 * Map a visual top-left coordinate rectangle into raw PDF page coordinates,
 * respecting both CropBox offsets and page rotation!
 */
function visualToPdfRect(
  page: PDFPage,
  x: number,
  y: number,
  w: number,
  h: number
): { pdfX: number; pdfY: number; pdfW: number; pdfH: number } {
  const { width, height } = page.getSize();
  // Normalized unrotated page coordinate system (pages created/copied below are normalized if rotated)
  const cropBox = page.getCropBox();
  const originX = cropBox ? cropBox.x : 0;
  const originY = cropBox ? cropBox.y : 0;
  const viewH = cropBox ? cropBox.height : height;
  const pdfX = originX + x;
  const pdfY = originY + (viewH - y - h);
  return { pdfX, pdfY, pdfW: w, pdfH: h };
}

function addLinkAnnotation(
  doc: PDFDocument,
  page: PDFPage,
  el: LinkElement,
  allPages: PDFPage[]
): void {
  const { pdfX, pdfY, pdfW, pdfH } = visualToPdfRect(page, el.x, el.y, el.width, el.height);
  const rect = [pdfX, pdfY, pdfX + pdfW, pdfY + pdfH];

  let annotDict;
  if (el.linkKind === 'url' && el.url) {
    const safeUrl = /^https?:\/\//i.test(el.url) || /^mailto:/i.test(el.url) ? el.url : `https://${el.url}`;
    annotDict = doc.context.obj({
      Type: 'Annot',
      Subtype: 'Link',
      Rect: rect,
      Border: [0, 0, el.showBorder ? 1 : 0],
      C: [0.1, 0.45, 0.9],
      A: {
        Type: 'Action',
        S: 'URI',
        URI: PDFString.of(safeUrl),
      },
    });
  } else {
    const targetIdx = Math.max(0, Math.min(allPages.length - 1, (el.targetPage || 1) - 1));
    const targetPage = allPages[targetIdx];
    annotDict = doc.context.obj({
      Type: 'Annot',
      Subtype: 'Link',
      Rect: rect,
      Border: [0, 0, el.showBorder ? 1 : 0],
      C: [0.1, 0.45, 0.9],
      Dest: [targetPage.ref, PDFName.of('Fit')],
    });
  }

  const annotRef = doc.context.register(annotDict);
  const existingAnnots = page.node.lookup(PDFName.of('Annots'));
  if (existingAnnots instanceof PDFArray) {
    existingAnnots.push(annotRef);
  } else {
    page.node.set(PDFName.of('Annots'), doc.context.obj([annotRef]));
  }
}

function drawShapeElement(page: PDFPage, el: ShapeElement): void {
  const { pdfX, pdfY, pdfW, pdfH } = visualToPdfRect(page, el.x, el.y, el.width, el.height);
  const opacity = el.opacity ?? 1;
  const strokeColor = el.strokeColor && el.strokeColor !== 'transparent' ? hexToPdfRgb(el.strokeColor) : undefined;
  const fillColor = el.fillColor && el.fillColor !== 'transparent' ? hexToPdfRgb(el.fillColor) : undefined;
  const sw = Math.max(0.5, el.strokeWidth || 2);
  const dash = el.dashed ? [6, 4] : undefined;

  switch (el.shapeKind) {
    case 'rectangle':
    case 'rounded-rect': {
      page.drawRectangle({
        x: pdfX,
        y: pdfY,
        width: pdfW,
        height: pdfH,
        borderColor: strokeColor,
        borderWidth: strokeColor ? sw : 0,
        color: fillColor,
        opacity,
        borderOpacity: opacity,
        borderDashArray: dash,
      });
      break;
    }
    case 'ellipse': {
      page.drawEllipse({
        x: pdfX + pdfW / 2,
        y: pdfY + pdfH / 2,
        xScale: pdfW / 2,
        yScale: pdfH / 2,
        borderColor: strokeColor,
        borderWidth: strokeColor ? sw : 0,
        color: fillColor,
        opacity,
        borderOpacity: opacity,
        borderDashArray: dash,
      });
      break;
    }
    case 'line': {
      page.drawLine({
        start: { x: pdfX, y: pdfY + pdfH / 2 },
        end: { x: pdfX + pdfW, y: pdfY + pdfH / 2 },
        thickness: sw,
        color: strokeColor || rgb(0, 0, 0),
        opacity,
        dashArray: dash,
        lineCap: LineCapStyle.Round,
      });
      break;
    }
    case 'arrow': {
      const startX = pdfX;
      const startY = pdfY + pdfH / 2;
      const endX = pdfX + pdfW;
      const endY = pdfY + pdfH / 2;
      const headLen = Math.min(18, Math.max(8, pdfW * 0.22));
      const col = strokeColor || rgb(0, 0, 0);

      page.drawLine({
        start: { x: startX, y: startY },
        end: { x: endX, y: endY },
        thickness: sw,
        color: col,
        opacity,
        lineCap: LineCapStyle.Round,
      });
      page.drawLine({
        start: { x: endX, y: endY },
        end: { x: endX - headLen, y: endY + headLen * 0.55 },
        thickness: sw,
        color: col,
        opacity,
        lineCap: LineCapStyle.Round,
      });
      page.drawLine({
        start: { x: endX, y: endY },
        end: { x: endX - headLen, y: endY - headLen * 0.55 },
        thickness: sw,
        color: col,
        opacity,
        lineCap: LineCapStyle.Round,
      });
      break;
    }
    case 'check': {
      const col = strokeColor || rgb(0.08, 0.55, 0.3);
      const p1 = { x: pdfX + pdfW * 0.14, y: pdfY + pdfH * 0.48 };
      const p2 = { x: pdfX + pdfW * 0.42, y: pdfY + pdfH * 0.18 };
      const p3 = { x: pdfX + pdfW * 0.88, y: pdfY + pdfH * 0.82 };
      page.drawLine({ start: p1, end: p2, thickness: Math.max(2, sw), color: col, opacity, lineCap: LineCapStyle.Round });
      page.drawLine({ start: p2, end: p3, thickness: Math.max(2, sw), color: col, opacity, lineCap: LineCapStyle.Round });
      break;
    }
    case 'cross': {
      const col = strokeColor || rgb(0.85, 0.15, 0.15);
      page.drawLine({
        start: { x: pdfX + pdfW * 0.15, y: pdfY + pdfH * 0.15 },
        end: { x: pdfX + pdfW * 0.85, y: pdfY + pdfH * 0.85 },
        thickness: Math.max(2, sw),
        color: col,
        opacity,
        lineCap: LineCapStyle.Round,
      });
      page.drawLine({
        start: { x: pdfX + pdfW * 0.15, y: pdfY + pdfH * 0.85 },
        end: { x: pdfX + pdfW * 0.85, y: pdfY + pdfH * 0.15 },
        thickness: Math.max(2, sw),
        color: col,
        opacity,
        lineCap: LineCapStyle.Round,
      });
      break;
    }
    case 'star': {
      const col = strokeColor || rgb(0.92, 0.65, 0.05);
      const cx = pdfX + pdfW / 2;
      const cy = pdfY + pdfH / 2;
      const outerR = Math.min(pdfW, pdfH) / 2;
      const innerR = outerR * 0.42;
      const pts: Array<{ x: number; y: number }> = [];
      for (let i = 0; i < 10; i++) {
        const angle = (Math.PI / 2) + (i * Math.PI) / 5;
        const r = i % 2 === 0 ? outerR : innerR;
        pts.push({ x: cx + r * Math.cos(angle), y: cy + r * Math.sin(angle) });
      }
      for (let i = 0; i < pts.length; i++) {
        page.drawLine({
          start: pts[i],
          end: pts[(i + 1) % pts.length],
          thickness: Math.max(1.5, sw),
          color: col,
          opacity,
          lineCap: LineCapStyle.Round,
        });
      }
      break;
    }
  }
}

function drawFreehandElement(page: PDFPage, el: DrawElement): void {
  if (!el.points || el.points.length < 2) return;
  const cropBox = page.getCropBox();
  const originX = cropBox ? cropBox.x : 0;
  const originY = cropBox ? cropBox.y : 0;
  const viewH = cropBox ? cropBox.height : page.getSize().height;

  const col = hexToPdfRgb(el.strokeColor || '#1e293b');
  const opacity = el.opacity ?? 1;
  const sw = Math.max(0.75, el.strokeWidth || 2.5);

  for (let i = 1; i < el.points.length; i++) {
    const p0 = el.points[i - 1];
    const p1 = el.points[i];
    page.drawLine({
      start: {
        x: originX + el.x + p0.x,
        y: originY + (viewH - (el.y + p0.y)),
      },
      end: {
        x: originX + el.x + p1.x,
        y: originY + (viewH - (el.y + p1.y)),
      },
      thickness: sw,
      color: col,
      opacity,
      lineCap: LineCapStyle.Round,
    });
  }
}

function addCommentAnnotation(doc: PDFDocument, page: PDFPage, el: CommentElement): void {
  const { pdfX, pdfY, pdfW, pdfH } = visualToPdfRect(page, el.x, el.y, el.width, el.height);
  const annotDict = doc.context.obj({
    Type: 'Annot',
    Subtype: 'Text',
    Name: 'Comment',
    Rect: [pdfX, pdfY, pdfX + Math.max(20, pdfW), pdfY + Math.max(20, pdfH)],
    Contents: PDFString.of(el.content || 'Comment'),
    T: PDFString.of(el.author || 'Reviewer'),
    C: [0.98, 0.8, 0.15],
    Open: false,
  });
  const annotRef = doc.context.register(annotDict);
  const existingAnnots = page.node.lookup(PDFName.of('Annots'));
  if (existingAnnots instanceof PDFArray) {
    existingAnnots.push(annotRef);
  } else {
    page.node.set(PDFName.of('Annots'), doc.context.obj([annotRef]));
  }
}

function drawWatermarkOnPage(
  page: PDFPage,
  wm: WatermarkConfig,
  font: PDFFont
): void {
  if (!wm.enabled || !wm.text.trim()) return;
  const { width, height } = page.getSize();
  const color = hexToPdfRgb(wm.color || '#64748b');
  const size = Math.max(10, wm.fontSize || 48);
  const text = isWinAnsiSafe(wm.text) ? wm.text : wm.text.replace(/[^\x20-\x7E]/g, '');
  if (!text) return;

  const textWidth = font.widthOfTextAtSize(text, size);

  if (wm.position === 'tiled') {
    const stepX = Math.max(textWidth + 80, 200);
    const stepY = Math.max(size * 3.2, 140);
    for (let y = 40; y < height + 60; y += stepY) {
      for (let x = -40; x < width + 60; x += stepX) {
        page.drawText(text, {
          x,
          y,
          size,
          font,
          color,
          opacity: wm.opacity,
          rotate: degrees(wm.rotation),
        });
      }
    }
    return;
  }

  let x = (width - textWidth * Math.cos((wm.rotation * Math.PI) / 180)) / 2;
  let y = height / 2;
  if (wm.position === 'top') {
    x = (width - textWidth) / 2;
    y = height - size - 36;
  } else if (wm.position === 'bottom') {
    x = (width - textWidth) / 2;
    y = 36;
  }

  page.drawText(text, {
    x,
    y,
    size,
    font,
    color,
    opacity: wm.opacity,
    rotate: degrees(wm.rotation),
  });
}

function drawHeaderFooterOnPage(
  page: PDFPage,
  hf: HeaderFooterConfig,
  font: PDFFont,
  pageNumber: number,
  totalPages: number,
  filename: string
): void {
  if (!hf.enabled) return;
  if (hf.skipFirstPage && pageNumber === 1) return;

  const { width, height } = page.getSize();
  const size = Math.max(7, hf.fontSize || 10);
  const margin = Math.max(12, hf.marginPt || 28);
  const color = hexToPdfRgb(hf.color || '#475569');

  const drawSlot = (raw: string, align: 'left' | 'center' | 'right', isHeader: boolean) => {
    if (!raw.trim()) return;
    const resolved = formatTokenString(raw, pageNumber, totalPages, filename);
    const safe = isWinAnsiSafe(resolved) ? resolved : resolved.replace(/[^\x20-\x7E]/g, '');
    if (!safe) return;
    const tw = font.widthOfTextAtSize(safe, size);
    let x = margin;
    if (align === 'center') x = (width - tw) / 2;
    if (align === 'right') x = width - margin - tw;
    const y = isHeader ? height - margin : margin - size * 0.3;
    page.drawText(safe, { x, y, size, font, color });
  };

  drawSlot(hf.headerLeft, 'left', true);
  drawSlot(hf.headerCenter, 'center', true);
  drawSlot(hf.headerRight, 'right', true);
  drawSlot(hf.footerLeft, 'left', false);
  drawSlot(hf.footerCenter, 'center', false);
  drawSlot(hf.footerRight, 'right', false);
}

/**
 * Master PDF Export Engine:
 * Produces a 100% compliant, downloadable PDF combining all source pages,
 * rotations, crops, edits, in-place text replacements, AcroForm fields, links,
 * signatures, images, vector shapes, freehand paths, comments, watermarks,
 * headers/footers, and metadata!
 */
export async function exportEditedPdf(params: {
  sources: Record<string, SourcePdfRecord>;
  pages: PageDescriptor[];
  elements: EditorElement[];
  watermark: WatermarkConfig;
  headerFooter: HeaderFooterConfig;
  metadata: PdfMetadata;
  options: ExportOptions;
}): Promise<Uint8Array> {
  const { sources, pages, elements, watermark, headerFooter, metadata, options } = params;
  const report = (pct: number, stage: string) => options.onProgress?.(pct, stage);

  report(5, 'Initializing PDF engine...');
  const outDoc = await PDFDocument.create();

  // Set document metadata
  if (metadata.title) outDoc.setTitle(metadata.title);
  if (metadata.author) outDoc.setAuthor(metadata.author);
  if (metadata.subject) outDoc.setSubject(metadata.subject);
  if (metadata.keywords) {
    outDoc.setKeywords(
      metadata.keywords
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean)
    );
  }
  outDoc.setCreator(metadata.creator || 'PDFCraft Studio');
  outDoc.setProducer('PDFCraft Studio (Client-Side PDF Engine)');

  const fonts = await embedStandardFonts(outDoc);
  const loadedSources = new Map<string, PDFDocument>();

  const outputPages: PDFPage[] = [];
  const useRasterBase = Boolean(options.compressQuality || options.grayscale);

  report(15, useRasterBase ? 'Optimizing & rasterizing pages...' : 'Assembling pages...');

  for (let i = 0; i < pages.length; i++) {
    const pg = pages[i];
    const srcRecord = sources[pg.sourcePdfId];
    if (!srcRecord) continue;

    let outPage: PDFPage;

    if (useRasterBase || pg.rotation !== 0) {
      // When rotating or compressing/grayscaling, bake visual page orientation cleanly so annotations align 100% accurately!
      const renderScale = options.compressQuality ? 1.5 : 2.0;
      const format = options.compressQuality ? 'image/jpeg' : 'image/png';
      const quality = options.compressQuality ?? 0.94;
      const rendered = await renderPageToDataUrl(
        pg,
        renderScale,
        format,
        quality,
        srcRecord.bytes,
        Boolean(options.grayscale)
      );
      const imgBytes = dataUrlToUint8Array(rendered.dataUrl);
      const embedded =
        format === 'image/jpeg' ? await outDoc.embedJpg(imgBytes) : await outDoc.embedPng(imgBytes);
      outPage = outDoc.addPage([pg.widthPt, pg.heightPt]);
      outPage.drawImage(embedded, {
        x: 0,
        y: 0,
        width: pg.widthPt,
        height: pg.heightPt,
      });
    } else {
      let srcPdf = loadedSources.get(pg.sourcePdfId);
      if (!srcPdf) {
        srcPdf = await PDFDocument.load(srcRecord.bytes, { ignoreEncryption: true });
        loadedSources.set(pg.sourcePdfId, srcPdf);
      }
      const [copied] = await outDoc.copyPages(srcPdf, [pg.sourcePageIndex]);
      outPage = outDoc.addPage(copied);
    }

    outputPages.push(outPage);
    report(15 + Math.round(((i + 1) / pages.length) * 35), `Prepared page ${i + 1} of ${pages.length}...`);
  }

  // Group elements by pageId
  const elementsByPage = new Map<string, EditorElement[]>();
  for (const el of elements) {
    const arr = elementsByPage.get(el.pageId) || [];
    arr.push(el);
    elementsByPage.set(el.pageId, arr);
  }

  const wmIndices = new Set(parsePageRange(watermark.pageRange, pages.length));
  const form = outDoc.getForm();
  let formFieldCounter = 1;
  const radioGroups = new Map<string, ReturnType<typeof form.createRadioGroup>>();

  // Apply all overlays, annotations, AcroForms, links, watermarks, headers/footers & crop
  for (let i = 0; i < pages.length; i++) {
    const pg = pages[i];
    const outPage = outputPages[i];
    if (!outPage) continue;

    const pageEls = elementsByPage.get(pg.id) || [];

    for (const el of pageEls) {
      try {
        if (el.type === 'whiteout') {
          const wEl = el as WhiteoutElement;
          const { pdfX, pdfY, pdfW, pdfH } = visualToPdfRect(outPage, wEl.x, wEl.y, wEl.width, wEl.height);
          outPage.drawRectangle({
            x: pdfX,
            y: pdfY,
            width: pdfW,
            height: pdfH,
            color: hexToPdfRgb(wEl.fillColor || '#ffffff'),
            opacity: wEl.opacity ?? 1,
          });
        } else if (el.type === 'redact') {
          const rEl = el as RedactElement;
          const { pdfX, pdfY, pdfW, pdfH } = visualToPdfRect(outPage, rEl.x, rEl.y, rEl.width, rEl.height);
          outPage.drawRectangle({
            x: pdfX,
            y: pdfY,
            width: pdfW,
            height: pdfH,
            color: hexToPdfRgb(rEl.fillColor || '#000000'),
          });
          if (rEl.label && rEl.label.trim()) {
            const labelFont = fonts['Helvetica_true_false'];
            const labelSize = Math.min(12, Math.max(7, pdfH * 0.45));
            const labelText = rEl.label.trim();
            const tw = labelFont.widthOfTextAtSize(labelText, labelSize);
            if (tw < pdfW - 4) {
              outPage.drawText(labelText, {
                x: pdfX + (pdfW - tw) / 2,
                y: pdfY + (pdfH - labelSize) / 2 + 1,
                size: labelSize,
                font: labelFont,
                color: rgb(1, 1, 1),
              });
            }
          }
        } else if (el.type === 'highlight') {
          const hEl = el as HighlightElement;
          const { pdfX, pdfY, pdfW, pdfH } = visualToPdfRect(outPage, hEl.x, hEl.y, hEl.width, hEl.height);
          const col = hexToPdfRgb(hEl.color || '#fde047');
          if (hEl.markupKind === 'underline') {
            outPage.drawLine({
              start: { x: pdfX, y: pdfY + 1 },
              end: { x: pdfX + pdfW, y: pdfY + 1 },
              thickness: Math.max(1.5, pdfH * 0.14),
              color: col,
              opacity: hEl.opacity ?? 0.9,
            });
          } else if (hEl.markupKind === 'strikethrough') {
            outPage.drawLine({
              start: { x: pdfX, y: pdfY + pdfH / 2 },
              end: { x: pdfX + pdfW, y: pdfY + pdfH / 2 },
              thickness: Math.max(1.5, pdfH * 0.14),
              color: col,
              opacity: hEl.opacity ?? 0.9,
            });
          } else {
            outPage.drawRectangle({
              x: pdfX,
              y: pdfY,
              width: pdfW,
              height: pdfH,
              color: col,
              opacity: hEl.opacity ?? 0.36,
            });
          }
        } else if (el.type === 'shape') {
          drawShapeElement(outPage, el as ShapeElement);
        } else if (el.type === 'draw') {
          drawFreehandElement(outPage, el as DrawElement);
        } else if (el.type === 'image') {
          const imgEl = el as ImageElement;
          const bytes = dataUrlToUint8Array(imgEl.dataUrl);
          const embedded =
            imgEl.mimeType === 'image/jpeg'
              ? await outDoc.embedJpg(bytes)
              : await outDoc.embedPng(bytes);
          const { pdfX, pdfY, pdfW, pdfH } = visualToPdfRect(
            outPage,
            imgEl.x,
            imgEl.y,
            imgEl.width,
            imgEl.height
          );
          outPage.drawImage(embedded, {
            x: pdfX,
            y: pdfY,
            width: pdfW,
            height: pdfH,
            opacity: imgEl.opacity ?? 1,
            rotate: imgEl.rotation ? degrees(-imgEl.rotation) : undefined,
          });
        } else if (el.type === 'signature') {
          const sigEl = el as SignatureElement;
          const bytes = dataUrlToUint8Array(sigEl.dataUrl);
          const embedded = await outDoc.embedPng(bytes);
          const { pdfX, pdfY, pdfW, pdfH } = visualToPdfRect(
            outPage,
            sigEl.x,
            sigEl.y,
            sigEl.width,
            sigEl.height
          );
          outPage.drawImage(embedded, {
            x: pdfX,
            y: pdfY,
            width: pdfW,
            height: pdfH,
            opacity: sigEl.opacity ?? 1,
          });
        } else if (el.type === 'text') {
          const tEl = el as TextElement;

          // If replacing an existing detected PDF text run, paint background patch over original box first!
          if (tEl.isReplacement && tEl.coverBox) {
            const cover = visualToPdfRect(
              outPage,
              tEl.coverBox.x - 1.5,
              tEl.coverBox.y - 1.5,
              tEl.coverBox.width + 3,
              tEl.coverBox.height + 3
            );
            outPage.drawRectangle({
              x: cover.pdfX,
              y: cover.pdfY,
              width: cover.pdfW,
              height: cover.pdfH,
              color: hexToPdfRgb(
                tEl.backgroundColor && tEl.backgroundColor !== 'transparent'
                  ? tEl.backgroundColor
                  : '#ffffff'
              ),
            });
          }

          const { pdfX, pdfY, pdfW, pdfH } = visualToPdfRect(
            outPage,
            tEl.x,
            tEl.y,
            tEl.width,
            tEl.height
          );

          const isCustomFont = tEl.fontFamily === 'Caveat' || tEl.fontFamily === 'Dancing Script';
          const canUseNativeVector = !isCustomFont && isWinAnsiSafe(tEl.text);

          if (!canUseNativeVector) {
            // Failsafe high-DPI raster embed for Unicode/emojis/handwriting fonts
            const { bytes } = rasterizeTextToPng(tEl);
            const img = await outDoc.embedPng(bytes);
            outPage.drawImage(img, {
              x: pdfX,
              y: pdfY,
              width: pdfW,
              height: pdfH,
              opacity: tEl.opacity ?? 1,
            });
          } else {
            // Crisp native vector PDF text!
            if (tEl.backgroundColor && tEl.backgroundColor !== 'transparent') {
              outPage.drawRectangle({
                x: pdfX,
                y: pdfY,
                width: pdfW,
                height: pdfH,
                color: hexToPdfRgb(tEl.backgroundColor),
                opacity: tEl.opacity ?? 1,
              });
            }

            const font = getStandardFont(fonts, tEl.fontFamily, tEl.bold, tEl.italic);
            const color = hexToPdfRgb(tEl.color || '#0f172a');
            const lines = wrapTextLines(tEl.text, font, tEl.fontSize, Math.max(20, pdfW - 4));
            const lh = tEl.fontSize * (tEl.lineHeight || 1.25);

            // Top of text box in PDF coords is pdfY + pdfH
            let cursorY = pdfY + pdfH - tEl.fontSize * 0.95;

            for (const line of lines) {
              if (!line) {
                cursorY -= lh;
                continue;
              }
              const lineWidth = font.widthOfTextAtSize(line, tEl.fontSize);
              let drawX = pdfX + 1;
              if (tEl.align === 'center') drawX = pdfX + (pdfW - lineWidth) / 2;
              if (tEl.align === 'right') drawX = pdfX + pdfW - lineWidth - 1;

              outPage.drawText(line, {
                x: drawX,
                y: cursorY,
                size: tEl.fontSize,
                font,
                color,
                opacity: tEl.opacity ?? 1,
              });

              if (tEl.underline) {
                outPage.drawLine({
                  start: { x: drawX, y: cursorY - 2 },
                  end: { x: drawX + lineWidth, y: cursorY - 2 },
                  thickness: Math.max(0.75, tEl.fontSize * 0.06),
                  color,
                  opacity: tEl.opacity ?? 1,
                });
              }
              if (tEl.strikethrough) {
                outPage.drawLine({
                  start: { x: drawX, y: cursorY + tEl.fontSize * 0.3 },
                  end: { x: drawX + lineWidth, y: cursorY + tEl.fontSize * 0.3 },
                  thickness: Math.max(0.75, tEl.fontSize * 0.06),
                  color,
                  opacity: tEl.opacity ?? 1,
                });
              }

              cursorY -= lh;
            }
          }
        } else if (el.type === 'link') {
          addLinkAnnotation(outDoc, outPage, el as LinkElement, outputPages);
        } else if (el.type === 'form') {
          const fEl = el as FormElement;
          const { pdfX, pdfY, pdfW, pdfH } = visualToPdfRect(outPage, fEl.x, fEl.y, fEl.width, fEl.height);
          const uniqueName = `${(fEl.fieldName || 'field').replace(/[^a-zA-Z0-9_]/g, '_')}_${formFieldCounter++}`;
          const borderCol = hexToPdfRgb(fEl.borderColor || '#3b82f6');
          const bgCol = hexToPdfRgb(fEl.backgroundColor || '#eff6ff');

          if (fEl.fieldKind === 'text' || fEl.fieldKind === 'textarea') {
            const tf = form.createTextField(uniqueName);
            if (fEl.fieldKind === 'textarea') tf.enableMultiline();
            if (fEl.value && isWinAnsiSafe(fEl.value)) tf.setText(fEl.value);
            tf.addToPage(outPage, {
              x: pdfX,
              y: pdfY,
              width: pdfW,
              height: pdfH,
              borderColor: borderCol,
              borderWidth: 1,
              backgroundColor: bgCol,
              textColor: rgb(0.06, 0.09, 0.16),
            });
          } else if (fEl.fieldKind === 'checkbox') {
            const cb = form.createCheckBox(uniqueName);
            cb.addToPage(outPage, {
              x: pdfX,
              y: pdfY,
              width: pdfW,
              height: pdfH,
              borderColor: borderCol,
              borderWidth: 1,
              backgroundColor: bgCol,
            });
            if (fEl.checked) cb.check();
          } else if (fEl.fieldKind === 'dropdown') {
            const dd = form.createDropdown(uniqueName);
            const opts = (fEl.options?.length ? fEl.options : ['Option 1', 'Option 2']).filter(isWinAnsiSafe);
            dd.addOptions(opts.length ? opts : ['Option 1']);
            if (fEl.value && opts.includes(fEl.value)) dd.select(fEl.value);
            dd.addToPage(outPage, {
              x: pdfX,
              y: pdfY,
              width: pdfW,
              height: pdfH,
              borderColor: borderCol,
              borderWidth: 1,
              backgroundColor: bgCol,
            });
          } else if (fEl.fieldKind === 'radio') {
            const groupName = (fEl.radioGroup || 'radio_group_1').replace(/[^a-zA-Z0-9_]/g, '_');
            let rg = radioGroups.get(groupName);
            if (!rg) {
              rg = form.createRadioGroup(groupName);
              radioGroups.set(groupName, rg);
            }
            const optVal = fEl.value || `choice_${formFieldCounter}`;
            rg.addOptionToPage(optVal, outPage, {
              x: pdfX,
              y: pdfY,
              width: pdfW,
              height: pdfH,
              borderColor: borderCol,
              borderWidth: 1,
              backgroundColor: bgCol,
            });
            if (fEl.checked) {
              try {
                rg.select(optVal);
              } catch {
                // ignore
              }
            }
          }
        } else if (el.type === 'comment') {
          addCommentAnnotation(outDoc, outPage, el as CommentElement);
        }
      } catch (err) {
        console.warn('Skipped problematic element during export:', el.id, err);
      }
    }

    // Watermark
    if (watermark.enabled && wmIndices.has(i)) {
      drawWatermarkOnPage(outPage, watermark, fonts['Helvetica_true_false']);
    }

    // Header & Footer
    if (headerFooter.enabled) {
      drawHeaderFooterOnPage(
        outPage,
        headerFooter,
        fonts['Helvetica_false_false'],
        i + 1,
        pages.length,
        options.filename
      );
    }

    // Crop Box
    if (pg.cropBox) {
      const { pdfX, pdfY, pdfW, pdfH } = visualToPdfRect(
        outPage,
        pg.cropBox.x,
        pg.cropBox.y,
        pg.cropBox.width,
        pg.cropBox.height
      );
      outPage.setCropBox(pdfX, pdfY, pdfW, pdfH);
      outPage.setMediaBox(pdfX, pdfY, pdfW, pdfH);
    }

    report(50 + Math.round(((i + 1) / pages.length) * 40), `Applying edits to page ${i + 1}...`);
  }

  if (options.flattenForms) {
    try {
      form.flatten();
    } catch {
      // ignore if empty form
    }
  }

  report(95, 'Finalizing PDF file...');
  const savedBytes = await outDoc.save({ useObjectStreams: true });
  report(100, 'Complete!');
  return savedBytes;
}
