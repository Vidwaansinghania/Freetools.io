/**
 * PDF operations: bytes in, bytes out. No DOM, so every function here is unit-tested.
 */
import {
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFName,
  PDFNumber,
  PDFRawStream,
  PDFRef,
  PDFStream,
  PDFString,
  PDFHexString,
  StandardFonts,
  decodePDFRawStream,
  degrees,
  rgb,
  type PDFFont,
  type PDFPage,
} from '@cantoo/pdf-lib';

export type Bytes = Uint8Array;

export async function loadPdf(bytes: Bytes, password?: string): Promise<PDFDocument> {
  try {
    return await PDFDocument.load(bytes, { updateMetadata: false, ...(password !== undefined ? { password } : {}) });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (/encrypt|password/i.test(msg)) {
      throw new Error(password ? 'That password does not open this PDF.' : 'This PDF is encrypted (a password or permission lock). Use the Unlock PDF tool first.');
    }
    throw new Error(`This file could not be read as a PDF (${msg.slice(0, 120)})`);
  }
}

/** Page count for any PDF that can be read without a password, including permission-restricted ones. */
export async function pageCount(bytes: Bytes): Promise<number> {
  try {
    return (await loadPdf(bytes)).getPageCount();
  } catch (e) {
    try {
      return (await loadPdf(bytes, '')).getPageCount();
    } catch {
      throw e;
    }
  }
}

// ---------------------------------------------------------------- pages

export interface PageRef {
  /** 0-based index in the source document */
  index: number;
  /** Extra clockwise rotation in degrees */
  rotate?: number;
}

/** Build a new PDF from the listed pages, in that order. Pages may repeat. */
export async function assemblePages(bytes: Bytes, pages: PageRef[]): Promise<Bytes> {
  if (pages.length === 0) throw new Error('No pages left. Keep at least one page.');
  const src = await loadPdf(bytes);
  const out = await PDFDocument.create();
  for (const ref of pages) {
    const [copy] = await out.copyPages(src, [ref.index]);
    if (ref.rotate) copy.setRotation(degrees((copy.getRotation().angle + ref.rotate + 360) % 360));
    out.addPage(copy);
  }
  return out.save();
}

export async function interleave(front: Bytes, back: Bytes, reverseBack: boolean): Promise<Bytes> {
  const a = await loadPdf(front);
  const b = await loadPdf(back);
  const out = await PDFDocument.create();
  const aPages = await out.copyPages(a, a.getPageIndices());
  const bIdx = b.getPageIndices();
  if (reverseBack) bIdx.reverse();
  const bPages = await out.copyPages(b, bIdx);
  for (let i = 0; i < Math.max(aPages.length, bPages.length); i++) {
    if (aPages[i]) out.addPage(aPages[i]);
    if (bPages[i]) out.addPage(bPages[i]);
  }
  return out.save();
}

// ---------------------------------------------------------------- geometry

/** Visible page box and rotation, as a reader would see the page. */
function view(page: PDFPage) {
  const box = page.getCropBox();
  const rot = (((page.getRotation().angle % 360) + 360) % 360) as 0 | 90 | 180 | 270;
  const swap = rot === 90 || rot === 270;
  return { box, rot, width: swap ? box.height : box.width, height: swap ? box.width : box.height };
}

/** Map a point in what the reader sees (origin bottom-left) to page coordinates. */
function toPage(page: PDFPage, vx: number, vy: number) {
  const { box, rot } = view(page);
  if (rot === 90) return { x: box.x + box.width - vy, y: box.y + vx };
  if (rot === 180) return { x: box.x + box.width - vx, y: box.y + box.height - vy };
  if (rot === 270) return { x: box.x + vy, y: box.y + box.height - vx };
  return { x: box.x + vx, y: box.y + vy };
}

// ---------------------------------------------------------------- stamping

export function hexColor(hex: string) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h.slice(0, 6), 16) || 0;
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

/** Characters above Latin-1 that the WinAnsi encoding also covers. */
const WIN_ANSI_EXTRA = new Set('€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ');

/** Standard PDF fonts only cover Western European characters; fail with a readable message. */
export function assertEncodable(_font: PDFFont, text: string) {
  for (const ch of text) {
    const c = ch.codePointAt(0)!;
    const ok = ch === '\n' || ch === '\r' || ch === '\t' || (c >= 0x20 && c <= 0x7e) || (c >= 0xa0 && c <= 0xff) || WIN_ANSI_EXTRA.has(ch);
    if (!ok) throw new Error(`The built-in PDF font cannot draw "${ch}". Use Latin letters, numbers and common punctuation.`);
  }
}

export type Position = 'top-left' | 'top-center' | 'top-right' | 'bottom-left' | 'bottom-center' | 'bottom-right';

