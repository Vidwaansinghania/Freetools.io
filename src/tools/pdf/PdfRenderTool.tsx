import { useEffect, useState } from 'react';
import { errorText, pagesFrom, usePdfDoc, useSinglePdf } from '../../components/pdf';
import { Busy, DownloadButton, ErrorBox, Grid, RangeField, SelectField, TextField } from '../../components/ui';
import { canvasToBlob, extFor, zipFiles, type OutMime } from '../../lib/imageio';
import { downloadBlob, formatBytes } from '../../lib/format';
import { renderPage } from '../../lib/pdfjs';

interface Out {
  page: number;
  name: string;
  blob: Blob;
  url: string;
  w: number;
  h: number;
}

export default function PdfRenderTool({ format = 'image/png' }: { format?: OutMime }) {
  const { pdf, zone } = useSinglePdf('Drop a PDF to turn its pages into images');
  const { doc, error: docError } = usePdfDoc(pdf?.bytes);
  const [mime, setMime] = useState<OutMime>(format);
  const [dpi, setDpi] = useState('150');
  const [quality, setQuality] = useState(90);
  const [range, setRange] = useState('');
  const [outs, setOuts] = useState<Out[]>([]);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  const clear = () =>
    setOuts((prev) => {
      prev.forEach((o) => URL.revokeObjectURL(o.url));
      return [];
    });
  useEffect(clear, [pdf]);

  const run = async () => {
    if (!doc || !pdf) return;
    setError('');
    clear();
    try {
      const pages = pagesFrom(range, doc.numPages);
      const results: Out[] = [];
      for (let i = 0; i < pages.length; i++) {
        setBusy(`Rendering page ${pages[i] + 1} (${i + 1} of ${pages.length})…`);
        const canvas = await renderPage(doc, pages[i] + 1, Number(dpi) / 72);
        const blob = await canvasToBlob(canvas, mime, quality / 100);
        results.push({
          page: pages[i] + 1,
          name: `${pdf.name}-page-${String(pages[i] + 1).padStart(3, '0')}.${extFor(mime)}`,
          blob,
          url: URL.createObjectURL(blob),
          w: canvas.width,
          h: canvas.height,
        });
      }
      setOuts(results);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy('');
    }
  };

  const zipAll = async () => downloadBlob(await zipFiles(outs.map((o) => ({ name: o.name, blob: o.blob }))), `${pdf?.name ?? 'pages'}-images.zip`);

  return (
    <div className="space-y-5">
      {zone}
      <ErrorBox message={error || docError} />
      {doc && (
        <>
          <Grid cols={4}>
            <SelectField label="Image format" value={mime} onChange={setMime} options={[{ value: 'image/png', label: 'PNG' }, { value: 'image/jpeg', label: 'JPG' }, { value: 'image/webp', label: 'WebP' }]} />
            <SelectField label="Resolution" value={dpi} onChange={setDpi} options={[{ value: '72', label: '72 dpi (screen)' }, { value: '150', label: '150 dpi' }, { value: '220', label: '220 dpi' }, { value: '300', label: '300 dpi (print)' }]} />
            <TextField label="Pages (blank = all)" value={range} onChange={setRange} placeholder="1-3, 5" />
            {mime !== 'image/png' && <RangeField label="Quality" value={quality} min={20} max={100} unit="%" onChange={setQuality} />}
          </Grid>
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" className="jk-btn jk-btn-primary" onClick={run} disabled={Boolean(busy)}>
              <span>Convert pages</span>
            </button>
            <Busy on={Boolean(busy)} label={busy} />
            {outs.length > 1 && <DownloadButton onClick={zipAll} label="Download all as ZIP" />}
          </div>
        </>
      )}
      {outs.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {outs.map((o) => (
            <div key={o.name} className="jk-card-flat space-y-2 p-2">
              <img src={o.url} alt={`Page ${o.page}`} className="aspect-[1/1.2] w-full object-contain" />
              <div className="font-mono text-[11px] text-[var(--ink-3)]">
                p.{o.page} · {o.w}×{o.h} · {formatBytes(o.blob.size)}
              </div>
              <DownloadButton blob={o.blob} filename={o.name} primary={false} label="Save" />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
