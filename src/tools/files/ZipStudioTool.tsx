import { useState } from 'react';
import JSZip from 'jszip';
import { Download, Trash2 } from 'lucide-react';
import { FileDropZone } from '../../components/FileDropZone';
import { downloadBlob, formatBytes } from '../../lib/format';
import { useI18n } from '../../i18n';

interface ZipEntryInfo {
  name: string;
  dir: boolean;
  date: Date;
}

export default function ZipStudioTool() {
  const { t } = useI18n();
  const [tab, setTab] = useState<'inspect' | 'create'>('inspect');
  const [loadedZip, setLoadedZip] = useState<JSZip | null>(null);
  const [entries, setEntries] = useState<ZipEntryInfo[]>([]);
  const [zipName, setZipName] = useState('');
  const [packFiles, setPackFiles] = useState<File[]>([]);
  const [archiveName, setArchiveName] = useState('archive.zip');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const inspectZip = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setError('');
    setBusy(true);
    try {
      const zip = await JSZip.loadAsync(await f.arrayBuffer());
      const list: ZipEntryInfo[] = [];
      zip.forEach((relativePath, fileObj) => {
        list.push({ name: relativePath, dir: fileObj.dir, date: fileObj.date });
      });
      setLoadedZip(zip);
      setZipName(f.name);
      setEntries(list);
    } catch {
      setError('Invalid or unsupported ZIP archive');
    } finally {
      setBusy(false);
    }
  };

  const extractSingle = async (path: string) => {
    if (!loadedZip) return;
    const entry = loadedZip.file(path);
    if (!entry) return;
    const blob = await entry.async('blob');
    const cleanName = path.split('/').pop() || 'file';
    downloadBlob(blob, cleanName);
  };

  const buildZip = async () => {
    if (packFiles.length === 0) return;
    setBusy(true);
    setError('');
    try {
      const zip = new JSZip();
      for (const f of packFiles) {
        zip.file(f.name, await f.arrayBuffer());
      }
      const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
      const finalName = archiveName.endsWith('.zip') ? archiveName : `${archiveName}.zip`;
      downloadBlob(blob, finalName);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setTab('inspect')}
          className={`jk-btn text-xs ${tab === 'inspect' ? 'jk-btn-primary' : ''}`}
        >
          Inspect & Extract ZIP
        </button>
        <button
          type="button"
          onClick={() => setTab('create')}
          className={`jk-btn text-xs ${tab === 'create' ? 'jk-btn-primary' : ''}`}
        >
          Create ZIP Archive
        </button>
      </div>

      {error && (
        <div className="rounded-md border border-[var(--danger)] bg-[var(--danger-soft)] p-3 text-xs font-bold text-[var(--danger)]">
          {error}
        </div>
      )}

      {tab === 'inspect' ? (
        <div className="space-y-4">
          <FileDropZone accept=".zip,application/zip" onFiles={inspectZip} />
          {entries.length > 0 && (
            <div className="space-y-2">
              <div className="jk-label">
                {zipName} — {entries.filter((e) => !e.dir).length} files
              </div>
              <div className="max-h-96 space-y-1.5 overflow-y-auto">
                {entries.map((entry) => (
                  <div key={entry.name} className="jk-card-flat flex items-center justify-between gap-2 px-3 py-2">
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-mono text-xs font-bold">
                        {entry.dir ? '📁 ' : '📄 '}
                        {entry.name}
                      </div>
                      <div className="font-mono text-[10px] text-[var(--ink-3)]">
                        {entry.date.toLocaleString()}
                      </div>
                    </div>
                    {!entry.dir && (
                      <button
                        type="button"
                        onClick={() => extractSingle(entry.name)}
                        className="jk-btn shrink-0 px-2.5 py-1 text-xs"
                      >
                        <Download className="size-3.5" />
                        <span>{t.common.download}</span>
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <FileDropZone multiple onFiles={(f) => setPackFiles((prev) => [...prev, ...f])} />
          {packFiles.length > 0 && (
            <div className="space-y-3">
              <div className="space-y-1.5">
                {packFiles.map((f, idx) => (
                  <div key={`${f.name}-${idx}`} className="jk-card-flat flex items-center justify-between px-3 py-2">
                    <span className="truncate text-xs font-bold">
                      {f.name} <span className="font-mono text-[var(--ink-3)]">({formatBytes(f.size)})</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setPackFiles((prev) => prev.filter((_, i) => i !== idx))}
                      className="jk-btn p-1"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <input
                  type="text"
                  value={archiveName}
                  onChange={(e) => setArchiveName(e.target.value)}
                  className="jk-input max-w-xs font-mono text-xs"
                />
                <button type="button" onClick={buildZip} disabled={busy} className="jk-btn jk-btn-primary">
                  <Download className="size-4" />
                  <span>{busy ? t.common.processing : 'Pack & Download ZIP'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
