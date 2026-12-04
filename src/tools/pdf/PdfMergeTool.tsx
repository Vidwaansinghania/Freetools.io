import { useState } from 'react';
import { PDFDocument } from '@cantoo/pdf-lib';
import { ArrowDown, ArrowUp, Download, Trash2 } from 'lucide-react';
import { FileDropZone } from '../../components/FileDropZone';
import { downloadBlob, formatBytes } from '../../lib/format';
import { useI18n } from '../../i18n';

interface PdfItem {
  id: string;
  file: File;
  pageCount: number;
}

export default function PdfMergeTool() {
  const { t } = useI18n();
  const [items, setItems] = useState<PdfItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const addFiles = async (files: File[]) => {
    setError('');
    const added: PdfItem[] = [];
    for (const file of files) {
      if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') continue;
      try {
        const doc = await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true });
        added.push({
          id: `${file.name}-${Date.now()}-${Math.random()}`,
          file,
          pageCount: doc.getPageCount(),
        });
      } catch {
        setError(`Unable to read PDF: ${file.name}`);
      }
    }
    setItems((prev) => [...prev, ...added]);
  };

  const move = (idx: number, delta: -1 | 1) => {
    setItems((prev) => {
      const target = idx + delta;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      [copy[idx], copy[target]] = [copy[target], copy[idx]];
      return copy;
    });
  };

  const mergeAll = async () => {
    if (items.length < 2) return;
    setBusy(true);
    setError('');
    try {
      const merged = await PDFDocument.create();
      for (const item of items) {
        const src = await PDFDocument.load(await item.file.arrayBuffer(), { ignoreEncryption: true });
        const copiedPages = await merged.copyPages(src, src.getPageIndices());
        copiedPages.forEach((p) => merged.addPage(p));
      }
      const bytes = await merged.save();
      downloadBlob(new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }), 'merged.pdf');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <FileDropZone
        accept="application/pdf,.pdf"
        multiple
        onFiles={addFiles}
        hint="Drop 2 or more PDF files and reorder before merging"
      />

      {error && (
        <div className="rounded-md border border-[var(--danger)] bg-[var(--danger-soft)] p-3 text-xs font-bold text-[var(--danger)]">
          {error}
        </div>
      )}

      {items.length > 0 && (
        <div className="space-y-2.5">
          {items.map((item, idx) => (
            <div key={item.id} className="jk-card-flat flex items-center gap-3 px-3.5 py-2.5">
              <span className="jk-badge">{idx + 1}</span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-bold">{item.file.name}</div>
                <div className="font-mono text-[11px] text-[var(--ink-3)]">
                  {item.pageCount} pages · {formatBytes(item.file.size)}
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button type="button" onClick={() => move(idx, -1)} disabled={idx === 0} className="jk-btn p-1.5">
                  <ArrowUp className="size-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => move(idx, 1)}
                  disabled={idx === items.length - 1}
                  className="jk-btn p-1.5"
                >
                  <ArrowDown className="size-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setItems((prev) => prev.filter((x) => x.id !== item.id))}
                  className="jk-btn p-1.5"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            </div>
          ))}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <span className="font-mono text-xs text-[var(--ink-3)]">
              {`${items.length} files, ${items.reduce((s, x) => s + x.pageCount, 0)} pages total`}
            </span>
            <button
              type="button"
              onClick={mergeAll}
              disabled={busy || items.length < 2}
              className="jk-btn jk-btn-primary"
            >
              <Download className="size-4" />
              <span>{busy ? t.common.processing : 'Merge & Download PDF'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
