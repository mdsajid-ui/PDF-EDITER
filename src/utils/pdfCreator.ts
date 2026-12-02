import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { dataUrlToUint8Array, normalizeImageToPng } from './helpers';

export type PageSizeKey = 'A4' | 'Letter' | 'Legal' | 'A3' | 'A5' | 'Slide16x9' | 'Square';

export const PAGE_SIZES: Record<PageSizeKey, { label: string; width: number; height: number; desc: string }> = {
  A4: { label: 'A4', width: 595.28, height: 841.89, desc: '210 × 297 mm' },
  Letter: { label: 'US Letter', width: 612, height: 792, desc: '8.5 × 11 in' },
  Legal: { label: 'US Legal', width: 612, height: 1008, desc: '8.5 × 14 in' },
  A3: { label: 'A3', width: 841.89, height: 1190.55, desc: '297 × 420 mm' },
  A5: { label: 'A5', width: 419.53, height: 595.28, desc: '148 × 210 mm' },
  Slide16x9: { label: 'Presentation 16:9', width: 960, height: 540, desc: 'Widescreen deck' },
  Square: { label: 'Square', width: 600, height: 600, desc: '600 × 600 pt' },
};

export type TemplateId =
  | 'blank'
  | 'resume'
  | 'invoice'
  | 'certificate'
  | 'letterhead'
  | 'agenda'
  | 'lined'
  | 'grid'
  | 'demo';

export interface CreateBlankOptions {
  size: PageSizeKey;
  orientation: 'portrait' | 'landscape';
  pageCount: number;
  backgroundColor?: string;
}

export async function createBlankPdf(opts: CreateBlankOptions): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle('Untitled Document');
  doc.setCreator('PDFCraft Studio');

  const spec = PAGE_SIZES[opts.size] || PAGE_SIZES.A4;
  let w = spec.width;
  let h = spec.height;
  if (opts.orientation === 'landscape' && h > w) {
    [w, h] = [h, w];
  } else if (opts.orientation === 'portrait' && w > h && opts.size !== 'Slide16x9') {
    [w, h] = [h, w];
  }

  const count = Math.max(1, Math.min(50, opts.pageCount || 1));
  for (let i = 0; i < count; i++) {
    const page = doc.addPage([w, h]);
    if (opts.backgroundColor && opts.backgroundColor !== '#ffffff') {
      const hex = opts.backgroundColor.replace('#', '');
      const num = parseInt(hex, 16);
      const r = ((num >> 16) & 255) / 255;
      const g = ((num >> 8) & 255) / 255;
      const b = (num & 255) / 255;
      page.drawRectangle({ x: 0, y: 0, width: w, height: h, color: rgb(r, g, b) });
    }
  }
  return doc.save();
}

/**
 * Create a rich, professionally designed PDF from a built-in template
 * (Every text block is real native PDF text so users can click & edit any word immediately!)
 */
