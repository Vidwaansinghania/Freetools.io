import { useState } from 'react';
import { PDFDocument, degrees } from '@cantoo/pdf-lib';
import { Download } from 'lucide-react';
import { FileDropZone } from '../../components/FileDropZone';
import { downloadBlob, parsePageRanges } from '../../lib/format';
import { useI18n } from '../../i18n';

export default function PdfRotateTool() {
  const { t } = useI18n();
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [angle, setAngle] = useState<90 | 180 | 270>(90);
  const [rangeExpr, setRangeExpr] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleFile = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setError('');
    try {
      const doc = await PDFDocument.load(await f.arrayBuffer(), { ignoreEncryption: true });
      setFile(f);
      setPageCount(doc.getPageCount());
      setRangeExpr('');
    } catch {
      setError('Unable to read PDF');
    }
  };

  const rotatePdf = async () => {
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      const doc = await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true });
      const pages = doc.getPages();
      const targetIndices = rangeExpr.trim()
        ? parsePageRanges(rangeExpr, pages.length)
        : pages.map((_, i) => i);
      targetIndices.forEach((idx) => {
        const page = pages[idx];
        const current = page.getRotation().angle;
        page.setRotation(degrees((current + angle) % 360));
      });
      const bytes = await doc.save();
      downloadBlob(
        new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }),
        `${file.name.replace(/\.pdf$/i, '')}-rotated.pdf`,
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <FileDropZone accept="application/pdf,.pdf" onFiles={handleFile} />

      {file && (
        <div className="jk-card-flat space-y-4 p-4">
          <div className="text-sm font-bold">
            {file.name} ({pageCount} pages)
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="jk-label mb-1 block">Clockwise Rotation</label>
              <select value={angle} onChange={(e) => setAngle(Number(e.target.value) as 90 | 180 | 270)} className="jk-select">
                <option value={90}>90°</option>
                <option value={180}>180°</option>
                <option value={270}>270°</option>
              </select>
            </div>
            <div>
              <label className="jk-label mb-1 block">
                Page Range (blank = all pages)
              </label>
              <input
                type="text"
                value={rangeExpr}
                onChange={(e) => setRangeExpr(e.target.value)}
                placeholder={`1-${pageCount}`}
                className="jk-input font-mono"
              />
            </div>
          </div>

          {error && <div className="text-xs font-bold text-[var(--danger)]">{error}</div>}

          <button type="button" onClick={rotatePdf} disabled={busy} className="jk-btn jk-btn-primary">
            <Download className="size-4" />
            <span>{busy ? t.common.processing : 'Rotate & Download PDF'}</span>
          </button>
        </div>
      )}
    </div>
  );
}
