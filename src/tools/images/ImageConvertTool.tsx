import { useState } from 'react';
import { FileDropZone } from '../../components/FileDropZone';
import { Busy, DownloadButton, ErrorBox, RangeField, SelectField } from '../../components/ui';
import { baseName, bitmapToCanvas, encodeCanvas, extFor, isImageFile, loadBitmap, zipFiles, type OutMime } from '../../lib/imageio';
import { downloadBlob, formatBytes } from '../../lib/format';

interface Props {
  /** Label for the input format, e.g. "AVIF" */
  from: string;
  /** File extensions or MIME patterns to accept */
  accept: string;
  to: OutMime;
}

interface Result {
  name: string;
  blob: Blob;
  inSize: number;
  w: number;
  h: number;
  url: string;
}

export default function ImageConvertTool({ from, accept, to }: Props) {
  const [mime, setMime] = useState<OutMime>(to);
  const [quality, setQuality] = useState(90);
  const [results, setResults] = useState<Result[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const run = async (files: File[]) => {
    setBusy(true);
    setError('');
    const out: Result[] = [];
    try {
      for (const f of files) {
        if (!isImageFile(f)) continue;
        const bmp = await loadBitmap(f);
        const canvas = bitmapToCanvas(bmp);
        const blob = await encodeCanvas(canvas, mime, quality / 100);
        out.push({ name: `${baseName(f.name)}.${extFor(mime)}`, blob, inSize: f.size, w: bmp.width, h: bmp.height, url: URL.createObjectURL(blob) });
        bmp.close();
      }
      if (out.length === 0) setError(`No readable ${from} images in that selection.`);
      setResults((prev) => {
        prev.forEach((r) => URL.revokeObjectURL(r.url));
        return out;
      });
    } catch (e) {
      setError(
        e instanceof Error
          ? `${e.message}. If this is a ${from} file, your browser may not support decoding it.`
          : 'Conversion failed',
      );
    } finally {
      setBusy(false);
    }
  };

  const downloadAll = async () => {
    downloadBlob(await zipFiles(results.map((r) => ({ name: r.name, blob: r.blob }))), 'converted-images.zip');
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          label="Output format"
          value={mime}
          onChange={setMime}
          options={[
            { value: 'image/png', label: 'PNG' },
            { value: 'image/jpeg', label: 'JPEG' },
            { value: 'image/webp', label: 'WebP' },
          ]}
        />
        <RangeField label="Quality" value={quality} min={10} max={100} unit="%" onChange={setQuality} />
      </div>
      <FileDropZone accept={accept} multiple onFiles={run} hint={`Drop one or more ${from} images. They are converted here, never uploaded.`} />
      <Busy on={busy} label="Converting…" />
      <ErrorBox message={error} />

      {results.length > 0 && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="jk-label">{results.length} converted</span>
            {results.length > 1 && <DownloadButton onClick={downloadAll} label="Download all as ZIP" />}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {results.map((r) => (
              <div key={r.name} className="jk-card-flat flex items-center gap-3 p-3">
                <img src={r.url} alt={r.name} className="size-16 shrink-0 border border-[var(--line-soft)] object-cover" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-bold">{r.name}</div>
                  <div className="font-mono text-[11px] text-[var(--ink-3)]">
                    {r.w} × {r.h} · {formatBytes(r.inSize)} → {formatBytes(r.blob.size)}
                  </div>
                </div>
                <DownloadButton blob={r.blob} filename={r.name} />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