export async function createTemplatePdf(template: TemplateId): Promise<{ bytes: Uint8Array; filename: string }> {
  if (template === 'blank') {
    return {
      bytes: await createBlankPdf({ size: 'A4', orientation: 'portrait', pageCount: 1 }),
      filename: 'blank-document.pdf',
    };
  }

  const doc = await PDFDocument.create();
  doc.setCreator('PDFCraft Studio');
  const sans = await doc.embedFont(StandardFonts.Helvetica);
  const sansBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const sansItalic = await doc.embedFont(StandardFonts.HelveticaOblique);
  const serif = await doc.embedFont(StandardFonts.TimesRoman);
  const serifBold = await doc.embedFont(StandardFonts.TimesRomanBold);

  if (template === 'resume') {
    doc.setTitle('Professional Resume');
    const page = doc.addPage([595.28, 841.89]);
    const { width, height } = page.getSize();

    // Header band
    page.drawRectangle({ x: 0, y: height - 130, width, height: 130, color: rgb(0.08, 0.16, 0.28) });
    page.drawText('ALEXANDER MORGAN', { x: 46, y: height - 58, size: 24, font: sansBold, color: rgb(1, 1, 1) });
    page.drawText('Principal Software Architect & Engineering Leader', {
      x: 46,
      y: height - 82,
      size: 12,
      font: sans,
      color: rgb(0.66, 0.86, 0.78),
    });
    page.drawText('alex.morgan@example.com  |  +1 (555) 234-5678  |  San Francisco, CA  |  github.com/alexmorgan', {
      x: 46,
      y: height - 108,
      size: 9.5,
      font: sans,
      color: rgb(0.84, 0.89, 0.94),
    });

    let y = height - 165;
    const section = (title: string) => {
      page.drawText(title, { x: 46, y, size: 12, font: sansBold, color: rgb(0.08, 0.45, 0.3) });
      page.drawLine({ start: { x: 46, y: y - 5 }, end: { x: width - 46, y: y - 5 }, thickness: 1, color: rgb(0.82, 0.87, 0.91) });
      y -= 24;
    };

    section('EXECUTIVE SUMMARY');
    const summaryLines = [
      'Results-driven software architect with 12+ years designing high-throughput web applications,',
      'document engines, and cloud-native developer platforms. Track record of shipping products used by',
      'millions of users while mentoring cross-functional engineering teams.',
    ];
    for (const line of summaryLines) {
      page.drawText(line, { x: 46, y, size: 10.5, font: sans, color: rgb(0.2, 0.24, 0.3) });
      y -= 16;
    }
    y -= 14;

    section('WORK EXPERIENCE');
    page.drawText('Staff Frontend Architect — NovaTech Systems', { x: 46, y, size: 11.5, font: sansBold, color: rgb(0.09, 0.13, 0.2) });
    page.drawText('2022 - Present', { x: width - 126, y, size: 10, font: sansItalic, color: rgb(0.4, 0.46, 0.54) });
    y -= 18;
    const exp1 = [
      '- Architected zero-latency client-side PDF editing & collaboration suite serving 1.4M monthly users.',
      '- Cut document export latency by 68% through WebAssembly & Canvas HiDPI pipeline optimization.',
      '- Led design system unification across 14 product modules, improving accessibility score to 99/100.',
    ];
    for (const line of exp1) {
      page.drawText(line, { x: 52, y, size: 10, font: sans, color: rgb(0.22, 0.27, 0.34) });
      y -= 16;
    }
    y -= 10;

    page.drawText('Senior Full-Stack Engineer — CloudGrid Labs', { x: 46, y, size: 11.5, font: sansBold, color: rgb(0.09, 0.13, 0.2) });
    page.drawText('2018 - 2022', { x: width - 115, y, size: 10, font: sansItalic, color: rgb(0.4, 0.46, 0.54) });
    y -= 18;
    const exp2 = [
      '- Built real-time analytics dashboards processing 50k events/sec in TypeScript, React, and Go.',
      '- Designed automated CI/CD deployment workflows reducing release cycles from 2 weeks to daily.',
    ];
    for (const line of exp2) {
      page.drawText(line, { x: 52, y, size: 10, font: sans, color: rgb(0.22, 0.27, 0.34) });
      y -= 16;
    }
    y -= 14;

    section('CORE SKILLS');
    page.drawText('TypeScript, React, Next.js, Node.js, Canvas/WebGL, PDF Internals, PostgreSQL, Docker, AWS', {
      x: 46,
      y,
      size: 10.5,
      font: sans,
      color: rgb(0.2, 0.24, 0.3),
    });
    y -= 28;

    section('EDUCATION');
    page.drawText('B.S. in Computer Science — University of California, Berkeley', {
      x: 46,
      y,
      size: 11,
      font: sansBold,
      color: rgb(0.09, 0.13, 0.2),
    });
    page.drawText('2014 - 2018', { x: width - 115, y, size: 10, font: sansItalic, color: rgb(0.4, 0.46, 0.54) });

    return { bytes: await doc.save(), filename: 'professional-resume.pdf' };
  }

  if (template === 'invoice') {
    doc.setTitle('Business Invoice');
    const page = doc.addPage([595.28, 841.89]);
    const { width, height } = page.getSize();

    page.drawRectangle({ x: 0, y: height - 12, width, height: 12, color: rgb(0.12, 0.63, 0.39) });
    page.drawText('INVOICE', { x: 46, y: height - 68, size: 28, font: sansBold, color: rgb(0.08, 0.14, 0.22) });
    page.drawText('ACME CREATIVE STUDIO LLC', { x: width - 235, y: height - 56, size: 12, font: sansBold, color: rgb(0.08, 0.14, 0.22) });
    page.drawText('420 Innovation Drive, Suite 300', { x: width - 235, y: height - 72, size: 9.5, font: sans, color: rgb(0.38, 0.45, 0.53) });
    page.drawText('billing@acmecreative.io', { x: width - 235, y: height - 86, size: 9.5, font: sans, color: rgb(0.38, 0.45, 0.53) });

    page.drawText('Invoice Number: INV-2026-0148', { x: 46, y: height - 110, size: 10, font: sansBold, color: rgb(0.2, 0.26, 0.34) });
    page.drawText('Issue Date: December 2, 2026', { x: 46, y: height - 126, size: 10, font: sans, color: rgb(0.35, 0.42, 0.5) });
    page.drawText('Due Date: December 31, 2026', { x: 46, y: height - 142, size: 10, font: sans, color: rgb(0.35, 0.42, 0.5) });

    page.drawRectangle({ x: 46, y: height - 230, width: width - 92, height: 68, color: rgb(0.96, 0.97, 0.98) });
    page.drawText('BILL TO:', { x: 60, y: height - 180, size: 9, font: sansBold, color: rgb(0.12, 0.55, 0.35) });
    page.drawText('Horizon Global Technologies', { x: 60, y: height - 198, size: 11.5, font: sansBold, color: rgb(0.08, 0.14, 0.22) });
    page.drawText('Attn: Accounts Payable — 880 Market Street, New York, NY 10018', { x: 60, y: height - 215, size: 9.5, font: sans, color: rgb(0.35, 0.42, 0.5) });

    // Table header
    let y = height - 275;
    page.drawRectangle({ x: 46, y: y - 8, width: width - 92, height: 28, color: rgb(0.09, 0.15, 0.25) });
    page.drawText('DESCRIPTION', { x: 58, y: y + 2, size: 9.5, font: sansBold, color: rgb(1, 1, 1) });
    page.drawText('QTY', { x: 340, y: y + 2, size: 9.5, font: sansBold, color: rgb(1, 1, 1) });
    page.drawText('RATE', { x: 400, y: y + 2, size: 9.5, font: sansBold, color: rgb(1, 1, 1) });
    page.drawText('AMOUNT', { x: 480, y: y + 2, size: 9.5, font: sansBold, color: rgb(1, 1, 1) });

    const rows = [
      ['Custom Web Application Architecture & UX Design', '1', '$3,200.00', '$3,200.00'],
      ['PDF Editor Engine & Interactive Forms Integration', '1', '$2,400.00', '$2,400.00'],
      ['Quality Assurance, Security Audit & Deployment', '12 hrs', '$125.00', '$1,500.00'],
    ];

    y -= 34;
    for (const [desc, qty, rate, amt] of rows) {
      page.drawText(desc, { x: 58, y, size: 10, font: sans, color: rgb(0.15, 0.2, 0.28) });
      page.drawText(qty, { x: 340, y, size: 10, font: sans, color: rgb(0.3, 0.36, 0.44) });
      page.drawText(rate, { x: 400, y, size: 10, font: sans, color: rgb(0.3, 0.36, 0.44) });
      page.drawText(amt, { x: 480, y, size: 10, font: sansBold, color: rgb(0.1, 0.15, 0.24) });
      page.drawLine({ start: { x: 46, y: y - 12 }, end: { x: width - 46, y: y - 12 }, thickness: 0.6, color: rgb(0.88, 0.9, 0.93) });
      y -= 34;
    }

    y -= 18;
    page.drawText('Subtotal:', { x: 380, y, size: 10.5, font: sans, color: rgb(0.35, 0.42, 0.5) });
    page.drawText('$7,100.00', { x: 478, y, size: 10.5, font: sansBold, color: rgb(0.1, 0.15, 0.24) });
    y -= 20;
    page.drawText('Tax (0%):', { x: 380, y, size: 10.5, font: sans, color: rgb(0.35, 0.42, 0.5) });
    page.drawText('$0.00', { x: 498, y, size: 10.5, font: sans, color: rgb(0.35, 0.42, 0.5) });
    y -= 28;
    page.drawRectangle({ x: 365, y: y - 10, width: width - 411, height: 32, color: rgb(0.92, 0.98, 0.95) });
    page.drawText('TOTAL DUE:', { x: 378, y: y + 2, size: 11.5, font: sansBold, color: rgb(0.08, 0.48, 0.3) });
    page.drawText('$7,100.00', { x: 472, y: y + 2, size: 12, font: sansBold, color: rgb(0.08, 0.48, 0.3) });

    page.drawText('Payment Instructions: Wire transfer or ACH within 30 days. Thank you for your business!', {
      x: 46,
      y: 78,
      size: 9.5,
      font: sansItalic,
      color: rgb(0.42, 0.48, 0.55),
    });

    return { bytes: await doc.save(), filename: 'invoice-template.pdf' };
  }

  if (template === 'certificate') {
    doc.setTitle('Certificate of Achievement');
    const page = doc.addPage([841.89, 595.28]); // A4 Landscape
    const { width, height } = page.getSize();

    page.drawRectangle({ x: 24, y: 24, width: width - 48, height: height - 48, borderColor: rgb(0.11, 0.35, 0.28), borderWidth: 4, color: rgb(0.995, 0.992, 0.975) });
    page.drawRectangle({ x: 36, y: 36, width: width - 72, height: height - 72, borderColor: rgb(0.78, 0.62, 0.26), borderWidth: 1.5 });

    const centerText = (txt: string, yPos: number, size: number, font: typeof serif, color = rgb(0.1, 0.16, 0.22)) => {
      const tw = font.widthOfTextAtSize(txt, size);
      page.drawText(txt, { x: (width - tw) / 2, y: yPos, size, font, color });
    };

    centerText('CERTIFICATE OF ACHIEVEMENT', height - 118, 30, serifBold, rgb(0.09, 0.28, 0.22));
    centerText('THIS CERTIFICATE IS PROUDLY PRESENTED TO', height - 165, 11.5, sansBold, rgb(0.55, 0.45, 0.22));
    centerText('Recipient Full Name', height - 235, 38, serifBold, rgb(0.08, 0.12, 0.18));
    page.drawLine({ start: { x: 220, y: height - 252 }, end: { x: width - 220, y: height - 252 }, thickness: 1.2, color: rgb(0.78, 0.62, 0.26) });
    centerText('For outstanding excellence and successful completion of the', height - 295, 13.5, serif, rgb(0.24, 0.28, 0.34));
    centerText('Advanced Software Engineering & Architecture Program', height - 325, 18, serifBold, rgb(0.11, 0.35, 0.28));
    centerText('Awarded on December 2, 2026', height - 365, 12, sansItalic, rgb(0.4, 0.45, 0.52));

    // Signature lines
    page.drawLine({ start: { x: 140, y: 120 }, end: { x: 330, y: 120 }, thickness: 1, color: rgb(0.3, 0.35, 0.42) });
    page.drawText('Program Director', { x: 192, y: 100, size: 10.5, font: sans, color: rgb(0.35, 0.4, 0.48) });

    page.drawLine({ start: { x: width - 330, y: 120 }, end: { x: width - 140, y: 120 }, thickness: 1, color: rgb(0.3, 0.35, 0.42) });
    page.drawText('Chief Executive Officer', { x: width - 295, y: 100, size: 10.5, font: sans, color: rgb(0.35, 0.4, 0.48) });

    return { bytes: await doc.save(), filename: 'certificate-of-achievement.pdf' };
  }

  if (template === 'letterhead') {
    doc.setTitle('Formal Letterhead');
    const page = doc.addPage([595.28, 841.89]);
    const { width, height } = page.getSize();

    page.drawRectangle({ x: 0, y: height - 92, width, height: 92, color: rgb(0.08, 0.14, 0.24) });
    page.drawText('YOUR ORGANIZATION NAME', { x: 52, y: height - 46, size: 18, font: sansBold, color: rgb(1, 1, 1) });
    page.drawText('123 Business Avenue, New York, NY 10001  |  www.yourcompany.com  |  hello@yourcompany.com', {
      x: 52,
      y: height - 68,
      size: 9,
      font: sans,
      color: rgb(0.75, 0.82, 0.9),
    });

    page.drawText('December 2, 2026', { x: 52, y: height - 145, size: 11, font: sans, color: rgb(0.25, 0.3, 0.38) });
    page.drawText('Dear Recipient Name,', { x: 52, y: height - 190, size: 11.5, font: sansBold, color: rgb(0.1, 0.14, 0.2) });
    page.drawText('Click any text on this page using the Text tool to edit it directly in place, or add your signature below.', {
      x: 52,
      y: height - 224,
      size: 11,
      font: sans,
      color: rgb(0.2, 0.25, 0.32),
    });
    page.drawText('Sincerely,', { x: 52, y: height - 320, size: 11, font: sans, color: rgb(0.2, 0.25, 0.32) });
    page.drawText('Your Name & Title', { x: 52, y: height - 375, size: 11, font: sansBold, color: rgb(0.1, 0.14, 0.2) });

    page.drawLine({ start: { x: 52, y: 54 }, end: { x: width - 52, y: 54 }, thickness: 0.75, color: rgb(0.82, 0.86, 0.9) });
    page.drawText('Confidential Business Correspondence', { x: 52, y: 36, size: 8.5, font: sansItalic, color: rgb(0.5, 0.56, 0.64) });

    return { bytes: await doc.save(), filename: 'formal-letterhead.pdf' };
  }

  if (template === 'agenda') {
    doc.setTitle('Meeting Agenda');
    const page = doc.addPage([595.28, 841.89]);
    const { width, height } = page.getSize();

    page.drawText('PROJECT KICKOFF MEETING AGENDA', { x: 48, y: height - 64, size: 20, font: sansBold, color: rgb(0.08, 0.15, 0.26) });
    page.drawLine({ start: { x: 48, y: height - 76 }, end: { x: width - 48, y: height - 76 }, thickness: 2, color: rgb(0.12, 0.63, 0.39) });

    page.drawText('Date: December 2, 2026     |     Time: 10:00 AM - 11:00 AM     |     Location: Conference Room A', {
      x: 48,
      y: height - 102,
      size: 10,
      font: sans,
      color: rgb(0.32, 0.39, 0.47),
    });

    const items = [
      ['10:00 AM', 'Welcome & Objectives Overview', 'Project Lead'],
      ['10:15 AM', 'Architecture & Technical Milestones', 'Engineering'],
      ['10:35 AM', 'Design Review & User Feedback', 'Product Design'],
      ['10:50 AM', 'Action Items, Owners & Next Steps', 'All Attendees'],
    ];
    let y = height - 155;
    for (const [time, topic, owner] of items) {
      page.drawRectangle({ x: 48, y: y - 14, width: width - 96, height: 42, color: rgb(0.96, 0.98, 0.99), borderColor: rgb(0.86, 0.9, 0.94), borderWidth: 0.8 });
      page.drawText(time, { x: 60, y: y + 4, size: 10.5, font: sansBold, color: rgb(0.12, 0.55, 0.35) });
      page.drawText(topic, { x: 145, y: y + 4, size: 11, font: sansBold, color: rgb(0.1, 0.15, 0.24) });
      page.drawText(`Lead: ${owner}`, { x: 430, y: y + 4, size: 9.5, font: sansItalic, color: rgb(0.42, 0.48, 0.56) });
      y -= 56;
    }

    page.drawText('ACTION ITEMS & NOTES', { x: 48, y: y - 16, size: 12, font: sansBold, color: rgb(0.08, 0.15, 0.26) });
    for (let i = 0; i < 9; i++) {
      const ly = y - 48 - i * 32;
      page.drawLine({ start: { x: 48, y: ly }, end: { x: width - 48, y: ly }, thickness: 0.6, color: rgb(0.82, 0.86, 0.9) });
    }

    return { bytes: await doc.save(), filename: 'meeting-agenda.pdf' };
  }

  if (template === 'lined' || template === 'grid') {
    doc.setTitle(template === 'lined' ? 'Lined Notebook' : 'Grid Paper');
    const page = doc.addPage([595.28, 841.89]);
    const { width, height } = page.getSize();

    if (template === 'lined') {
      page.drawLine({ start: { x: 64, y: 0 }, end: { x: 64, y: height }, thickness: 1, color: rgb(0.95, 0.68, 0.68) });
      for (let y = height - 72; y > 40; y -= 24) {
        page.drawLine({ start: { x: 24, y }, end: { x: width - 24, y }, thickness: 0.6, color: rgb(0.78, 0.87, 0.95) });
      }
      return { bytes: await doc.save(), filename: 'lined-notebook.pdf' };
    } else {
      const step = 20;
      for (let x = 20; x < width; x += step) {
        page.drawLine({ start: { x, y: 20 }, end: { x, y: height - 20 }, thickness: 0.45, color: rgb(0.84, 0.88, 0.93) });
      }
      for (let y = 20; y < height; y += step) {
        page.drawLine({ start: { x: 20, y }, end: { x: width - 20, y }, thickness: 0.45, color: rgb(0.84, 0.88, 0.93) });
      }
      return { bytes: await doc.save(), filename: 'grid-paper.pdf' };
    }
  }

  // Default: Rich interactive 2-page Demo PDF for instant testing!
  doc.setTitle('PDFCraft Studio Interactive Demo');
  doc.setAuthor('PDFCraft Studio');
  const p1 = doc.addPage([595.28, 841.89]);
  const { width, height } = p1.getSize();

  p1.drawRectangle({ x: 0, y: height - 115, width, height: 115, color: rgb(0.08, 0.22, 0.18) });
  p1.drawText('PDFCraft Studio — Interactive Sample PDF', { x: 48, y: height - 52, size: 20, font: sansBold, color: rgb(1, 1, 1) });
  p1.drawText('Click ANY existing text on this page with the Text tool to edit it directly in place!', {
    x: 48,
    y: height - 78,
    size: 11,
    font: sans,
    color: rgb(0.68, 0.92, 0.8),
  });
  p1.drawText('Document ID: DEMO-2026-001   |   Status: Draft   |   Confidential', {
    x: 48,
    y: height - 98,
    size: 9.5,
    font: sans,
    color: rgb(0.84, 0.9, 0.88),
  });

  let y = height - 158;
  p1.drawText('1. Try In-Place Existing Text Editing & Find/Replace', { x: 48, y, size: 14, font: sansBold, color: rgb(0.08, 0.14, 0.24) });
  y -= 24;
  const demoLines = [
    'Welcome to PDFCraft Studio! This sample PDF contains native selectable vector text.',
    'Select the Text tool (T) from the top toolbar and click directly on this sentence to edit it.',
    'You can also press Ctrl+F to Find & Replace words like "Draft" with "Approved" across all pages.',
    'Change font family, size, bold, italic, underline, color, or background fill seamlessly.',
  ];
  for (const line of demoLines) {
    p1.drawText(line, { x: 48, y, size: 11, font: sans, color: rgb(0.18, 0.24, 0.32) });
    y -= 20;
  }

  y -= 18;
  p1.drawText('2. Try Signing, Forms, Whiteout, Redact & Annotations', { x: 48, y, size: 14, font: sansBold, color: rgb(0.08, 0.14, 0.24) });
  y -= 26;

  // Boxed contract block
  p1.drawRectangle({ x: 48, y: y - 130, width: width - 96, height: 142, color: rgb(0.96, 0.97, 0.99), borderColor: rgb(0.82, 0.86, 0.92), borderWidth: 1 });
  p1.drawText('SERVICE AGREEMENT SUMMARY (Editable)', { x: 64, y: y - 14, size: 11, font: sansBold, color: rgb(0.11, 0.45, 0.31) });
  p1.drawText('Client Name: Horizon Innovations Inc.', { x: 64, y: y - 38, size: 10.5, font: sans, color: rgb(0.15, 0.2, 0.28) });
  p1.drawText('Project Fee: $12,500.00 USD (Try editing this amount or using Whiteout!)', { x: 64, y: y - 58, size: 10.5, font: sans, color: rgb(0.15, 0.2, 0.28) });
  p1.drawText('Sensitive Code: SSN-000-12-3456 (Try covering this with the Redact tool!)', { x: 64, y: y - 78, size: 10.5, font: sans, color: rgb(0.65, 0.15, 0.15) });
  p1.drawText('Effective Date: December 2, 2026', { x: 64, y: y - 98, size: 10.5, font: sans, color: rgb(0.15, 0.2, 0.28) });

  y -= 180;
  p1.drawText('3. Signature & Approval Block (Use the Sign tool to place your signature)', { x: 48, y, size: 13, font: sansBold, color: rgb(0.08, 0.14, 0.24) });
  y -= 92;
  p1.drawLine({ start: { x: 48, y }, end: { x: 260, y }, thickness: 1, color: rgb(0.3, 0.36, 0.44) });
  p1.drawText('Authorized Signature', { x: 48, y: y - 16, size: 9.5, font: sans, color: rgb(0.4, 0.46, 0.54) });

  p1.drawLine({ start: { x: 320, y }, end: { x: 520, y }, thickness: 1, color: rgb(0.3, 0.36, 0.44) });
  p1.drawText('Date Signed', { x: 320, y: y - 16, size: 9.5, font: sans, color: rgb(0.4, 0.46, 0.54) });

  // Page 2
  const p2 = doc.addPage([595.28, 841.89]);
  p2.drawText('Page 2 — Page Management, Forms & Toolkit Showcase', { x: 48, y: height - 64, size: 18, font: sansBold, color: rgb(0.08, 0.15, 0.26) });
  p2.drawLine({ start: { x: 48, y: height - 76 }, end: { x: width - 48, y: height - 76 }, thickness: 1.5, color: rgb(0.12, 0.63, 0.39) });
  p2.drawText('Use the left Page Sidebar or Page Organizer to drag-and-drop reorder, rotate, duplicate, or extract pages.', {
    x: 48,
    y: height - 106,
    size: 11,
    font: sans,
    color: rgb(0.22, 0.28, 0.36),
  });
  p2.drawText('Status: Draft — Ready for review, watermark, headers/footers, or form fields.', {
    x: 48,
    y: height - 130,
    size: 11,
    font: sans,
    color: rgb(0.22, 0.28, 0.36),
  });
  p2.drawRectangle({ x: 48, y: height - 340, width: width - 96, height: 170, borderColor: rgb(0.75, 0.82, 0.88), borderWidth: 1, borderDashArray: [5, 4] });
  p2.drawText('Drop Images, Shapes, Interactive Form Fields, or Freehand Drawings Here', {
    x: 98,
    y: height - 260,
    size: 11.5,
    font: sansItalic,
    color: rgb(0.48, 0.54, 0.62),
  });

  return { bytes: await doc.save(), filename: 'pdfcraft-sample-demo.pdf' };
}

