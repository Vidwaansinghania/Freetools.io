import { useState } from 'react';
import { Download, Trash2 } from 'lucide-react';
import { FileDropZone } from '../../components/FileDropZone';
import { downloadBlob, formatBytes } from '../../lib/format';
import { useI18n } from '../../i18n';

interface ConvertedItem {
  id: string;
  name: string;
  originalSize: number;
  width: number;
  height: number;
  blob: Blob;
  previewUrl: string;
  ext: string;
}

type OutputMime = 'image/webp' | 'image/jpeg' | 'image/png';

export default function ImageConverterTool() {
  const { t } = useI18n();
  const [format, setFormat] = useState<OutputMime>('image/webp');
  const [quality, setQuality] = useState(85);
  const [maxWidth, setMaxWidth] = useState<number>(0);
  const [items, setItems] = useState<ConvertedItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const extOf = (mime: OutputMime) => (mime === 'image/jpeg' ? 'jpg' : mime === 'image/png' ? 'png' : 'webp');

  const processFiles = async (files: File[]) => {
    setBusy(true);
    setError('');
    const results: ConvertedItem[] = [];
    try {
      for (const file of files) {
        if (!file.type.startsWith('image/')) continue;
        const bitmap = await createImageBitmap(file);
        let targetW = bitmap.width;
        let targetH = bitmap.height;
        if (maxWidth > 0 && targetW > maxWidth) {
          targetH = Math.max(1, Math.round((targetH * maxWidth) / targetW));
          targetW = maxWidth;
        }
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Canvas 2D unavailable');
        if (format === 'image/jpeg') {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, targetW, targetH);
        }
        ctx.drawImage(bitmap, 0, 0, targetW, targetH);
        bitmap.close();

        const blob = await new Promise<Blob>((resolve, reject) => {
          canvas.toBlob(
            (b) => (b ? resolve(b) : reject(new Error('Failed to encode image'))),
            format,
            format === 'image/png' ? undefined : quality / 100,
          );
        });
        const baseName = file.name.replace(/\.[^.]+$/, '');
        const ext = extOf(format);
        results.push({
          id: `${file.name}-${Date.now()}-${Math.random()}`,
          name: `${baseName}.${ext}`,
          originalSize: file.size,
          width: targetW,
          height: targetH,
          blob,
          previewUrl: URL.createObjectURL(blob),
          ext,
        });
      }
      setItems((prev) => [...results, ...prev]);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const clearAll = () => {
    items.forEach((it) => URL.revokeObjectURL(it.previewUrl));
    setItems([]);
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label className="jk-label mb-1.5 block">Output Format</label>
          <select value={format} onChange={(e) => setFormat(e.target.value as OutputMime)} className="jk-select">
            <option value="image/webp">WebP (.webp)</option>
            <option value="image/jpeg">JPEG (.jpg)</option>
            <option value="image/png">PNG (.png)</option>
          </select>
        </div>

        <div>
          <label className="jk-label mb-1.5 block">
            Quality: {quality}%
          </label>
          <input
            type="range"
            min={10}
            max={100}
            value={quality}
            disabled={format === 'image/png'}
            onChange={(e) => setQuality(Number(e.target.value))}
            className="mt-2 w-full"
          />
        </div>

        <div>
          <label className="jk-label mb-1.5 block">Max Width (px, 0 = original)</label>
          <input
            type="number"
            min={0}
            max={16000}
            value={maxWidth}
            onChange={(e) => setMaxWidth(Math.max(0, Number(e.target.value) || 0))}
            className="jk-input"
          />
        </div>
      </div>

      <FileDropZone
        accept="image/*"
        multiple
        onFiles={processFiles}
        hint="Drop one or more PNG / JPG / WebP / GIF images to convert with current settings"
      />

      {busy && <div className="font-mono text-xs font-bold">{t.common.processing}</div>}
      {error && (
        <div className="rounded-md border border-[var(--danger)] bg-[var(--danger-soft)] p-3 text-xs font-bold text-[var(--danger)]">
          {error}
        </div>
      )}

      {items.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="jk-label">
              {`${items.length} converted image(s)`}
            </span>
            <button type="button" onClick={clearAll} className="jk-btn text-xs">
              <Trash2 className="size-3.5" />
              <span>{t.common.clear}</span>
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {items.map((item) => {
              const savedPct = Math.round((1 - item.blob.size / Math.max(1, item.originalSize)) * 100);
              return (
                <div key={item.id} className="jk-card-flat flex items-center gap-3 p-3">
                  <img
                    src={item.previewUrl}
                    alt={item.name}
                    className="size-16 shrink-0 rounded border border-[var(--ink)] object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-bold">{item.name}</div>
                    <div className="mt-0.5 font-mono text-[11px] text-[var(--ink-3)]">
                      {item.width} × {item.height} · {formatBytes(item.originalSize)} → {formatBytes(item.blob.size)}
                    </div>
                    <div className="mt-1 font-mono text-[11px] font-bold text-[var(--success)]">
                      {savedPct >= 0
                        ? `${savedPct}% smaller`
                        : `${Math.abs(savedPct)}% larger`}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => downloadBlob(item.blob, item.name)}
                    className="jk-btn jk-btn-primary shrink-0 px-3 py-2 text-xs"
                  >
                    <Download className="size-3.5" />
                    <span>{t.common.download}</span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
