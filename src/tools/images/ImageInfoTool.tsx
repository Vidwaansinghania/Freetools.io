import { useState } from 'react';
import { FileDropZone } from '../../components/FileDropZone';
import { Busy, DownloadButton, ErrorBox, InfoBox } from '../../components/ui';
import { baseName, bitmapToCanvas, encodeCanvas, extFor, isImageFile, loadBitmap, zipFiles, type OutMime } from '../../lib/imageio';
import { downloadBlob, formatBytes } from '../../lib/format';
import * as exifr from 'exifr/dist/lite.esm.js';

type Mode = 'dimensions' | 'metadata' | 'strip';

function gcd(a: number, b: number): number {
  return b ? gcd(b, a % b) : a;
}

interface Info {
  name: string;
  type: string;
  size: number;
  w: number;
  h: number;
  url: string;
  exif: Record<string, unknown> | null;
}

function fmt(v: unknown): string {
  if (v instanceof Date) return v.toISOString().replace('T', ' ').slice(0, 19);
  if (Array.isArray(v)) return v.join(', ');
  if (v && typeof v === 'object') return JSON.stringify(v);
  return String(v);
}

async function readInfo(f: File): Promise<Info> {
  const bmp = await loadBitmap(f);
  let exif: Record<string, unknown> | null = null;
  try {
    exif = (await exifr.parse(f, { tiff: true, ifd0: true, exif: true, gps: true, interop: false, translateValues: true, reviveValues: true })) ?? null;
  } catch {
    exif = null;
  }
  const info = { name: f.name, type: f.type || 'unknown', size: f.size, w: bmp.width, h: bmp.height, url: URL.createObjectURL(f), exif };
  bmp.close();
  return info;
}

export default function ImageInfoTool({ mode }: { mode: Mode }) {
  const [infos, setInfos] = useState<Info[]>([]);
  const [outs, setOuts] = useState<{ name: string; blob: Blob; before: number }[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const run = async (files: File[]) => {
    setBusy(true);
    setError('');
    setOuts([]);
    try {
      const list = files.filter(isImageFile);
      if (mode === 'strip') {
        const res: { name: string; blob: Blob; before: number }[] = [];
        const shown: Info[] = [];
        for (const f of list) {
          const info = await readInfo(f);
          shown.push(info);
          const bmp = await loadBitmap(f);
          const mime: OutMime = f.type === 'image/png' ? 'image/png' : f.type === 'image/webp' ? 'image/webp' : 'image/jpeg';
          const blob = await encodeCanvas(bitmapToCanvas(bmp), mime, 0.95);
          bmp.close();
          res.push({ name: `${baseName(f.name)}-clean.${extFor(mime)}`, blob, before: f.size });
        }
        setInfos(shown);
        setOuts(res);
      } else {
        const shown: Info[] = [];
        for (const f of list) shown.push(await readInfo(f));
        setInfos(shown);
      }
      if (list.length === 0) setError('No readable images in that selection.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not read the file');
    } finally {
      setBusy(false);
    }
  };

  const zipAll = async () => downloadBlob(await zipFiles(outs.map((o) => ({ name: o.name, blob: o.blob }))), 'clean-images.zip');

  return (
    <div className="space-y-5">
      <FileDropZone accept="image/*" multiple={mode !== 'metadata'} onFiles={run} hint={mode === 'strip' ? 'Drop photos to strip EXIF, GPS and camera data' : 'Drop an image to inspect it'} />
      <Busy on={busy} label="Reading…" />
      <ErrorBox message={error} />

      {mode === 'strip' && (
        <InfoBox>
          Each image is re-encoded, which drops EXIF, GPS, camera model, timestamps and other embedded data. Orientation is baked into the pixels, so photos stay upright. JPEG and WebP are re-saved at high quality, so file sizes can change slightly.
        </InfoBox>
      )}

      {infos.map((info, idx) => {
        const entries = info.exif ? Object.entries(info.exif).filter(([, v]) => v !== undefined && v !== null && typeof v !== 'object' || v instanceof Date || Array.isArray(v)) : [];
        const gps = info.exif && (info.exif.latitude !== undefined || info.exif.GPSLatitude !== undefined);
        const g = gcd(info.w, info.h);
        return (
          <div key={info.url} className="jk-card-flat space-y-3 p-4">
            <div className="flex flex-wrap items-start gap-4">
              <img src={info.url} alt={info.name} className="max-h-40 max-w-[220px] border border-[var(--line-soft)] object-contain" />
              <dl className="grid flex-1 grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                <dt className="jk-label">File</dt>
                <dd className="font-bold">{info.name}</dd>
                <dt className="jk-label">Dimensions</dt>
                <dd className="font-mono">{info.w} × {info.h} px</dd>
                <dt className="jk-label">Aspect ratio</dt>
                <dd className="font-mono">{info.w / g}:{info.h / g} ({(info.w / info.h).toFixed(3)})</dd>
                <dt className="jk-label">Megapixels</dt>
                <dd className="font-mono">{((info.w * info.h) / 1e6).toFixed(2)} MP</dd>
                <dt className="jk-label">File size</dt>
                <dd className="font-mono">{formatBytes(info.size)}</dd>
                <dt className="jk-label">Type</dt>
                <dd className="font-mono">{info.type}</dd>
                {mode === 'strip' && outs[idx] && (
                  <>
                    <dt className="jk-label">After cleaning</dt>
                    <dd className="font-mono">{formatBytes(outs[idx].blob.size)}</dd>
                  </>
                )}
              </dl>
            </div>
            {mode !== 'dimensions' && (
              <div>
                {gps && <div className="mb-2 border border-[var(--danger)] bg-[var(--danger-soft)] p-2 text-xs font-bold text-[var(--danger)]">This photo contains GPS location data.</div>}
                {entries.length === 0 ? (
                  <p className="text-xs text-[var(--ink-3)]">No EXIF metadata found in this file.</p>
                ) : (
                  <div className="max-h-72 overflow-auto border border-[var(--line-soft)]">
                    <table className="w-full text-xs">
                      <tbody>
                        {entries.map(([k, v]) => (
                          <tr key={k} className="border-b border-[var(--line-soft)] last:border-0">
                            <td className="w-1/3 px-2 py-1 font-bold">{k}</td>
                            <td className="px-2 py-1 font-mono break-all">{fmt(v)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}

      {mode === 'strip' && outs.length > 0 && (
        <div className="flex flex-wrap gap-3">
          <DownloadButton onClick={zipAll} label={outs.length > 1 ? 'Download all as ZIP' : 'Download cleaned image'} />
        </div>
      )}
    </div>
  );
}