export interface StampItem {
  /** May contain {page}, {total}, {n} (running number), {date} and {file} */
  text: string;
  position: Position;
}

export interface StampOptions {
  items: StampItem[];
  size: number;
  color: string;
  margin: number;
  /** 0-based page indexes to stamp; undefined stamps every page */
  pages?: number[];
  startNumber?: number;
  digits?: number;
  date?: string;
  fileName?: string;
}

export async function stampText(bytes: Bytes, o: StampOptions): Promise<Bytes> {
  const doc = await loadPdf(bytes);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const all = doc.getPages();
  const targets = o.pages ?? all.map((_, i) => i);
  let running = o.startNumber ?? 1;
  for (const i of targets) {
    const page = all[i];
    if (!page) continue;
    const v = view(page);
    for (const item of o.items) {
      const text = item.text
        .replaceAll('{page}', String((o.startNumber ?? 1) + i))
        .replaceAll('{total}', String(all.length))
        .replaceAll('{n}', String(running).padStart(o.digits ?? 1, '0'))
        .replaceAll('{date}', o.date ?? '')
        .replaceAll('{file}', o.fileName ?? '');
      if (!text) continue;
      assertEncodable(font, text);
      const width = font.widthOfTextAtSize(text, o.size);
      const [vert, horiz] = item.position.split('-');
      const vx = horiz === 'left' ? o.margin : horiz === 'right' ? v.width - o.margin - width : (v.width - width) / 2;
      const vy = vert === 'top' ? v.height - o.margin - o.size : o.margin;
      const at = toPage(page, vx, vy);
      page.drawText(text, { x: at.x, y: at.y, size: o.size, font, color: hexColor(o.color), rotate: degrees(v.rot) });
    }
    running += 1;
  }
  return doc.save();
}

export interface WatermarkOptions {
  text: string;
  size: number;
  color: string;
  opacity: number;
  angle: number;
  tile: boolean;
  pages?: number[];
}

export async function watermark(bytes: Bytes, o: WatermarkOptions): Promise<Bytes> {
  if (!o.text.trim()) throw new Error('Type the watermark text first.');
  const doc = await loadPdf(bytes);
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  assertEncodable(font, o.text);
  const all = doc.getPages();
  const width = font.widthOfTextAtSize(o.text, o.size);
  const rad = (o.angle * Math.PI) / 180;
  for (const i of o.pages ?? all.map((_, k) => k)) {
    const page = all[i];
    if (!page) continue;
    const v = view(page);
    const centers: [number, number][] = [];
    if (o.tile) {
      for (let y = o.size * 2; y < v.height; y += o.size * 4) {
        for (let x = width / 2; x < v.width + width / 2; x += width + o.size * 2) centers.push([x, y]);
      }
    } else centers.push([v.width / 2, v.height / 2]);
    for (const [cx, cy] of centers) {
      // Start point of the baseline so that the text is centered on (cx, cy) after rotation.
      const sx = cx - (Math.cos(rad) * width) / 2 + (Math.sin(rad) * o.size) / 3;
      const sy = cy - (Math.sin(rad) * width) / 2 - (Math.cos(rad) * o.size) / 3;
      const at = toPage(page, sx, sy);
      page.drawText(o.text, { x: at.x, y: at.y, size: o.size, font, color: hexColor(o.color), opacity: o.opacity, rotate: degrees(o.angle + v.rot) });
    }
  }
  return doc.save();
}

// ---------------------------------------------------------------- layout

export const PAPER: Record<string, [number, number]> = {
  A3: [841.89, 1190.55],
  A4: [595.28, 841.89],
  A5: [419.53, 595.28],
  Letter: [612, 792],
  Legal: [612, 1008],
  Tabloid: [792, 1224],
};

export async function cropPages(bytes: Bytes, m: { top: number; right: number; bottom: number; left: number }): Promise<Bytes> {
  const doc = await loadPdf(bytes);
  for (const page of doc.getPages()) {
    const v = view(page);
    if (m.left + m.right >= v.width || m.top + m.bottom >= v.height) throw new Error('Those margins would remove the whole page.');
    const a = toPage(page, m.left, m.bottom);
    const b = toPage(page, v.width - m.right, v.height - m.top);
    page.setCropBox(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y));
  }
  return doc.save();
}

