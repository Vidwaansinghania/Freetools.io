import { useEffect, useState } from 'react';
import { usePdfDoc, useSinglePdf, errorText } from '../../components/pdf';
import { Busy, ErrorBox, PreviewCanvas, SelectField } from '../../components/ui';
import { ctxOf, makeCanvas } from '../../lib/imageio';
import { allText, renderPage } from '../../lib/pdfjs';
import { computeLineDiff } from '../../lib/text-diff';

interface PageResult {
  page: number;
  added: string[];
  removed: string[];
}

export default function PdfCompareTool() {
  const a = useSinglePdf('Drop the first (older) PDF');
  const b = useSinglePdf('Drop the second (newer) PDF');
  const da = usePdfDoc(a.pdf?.bytes);
  const db = usePdfDoc(b.pdf?.bytes);
  const [results, setResults] = useState<PageResult[] | null>(null);
  const [page, setPage] = useState('1');
  const [visual, setVisual] = useState<{ canvas: HTMLCanvasElement; changed: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setResults(null);
    setPage('1');
    if (!da.doc || !db.doc) return;
    let alive = true;
    setBusy(true);
    void (async () => {
      try {
        const [ta, tb] = [await allText(da.doc!), await allText(db.doc!)];
        const out: PageResult[] = [];
        for (let i = 0; i < Math.max(ta.length, tb.length); i++) {
          const diff = computeLineDiff(ta[i] ?? '', tb[i] ?? '', { ignoreWhitespace: true, ignoreCase: false });
          out.push({
            page: i + 1,
            added: diff.filter((d) => d.type === 'add' && d.text.trim()).map((d) => d.text),
            removed: diff.filter((d) => d.type === 'remove' && d.text.trim()).map((d) => d.text),
          });
        }
        if (alive) setResults(out);
      } catch (e) {
        if (alive) setError(errorText(e));
      } finally {
        if (alive) setBusy(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [da.doc, db.doc]);

  useEffect(() => {
    setVisual(null);
    if (!da.doc || !db.doc) return;
    let alive = true;
    void (async () => {
      try {
        const n = Number(page);
        const ca = n <= da.doc!.numPages ? await renderPage(da.doc!, n, 1.2) : null;
        const cb = n <= db.doc!.numPages ? await renderPage(db.doc!, n, 1.2) : null;
        const w = Math.max(ca?.width ?? 1, cb?.width ?? 1);
        const h = Math.max(ca?.height ?? 1, cb?.height ?? 1);
        const read = (c: HTMLCanvasElement | null) => {
          const x = makeCanvas(w, h);
          const ctx = ctxOf(x);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, w, h);
          if (c) ctx.drawImage(c, 0, 0);
          return ctx.getImageData(0, 0, w, h);
        };
        const ia = read(ca);
        const ib = read(cb);
        const out = makeCanvas(w, h);
        const img = ctxOf(out).createImageData(w, h);
        let changed = 0;
        for (let i = 0; i < img.data.length; i += 4) {
          const diff = Math.abs(ia.data[i] - ib.data[i]) + Math.abs(ia.data[i + 1] - ib.data[i + 1]) + Math.abs(ia.data[i + 2] - ib.data[i + 2]);
          const gray = 0.299 * ib.data[i] + 0.587 * ib.data[i + 1] + 0.114 * ib.data[i + 2];
          if (diff > 60) {
            img.data[i] = 255;
            img.data[i + 1] = 0;
            img.data[i + 2] = 90;
            changed++;
          } else {
            img.data[i] = img.data[i + 1] = img.data[i + 2] = 255 - (255 - gray) * 0.35;
          }
          img.data[i + 3] = 255;
        }
        ctxOf(out).putImageData(img, 0, 0);
        if (alive) setVisual({ canvas: out, changed: (changed / (w * h)) * 100 });
      } catch (e) {
        if (alive) setError(errorText(e));
      }
    })();
    return () => {
      alive = false;
    };
  }, [da.doc, db.doc, page]);

  const different = results?.filter((r) => r.added.length || r.removed.length) ?? [];

  return (
    <div className="space-y-5">
      <div className="grid gap-4 md:grid-cols-2">
        {a.zone}
        {b.zone}
      </div>
      <Busy on={busy} label="Comparing text…" />
      <ErrorBox message={error || da.error || db.error} />
      {results && da.doc && db.doc && (
        <>
          <div className="jk-card-flat p-3 text-sm font-bold">
            {different.length === 0 ? 'The text of the two PDFs is the same.' : `Text differs on ${different.length} page(s): ${different.map((r) => r.page).join(', ')}.`} Pages: {da.doc.numPages} and {db.doc.numPages}.
          </div>
          {different.map((r) => (
            <div key={r.page} className="border border-[var(--line-soft)]">
              <div className="bg-[var(--surface-2)] px-2 py-1 text-xs font-bold">Page {r.page}</div>
              <div className="font-mono text-xs">
                {r.removed.map((l, i) => (
                  <div key={`r${i}`} className="bg-[var(--danger-soft)] px-2 py-0.5">- {l}</div>
                ))}
                {r.added.map((l, i) => (
                  <div key={`a${i}`} className="bg-[var(--success-soft)] px-2 py-0.5">+ {l}</div>
                ))}
              </div>
            </div>
          ))}
          <div className="grid gap-4 sm:grid-cols-3">
            <SelectField label="Show visual differences for page" value={page} onChange={setPage} options={results.map((r) => ({ value: String(r.page), label: `Page ${r.page}` }))} />
          </div>
          {visual && (
            <>
              <div className="font-mono text-xs font-bold">{visual.changed < 0.01 ? 'No visible differences on this page.' : `${visual.changed.toFixed(2)}% of the page looks different (marked in pink).`}</div>
              <PreviewCanvas source={visual.canvas} checker={false} />
            </>
          )}
        </>
      )}
    </div>
  );
}
