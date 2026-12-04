import { useState } from 'react';
import { PDFDocument } from '@cantoo/pdf-lib';
import { Download } from 'lucide-react';
import { FileDropZone } from '../../components/FileDropZone';
import { downloadBlob, formatBytes, parsePageRanges } from '../../lib/format';
import { useI18n } from '../../i18n';

export default function PdfSplitTool() {
  const { t } = useI18n();
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [rangeExpr, setRangeExpr] = useState('1');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleFile = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setError('');
    try {
      const doc = await PDFDocument.load(await f.arrayBuffer(), { ignoreEncryption: true });
      const count = doc.getPageCount();
      setFile(f);
      setPageCount(count);
      setRangeExpr(count > 1 ? `1-${Math.min(3, count)}` : '1');
    } catch {
      setError('Unable to load PDF file');
    }
  };

  const extractPages = async () => {
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      const indices = parsePageRanges(rangeExpr, pageCount);
      if (indices.length === 0) throw new Error('Enter at least one page number');
      const src = await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true });
      const out = await PDFDocument.create();
      const copied = await out.copyPages(src, indices);
      copied.forEach((p) => out.addPage(p));
      const bytes = await out.save();
      const base = file.name.replace(/\.pdf$/i, '');
      downloadBlob(new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }), `${base}-extracted.pdf`);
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
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-sm font-bold">{file.name}</div>
              <div className="font-mono text-xs text-[var(--ink-3)]">
                {pageCount} pages · {formatBytes(file.size)}
              </div>
            </div>
            <span className="jk-badge">1 - {pageCount}</span>
          </div>

          <div>
            <label className="jk-label mb-1.5 block">
              Page ranges (e.g. 1-3, 5, 8-10)
            </label>
            <input
              type="text"
              value={rangeExpr}
              onChange={(e) => setRangeExpr(e.target.value)}
              className="jk-input font-mono"
            />
          </div>

          {error && <div className="text-xs font-bold text-[var(--danger)]">{error}</div>}

          <button type="button" onClick={extractPages} disabled={busy} className="jk-btn jk-btn-primary">
            <Download className="size-4" />
            <span>{busy ? t.common.processing : 'Extract & Download PDF'}</span>
          </button>
        </div>
      )}
    </div>
  );
}
