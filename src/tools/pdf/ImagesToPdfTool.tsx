import { useState } from 'react';
import { PDFDocument } from '@cantoo/pdf-lib';
import { Download, Trash2 } from 'lucide-react';
import { FileDropZone } from '../../components/FileDropZone';
import { downloadBlob, formatBytes } from '../../lib/format';
import { useI18n } from '../../i18n';

export default function ImagesToPdfTool() {
  const { t } = useI18n();
  const [files, setFiles] = useState<File[]>([]);
  const [pageMode, setPageMode] = useState<'fit' | 'a4'>('a4');
  const [margin, setMargin] = useState(24);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const addFiles = (incoming: File[]) => {
    const imgs = incoming.filter((f) => f.type.startsWith('image/'));
    setFiles((prev) => [...prev, ...imgs]);
  };

  const toPngBytes = async (file: File): Promise<Uint8Array> => {
    const bitmap = await createImageBitmap(file);
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');
    ctx.drawImage(bitmap, 0, 0);
    bitmap.close();
    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG encode failed'))), 'image/png'),
    );
    return new Uint8Array(await blob.arrayBuffer());
  };

  const buildPdf = async () => {
    if (files.length === 0) return;
    setBusy(true);
    setError('');
    try {
      const pdf = await PDFDocument.create();
      for (const file of files) {
        const embedded =
          file.type === 'image/jpeg'
            ? await pdf.embedJpg(await file.arrayBuffer())
            : file.type === 'image/png'
              ? await pdf.embedPng(await file.arrayBuffer())
              : await pdf.embedPng(await toPngBytes(file));

        if (pageMode === 'fit') {
          const page = pdf.addPage([embedded.width, embedded.height]);
          page.drawImage(embedded, { x: 0, y: 0, width: embedded.width, height: embedded.height });
        } else {
          const a4W = 595.28;
          const a4H = 841.89;
          const page = pdf.addPage([a4W, a4H]);
          const maxW = a4W - margin * 2;
          const maxH = a4H - margin * 2;
          const scale = Math.min(maxW / embedded.width, maxH / embedded.height, 1);
          const drawW = embedded.width * scale;
          const drawH = embedded.height * scale;
          page.drawImage(embedded, {
            x: (a4W - drawW) / 2,
            y: (a4H - drawH) / 2,
            width: drawW,
            height: drawH,
          });
        }
      }
      const bytes = await pdf.save();
      downloadBlob(new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }), 'images.pdf');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="jk-label mb-1 block">Page Layout</label>
          <select value={pageMode} onChange={(e) => setPageMode(e.target.value as 'fit' | 'a4')} className="jk-select">
            <option value="a4">A4 Centered Fit</option>
            <option value="fit">Original Image Size</option>
          </select>
        </div>
        <div>
          <label className="jk-label mb-1 block">A4 Margin (pt)</label>
          <input
            type="number"
            min={0}
            max={120}
            value={margin}
            disabled={pageMode === 'fit'}
            onChange={(e) => setMargin(Math.max(0, Number(e.target.value) || 0))}
            className="jk-input"
          />
        </div>
      </div>

      <FileDropZone accept="image/*" multiple onFiles={addFiles} />

      {error && <div className="text-xs font-bold text-[var(--danger)]">{error}</div>}

      {files.length > 0 && (
        <div className="space-y-2.5">
          {files.map((f, idx) => (
            <div key={`${f.name}-${idx}`} className="jk-card-flat flex items-center justify-between px-3.5 py-2">
              <div className="min-w-0">
                <span className="mr-2 font-mono text-xs font-bold">#{idx + 1}</span>
                <span className="truncate text-sm font-bold">{f.name}</span>
                <span className="ml-2 font-mono text-xs text-[var(--ink-3)]">{formatBytes(f.size)}</span>
              </div>
              <button
                type="button"
                onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))}
                className="jk-btn p-1.5"
              >
                <Trash2 className="size-3.5" />
              </button>
            </div>
          ))}
          <button type="button" onClick={buildPdf} disabled={busy} className="jk-btn jk-btn-primary">
            <Download className="size-4" />
            <span>{busy ? t.common.processing : `Export PDF (${files.length} pages)`}</span>
          </button>
        </div>
      )}
    </div>
  );
}
