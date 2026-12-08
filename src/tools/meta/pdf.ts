import {
  ArrowDownUp,
  BookOpen,
  CalendarDays,
  Camera,
  Crop,
  Eraser,
  Eye,
  EyeOff,
  FileCode2,
  FileImage,
  FileSearch,
  FileText,
  FileType2,
  Files,
  GitCompare,
  Hash,
  Images,
  Info,
  KeyRound,
  LayoutGrid,
  Lock,
  LockOpen,
  Maximize,
  Minimize2,
  Paperclip,
  PenLine,
  Presentation,
  Ruler,
  Scissors,
  Signature,
  Stamp,
  Type,
  type LucideIcon,
} from 'lucide-react';
import type { CategoryId, ToolMeta } from '../../types/tool';

type Props = Record<string, unknown> | undefined;

function m(id: string, icon: LucideIcon, title: string, summary: string, engine: string, props?: Props, keywords: string[] = [], category: CategoryId = 'pdf'): ToolMeta {
  return { id, category, icon, title, summary, engine, props, keywords };
}

export const PDF_META: ToolMeta[] = [
  m('pdf-studio', LayoutGrid, 'PDF Studio', 'Every PDF tool in one place', 'pdfStudio', undefined, ['all', 'hub']),

  // Pages
  m('pdf-organizer', LayoutGrid, 'Page Organizer', 'Move, rotate, copy and delete pages with thumbnails', 'pdfOrganizer', { preset: 'organize' }, ['organize', 'arrange']),
  m('pdf-reorder', ArrowDownUp, 'Reorder Pages', 'Drag pages into a new order', 'pdfOrganizer', { preset: 'reorder' }, ['sort', 'move']),
  m('pdf-delete-pages', Scissors, 'Delete PDF Pages', 'Remove pages you do not want', 'pdfOrganizer', { preset: 'delete' }, ['remove']),
  m('pdf-duplicate', Files, 'Duplicate Pages', 'Repeat pages inside a PDF', 'pdfOrganizer', { preset: 'duplicate' }, ['copy', 'repeat']),
  m('pdf-reverse', ArrowDownUp, 'Reverse PDF Pages', 'Put the last page first', 'pdfOrganizer', { preset: 'reverse' }, ['backwards']),
  m('pdf-extract-odd-even', Scissors, 'Extract Odd or Even Pages', 'Keep only the odd or the even pages', 'pdfOrganizer', { preset: 'odd-even' }, ['duplex']),
  m('pdf-delete-blank', Scissors, 'Remove Pages by Range', 'Type the page numbers to remove', 'pdfOrganizer', { preset: 'remove-range' }, ['delete', 'range', 'blank']),
  m('pdf-interleave', Files, 'Merge Front & Back Scans', 'Interleave one-sided scans into the right order', 'pdfLayout', { kind: 'interleave' }, ['scan', 'duplex']),

  // Edit and sign
  m('pdf-editor', PenLine, 'PDF Editor', 'Add text, boxes, highlights, drawings and pictures', 'pdfMarkup', { mode: 'editor' }, ['edit', 'write']),
  m('pdf-annotate', PenLine, 'PDF Annotator', 'Highlight, draw and add notes', 'pdfMarkup', { mode: 'annotate' }, ['comment', 'highlight']),
  m('pdf-sign', Signature, 'Sign PDF', 'Draw, type or load a signature and place it on a page', 'pdfMarkup', { mode: 'sign' }, ['signature', 'esign']),
  m('pdf-redact', EyeOff, 'Redact PDF (secure)', 'Black out content so the hidden text is really removed', 'pdfMarkup', { mode: 'redact' }, ['censor', 'privacy', 'black out']),
  m('pdf-flatten', FileText, 'Flatten PDF Form', 'Turn filled form fields into normal page content', 'pdfShrink', { kind: 'flatten' }, ['form', 'fields']),
  m('pdf-watermark', Stamp, 'Add Watermark', 'Stamp text across the pages of a PDF', 'pdfStamp', { kind: 'watermark' }, ['draft', 'confidential']),
  m('pdf-page-numbers', Hash, 'Add Page Numbers', 'Number the pages of a PDF', 'pdfStamp', { kind: 'page-numbers' }, ['pagination']),
  m('pdf-header-footer', Type, 'PDF Header & Footer', 'Add a header and footer with page numbers and dates', 'pdfStamp', { kind: 'header-footer' }, ['running head']),
  m('pdf-add-date', CalendarDays, 'Add Date to PDF', 'Stamp a date on every page', 'pdfStamp', { kind: 'date' }, ['stamp']),
  m('pdf-bates', Hash, 'Bates Numbering', 'Add sequential legal numbering with a prefix', 'pdfStamp', { kind: 'bates' }, ['legal', 'discovery']),

  // Layout
  m('pdf-crop', Crop, 'Crop PDF', 'Trim the visible edges of every page', 'pdfLayout', { kind: 'crop' }, ['trim']),
  m('pdf-resize', Maximize, 'Resize PDF Pages', 'Fit every page to A4, Letter and other sizes', 'pdfLayout', { kind: 'resize' }, ['a4', 'letter', 'scale']),
  m('pdf-margins', Maximize, 'Add Margins to PDF', 'Add white space around every page', 'pdfLayout', { kind: 'margins' }, ['padding', 'border']),
  m('pdf-n-up', LayoutGrid, 'N-up PDF (Pages per Sheet)', 'Put 2, 4, 6 or 9 pages on one sheet', 'pdfLayout', { kind: 'nup' }, ['handout', '2-up']),
  m('pdf-booklet', BookOpen, 'PDF Booklet Maker', 'Arrange pages for a folded booklet', 'pdfLayout', { kind: 'booklet' }, ['fold', 'imposition']),
  m('pdf-compress', Minimize2, 'Compress PDF', 'Make a PDF smaller', 'pdfShrink', { kind: 'compress' }, ['reduce', 'size', 'smaller']),

  // Convert
  m('pdf-to-images', FileImage, 'PDF to Images', 'Render pages to PNG, JPG or WebP at any resolution', 'pdfRender', { format: 'image/png' }, ['pdf', 'png', 'jpg'], 'images'),
  m('pdf-images', Images, 'Extract PDF Images', 'Pull the pictures out of a PDF', 'pdfInspect', { kind: 'images' }, ['pdf', 'extract'], 'images'),
  m('pdf-to-jpg', FileImage, 'PDF to JPG', 'Turn PDF pages into JPG images', 'pdfRender', { format: 'image/jpeg' }, ['jpeg', 'image']),
  m('pdf-to-png', FileImage, 'PDF to PNG', 'Turn PDF pages into PNG images', 'pdfRender', { format: 'image/png' }, ['image']),
  m('pdf-to-webp', FileImage, 'PDF to WebP', 'Turn PDF pages into WebP images', 'pdfRender', { format: 'image/webp' }, ['image']),
  m('pdf-to-text', FileText, 'PDF to Text', 'Extract the text from a PDF', 'pdfText', { mode: 'text' }, ['extract', 'txt', 'copy']),
  m('pdf-to-html', FileCode2, 'PDF to HTML', 'Extract text as a simple web page', 'pdfText', { mode: 'html' }, ['web']),
  m('text-to-pdf', FileText, 'Text to PDF', 'Turn plain text into a PDF', 'pdfCreate', { kind: 'text' }, ['txt']),
  m('markdown-to-pdf', FileType2, 'Markdown to PDF', 'Turn Markdown into a formatted PDF', 'pdfCreate', { kind: 'markdown' }, ['md']),
  m('docx-to-pdf', FileType2, 'Word to PDF', 'Convert a .docx file through your print window', 'pdfCreate', { kind: 'word' }, ['docx', 'office']),
  m('html-to-pdf', FileCode2, 'HTML to PDF', 'Print HTML to PDF through your browser', 'pdfCreate', { kind: 'html' }, ['web page']),

  // Security and privacy
  m('pdf-protect', Lock, 'Protect PDF', 'Add a password with AES-256 encryption', 'pdfSecurity', { kind: 'protect' }, ['password', 'encrypt']),
  m('pdf-unlock', LockOpen, 'Unlock PDF', 'Remove a password you know', 'pdfSecurity', { kind: 'unlock' }, ['password', 'decrypt']),
  m('pdf-change-password', KeyRound, 'Change PDF Password', 'Replace the password on a PDF', 'pdfSecurity', { kind: 'change' }, ['password']),
  m('pdf-restrict', Lock, 'Restrict PDF Permissions', 'Ask readers to block printing, copying or editing', 'pdfSecurity', { kind: 'restrict' }, ['permissions', 'owner']),
  m('pdf-remove-metadata', Eraser, 'Remove PDF Metadata', 'Strip author, title and XMP data', 'pdfInspect', { kind: 'strip' }, ['privacy', 'clean']),

  // Read and inspect
  m('pdf-viewer', Eye, 'PDF Viewer', 'Read a PDF with zoom, rotate and full screen', 'pdfViewer', { mode: 'viewer' }, ['reader', 'open']),
  m('pdf-presentation', Presentation, 'PDF Presentation Mode', 'Show a PDF as full-screen slides', 'pdfViewer', { mode: 'presentation' }, ['slides', 'present']),
  m('pdf-screenshot', Camera, 'PDF Screenshot', 'Capture a page or part of a page as an image', 'pdfViewer', { mode: 'screenshot' }, ['capture', 'crop']),
  m('pdf-compare', GitCompare, 'Compare PDFs', 'See text and visual differences between two PDFs', 'pdfCompare', undefined, ['diff']),
  m('pdf-word-counter', Type, 'PDF Word Counter', 'Count words, characters and reading time', 'pdfText', { mode: 'words' }, ['count']),
  m('pdf-inspector', Info, 'PDF Metadata', 'View and edit title, author and other details', 'pdfInspect', { kind: 'metadata' }, ['properties', 'author']),
  m('pdf-page-counter', Hash, 'PDF Page Counter', 'Count the pages and their orientation', 'pdfInspect', { kind: 'count' }, ['number of pages']),
  m('pdf-page-dimensions', Ruler, 'PDF Page Size & Orientation', 'Measure every page', 'pdfInspect', { kind: 'dimensions' }, ['paper size']),
  m('pdf-version', Info, 'PDF Version Checker', 'Find which PDF version a file uses', 'pdfInspect', { kind: 'version' }, []),
  m('pdf-fonts', Type, 'PDF Font Inspector', 'List the fonts and whether they are embedded', 'pdfInspect', { kind: 'fonts' }, ['typeface', 'embedded']),
  m('pdf-attachments', Paperclip, 'PDF Attachment Extractor', 'Save files attached inside a PDF', 'pdfInspect', { kind: 'attachments' }, ['embedded files']),
  m('pdf-color-space', FileSearch, 'PDF Color Space Inspector', 'Check the color spaces of embedded images', 'pdfInspect', { kind: 'colors' }, ['cmyk', 'rgb', 'print']),
  m('pdf-size-analyzer', FileSearch, 'PDF Size Analyzer', 'See what takes up space in a PDF', 'pdfInspect', { kind: 'size' }, ['weight', 'big']),
  m('pdf-structure', FileSearch, 'PDF Structure Inspector', 'Look at the objects inside a PDF', 'pdfInspect', { kind: 'structure' }, ['objects', 'debug']),
];
