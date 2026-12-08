import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Maximize, RotateCw, ZoomIn, ZoomOut } from 'lucide-react';
import { errorText, usePdfDoc, useSinglePdf } from '../../components/pdf';
import { DownloadButton, ErrorBox } from '../../components/ui';
import { canvasToBlob, ctxOf, makeCanvas } from '../../lib/imageio';
import { downloadBlob } from '../../lib/format';
import { renderPage } from '../../lib/pdfjs';

type Mode = 'viewer' | 'presentation' | 'screenshot';

export default function PdfViewerTool({ mode = 'viewer' }: { mode?: Mode }) {
  const hint =
    mode === 'presentation'
      ? 'Drop a PDF, then press Present. Arrow keys and space move between slides.'
      : mode === 'screenshot'
        ? 'Drop a PDF, then drag a rectangle on a page to capture it'
        : 'Drop a PDF to read it here';
  const { pdf, zone } = useSinglePdf(hint);
  const { doc, error: docError } = usePdfDoc(pdf?.bytes);
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [rot, setRot] = useState(0);
  const [error, setError] = useState('');
  const [sel, setSel] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendered = useRef<HTMLCanvasElement | null>(null);
  const [version, setVersion] = useState(0);
  const [full, setFull] = useState(false);

  useEffect(() => {
    setPage(1);
    setSel(null);
  }, [pdf]);

  useEffect(() => {
    if (!doc) return;
    let alive = true;
    renderPage(doc, Math.min(page, doc.numPages), full ? 2.5 : 2)
      .then((c) => {
        if (!alive) return;
        let out = c;
        if (rot) {
          const swap = rot === 90 || rot === 270;
          out = makeCanvas(swap ? c.height : c.width, swap ? c.width : c.height);
          const ctx = ctxOf(out);
          ctx.translate(out.width / 2, out.height / 2);
          ctx.rotate((rot * Math.PI) / 180);
          ctx.drawImage(c, -c.width / 2, -c.height / 2);
        }
        rendered.current = out;
        setSel(null);
        setVersion((v) => v + 1);
      })
      .catch((e) => alive && setError(errorText(e)));
    return () => {
      alive = false;
    };
  }, [doc, page, rot, full]);

  useEffect(() => {
    const c = canvasRef.current;
    const src = rendered.current;
    if (!c || !src) return;
    c.width = src.width;
    c.height = src.height;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(src, 0, 0);
    if (sel) {
      ctx.strokeStyle = '#ff8000';
      ctx.lineWidth = 4;
      ctx.setLineDash([12, 8]);
      ctx.strokeRect(Math.min(sel.x0, sel.x1), Math.min(sel.y0, sel.y1), Math.abs(sel.x1 - sel.x0), Math.abs(sel.y1 - sel.y0));
    }
  }, [version, sel]);

  const total = doc?.numPages ?? 0;
  const go = (d: number) => setPage((p) => Math.min(Math.max(1, p + d), total || 1));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!doc || ['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)) return;
      if (['ArrowRight', 'PageDown'].includes(e.key) || (full && e.key === ' ')) {
        e.preventDefault();
        go(1);
      } else if (['ArrowLeft', 'PageUp'].includes(e.key)) {
        e.preventDefault();
        go(-1);
      }
    };
    const onFull = () => setFull(Boolean(document.fullscreenElement));
    window.addEventListener('keydown', onKey);
    document.addEventListener('fullscreenchange', onFull);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('fullscreenchange', onFull);
    };
  });

  const pos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * e.currentTarget.width, y: ((e.clientY - r.top) / r.height) * e.currentTarget.height };
  };

  const capture = async () => {
    const src = rendered.current;
    if (!src || !pdf) return;
    const x = sel ? Math.min(sel.x0, sel.x1) : 0;
    const y = sel ? Math.min(sel.y0, sel.y1) : 0;
    const w = sel ? Math.abs(sel.x1 - sel.x0) : src.width;
    const h = sel ? Math.abs(sel.y1 - sel.y0) : src.height;
    const out = makeCanvas(w, h);
    ctxOf(out).drawImage(src, x, y, w, h, 0, 0, out.width, out.height);
    downloadBlob(await canvasToBlob(out, 'image/png'), `${pdf.name}-page-${page}.png`);
  };

  return (
    <div className="space-y-4">
      {zone}
      <ErrorBox message={error || docError} />
      {doc && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="jk-btn" onClick={() => go(-1)} disabled={page <= 1} aria-label="Previous page"><ChevronLeft className="size-4" /></button>
            <input type="number" className="jk-input !w-20" min={1} max={total} value={page} onChange={(e) => setPage(Math.min(Math.max(1, Number(e.target.value) || 1), total))} aria-label="Page number" />
            <span className="font-mono text-xs text-[var(--ink-3)]">of {total}</span>
            <button type="button" className="jk-btn" onClick={() => go(1)} disabled={page >= total} aria-label="Next page"><ChevronRight className="size-4" /></button>
            <button type="button" className="jk-btn" onClick={() => setZoom((z) => Math.min(4, z * 1.25))} aria-label="Zoom in"><ZoomIn className="size-4" /></button>
            <button type="button" className="jk-btn" onClick={() => setZoom((z) => Math.max(0.4, z / 1.25))} aria-label="Zoom out"><ZoomOut className="size-4" /></button>
            <button type="button" className="jk-btn" onClick={() => setRot((r) => (r + 90) % 360)} aria-label="Rotate view"><RotateCw className="size-4" /></button>
            <button type="button" className={`jk-btn ${mode === 'presentation' ? 'jk-btn-primary' : ''}`} onClick={() => stage.current?.requestFullscreen?.()}>
              <Maximize className="size-4" />
              <span>{mode === 'presentation' ? 'Present' : 'Full screen'}</span>
            </button>
            {mode === 'screenshot' && <DownloadButton onClick={capture} label={sel ? 'Save selection as PNG' : 'Save whole page as PNG'} />}
          </div>
          <div ref={stage} className={`border border-[var(--line-soft)] bg-[var(--paper-2)] ${full ? 'flex items-center justify-center !bg-black' : 'max-h-[75vh] overflow-auto p-3'}`} onClick={() => full && go(1)}>
            <canvas
              ref={canvasRef}
              className={`mx-auto block ${mode === 'screenshot' && !full ? 'cursor-crosshair touch-none' : ''}`}
              style={full ? { maxWidth: '100vw', maxHeight: '100vh' } : { width: `${zoom * 100}%`, maxWidth: zoom <= 1 ? 820 * zoom : undefined }}
              onPointerDown={(e) => {
                if (mode !== 'screenshot' || full) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                const p = pos(e);
                setDragging(true);
                setSel({ x0: p.x, y0: p.y, x1: p.x, y1: p.y });
              }}
              onPointerMove={(e) => {
                if (!dragging || !sel) return;
                const p = pos(e);
                setSel({ ...sel, x1: p.x, y1: p.y });
              }}
              onPointerUp={() => {
                setDragging(false);
                if (sel && (Math.abs(sel.x1 - sel.x0) < 6 || Math.abs(sel.y1 - sel.y0) < 6)) setSel(null);
              }}
            />
          </div>
        </>
      )}
    </div>
  );
}