/**
 * Create a multi-page PDF from an array of uploaded image dataUrls
 */
export async function createPdfFromImages(
  images: Array<{ dataUrl: string; name: string }>,
  opts: { pageSize: 'fit' | PageSizeKey; marginPt: number }
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle('Images to PDF');
  doc.setCreator('PDFCraft Studio');

  for (const item of images) {
    const norm = await normalizeImageToPng(item.dataUrl);
    const bytes = dataUrlToUint8Array(norm.dataUrl);
    const embedded = norm.mimeType === 'image/jpeg' ? await doc.embedJpg(bytes) : await doc.embedPng(bytes);

    if (opts.pageSize === 'fit') {
      const m = opts.marginPt || 0;
      const w = Math.min(norm.width, 1600);
      const scale = w / norm.width;
      const h = norm.height * scale;
      const page = doc.addPage([w + m * 2, h + m * 2]);
      page.drawImage(embedded, { x: m, y: m, width: w, height: h });
    } else {
      const spec = PAGE_SIZES[opts.pageSize] || PAGE_SIZES.A4;
      const isImgLandscape = norm.width > norm.height;
      const pageW = isImgLandscape ? Math.max(spec.width, spec.height) : Math.min(spec.width, spec.height);
      const pageH = isImgLandscape ? Math.min(spec.width, spec.height) : Math.max(spec.width, spec.height);
      const page = doc.addPage([pageW, pageH]);
      const m = opts.marginPt ?? 28;
      const availW = Math.max(40, pageW - m * 2);
      const availH = Math.max(40, pageH - m * 2);
      const ratio = Math.min(availW / norm.width, availH / norm.height);
      const drawW = norm.width * ratio;
      const drawH = norm.height * ratio;
      page.drawImage(embedded, {
        x: (pageW - drawW) / 2,
        y: (pageH - drawH) / 2,
        width: drawW,
        height: drawH,
      });
    }
  }

  return doc.save();
}