/** Draw a source page (honoring its rotation and crop) into a rectangle of another page. */
async function placePage(out: PDFDocument, target: PDFPage, src: PDFPage, x: number, y: number, w: number, h: number) {
  if (!src.node.Contents()) return;
  const v = view(src);
  const emb = await out.embedPage(src, { left: v.box.x, bottom: v.box.y, right: v.box.x + v.box.width, top: v.box.y + v.box.height });
  const k = Math.min(w / v.width, h / v.height);
  const dw = v.width * k;
  const dh = v.height * k;
  const ox = x + (w - dw) / 2;
  const oy = y + (h - dh) / 2;
  if (v.rot === 90) target.drawPage(emb, { x: ox, y: oy + dh, width: dh, height: dw, rotate: degrees(-90) });
  else if (v.rot === 180) target.drawPage(emb, { x: ox + dw, y: oy + dh, width: dw, height: dh, rotate: degrees(180) });
  else if (v.rot === 270) target.drawPage(emb, { x: ox + dw, y: oy, width: dh, height: dw, rotate: degrees(90) });
  else target.drawPage(emb, { x: ox, y: oy, width: dw, height: dh });
}

export async function resizePages(bytes: Bytes, paper: [number, number], autoOrient = true): Promise<Bytes> {
  const src = await loadPdf(bytes);
  const out = await PDFDocument.create();
  for (const sp of src.getPages()) {
    const v = view(sp);
    const landscape = autoOrient && v.width > v.height;
    const [pw, ph] = landscape ? [paper[1], paper[0]] : paper;
    const page = out.addPage([pw, ph]);
    await placePage(out, page, sp, 0, 0, pw, ph);
  }
  return out.save();
}

export async function addMargins(bytes: Bytes, m: { top: number; right: number; bottom: number; left: number }): Promise<Bytes> {
  const src = await loadPdf(bytes);
  const out = await PDFDocument.create();
  for (const sp of src.getPages()) {
    const v = view(sp);
    const page = out.addPage([v.width + m.left + m.right, v.height + m.top + m.bottom]);
    await placePage(out, page, sp, m.left, m.bottom, v.width, v.height);
  }
  return out.save();
}

export async function nUp(bytes: Bytes, perSheet: 2 | 4 | 6 | 9, paper: [number, number], gap = 12): Promise<Bytes> {
  const src = await loadPdf(bytes);
  const out = await PDFDocument.create();
  const [cols, rows] = perSheet === 2 ? [2, 1] : perSheet === 4 ? [2, 2] : perSheet === 6 ? [3, 2] : [3, 3];
  const landscape = cols > rows;
  const [pw, ph] = landscape ? [paper[1], paper[0]] : paper;
  const cw = (pw - gap * (cols + 1)) / cols;
  const ch = (ph - gap * (rows + 1)) / rows;
  const pages = src.getPages();
  for (let s = 0; s < pages.length; s += perSheet) {
    const sheet = out.addPage([pw, ph]);
    for (let k = 0; k < perSheet && s + k < pages.length; k++) {
      const col = k % cols;
      const row = Math.floor(k / cols);
      await placePage(out, sheet, pages[s + k], gap + col * (cw + gap), ph - (row + 1) * (ch + gap), cw, ch);
    }
  }
  return out.save();
}

/** Page order for a folded booklet, as [left, right] pairs of 0-based indexes (null = blank). */
export function bookletOrder(count: number): [number | null, number | null][] {
  const total = Math.ceil(count / 4) * 4;
  const at = (i: number) => (i < count ? i : null);
  const out: [number | null, number | null][] = [];
  for (let i = 0; i < total / 2; i++) {
    const hi = total - 1 - i;
    out.push(i % 2 === 0 ? [at(hi), at(i)] : [at(i), at(hi)]);
  }
  return out;
}

export async function booklet(bytes: Bytes, paper: [number, number]): Promise<Bytes> {
  const src = await loadPdf(bytes);
  const out = await PDFDocument.create();
  const pages = src.getPages();
  const [pw, ph] = [paper[1], paper[0]];
  for (const pair of bookletOrder(pages.length)) {
    const sheet = out.addPage([pw, ph]);
    for (let side = 0; side < 2; side++) {
      const idx = pair[side];
      if (idx !== null) await placePage(out, sheet, pages[idx], side * (pw / 2), 0, pw / 2, ph);
    }
  }
  return out.save();
}

// ---------------------------------------------------------------- metadata

export interface PdfInfo {
  title: string;
  author: string;
  subject: string;
  keywords: string;
  creator: string;
  producer: string;
  created: string;
  modified: string;
  hasXmp: boolean;
  pages: number;
  version: string;
}

export function pdfVersion(bytes: Bytes): string {
  const head = new TextDecoder('latin1').decode(bytes.slice(0, 1024));
  return /%PDF-(\d\.\d)/.exec(head)?.[1] ?? 'unknown';
}

