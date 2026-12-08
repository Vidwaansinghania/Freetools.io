import { useEffect, useRef, useState } from 'react';
import { FileText } from 'lucide-react';
import { FileDropZone } from './FileDropZone';
import { ErrorBox } from './ui';
import { downloadBlob, formatBytes, parsePageRanges } from '../lib/format';
import { openPdf, renderPage, type PDFDocumentProxy } from '../lib/pdfjs';
import { pageCount, type Bytes } from '../lib/pdfops';
import { baseName } from '../lib/imageio';

export interface LoadedPdf {
  name: string;
  fileName: string;
  bytes: Bytes;
  size: number;
  pages: number;
}

export function savePdf(bytes: Bytes, name: string) {
  downloadBlob(new Blob([bytes as BlobPart], { type: 'application/pdf' }), name.endsWith('.pdf') ? name : `${name}.pdf`);
}

export function errorText(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

/** Parse "1-3, 5" into 0-based indexes; an empty string means every page. */
export function pagesFrom(expr: string, total: number): number[] {
  if (!expr.trim()) return Array.from({ length: total }, (_, i) => i);
  const out = parsePageRanges(expr, total);
  if (out.length === 0) throw new Error(`No pages match "${expr}". This PDF has ${total} page(s).`);
  return out;
}

/** Load one PDF from a drop zone. `check` false skips reading it (for tools that handle passwords). */
export function useSinglePdf(hint?: string, check = true) {
  const [pdf, setPdf] = useState<LoadedPdf | null>(null);
  const [error, setError] = useState('');
  const load = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setError('');
    setPdf(null);
    try {
      const bytes = new Uint8Array(await f.arrayBuffer());
      const pages = check ? await pageCount(bytes) : 0;
      setPdf({ name: baseName(f.name), fileName: f.name, bytes, size: f.size, pages });
    } catch (e) {
      setError(errorText(e));
    }
  };
  const zone = (
    <div className="space-y-3">
      <FileDropZone accept="application/pdf,.pdf" onFiles={load} hint={hint ?? 'Drop a PDF. It is processed on this device.'} />
      {pdf && (
        <div className="jk-card-flat flex items-center gap-3 px-3 py-2">
          <FileText className="size-4" />
          <span className="min-w-0 flex-1 truncate text-sm font-bold">{pdf.fileName}</span>
          <span className="font-mono text-[11px] text-[var(--ink-3)]">
            {pdf.pages ? `${pdf.pages} page(s) · ` : ''}
            {formatBytes(pdf.size)}
          </span>
        </div>
      )}
      <ErrorBox message={error} />
    </div>
  );
  return { pdf, zone };
}

/** Open the loaded PDF in pdf.js for previews. */
export function usePdfDoc(bytes: Bytes | null | undefined) {
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let alive = true;
    let opened: PDFDocumentProxy | null = null;
    setDoc(null);
    setError('');
    if (!bytes) return;
    openPdf(bytes)
      .then((d) => {
        opened = d;
        if (alive) setDoc(d);
        else void d.loadingTask.destroy();
      })
      .catch((e) => alive && setError(errorText(e)));
    return () => {
      alive = false;
      void opened?.loadingTask.destroy();
    };
  }, [bytes]);
  return { doc, error };
}

/** A page thumbnail that only renders once it scrolls into view, so long documents stay light. */
export function PageThumb({ doc, page, width = 140, rotate = 0 }: { doc: PDFDocumentProxy; page: number; width?: number; rotate?: number }) {
  const holder = useRef<HTMLDivElement>(null);
  const [url, setUrl] = useState('');

  useEffect(() => {
    const el = holder.current;
    if (!el) return;
    let alive = true;
    setUrl('');
    const io = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      io.disconnect();
      void (async () => {
        try {
          const p = await doc.getPage(page);
          const vp = p.getViewport({ scale: 1 });
          const canvas = await renderPage(doc, page, (width * 1.5) / vp.width);
          if (alive) setUrl(canvas.toDataURL('image/jpeg', 0.8));
        } catch {
          // The document was closed while scrolling; nothing to show.
        }
      })();
    });
    io.observe(el);
    return () => {
      alive = false;
      io.disconnect();
    };
  }, [doc, page, width]);

  return (
    <div ref={holder} className="flex items-center justify-center overflow-hidden bg-[var(--paper-2)]" style={{ width: '100%', aspectRatio: '1 / 1.2' }}>
      {url ? (
        <img src={url} alt={`Page ${page}`} className="max-h-full max-w-full border border-[var(--line-soft)]" style={rotate ? { transform: `rotate(${rotate}deg)` } : undefined} />
      ) : (
        <span className="font-mono text-[11px] text-[var(--ink-3)]">…</span>
      )}
    </div>
  );
}
