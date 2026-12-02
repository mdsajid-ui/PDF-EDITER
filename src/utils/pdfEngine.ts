import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { DetectedTextRun, FontFamilyKey, PageDescriptor, SourcePdfRecord } from '../types/pdf';
import { rgbToHex, uid } from './helpers';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

type PdfJsDoc = pdfjsLib.PDFDocumentProxy;

const pdfDocCache = new Map<string, PdfJsDoc>();
const renderTaskCache = new WeakMap<HTMLCanvasElement, pdfjsLib.RenderTask>();

/**
 * Load a PDF byte array into pdf.js and cache the proxy for fast rendering
 */
export async function loadSourcePdf(
  bytes: Uint8Array,
  name: string,
  existingId?: string
): Promise<{ record: SourcePdfRecord; pages: PageDescriptor[] }> {
  const id = existingId || uid('src');
  // pdf.js detaches the ArrayBuffer it receives, so ALWAYS pass a copy!
  const bytesForStorage = new Uint8Array(bytes.byteLength);
  bytesForStorage.set(bytes);

  const bytesForPdfJs = new Uint8Array(bytes.byteLength);
  bytesForPdfJs.set(bytes);

  const loadingTask = pdfjsLib.getDocument({
    data: bytesForPdfJs,
    useSystemFonts: true,
    isEvalSupported: false,
  });
  const doc = await loadingTask.promise;
  pdfDocCache.set(id, doc);

  const pages: PageDescriptor[] = [];
  for (let i = 0; i < doc.numPages; i++) {
    const page = await doc.getPage(i + 1);
    const viewport = page.getViewport({ scale: 1 });
    pages.push({
      id: uid('pg'),
      sourcePdfId: id,
      sourcePageIndex: i,
      widthPt: viewport.width,
      heightPt: viewport.height,
      baseWidthPt: viewport.width,
      baseHeightPt: viewport.height,
      rotation: 0,
      baseRotation: page.rotate || 0,
    });
  }

  return {
    record: {
      id,
      name,
      bytes: bytesForStorage,
      pageCount: doc.numPages,
    },
    pages,
  };
}

export async function getCachedPdfDoc(
  sourcePdfId: string,
  fallbackBytes?: Uint8Array
): Promise<PdfJsDoc> {
  const existing = pdfDocCache.get(sourcePdfId);
  if (existing) return existing;
  if (!fallbackBytes) {
    throw new Error(`Source PDF ${sourcePdfId} not found in cache`);
  }
  const copy = new Uint8Array(fallbackBytes.byteLength);
  copy.set(fallbackBytes);
  const doc = await pdfjsLib.getDocument({
    data: copy,
    useSystemFonts: true,
    isEvalSupported: false,
  }).promise;
  pdfDocCache.set(sourcePdfId, doc);
  return doc;
}

export function clearSourcePdfCache(sourcePdfId?: string): void {
  if (sourcePdfId) {
    const doc = pdfDocCache.get(sourcePdfId);
    if (doc) {
      doc.destroy().catch(() => {});
      pdfDocCache.delete(sourcePdfId);
    }
  } else {
    for (const doc of pdfDocCache.values()) {
      doc.destroy().catch(() => {});
    }
    pdfDocCache.clear();
  }
}

/**
 * Render a PDF page at crisp HiDPI resolution onto a canvas element
 */
export async function renderPageToCanvas(
  canvas: HTMLCanvasElement,
  pageDesc: PageDescriptor,
  scale: number,
  sourceBytes?: Uint8Array
): Promise<void> {
  const prevTask = renderTaskCache.get(canvas);
  if (prevTask) {
    try {
      prevTask.cancel();
    } catch {
      // ignore
    }
  }

  const doc = await getCachedPdfDoc(pageDesc.sourcePdfId, sourceBytes);
  const page = await doc.getPage(pageDesc.sourcePageIndex + 1);
  const totalRotation = (pageDesc.baseRotation + pageDesc.rotation) % 360;
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);

  const cssViewport = page.getViewport({ scale, rotation: totalRotation });
  const renderViewport = page.getViewport({ scale: scale * dpr, rotation: totalRotation });

  canvas.width = Math.max(1, Math.floor(renderViewport.width));
  canvas.height = Math.max(1, Math.floor(renderViewport.height));
  canvas.style.width = `${cssViewport.width}px`;
  canvas.style.height = `${cssViewport.height}px`;

  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const task = page.render({
    canvasContext: ctx,
    viewport: renderViewport,
  });
  renderTaskCache.set(canvas, task);

  try {
    await task.promise;
  } catch (err: unknown) {
    const name = err instanceof Error ? err.name : '';
    if (name !== 'RenderingCancelledException') {
      throw err;
    }
  }
}