export async function readInfo(bytes: Bytes): Promise<PdfInfo> {
  const doc = await loadPdf(bytes);
  const date = (d: Date | undefined) => (d && !Number.isNaN(d.getTime()) ? d.toISOString().replace('T', ' ').slice(0, 19) + ' UTC' : '');
  const safe = <T>(fn: () => T): T | undefined => {
    try {
      return fn();
    } catch {
      return undefined;
    }
  };
  return {
    title: safe(() => doc.getTitle()) ?? '',
    author: safe(() => doc.getAuthor()) ?? '',
    subject: safe(() => doc.getSubject()) ?? '',
    keywords: safe(() => doc.getKeywords()) ?? '',
    creator: safe(() => doc.getCreator()) ?? '',
    producer: safe(() => doc.getProducer()) ?? '',
    created: date(safe(() => doc.getCreationDate())),
    modified: date(safe(() => doc.getModificationDate())),
    hasXmp: Boolean(doc.catalog.get(PDFName.of('Metadata'))),
    pages: doc.getPageCount(),
    version: pdfVersion(bytes),
  };
}

export async function writeInfo(bytes: Bytes, info: Partial<Pick<PdfInfo, 'title' | 'author' | 'subject' | 'keywords' | 'creator' | 'producer'>>): Promise<Bytes> {
  const doc = await loadPdf(bytes);
  if (info.title !== undefined) doc.setTitle(info.title);
  if (info.author !== undefined) doc.setAuthor(info.author);
  if (info.subject !== undefined) doc.setSubject(info.subject);
  if (info.keywords !== undefined) doc.setKeywords(info.keywords.split(/[,;]\s*|\s+/).filter(Boolean));
  if (info.creator !== undefined) doc.setCreator(info.creator);
  if (info.producer !== undefined) doc.setProducer(info.producer);
  // The old XMP packet would still show the previous values.
  dropKey(doc, doc.catalog, 'Metadata');
  return doc.save();
}

/** Remove a dictionary entry and delete the object it pointed to, so the data is not left in the file. */
function dropKey(doc: PDFDocument, dict: PDFDict, key: string) {
  const name = PDFName.of(key);
  const value = dict.get(name);
  if (value instanceof PDFRef) doc.context.delete(value);
  dict.delete(name);
}

/** Remove the Info dictionary, XMP packets and editor data from the document and every page. */
export async function removeMetadata(bytes: Bytes): Promise<Bytes> {
  const doc = await loadPdf(bytes);
  const info = doc.context.trailerInfo.Info;
  if (info instanceof PDFRef) doc.context.delete(info);
  doc.context.trailerInfo.Info = undefined;
  doc.context.trailerInfo.ID = undefined;
  for (const [, obj] of doc.context.enumerateIndirectObjects()) {
    const dict = obj instanceof PDFDict ? obj : obj instanceof PDFStream ? obj.dict : null;
    if (!dict) continue;
    dropKey(doc, dict, 'Metadata');
    dropKey(doc, dict, 'PieceInfo');
  }
  dropKey(doc, doc.catalog, 'Metadata');
  dropKey(doc, doc.catalog, 'PieceInfo');
  return doc.save();
}

// ---------------------------------------------------------------- forms and compression

export async function flattenForm(bytes: Bytes): Promise<{ bytes: Bytes; fields: number }> {
  const doc = await loadPdf(bytes);
  const form = doc.getForm();
  const fields = form.getFields().length;
  if (fields === 0) throw new Error('This PDF has no fillable form fields to flatten.');
  form.flatten();
  return { bytes: await doc.save(), fields };
}

/** Re-save with compressed object streams. Keeps text and images as they are. */
export async function recompress(bytes: Bytes): Promise<Bytes> {
  const doc = await loadPdf(bytes);
  return doc.save({ useObjectStreams: true });
}

// ---------------------------------------------------------------- security

export interface Permissions {
  printing: boolean;
  modifying: boolean;
  copying: boolean;
  annotating: boolean;
  fillingForms: boolean;
}

function randomPassword(): string {
  const a = crypto.getRandomValues(new Uint8Array(24));
  return Array.from(a, (x) => x.toString(16).padStart(2, '0')).join('');
}

export async function protect(bytes: Bytes, o: { userPassword?: string; ownerPassword?: string; permissions: Permissions }): Promise<Bytes> {
  const doc = await loadPdf(bytes);
  const p = o.permissions;
  doc.encrypt({
    ...(o.userPassword ? { userPassword: o.userPassword } : {}),
    ownerPassword: o.ownerPassword || o.userPassword || randomPassword(),
    permissions: {
      printing: p.printing ? 'highResolution' : false,
      modifying: p.modifying,
      copying: p.copying,
      annotating: p.annotating,
      fillingForms: p.fillingForms,
    },
  });
  return doc.save();
}

