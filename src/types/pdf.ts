export type EditorTool =
  | 'select'
  | 'text'
  | 'link'
  | 'form'
  | 'image'
  | 'sign'
  | 'whiteout'
  | 'redact'
  | 'highlight'
  | 'draw'
  | 'comment'
  | 'shape'
  | 'crop';

export type ShapeKind =
  | 'rectangle'
  | 'rounded-rect'
  | 'ellipse'
  | 'line'
  | 'arrow'
  | 'check'
  | 'cross'
  | 'star';

export type FormFieldKind = 'text' | 'textarea' | 'checkbox' | 'radio' | 'dropdown';

export type FontFamilyKey =
  | 'Helvetica'
  | 'Times'
  | 'Courier'
  | 'Caveat'
  | 'Dancing Script';

export type TextAlign = 'left' | 'center' | 'right';

export interface SourcePdfRecord {
  id: string;
  name: string;
  bytes: Uint8Array;
  pageCount: number;
}

export interface CropBox {
  x: number; // PDF points from left
  y: number; // PDF points from top
  width: number;
  height: number;
}

export interface PageDescriptor {
  id: string;
  sourcePdfId: string;
  sourcePageIndex: number; // 0-based index in source PDF
  widthPt: number; // canonical width at rotation 0? No: visual width after current rotation
  heightPt: number; // visual height after current rotation
  baseWidthPt: number; // unrotated source width
  baseHeightPt: number; // unrotated source height
  rotation: 0 | 90 | 180 | 270; // additional/visual rotation
  baseRotation: number; // source PDF inherent rotation
  cropBox?: CropBox;
}

/**
 * Detected text span from pdf.js for Sejda-style in-place editing
 */
export interface DetectedTextRun {
  id: string;
  pageId: string;
  text: string;
  x: number; // top-left PDF pts
  y: number; // top-left PDF pts
  width: number;
  height: number;
  fontSize: number;
  fontFamily: FontFamilyKey;
  bold: boolean;
  italic: boolean;
  baselineY: number;
}

export interface BaseElement {
  id: string;
  pageId: string;
  type:
    | 'text'
    | 'image'
    | 'signature'
    | 'whiteout'
    | 'redact'
    | 'shape'
    | 'highlight'
    | 'draw'
    | 'link'
    | 'form'
    | 'comment';
  x: number; // PDF pts from left
  y: number; // PDF pts from top
  width: number; // PDF pts
  height: number; // PDF pts
  rotation?: number; // degrees clockwise
  opacity?: number; // 0..1
  locked?: boolean;
}

export interface TextElement extends BaseElement {
  type: 'text';
  text: string;
  fontFamily: FontFamilyKey;
  fontSize: number;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strikethrough: boolean;
  color: string;
  backgroundColor: string; // 'transparent' or hex
  align: TextAlign;
  lineHeight: number;
  /** If true, this element replaces an existing detected PDF text run */
  isReplacement?: boolean;
  sourceRunId?: string;
  /** Original bounding box covered by background patch */
  coverBox?: { x: number; y: number; width: number; height: number };
}

export interface ImageElement extends BaseElement {
  type: 'image';
  dataUrl: string;
  mimeType: 'image/png' | 'image/jpeg';
  aspectRatio: number;
  borderRadius?: number;
}

export interface SignatureElement extends BaseElement {
  type: 'signature';
  dataUrl: string; // transparent PNG
  label?: string;
}

export interface WhiteoutElement extends BaseElement {
  type: 'whiteout';
  fillColor: string; // default '#ffffff', supports eyedropper color
  borderColor?: string;
}

export interface RedactElement extends BaseElement {
  type: 'redact';
  fillColor: string; // default '#000000'
  label?: string; // e.g., 'REDACTED' or ''
}

export interface ShapeElement extends BaseElement {
  type: 'shape';
  shapeKind: ShapeKind;
  strokeColor: string;
  strokeWidth: number;
  fillColor: string; // 'transparent' or hex
  dashed?: boolean;
}

export interface HighlightElement extends BaseElement {
  type: 'highlight';
  color: string; // e.g., '#fde047'
  markupKind: 'highlight' | 'underline' | 'strikethrough';
}

export interface DrawPoint {
  x: number; // relative to element x (or normalized 0..width)
  y: number; // relative to element y
}

export interface DrawElement extends BaseElement {
  type: 'draw';
  points: DrawPoint[]; // stored in page PDF pt coords relative to (x, y)
  strokeColor: string;
  strokeWidth: number;
}

export interface LinkElement extends BaseElement {
  type: 'link';
  linkKind: 'url' | 'page';
  url: string;
  targetPage: number; // 1-based page number
  label?: string;
  showBorder?: boolean;
}

export interface FormElement extends BaseElement {
  type: 'form';
  fieldKind: FormFieldKind;
  fieldName: string;
  placeholder: string;
  value: string;
  checked: boolean;
  options: string[]; // for dropdown / radio
  radioGroup?: string;
  fontSize: number;
  required?: boolean;
  borderColor: string;
  backgroundColor: string;
}

export interface CommentElement extends BaseElement {
  type: 'comment';
  author: string;
  content: string;
  color: string;
  createdAt: string;
  resolved?: boolean;
}

export type EditorElement =
  | TextElement
  | ImageElement
  | SignatureElement
  | WhiteoutElement
  | RedactElement
  | ShapeElement
  | HighlightElement
  | DrawElement
  | LinkElement
  | FormElement
  | CommentElement;

export interface WatermarkConfig {
  enabled: boolean;
  text: string;
  fontSize: number;
  color: string;
  opacity: number;
  rotation: number;
  position: 'center' | 'tiled' | 'top' | 'bottom';
  pageRange: string; // '' or 'all' or '1-3, 5'
}

export interface HeaderFooterConfig {
  enabled: boolean;
  headerLeft: string;
  headerCenter: string;
  headerRight: string;
  footerLeft: string;
  footerCenter: string;
  footerRight: string;
  fontSize: number;
  color: string;
  marginPt: number;
  skipFirstPage: boolean;
}

export interface PdfMetadata {
  title: string;
  author: string;
  subject: string;
  keywords: string;
  creator: string;
}

export interface SavedSignature {
  id: string;
  name: string;
  dataUrl: string;
  createdAt: number;
}

export interface ToolDefaults {
  fontFamily: FontFamilyKey;
  fontSize: number;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strikethrough: boolean;
  textColor: string;
  textBgColor: string;
  textAlign: TextAlign;
  shapeKind: ShapeKind;
  strokeColor: string;
  strokeWidth: number;
  fillColor: string;
  dashed: boolean;
  highlightColor: string;
  markupKind: 'highlight' | 'underline' | 'strikethrough';
  drawColor: string;
  drawWidth: number;
  whiteoutColor: string;
  redactLabel: string;
  formFieldKind: FormFieldKind;
  opacity: number;
}

export interface DocumentSnapshot {
  pages: PageDescriptor[];
  elements: EditorElement[];
  watermark: WatermarkConfig;
  headerFooter: HeaderFooterConfig;
  metadata: PdfMetadata;
}

export type ToolkitTab =
  | 'merge'
  | 'split'
  | 'watermark'
  | 'header-footer'
  | 'compress'
  | 'pdf-to-images'
  | 'metadata';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  detail?: string;
}