/**
 * Render a standalone offscreen page to JPEG/PNG dataUrl (for thumbnails, PDF-to-Images, or raster compression)
 */
export async function renderPageToDataUrl(
  pageDesc: PageDescriptor,
  scale: number,
  format: 'image/png' | 'image/jpeg' = 'image/png',
  quality = 0.92,
  sourceBytes?: Uint8Array,
  grayscale = false
): Promise<{ dataUrl: string; width: number; height: number }> {
  const doc = await getCachedPdfDoc(pageDesc.sourcePdfId, sourceBytes);
  const page = await doc.getPage(pageDesc.sourcePageIndex + 1);
  const totalRotation = (pageDesc.baseRotation + pageDesc.rotation) % 360;
  const viewport = page.getViewport({ scale, rotation: totalRotation });

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.floor(viewport.width));
  canvas.height = Math.max(1, Math.floor(viewport.height));
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Could not initialize canvas');

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  await page.render({ canvasContext: ctx, viewport }).promise;

  if (grayscale) {
    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      const lum = Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]);
      d[i] = lum;
      d[i + 1] = lum;
      d[i + 2] = lum;
    }
    ctx.putImageData(imgData, 0, 0);
  }

  return {
    dataUrl: canvas.toDataURL(format, quality),
    width: canvas.width,
    height: canvas.height,
  };
}

function inferFontFamily(fontName: string): {
  fontFamily: FontFamilyKey;
  bold: boolean;
  italic: boolean;
} {
  const lower = (fontName || '').toLowerCase();
  const bold = lower.includes('bold') || lower.includes('black') || lower.includes('heavy') || lower.includes('semibold');
  const italic = lower.includes('italic') || lower.includes('oblique') || lower.includes('slant');

  let fontFamily: FontFamilyKey = 'Helvetica';
  if (lower.includes('courier') || lower.includes('mono') || lower.includes('consola') || lower.includes('code')) {
    fontFamily = 'Courier';
  } else if (lower.includes('times') || lower.includes('serif') || lower.includes('georgia') || lower.includes('garamond') || lower.includes('cambria')) {
    fontFamily = 'Times';
  }
  return { fontFamily, bold, italic };
}

/**
 * Extract logical, editable text lines from a PDF page for Sejda-style in-place editing & Find/Replace
 */
