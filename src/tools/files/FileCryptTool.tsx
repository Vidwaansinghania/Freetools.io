import { useState } from 'react';
import { FileDropZone } from '../../components/FileDropZone';
import { ErrorBox, InfoBox } from '../../components/ui';
import { downloadBlob, formatBytes } from '../../lib/format';
import { decryptBytes, encryptBytes } from '../../lib/filetools';

export default function FileCryptTool({ mode }: { mode: 'encrypt' | 'decrypt' }) {
  const [file, setFile] = useState<File | null>(null);
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');

  const enc = mode === 'encrypt';
  const strength = pw.length >= 16 ? 'Strong' : pw.length >= 12 ? 'Good' : pw.length >= 8 ? 'Fair' : pw ? 'Weak' : '';

  const run = async () => {
    if (!file) return;
    setError('');
    setDone('');
    if (enc && pw !== pw2) return setError('The two passwords do not match.');
    if (file.size > 800 * 1024 * 1024) return setError('Files over 800 MB are too large to handle in browser memory.');
    setBusy(true);
    try {
      const data = new Uint8Array(await file.arrayBuffer());
      const out = enc ? await encryptBytes(data, pw) : await decryptBytes(data, pw);
      const name = enc ? `${file.name}.enc` : file.name.replace(/\.enc$/i, '') || 'decrypted-file';
      downloadBlob(new Blob([out as BlobPart], { type: 'application/octet-stream' }), name);
      setDone(`${enc ? 'Encrypted' : 'Decrypted'} ${file.name} (${formatBytes(data.length)}) and saved ${name} (${formatBytes(out.length)}).`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-4">
      <FileDropZone onFiles={(f) => { setFile(f[0] ?? null); setDone(''); setError(''); }} hint={enc ? 'Choose the file to lock' : 'Choose a .enc file made by this tool'} />
      {file && <div className="text-sm"><b>{file.name}</b> · {formatBytes(file.size)}</div>}
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block"><span className="jk-label mb-1.5 block">Password</span><input type={show ? 'text' : 'password'} autoComplete="off" className="jk-input" value={pw} onChange={(e) => setPw(e.target.value)} />{enc && strength && <span className="mt-1 block text-xs text-[var(--ink-3)]">Strength: {strength}. Use 12 or more characters.</span>}</label>
        {enc && <label className="block"><span className="jk-label mb-1.5 block">Repeat the password</span><input type={show ? 'text' : 'password'} autoComplete="off" className="jk-input" value={pw2} onChange={(e) => setPw2(e.target.value)} /></label>}
      </div>
      <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold"><input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} className="size-4 accent-[var(--papaya)]" /> Show the password</label>
      <div><button type="button" className="jk-btn jk-btn-primary" disabled={!file || !pw || busy} onClick={run}>{busy ? 'Working…' : enc ? 'Encrypt and download' : 'Decrypt and download'}</button></div>
      <ErrorBox message={error} />
      {done && <InfoBox>{done}</InfoBox>}
      <InfoBox>{enc ? 'The file is locked with AES-256-GCM, using a key derived from your password (PBKDF2-SHA256, 250,000 rounds) and a random salt. There is no way to recover it without the password, and nobody, including this site, can reset it.' : 'Decryption also checks that the file was not changed. A wrong password and a damaged file give the same message.'}</InfoBox>
    </div>
  );
}
