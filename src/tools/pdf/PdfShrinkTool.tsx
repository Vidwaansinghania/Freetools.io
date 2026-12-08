import { useEffect, useState } from 'react';
import { errorText, savePdf, usePdfDoc, useSinglePdf } from '../../components/pdf';
import { Busy, DownloadButton, ErrorBox, InfoBox, RangeField, SelectField } from '../../components/ui';
import { formatBytes } from '../../lib/format';
import { canvasToBlob } from '../../lib/imageio';
import { renderPage } from '../../lib/pdfjs';
import { flattenForm, rebuildWithImages, recompress } from '../../lib/pdfops';

type Kind = 'compress' | 'flatten';

export default function PdfShrinkTool({ kind }: { kind: Kind }) {
  const { pdf, zone } = useSinglePdf();
  const { doc } = usePdfDoc(kind === 'compress' ? pdf?.bytes : null);
  const [mode, setMode] = useState<'light' | 'strong'>('light');
  const [dpi, setDpi] = useState('110');
  const [quality, setQuality] = useState(65);
  const [result, setResult] = useState<{ bytes: Uint8Array; note: string } | null>(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    setResult(null);
    setError('');
  }, [pdf, mode, dpi, quality]);

  const run = async () => {
    if (!pdf) return;
    setBusy('Working…');
    setError('');
    try {
      if (kind === 'flatten') {
        const r = await flattenForm(pdf.bytes);
        setResult({ bytes: r.bytes, note: `${r.fields} form field(s) turned into normal page content.` });
      } else if (mode === 'light') {
        const bytes = await recompress(pdf.bytes);
        setResult({ bytes, note: bytes.length < pdf.size ? 'Text and images are unchanged.' : 'This file was already compact, so light compression does not make it smaller.' });
      } else {
        if (!doc) throw new Error('The preview engine is still loading. Try again in a moment.');
        const pages = new Map<number, { jpeg: Uint8Array; width: number; height: number }>();
        for (let i = 1; i <= doc.numPages; i++) {
          setBusy(`Compressing page ${i} of ${doc.numPages}…`);
          const canvas = await renderPage(doc, i, Number(dpi) / 72);
          const blob = await canvasToBlob(canvas, 'image/jpeg', quality / 100);
          const vp = (await doc.getPage(i)).getViewport({ scale: 1 });
          pages.set(i - 1, { jpeg: new Uint8Array(await blob.arrayBuffer()), width: vp.width, height: vp.height });
        }
        const bytes = await rebuildWithImages(pdf.bytes, pages);
        setResult({ bytes, note: bytes.length < pdf.size ? 'Pages are now pictures, so text can no longer be selected or searched.' : 'Turning the pages into pictures made this file bigger. Keep your original.' });
      }
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="space-y-5">
      {kind === 'flatten' && <InfoBox>Flattening burns filled-in form fields into the page so they can no longer be edited.</InfoBox>}
      {zone}
      {pdf && (
        <>
          {kind === 'compress' && (
            <div className="grid gap-4 sm:grid-cols-3">
              <SelectField
                label="Method"
                value={mode}
                onChange={setMode}
                options={[
                  { value: 'light', label: 'Light: keeps text selectable' },
                  { value: 'strong', label: 'Strong: turns pages into pictures' },
                ]}
              />
              {mode === 'strong' && (
                <>
                  <SelectField label="Resolution" value={dpi} onChange={setDpi} options={['72', '110', '150', '200'].map((v) => ({ value: v, label: `${v} dpi` }))} />
                  <RangeField label="Picture quality" value={quality} min={20} max={95} unit="%" onChange={setQuality} />
                </>
              )}
            </div>
          )}
          <ErrorBox message={error} />
          <div className="flex items-center gap-3">
            <button type="button" className="jk-btn jk-btn-primary" onClick={run} disabled={Boolean(busy)}>
              <span>{kind === 'compress' ? 'Compress' : 'Flatten'}</span>
            </button>
            <Busy on={Boolean(busy)} label={busy} />
          </div>
          {result && (
            <div className="jk-card-flat space-y-3 p-4">
              <div className="font-mono text-sm font-bold">
                {formatBytes(pdf.size)} → {formatBytes(result.bytes.length)}
              </div>
              <p className="text-xs text-[var(--ink-2)]">{result.note}</p>
              <DownloadButton onClick={() => savePdf(result.bytes, `${pdf.name}-${kind === 'compress' ? 'compressed' : 'flattened'}`)} label="Download" />
            </div>
          )}
        </>
      )}
    </div>
  );
}