/** Open with the password and save a copy that has no encryption. */
export async function unlock(bytes: Bytes, password: string): Promise<Bytes> {
  // `isEncrypted` is false once a document has been decrypted, so check the file as it is first.
  const asIs = await PDFDocument.load(bytes, { updateMetadata: false, ignoreEncryption: true });
  if (!asIs.isEncrypted) throw new Error('This PDF is not encrypted, so there is nothing to unlock.');
  const src = await loadPdf(bytes, password);
  // Copy into a fresh document so no encryption settings carry over.
  const out = await PDFDocument.create();
  const pages = await out.copyPages(src, src.getPageIndices());
  pages.forEach((p) => out.addPage(p));
  const title = src.getTitle();
  if (title) out.setTitle(title);
  return out.save();
}

// ---------------------------------------------------------------- text to PDF

export interface Block {
  text: string;
  size: number;
  bold?: boolean;
  mono?: boolean;
  indent?: number;
  spaceBefore?: number;
  /** Draw a horizontal rule instead of text */
  rule?: boolean;
}

export function markdownToBlocks(md: string, base = 11): Block[] {
  const blocks: Block[] = [];
  const inline = (s: string) =>
    s
      .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1 ($2)')
      .replace(/(\*\*|__)(.*?)\1/g, '$2')
      .replace(/(\*|_)(?=\S)(.*?\S)\1/g, '$2')
      .replace(/`([^`]*)`/g, '$1');
  let code = false;
  let para: string[] = [];
  const flush = () => {
    if (para.length) blocks.push({ text: inline(para.join(' ')), size: base, spaceBefore: base * 0.7 });
    para = [];
  };
  for (const line of md.replace(/\r\n/g, '\n').split('\n')) {
    if (/^```/.test(line)) {
      flush();
      code = !code;
      continue;
    }
    if (code) {
      blocks.push({ text: line || ' ', size: base - 1, mono: true, indent: 12 });
      continue;
    }
    const h = /^(#{1,6})\s+(.*)$/.exec(line);
    const li = /^(\s*)([-*+]|\d+\.)\s+(.*)$/.exec(line);
    if (h) {
      flush();
      const size = base * [2, 1.6, 1.35, 1.15, 1, 1][h[1].length - 1];
      blocks.push({ text: inline(h[2]), size, bold: true, spaceBefore: size * 0.8 });
    } else if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) {
      flush();
      blocks.push({ text: '', size: base, rule: true, spaceBefore: base });
    } else if (li) {
      flush();
      const marker = /\d/.test(li[2]) ? li[2] : '•';
      blocks.push({ text: `${marker} ${inline(li[3])}`, size: base, indent: 14 + li[1].length * 6, spaceBefore: 2 });
    } else if (/^>\s?/.test(line)) {
      flush();
      blocks.push({ text: inline(line.replace(/^>\s?/, '')), size: base, indent: 18, spaceBefore: 4 });
    } else if (!line.trim()) flush();
    else para.push(line.trim());
  }
  flush();
  return blocks;
}

export function textToBlocks(text: string, size = 11, mono = false): Block[] {
  return text.replace(/\r\n/g, '\n').replace(/\t/g, '    ').split('\n').map((line) => ({ text: line || ' ', size, mono }));
}

export async function blocksToPdf(blocks: Block[], paper: [number, number], margin = 54): Promise<Bytes> {
  const doc = await PDFDocument.create();
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const mono = await doc.embedFont(StandardFonts.Courier);
  const [pw, ph] = paper;
  let page = doc.addPage([pw, ph]);
  let y = ph - margin;
  const newPage = () => {
    page = doc.addPage([pw, ph]);
    y = ph - margin;
  };
  for (const b of blocks) {
    const font = b.mono ? mono : b.bold ? bold : regular;
    const indent = b.indent ?? 0;
    const maxW = pw - margin * 2 - indent;
    y -= b.spaceBefore ?? 0;
    if (b.rule) {
      if (y < margin) newPage();
      page.drawLine({ start: { x: margin, y }, end: { x: pw - margin, y }, thickness: 0.7, color: rgb(0.6, 0.6, 0.6) });
      continue;
    }
    assertEncodable(font, b.text);
    // Word wrap, breaking any word that is wider than the line.
    const lines: string[] = [];
    let line = '';
    for (const word of b.text.split(/(?<= )/)) {
      if (font.widthOfTextAtSize(line + word, b.size) <= maxW) {
        line += word;
        continue;
      }
      if (line) lines.push(line.trimEnd());
      line = '';
      let rest = word;
      while (font.widthOfTextAtSize(rest, b.size) > maxW && rest.length > 1) {
        let n = rest.length - 1;
        while (n > 1 && font.widthOfTextAtSize(rest.slice(0, n), b.size) > maxW) n--;
        lines.push(rest.slice(0, n));
        rest = rest.slice(n);
      }
      line = rest;
    }
    lines.push(line.trimEnd());
    for (const l of lines) {
      if (y - b.size < margin) newPage();
      y -= b.size;
      if (l) page.drawText(l, { x: margin + indent, y, size: b.size, font });
      y -= b.size * 0.35;
    }
  }
  return doc.save();
}

