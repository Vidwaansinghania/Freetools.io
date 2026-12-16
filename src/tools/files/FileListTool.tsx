import { useMemo, useRef, useState } from 'react';
import JSZip from 'jszip';
import { FileDropZone } from '../../components/FileDropZone';
import { CopyButton } from '../../components/CopyButton';
import { ErrorBox, InfoBox } from '../../components/ui';
import { downloadBlob, formatBytes } from '../../lib/format';
import { DEFAULT_RULES, extOf, renameAll, sha256Hex, type RenameRules } from '../../lib/filetools';
import { ResultTable, tableToTsv } from '../shared/TransformTool';

type Mode = 'size' | 'dupes' | 'folder' | 'rename';
interface Entry {
  file: File;
  path: string;
}

const MAX_HASH = 512 * 1024 * 1024;

const pathOf = (f: File) => (f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name;

export default function FileListTool({ mode }: { mode: Mode }) {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [dupes, setDupes] = useState<{ hash: string; size: number; paths: string[] }[] | null>(null);
  const [skipped, setSkipped] = useState(0);
  const [rules, setRules] = useState<RenameRules>({ ...DEFAULT_RULES, find: 'IMG_', replace: 'holiday-', number: true });
  const folderInput = useRef<HTMLInputElement>(null);

  const add = (files: File[]) => {
    setError('');
    setDupes(null);
    setEntries((old) => {
      const seen = new Set(old.map((e) => `${e.path}|${e.file.size}|${e.file.lastModified}`));
      const next = [...old];
      for (const f of files) {
        const key = `${pathOf(f)}|${f.size}|${f.lastModified}`;
        if (!seen.has(key)) {
          seen.add(key);
          next.push({ file: f, path: pathOf(f) });
        }
      }
      return next;
    });
  };

  const total = entries.reduce((a, e) => a + e.file.size, 0);

  const sizeTable = useMemo(() => {
    const sorted = [...entries].sort((a, b) => b.file.size - a.file.size);
    return [['File', 'Type', 'Size', 'Share'], ...sorted.slice(0, 300).map((e) => [e.path, extOf(e.file.name), formatBytes(e.file.size), total ? `${((e.file.size / total) * 100).toFixed(1)}%  ${'█'.repeat(Math.max(0, Math.round((e.file.size / total) * 20)))}` : ''])];
  }, [entries, total]);

  const byType = useMemo(() => {
    const m = new Map<string, { n: number; size: number }>();
    for (const e of entries) {
      const k = extOf(e.file.name);
      const c = m.get(k) ?? { n: 0, size: 0 };
      c.n++;
      c.size += e.file.size;
      m.set(k, c);
    }
    return [['Type', 'Files', 'Total size', 'Share'], ...Array.from(m).sort((a, b) => b[1].size - a[1].size).slice(0, 20).map(([k, c]) => [k, String(c.n), formatBytes(c.size), total ? `${((c.size / total) * 100).toFixed(1)}%` : ''])];
  }, [entries, total]);

  const folderInfo = useMemo(() => {
    const dirs = new Set<string>();
    let depth = 0;
    for (const e of entries) {
      const parts = e.path.split('/');
      depth = Math.max(depth, parts.length - 1);
      for (let i = 1; i < parts.length; i++) dirs.add(parts.slice(0, i).join('/'));
    }
    const dates = entries.map((e) => e.file.lastModified).filter(Boolean);
    return {
      dirs: dirs.size,
      depth,
      empty: entries.filter((e) => e.file.size === 0).length,
      hidden: entries.filter((e) => e.file.name.startsWith('.')).length,
      oldest: dates.length ? new Date(Math.min(...dates)).toISOString().slice(0, 10) : '-',
      newest: dates.length ? new Date(Math.max(...dates)).toISOString().slice(0, 10) : '-',
    };
  }, [entries]);

  const findDupes = async () => {
    setBusy('Reading files…');
    setError('');
    let skip = 0;
    try {
      const bySize = new Map<number, Entry[]>();
      for (const e of entries) if (e.file.size > 0) bySize.set(e.file.size, [...(bySize.get(e.file.size) ?? []), e]);
      const out: { hash: string; size: number; paths: string[] }[] = [];
      let done = 0;
      const candidates = Array.from(bySize.values()).filter((g) => g.length > 1);
      const toHash = candidates.reduce((a, g) => a + g.length, 0);
      for (const group of candidates) {
        const byHash = new Map<string, string[]>();
        for (const e of group) {
          if (e.file.size > MAX_HASH) { skip++; continue; }
          setBusy(`Comparing ${++done} of ${toHash}…`);
          const h = await sha256Hex(await e.file.arrayBuffer());
          byHash.set(h, [...(byHash.get(h) ?? []), e.path]);
        }
        for (const [hash, paths] of byHash) if (paths.length > 1) out.push({ hash, size: group[0].file.size, paths });
      }
      out.sort((a, b) => b.size * (b.paths.length - 1) - a.size * (a.paths.length - 1));
      setDupes(out);
      setSkipped(skip);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not read those files.');
    } finally {
      setBusy('');
    }
  };

  const renamed = useMemo(() => {
    try {
      return renameAll(entries.map((e) => e.file.name), rules);
    } catch {
      return null;
    }
  }, [entries, rules]);

  const downloadZip = async () => {
    if (!renamed) return;
    setBusy('Building the ZIP…');
    try {
      const zip = new JSZip();
      entries.forEach((e, i) => zip.file(renamed[i].out, e.file));
      downloadBlob(await zip.generateAsync({ type: 'blob', compression: 'STORE' }), 'renamed-files.zip');
    } catch {
      setError('Could not build the ZIP. Try fewer or smaller files.');
    } finally {
      setBusy('');
    }
  };

  const set = <K extends keyof RenameRules>(k: K, v: RenameRules[K]) => setRules((r) => ({ ...r, [k]: v }));
  const wasted = dupes?.reduce((a, g) => a + g.size * (g.paths.length - 1), 0) ?? 0;

  return (
    <div className="space-y-5">
      <div className="grid gap-3 lg:grid-cols-[1fr_auto]">
        <FileDropZone multiple onFiles={add} hint="Drop files here, or click to choose several" />
        <div className="flex flex-col justify-center gap-2">
          <input ref={folderInput} type="file" className="hidden" multiple {...({ webkitdirectory: '' } as object)} onChange={(e) => { add(Array.from(e.target.files ?? [])); e.target.value = ''; }} />
          <button type="button" className="jk-btn" onClick={() => folderInput.current?.click()}>Choose a folder</button>
          <button type="button" className="jk-btn" disabled={!entries.length} onClick={() => { setEntries([]); setDupes(null); }}>Clear list</button>
        </div>
      </div>
      <InfoBox>Files are read in place by your browser. Nothing is uploaded, and your originals are never changed. {entries.length ? `${entries.length} file${entries.length === 1 ? '' : 's'}, ${formatBytes(total)} added.` : ''}</InfoBox>
      <ErrorBox message={error} />
      {busy && <div className="font-mono text-xs font-bold text-[var(--ink-3)]">{busy}</div>}

      {mode === 'size' && entries.length > 0 && (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-4">
            {[['Files', String(entries.length)], ['Total size', formatBytes(total)], ['Average', formatBytes(total / entries.length)], ['Largest', formatBytes(Math.max(...entries.map((e) => e.file.size)))]].map(([k, v]) => (
              <div key={k} className="jk-card-flat p-3"><div className="jk-label">{k}</div><div className="mt-1 font-mono text-xl font-bold">{v}</div></div>
            ))}
          </div>
          <div className="jk-label">By type</div>
          <ResultTable table={byType} />
          <div className="flex items-center justify-between"><div className="jk-label">Largest files</div><CopyButton text={tableToTsv(sizeTable)} className="px-2.5 py-1 text-xs" /></div>
          <ResultTable table={sizeTable} />
        </div>
      )}

      {mode === 'folder' && entries.length > 0 && (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {[['Files', String(entries.length)], ['Folders', String(folderInfo.dirs)], ['Total size', formatBytes(total)], ['Deepest level', String(folderInfo.depth)], ['Empty files', String(folderInfo.empty)], ['Hidden files', String(folderInfo.hidden)]].map(([k, v]) => (
              <div key={k} className="jk-card-flat p-3"><div className="jk-label">{k}</div><div className="mt-1 font-mono text-lg font-bold">{v}</div></div>
            ))}
          </div>
          <div className="text-xs text-[var(--ink-3)]">Oldest change {folderInfo.oldest}, newest change {folderInfo.newest}.</div>
          <div className="jk-label">File types</div>
          <ResultTable table={byType} />
          <div className="jk-label">Ten largest files</div>
          <ResultTable table={[sizeTable[0], ...sizeTable.slice(1, 11)]} />
        </div>
      )}

      {mode === 'dupes' && entries.length > 0 && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" className="jk-btn jk-btn-primary" disabled={!!busy || entries.length < 2} onClick={findDupes}>Find duplicates</button>
            <span className="text-xs text-[var(--ink-3)]">Files are matched by size first, then by their SHA-256 fingerprint, so only identical content counts.</span>
          </div>
          {dupes && (
            <>
              <div className="text-sm font-bold">{dupes.length ? `${dupes.length} group${dupes.length === 1 ? '' : 's'} of identical files, ${formatBytes(wasted)} that could be freed.` : 'No duplicates found.'}</div>
              {skipped > 0 && <InfoBox>{skipped} file{skipped === 1 ? ' was' : 's were'} over 512 MB and skipped.</InfoBox>}
              {dupes.map((g) => (
                <div key={g.hash} className="jk-card-flat p-3">
                  <div className="mb-1 flex flex-wrap items-center justify-between gap-2 text-xs"><span className="font-bold">{g.paths.length} copies, {formatBytes(g.size)} each</span><span className="font-mono text-[var(--ink-3)]">{g.hash.slice(0, 16)}…</span></div>
                  <ul className="font-mono text-xs break-all">{g.paths.map((p) => <li key={p}>{p}</li>)}</ul>
                </div>
              ))}
              <p className="text-xs text-[var(--ink-3)]">A web page cannot delete your files. Use this list to remove the extra copies yourself.</p>
            </>
          )}
        </div>
      )}

      {mode === 'rename' && (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="block"><span className="jk-label mb-1.5 block">Find</span><input className="jk-input" value={rules.find} onChange={(e) => set('find', e.target.value)} /></label>
            <label className="block"><span className="jk-label mb-1.5 block">Replace with</span><input className="jk-input" value={rules.replace} onChange={(e) => set('replace', e.target.value)} /></label>
            <label className="block"><span className="jk-label mb-1.5 block">Add before the name</span><input className="jk-input" value={rules.prefix} onChange={(e) => set('prefix', e.target.value)} /></label>
            <label className="block"><span className="jk-label mb-1.5 block">Add after the name</span><input className="jk-input" value={rules.suffix} onChange={(e) => set('suffix', e.target.value)} /></label>
            <label className="block"><span className="jk-label mb-1.5 block">Letter case</span><select className="jk-select" value={rules.casing} onChange={(e) => set('casing', e.target.value as RenameRules['casing'])}>{[['keep', 'Keep'], ['lower', 'lowercase'], ['upper', 'UPPERCASE'], ['title', 'Title Case'], ['kebab', 'kebab-case'], ['snake', 'snake_case']].map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
            <label className="block"><span className="jk-label mb-1.5 block">New extension</span><input className="jk-input" placeholder="keep as is" value={rules.newExt} onChange={(e) => set('newExt', e.target.value)} /></label>
            <label className="block"><span className="jk-label mb-1.5 block">Number from</span><input type="number" className="jk-input font-mono" value={rules.start} onChange={(e) => set('start', Number(e.target.value) || 0)} /></label>
            <label className="block"><span className="jk-label mb-1.5 block">Digits</span><input type="number" min={1} max={8} className="jk-input font-mono" value={rules.pad} onChange={(e) => set('pad', Math.min(8, Math.max(1, Number(e.target.value) || 1)))} /></label>
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {([['number', 'Add a number'], ['regex', 'Find is a regular expression'], ['caseSensitive', 'Match case in Find'], ['clean', 'Remove accents and odd characters']] as [keyof RenameRules, string][]).map(([k, l]) => (
              <label key={k} className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold"><input type="checkbox" checked={Boolean(rules[k])} onChange={(e) => set(k, e.target.checked as never)} className="size-4 accent-[var(--papaya)]" />{l}</label>
            ))}
            {rules.number && <label className="inline-flex items-center gap-2 text-xs font-bold">Number goes at the <select className="jk-select w-24" value={rules.numberAt} onChange={(e) => set('numberAt', e.target.value as 'start' | 'end')}><option value="end">end</option><option value="start">start</option></select></label>}
          </div>
          {entries.length > 0 && renamed && (
            <>
              {renamed.some((r) => r.clash) && <ErrorBox message="Two or more files would get the same name. Add a number or change the rules." />}
              <ResultTable table={[['Before', 'After'], ...entries.map((e, i) => [e.file.name, renamed[i].out + (renamed[i].clash ? '   (clash)' : '')])]} />
              <button type="button" className="jk-btn jk-btn-primary" disabled={!!busy || renamed.some((r) => r.clash)} onClick={downloadZip}>Download renamed files as a ZIP</button>
              <p className="text-xs text-[var(--ink-3)]">A web page cannot rename files in place, so you get copies with the new names in one ZIP. Your originals stay as they are.</p>
            </>
          )}
        </div>
      )}
    </div>
  );
}
