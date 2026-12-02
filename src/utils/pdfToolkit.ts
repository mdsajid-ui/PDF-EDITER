import { PDFDocument } from 'pdf-lib';
import JSZip from 'jszip';
import type { PageDescriptor, SourcePdfRecord } from '../types/pdf';
import { dataUrlToUint8Array, parsePageRange } from './helpers';
import { renderPageToDataUrl } from './pdfEngine';

/**
 * Merge multiple PDF byte arrays into a single PDF
 */
export async function mergePdfs(files: Array<{ name: string; bytes: Uint8Array }>): Promise<Uint8Array> {
  const merged = await PDFDocument.create();
  merged.setTitle('Merged PDF');
  merged.setCreator('PDFCraft Studio');

  for (const file of files) {
    const src = await PDFDocument.load(file.bytes, { ignoreEncryption: true });
    const indices = src.getPageIndices();
    const copied = await merged.copyPages(src, indices);
    for (const p of copied) {
      merged.addPage(p);
    }
  }
  return merged.save({ useObjectStreams: true });
}

/**
 * Extract specific pages from current document pages into a standalone PDF
 */
export async function extractPagesToPdf(
  sources: Record<string, SourcePdfRecord>,
  pages: PageDescriptor[],
  rangeStr: string
): Promise<{ bytes: Uint8Array; count: number }> {
  const indices = parsePageRange(rangeStr, pages.length);
  if (indices.length === 0) {
    throw new Error('No valid pages matched that range.');
  }

  const out = await PDFDocument.create();
  out.setCreator('PDFCraft Studio');
  const loaded = new Map<string, PDFDocument>();

  for (const idx of indices) {
    const pg = pages[idx];
    const srcRec = sources[pg.sourcePdfId];
    if (!srcRec) continue;
    let srcDoc = loaded.get(pg.sourcePdfId);
    if (!srcDoc) {
      srcDoc = await PDFDocument.load(srcRec.bytes, { ignoreEncryption: true });
      loaded.set(pg.sourcePdfId, srcDoc);
    }
    const [copied] = await out.copyPages(srcDoc, [pg.sourcePageIndex]);
    out.addPage(copied);
  }

  return { bytes: await out.save({ useObjectStreams: true }), count: indices.length };
}

/**
 * Split every N pages into multiple PDFs bundled in a ZIP archive
 */
export async function splitPdfIntoChunksZip(
  sources: Record<string, SourcePdfRecord>,
  pages: PageDescriptor[],
  chunkSize: number,
  baseFilename: string
): Promise<Blob> {
  const safeChunk = Math.max(1, Math.min(pages.length, chunkSize));
  const zip = new JSZip();
  const cleanBase = baseFilename.replace(/\.pdf$/i, '') || 'document';

  let part = 1;
  for (let start = 0; start < pages.length; start += safeChunk) {
    const end = Math.min(pages.length, start + safeChunk);
    const range = `${start + 1}-${end}`;
    const { bytes } = await extractPagesToPdf(sources, pages, range);
    zip.file(`${cleanBase}_part${part}_p${start + 1}-${end}.pdf`, bytes);
    part++;
  }

  return zip.generateAsync({ type: 'blob' });
}

/**
 * Render selected or all pages to crisp PNG or JPG images (returns ZIP blob if >1 page, or single Blob)
 */
export async function exportPagesAsImages(
  sources: Record<string, SourcePdfRecord>,
  pages: PageDescriptor[],
  opts: {
    format: 'image/png' | 'image/jpeg';
    dpiScale: number; // 1.5, 2, 3
    quality: number;
    rangeStr: string;
    baseFilename: string;
    onProgress?: (pct: number) => void;
  }
): Promise<{ blob: Blob; filename: string; count: number }> {
  const indices = parsePageRange(opts.rangeStr, pages.length);
  if (indices.length === 0) throw new Error('No pages matched the range');

  const ext = opts.format === 'image/jpeg' ? 'jpg' : 'png';
  const cleanBase = opts.baseFilename.replace(/\.pdf$/i, '') || 'page';

  if (indices.length === 1) {
    const pg = pages[indices[0]];
    const res = await renderPageToDataUrl(
      pg,
      opts.dpiScale,
      opts.format,
      opts.quality,
      sources[pg.sourcePdfId]?.bytes
    );
    opts.onProgress?.(100);
    const raw = dataUrlToUint8Array(res.dataUrl);
    const copy = new Uint8Array(raw.byteLength);
    copy.set(raw);
    return {
      blob: new Blob([copy], { type: opts.format }),
      filename: `${cleanBase}_page_${indices[0] + 1}.${ext}`,
      count: 1,
    };
  }

  const zip = new JSZip();
  for (let i = 0; i < indices.length; i++) {
    const idx = indices[i];
    const pg = pages[idx];
    const res = await renderPageToDataUrl(
      pg,
      opts.dpiScale,
      opts.format,
      opts.quality,
      sources[pg.sourcePdfId]?.bytes
    );
    const bytes = dataUrlToUint8Array(res.dataUrl);
    zip.file(`${cleanBase}_page_${String(idx + 1).padStart(3, '0')}.${ext}`, bytes);
    opts.onProgress?.(Math.round(((i + 1) / indices.length) * 100));
  }

  const blob = await zip.generateAsync({ type: 'blob' });
  return {
    blob,
    filename: `${cleanBase}_images.zip`,
    count: indices.length,
  };
}