// ---------------------------------------------------------------- inspection

const nameOf = (v: unknown): string => (v instanceof PDFName ? v.decodeText() : '');

function textOf(v: unknown): string {
  return v instanceof PDFString || v instanceof PDFHexString ? v.decodeText() : '';
}

function dictOf(obj: unknown): PDFDict | null {
  return obj instanceof PDFDict ? obj : obj instanceof PDFStream ? obj.dict : null;
}

export interface FontInfo {
  name: string;
  type: string;
  embedded: boolean;
}

export async function listFonts(bytes: Bytes): Promise<FontInfo[]> {
  const doc = await loadPdf(bytes);
  // Fonts a page uses are only written into the object table on save.
  const out = new Map<string, FontInfo>();
  for (const [, obj] of doc.context.enumerateIndirectObjects()) {
    const d = dictOf(obj);
    if (!d || nameOf(d.get(PDFName.of('Type'))) !== 'Font') continue;
    const type = nameOf(d.get(PDFName.of('Subtype')));
    if (type === 'CIDFontType0' || type === 'CIDFontType2') continue;
    const name = nameOf(d.get(PDFName.of('BaseFont'))) || '(unnamed)';
    let desc = d.lookupMaybe(PDFName.of('FontDescriptor'), PDFDict);
    if (!desc && type === 'Type0') {
      const kids = d.lookupMaybe(PDFName.of('DescendantFonts'), PDFArray);
      const kid = kids ? doc.context.lookupMaybe(kids.get(0), PDFDict) : undefined;
      desc = kid?.lookupMaybe(PDFName.of('FontDescriptor'), PDFDict);
    }
    const embedded = type === 'Type3' || Boolean(desc && ['FontFile', 'FontFile2', 'FontFile3'].some((k) => desc!.get(PDFName.of(k))));
    out.set(`${name}|${type}`, { name, type, embedded });
  }
  return [...out.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export interface Attachment {
  name: string;
  data: Bytes;
}

export async function listAttachments(bytes: Bytes): Promise<Attachment[]> {
  const doc = await loadPdf(bytes);
  const out: Attachment[] = [];
  const seen = new Set<PDFDict>();
  const addSpec = (spec: PDFDict, fallback: string) => {
    if (seen.has(spec)) return;
    seen.add(spec);
    const ef = spec.lookupMaybe(PDFName.of('EF'), PDFDict);
    if (!ef) return;
    const stream = ef.lookup(PDFName.of('F'));
    if (!(stream instanceof PDFRawStream)) return;
    const name = textOf(spec.lookup(PDFName.of('UF'))) || textOf(spec.lookup(PDFName.of('F'))) || fallback;
    out.push({ name, data: decodePDFRawStream(stream).decode() });
  };
  for (const [, obj] of doc.context.enumerateIndirectObjects()) {
    const d = dictOf(obj);
    if (d && d.get(PDFName.of('EF'))) addSpec(d, `attachment-${out.length + 1}`);
  }
  return out;
}

export interface ImageObject {
  index: number;
  width: number;
  height: number;
  filter: string;
  colorSpace: string;
  /** A ready-to-save JPEG, when the PDF stores one */
  jpeg?: Bytes;
  /** Decoded pixels for lossless 8-bit gray or RGB images */
  rgba?: Uint8ClampedArray<ArrayBuffer>;
  bytes: number;
}

export async function listImages(bytes: Bytes): Promise<ImageObject[]> {
  const doc = await loadPdf(bytes);
  const out: ImageObject[] = [];
  for (const [, obj] of doc.context.enumerateIndirectObjects()) {
    if (!(obj instanceof PDFRawStream)) continue;
    const d = obj.dict;
    if (nameOf(d.get(PDFName.of('Subtype'))) !== 'Image') continue;
    const num = (k: string) => d.lookupMaybe(PDFName.of(k), PDFNumber)?.asNumber() ?? 0;
    const width = num('Width');
    const height = num('Height');
    const rawFilter = d.lookup(PDFName.of('Filter'));
    const filters = rawFilter instanceof PDFArray ? rawFilter.asArray().map(nameOf) : rawFilter ? [nameOf(rawFilter)] : [];
    const cs = d.lookup(PDFName.of('ColorSpace'));
    let colorSpace = cs instanceof PDFName ? nameOf(cs) : cs instanceof PDFArray ? nameOf(cs.get(0)) : d.get(PDFName.of('ImageMask')) ? 'Mask' : 'unknown';
    let channels = colorSpace === 'DeviceRGB' ? 3 : colorSpace === 'DeviceGray' ? 1 : 0;
    if (colorSpace === 'ICCBased' && cs instanceof PDFArray) {
      const profile = dictOf(doc.context.lookup(cs.get(1)));
      const comps = profile?.lookupMaybe(PDFName.of('N'), PDFNumber)?.asNumber();
      channels = comps === 3 || comps === 1 ? comps : 0;
      colorSpace = `ICCBased (${comps} channels)`;
    }
    const item: ImageObject = { index: out.length + 1, width, height, filter: filters.join(', ') || 'none', colorSpace, bytes: obj.contents.length };
    if (filters.length === 1 && filters[0] === 'DCTDecode') item.jpeg = obj.contents;
    else if (channels && num('BitsPerComponent') === 8 && width * height > 0 && width * height < 50_000_000) {
      try {
        const data = decodePDFRawStream(obj).decode();
        if (data.length >= width * height * channels) {
          const rgba = new Uint8ClampedArray(width * height * 4);
          for (let p = 0; p < width * height; p++) {
            const s = p * channels;
            rgba[p * 4] = data[s];
            rgba[p * 4 + 1] = data[channels === 3 ? s + 1 : s];
            rgba[p * 4 + 2] = data[channels === 3 ? s + 2 : s];
            rgba[p * 4 + 3] = 255;
          }
          item.rgba = rgba;
        }
      } catch {
        // Predictor or filter we cannot decode: listed, but not exportable.
      }
    }
    out.push(item);
  }
  return out;
}

export interface SizeReport {
  total: number;
  parts: { label: string; bytes: number; count: number }[];
}

export async function sizeReport(bytes: Bytes): Promise<SizeReport> {
  const doc = await loadPdf(bytes);
  const contentRefs = new Set<string>();
  const fontRefs = new Set<string>();
  for (const page of doc.getPages()) {
    const c = page.node.get(PDFName.of('Contents'));
    if (c instanceof PDFRef) contentRefs.add(c.toString());
    else if (c instanceof PDFArray) c.asArray().forEach((r) => contentRefs.add(r.toString()));
  }
  for (const [, obj] of doc.context.enumerateIndirectObjects()) {
    const d = dictOf(obj);
    if (!d) continue;
    for (const k of ['FontFile', 'FontFile2', 'FontFile3']) {
      const r = d.get(PDFName.of(k));
      if (r) fontRefs.add(r.toString());
    }
  }
  const parts: Record<string, { bytes: number; count: number }> = {};
  const add = (label: string, n: number) => {
    parts[label] ??= { bytes: 0, count: 0 };
    parts[label].bytes += n;
    parts[label].count += 1;
  };
  for (const [ref, obj] of doc.context.enumerateIndirectObjects()) {
    if (!(obj instanceof PDFRawStream)) continue;
    const sub = nameOf(obj.dict.get(PDFName.of('Subtype')));
    const type = nameOf(obj.dict.get(PDFName.of('Type')));
    const n = obj.contents.length;
    if (sub === 'Image') add('Images', n);
    else if (fontRefs.has(ref.toString())) add('Embedded fonts', n);
    else if (contentRefs.has(ref.toString())) add('Page content', n);
    else if (type === 'Metadata') add('Metadata', n);
    else if (type === 'EmbeddedFile') add('Attachments', n);
    else add('Other streams', n);
  }
  const known = Object.values(parts).reduce((a, p) => a + p.bytes, 0);
  parts['Structure and overhead'] = { bytes: Math.max(0, bytes.length - known), count: 1 };
  return { total: bytes.length, parts: Object.entries(parts).map(([label, v]) => ({ label, ...v })).sort((a, b) => b.bytes - a.bytes) };
}

export async function structureReport(bytes: Bytes): Promise<{ catalog: string[]; types: { type: string; count: number }[]; objects: number; encrypted: boolean }> {
  const doc = await loadPdf(bytes);
  const types = new Map<string, number>();
  let objects = 0;
  for (const [, obj] of doc.context.enumerateIndirectObjects()) {
    objects++;
    const d = dictOf(obj);
    const t = d ? nameOf(d.get(PDFName.of('Type'))) || nameOf(d.get(PDFName.of('Subtype'))) || 'Dictionary' : obj.constructor.name.replace('PDF', '');
    types.set(t, (types.get(t) ?? 0) + 1);
  }
  return {
    catalog: doc.catalog.keys().map((k) => k.decodeText()),
    types: [...types.entries()].map(([type, count]) => ({ type, count })).sort((a, b) => b.count - a.count),
    objects,
    encrypted: doc.isEncrypted,
  };
}

export interface PageSize {
  page: number;
  width: number;
  height: number;
  rotation: number;
  orientation: 'portrait' | 'landscape' | 'square';
  paper: string;
}

export async function pageSizes(bytes: Bytes): Promise<PageSize[]> {
  const doc = await loadPdf(bytes);
  return doc.getPages().map((p, i) => {
    const v = view(p);
    const short = Math.min(v.width, v.height);
    const long = Math.max(v.width, v.height);
    const paper = Object.entries(PAPER).find(([, [w, h]]) => Math.abs(w - short) < 3 && Math.abs(h - long) < 3)?.[0] ?? 'Custom';
    return {
      page: i + 1,
      width: v.width,
      height: v.height,
      rotation: v.rot,
      orientation: Math.abs(v.width - v.height) < 1 ? 'square' : v.width > v.height ? 'landscape' : 'portrait',
      paper,
    };
  });
}

// ---------------------------------------------------------------- overlays (editor, signature)

export type Mark =
  | { type: 'rect'; page: number; x: number; y: number; w: number; h: number; color: string; opacity: number; fill: boolean }
  | { type: 'text'; page: number; x: number; y: number; text: string; size: number; color: string }
  | { type: 'ink'; page: number; points: [number, number][]; color: string; width: number; opacity: number }
  | { type: 'image'; page: number; x: number; y: number; w: number; h: number; png: Bytes };

/**
 * Draw marks onto pages. Coordinates are fractions (0 to 1) of the page as the reader sees it,
 * with the origin at the top-left, so they match what was drawn on screen.
 */
export async function applyMarks(bytes: Bytes, marks: Mark[]): Promise<Bytes> {
  const doc = await loadPdf(bytes);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const pages = doc.getPages();
  for (const m of marks) {
    const page = pages[m.page];
    if (!page) continue;
    const v = view(page);
    const px = (fx: number) => fx * v.width;
    const py = (fy: number) => (1 - fy) * v.height;
    if (m.type === 'rect') {
      const a = toPage(page, px(m.x), py(m.y + m.h));
      page.drawRectangle({
        x: a.x,
        y: a.y,
        width: px(m.w),
        height: m.h * v.height,
        rotate: degrees(v.rot),
        ...(m.fill ? { color: hexColor(m.color), opacity: m.opacity } : { borderColor: hexColor(m.color), borderWidth: 2, borderOpacity: m.opacity }),
      });
    } else if (m.type === 'text') {
      assertEncodable(font, m.text);
      m.text.split('\n').forEach((line, i) => {
        const a = toPage(page, px(m.x), py(m.y) - m.size * (i * 1.2 + 0.85));
        if (line) page.drawText(line, { x: a.x, y: a.y, size: m.size, font, color: hexColor(m.color), rotate: degrees(v.rot) });
      });
    } else if (m.type === 'ink') {
      for (let i = 1; i < m.points.length; i++) {
        const a = toPage(page, px(m.points[i - 1][0]), py(m.points[i - 1][1]));
        const b = toPage(page, px(m.points[i][0]), py(m.points[i][1]));
        page.drawLine({ start: a, end: b, thickness: m.width, color: hexColor(m.color), opacity: m.opacity });
      }
    } else {
      const img = await doc.embedPng(m.png);
      const a = toPage(page, px(m.x), py(m.y + m.h));
      page.drawImage(img, { x: a.x, y: a.y, width: px(m.w), height: m.h * v.height, rotate: degrees(v.rot) });
    }
  }
  return doc.save();
}

/**
 * Replace whole pages with pictures of them. Used for secure redaction and strong compression:
 * the original text and graphics of those pages are not copied into the output.
 */
export async function rebuildWithImages(bytes: Bytes, images: Map<number, { jpeg: Bytes; width: number; height: number }>): Promise<Bytes> {
  const src = await loadPdf(bytes);
  const out = await PDFDocument.create();
  for (let i = 0; i < src.getPageCount(); i++) {
    const pic = images.get(i);
    if (pic) {
      const page = out.addPage([pic.width, pic.height]);
      const img = await out.embedJpg(pic.jpeg);
      page.drawImage(img, { x: 0, y: 0, width: pic.width, height: pic.height });
    } else {
      const [copy] = await out.copyPages(src, [i]);
      // Links and form widgets on kept pages could still point at replaced pages and drag them along.
      copy.node.delete(PDFName.of('Annots'));
      out.addPage(copy);
    }
  }
  return out.save();
}
