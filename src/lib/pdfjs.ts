/**
 * pdf.js (rendering and text extraction) set up to work with no network at all.
 *
 * The worker is inlined and started from a blob: URL on purpose. A worker loaded from a normal URL
 * gets its own security policy from the server (none on GitHub Pages), while a blob: worker inherits
 * the page's Content Security Policy, so `connect-src 'none'` also applies inside it.
 */
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import PdfWorker from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?worker&inline';
import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist';

export type { PDFDocumentProxy, PDFPageProxy };

let shared: InstanceType<typeof pdfjs.PDFWorker> | null = null;

function worker() {
  if (!shared) shared = new pdfjs.PDFWorker({ port: new PdfWorker() as unknown as null });
  return shared;
}

export async function openPdf(bytes: Uint8Array, password?: string): Promise<PDFDocumentProxy> {
  const task = pdfjs.getDocument({
    // pdf.js takes ownership of the buffer, so hand it a copy.
    data: bytes.slice(),
    password,
    worker: worker(),
    useSystemFonts: true,
    isEvalSupported: false,
    verbosity: 0,
  } as Parameters<typeof pdfjs.getDocument>[0]);
  try {
    return (await task.promise) as unknown as PDFDocumentProxy;
  } catch (e) {
    const name = e instanceof Error ? e.name : '';
    if (name === 'PasswordException') throw new Error('This PDF is password protected. Use the Unlock PDF tool first.');
    throw new Error(`This file could not be read as a PDF (${e instanceof Error ? e.message.slice(0, 120) : String(e)})`);
  }
}

/** Render one page to a canvas. `scale` 1 is 72 dots per inch. */
export async function renderPage(doc: PDFDocumentProxy, pageNumber: number, scale: number, background = '#ffffff'): Promise<HTMLCanvasElement> {
  const page = await doc.getPage(pageNumber);
  let viewport = page.getViewport({ scale });
  // Browsers refuse very large canvases; step down instead of failing.
  const pixels = viewport.width * viewport.height;
  const LIMIT = 40_000_000;
  if (pixels > LIMIT) viewport = page.getViewport({ scale: scale * Math.sqrt(LIMIT / pixels) });
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(viewport.width));
  canvas.height = Math.max(1, Math.round(viewport.height));
  await page.render({ canvas, viewport, background }).promise;
  return canvas;
}

/** Page text with line breaks roughly where the layout breaks. */
export async function pageText(doc: PDFDocumentProxy, pageNumber: number): Promise<string> {
  const content = await (await doc.getPage(pageNumber)).getTextContent();
  let out = '';
  for (const item of content.items) {
    if (!('str' in item)) continue;
    out += item.str;
    if (item.hasEOL) out += '\n';
  }
  return out.replace(/[ \t]+\n/g, '\n').trim();
}

export async function allText(doc: PDFDocumentProxy, onProgress?: (page: number) => void): Promise<string[]> {
  const out: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    onProgress?.(i);
    out.push(await pageText(doc, i));
  }
  return out;
}