export async function extractDetectedTextRuns(
  pageDesc: PageDescriptor,
  sourceBytes?: Uint8Array
): Promise<DetectedTextRun[]> {
  const doc = await getCachedPdfDoc(pageDesc.sourcePdfId, sourceBytes);
  const page = await doc.getPage(pageDesc.sourcePageIndex + 1);
  const totalRotation = (pageDesc.baseRotation + pageDesc.rotation) % 360;
  const viewport = page.getViewport({ scale: 1, rotation: totalRotation });
  const textContent = await page.getTextContent();
  const styles = textContent.styles || {};

  interface RawItem {
    str: string;
    x: number;
    y: number;
    baselineY: number;
    width: number;
    height: number;
    fontSize: number;
    fontFamily: FontFamilyKey;
    bold: boolean;
    italic: boolean;
  }

  const rawItems: RawItem[] = [];

  for (const item of textContent.items) {
    if (!('str' in item)) continue;
    const str = item.str;
    if (!str || !str.trim()) continue;

    const tx = pdfjsLib.Util.transform(viewport.transform, item.transform);
    const fontSize = Math.max(5, Math.hypot(tx[2], tx[3]) || Math.hypot(tx[0], tx[1]) || item.height || 12);
    const x = tx[4];
    const baselineY = tx[5];
    const height = fontSize * 1.18;
    const y = baselineY - fontSize * 0.92;
    const width = Math.max(item.width || str.length * fontSize * 0.55, 6);

    const styleObj = styles[item.fontName];
    const fontHint = `${item.fontName || ''} ${styleObj?.fontFamily || ''}`;
    const { fontFamily, bold, italic } = inferFontFamily(fontHint);

    rawItems.push({
      str,
      x,
      y,
      baselineY,
      width,
      height,
      fontSize,
      fontFamily,
      bold,
      italic,
    });
  }

  // Sort top-to-bottom, then left-to-right
  rawItems.sort((a, b) => {
    if (Math.abs(a.baselineY - b.baselineY) > Math.min(a.fontSize, b.fontSize) * 0.45) {
      return a.baselineY - b.baselineY;
    }
    return a.x - b.x;
  });

  // Group adjacent spans on the same baseline with similar font size into logical editable phrases
  const runs: DetectedTextRun[] = [];
  for (const item of rawItems) {
    const prev = runs[runs.length - 1];
    const canMerge =
      prev &&
      Math.abs(prev.baselineY - item.baselineY) <= Math.max(prev.fontSize, item.fontSize) * 0.32 &&
      Math.abs(prev.fontSize - item.fontSize) <= 1.8 &&
      prev.fontFamily === item.fontFamily &&
      prev.bold === item.bold &&
      item.x >= prev.x - 4 &&
      item.x - (prev.x + prev.width) <= Math.max(prev.fontSize * 1.35, 14) &&
      item.x - (prev.x + prev.width) >= -prev.fontSize * 0.5;

    if (canMerge) {
      const gap = item.x - (prev.x + prev.width);
      const needsSpace =
        gap > prev.fontSize * 0.18 && !prev.text.endsWith(' ') && !item.str.startsWith(' ');
      prev.text += (needsSpace ? ' ' : '') + item.str;
      const rightEdge = Math.max(prev.x + prev.width, item.x + item.width);
      prev.width = rightEdge - prev.x;
      prev.height = Math.max(prev.height, item.height);
      prev.y = Math.min(prev.y, item.y);
    } else {
      runs.push({
        id: uid('trun'),
        pageId: pageDesc.id,
        text: item.str,
        x: item.x,
        y: item.y,
        width: item.width,
        height: item.height,
        fontSize: Math.round(item.fontSize * 10) / 10,
        fontFamily: item.fontFamily,
        bold: item.bold,
        italic: item.italic,
        baselineY: item.baselineY,
      });
    }
  }

  return runs;
}

/**
 * Sample the surrounding background color of a bounding box from a rendered PDF canvas
 * so Sejda-style in-place text replacements blend seamlessly even on colored banners!
 */
export function sampleBackgroundColor(
  canvas: HTMLCanvasElement | null,
  xPt: number,
  yPt: number,
  wPt: number,
  hPt: number,
  pageWidthPt: number,
  pageHeightPt: number
): string {
  if (!canvas || canvas.width === 0 || canvas.height === 0) return '#ffffff';
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return '#ffffff';

  const scaleX = canvas.width / pageWidthPt;
  const scaleY = canvas.height / pageHeightPt;

  const px = Math.round(xPt * scaleX);
  const py = Math.round(yPt * scaleY);
  const pw = Math.round(wPt * scaleX);
  const ph = Math.round(hPt * scaleY);

  // Sample 8 points just outside the text box perimeter
  const sampleCoords: Array<[number, number]> = [
    [px - 2, py - 2],
    [px + Math.round(pw / 2), py - 2],
    [px + pw + 2, py - 2],
    [px - 2, py + ph + 2],
    [px + Math.round(pw / 2), py + ph + 2],
    [px + pw + 2, py + ph + 2],
    [px - 2, py + Math.round(ph / 2)],
    [px + pw + 2, py + Math.round(ph / 2)],
  ];

  const rs: number[] = [];
  const gs: number[] = [];
  const bs: number[] = [];

  for (const [sx, sy] of sampleCoords) {
    const cx = Math.max(0, Math.min(canvas.width - 1, sx));
    const cy = Math.max(0, Math.min(canvas.height - 1, sy));
    const pixel = ctx.getImageData(cx, cy, 1, 1).data;
    if (pixel[3] > 200) {
      rs.push(pixel[0]);
      gs.push(pixel[1]);
      bs.push(pixel[2]);
    }
  }

  if (rs.length === 0) return '#ffffff';
  rs.sort((a, b) => a - b);
  gs.sort((a, b) => a - b);
  bs.sort((a, b) => a - b);
  const mid = Math.floor(rs.length / 2);
  return rgbToHex(rs[mid], gs[mid], bs[mid]);
}