/**
 * Create a clean formatted multi-page PDF directly from Markdown / plain text
 */
export async function createPdfFromMarkdown(
  title: string,
  markdown: string,
  size: PageSizeKey = 'A4'
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(title || 'Document');
  doc.setCreator('PDFCraft Studio');

  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const spec = PAGE_SIZES[size] || PAGE_SIZES.A4;
  const pageW = spec.width;
  const pageH = spec.height;
  const margin = 52;
  const maxW = pageW - margin * 2;

  let page = doc.addPage([pageW, pageH]);
  let cursorY = pageH - margin;

  const ensureSpace = (needed: number) => {
    if (cursorY - needed < margin) {
      page = doc.addPage([pageW, pageH]);
      cursorY = pageH - margin;
    }
  };

  const sanitize = (s: string) => s.replace(/[^\x20-\x7E]/g, ' ');

  const drawWrapped = (
    text: string,
    useFont: typeof font,
    fontSize: number,
    color = rgb(0.14, 0.19, 0.26),
    indent = 0
  ) => {
    const safe = sanitize(text);
    const words = safe.split(/\s+/);
    let line = '';
    const lh = fontSize * 1.42;

    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (useFont.widthOfTextAtSize(candidate, fontSize) <= maxW - indent || !line) {
        line = candidate;
      } else {
        ensureSpace(lh);
        page.drawText(line, { x: margin + indent, y: cursorY, size: fontSize, font: useFont, color });
        cursorY -= lh;
        line = word;
      }
    }
    if (line) {
      ensureSpace(lh);
      page.drawText(line, { x: margin + indent, y: cursorY, size: fontSize, font: useFont, color });
      cursorY -= lh;
    }
  };

  if (title.trim()) {
    drawWrapped(title.trim(), bold, 22, rgb(0.06, 0.14, 0.24));
    page.drawLine({
      start: { x: margin, y: cursorY + 4 },
      end: { x: pageW - margin, y: cursorY + 4 },
      thickness: 1.5,
      color: rgb(0.12, 0.63, 0.39),
    });
    cursorY -= 16;
  }

  const rawLines = markdown.split('\n');
  for (const raw of rawLines) {
    const trimmed = raw.trim();
    if (!trimmed) {
      cursorY -= 10;
      continue;
    }
    if (trimmed.startsWith('### ')) {
      cursorY -= 6;
      drawWrapped(trimmed.slice(4), bold, 13, rgb(0.11, 0.38, 0.28));
      cursorY -= 4;
    } else if (trimmed.startsWith('## ')) {
      cursorY -= 10;
      drawWrapped(trimmed.slice(3), bold, 15.5, rgb(0.08, 0.18, 0.3));
      cursorY -= 4;
    } else if (trimmed.startsWith('# ')) {
      cursorY -= 12;
      drawWrapped(trimmed.slice(2), bold, 19, rgb(0.06, 0.14, 0.24));
      cursorY -= 6;
    } else if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      drawWrapped(`•  ${trimmed.slice(2)}`, font, 11, rgb(0.18, 0.23, 0.3), 12);
    } else if (/^---+$/.test(trimmed)) {
      ensureSpace(16);
      page.drawLine({
        start: { x: margin, y: cursorY },
        end: { x: pageW - margin, y: cursorY },
        thickness: 0.75,
        color: rgb(0.82, 0.86, 0.9),
      });
      cursorY -= 14;
    } else {
      drawWrapped(trimmed.replace(/\*\*/g, ''), font, 11, rgb(0.18, 0.23, 0.3));
    }
  }

  return doc.save();
}
