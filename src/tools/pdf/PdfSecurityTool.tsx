import { useState } from 'react';
import { errorText, savePdf, useSinglePdf } from '../../components/pdf';
import { Busy, CheckField, DownloadButton, ErrorBox, Field, InfoBox } from '../../components/ui';
import { loadPdf, protect, unlock, type Permissions } from '../../lib/pdfops';

type Kind = 'protect' | 'unlock' | 'change' | 'restrict';

function Password({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <Field label={label}>
      <input type="password" className="jk-input" value={value} onChange={(e) => onChange(e.target.value)} autoComplete="off" />
    </Field>
  );
}

export default function PdfSecurityTool({ kind }: { kind: Kind }) {
  // Encrypted files cannot be pre-read, so the drop zone does not inspect them.
  const { pdf, zone } = useSinglePdf(undefined, false);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [repeat, setRepeat] = useState('');
  const [perms, setPerms] = useState<Permissions>({ printing: true, modifying: false, copying: false, annotating: false, fillingForms: true });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');

  const run = async () => {
    if (!pdf) return;
    setBusy(true);
    setError('');
    setDone('');
    try {
      let out: Uint8Array;
      if (kind === 'unlock') {
        out = await unlock(pdf.bytes, current);
      } else if (kind === 'restrict') {
        if (!next) throw new Error('Set an owner password. It is needed later to change these permissions.');
        await loadPdf(pdf.bytes);
        out = await protect(pdf.bytes, { ownerPassword: next, permissions: perms });
      } else {
        if (!next) throw new Error('Type the new password.');
        if (next !== repeat) throw new Error('The two new passwords do not match.');
        const open = kind === 'change' ? await unlock(pdf.bytes, current) : pdf.bytes;
        out = await protect(open, { userPassword: next, permissions: { printing: true, modifying: true, copying: true, annotating: true, fillingForms: true } });
      }
      savePdf(out, `${pdf.name}-${kind === 'unlock' ? 'unlocked' : kind === 'restrict' ? 'restricted' : 'protected'}`);
      setDone('Saved. Keep your password somewhere safe: it cannot be recovered from the file.');
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <InfoBox>
        {kind === 'unlock'
          ? 'Removes the password from a PDF you can already open. You need the password; this tool does not guess or crack it.'
          : kind === 'restrict'
            ? 'Permissions are a request to PDF readers, which most respect. They are not strong protection: use Protect PDF if the contents must stay private.'
            : 'The PDF is encrypted with AES-256 on this device. Your password is never sent anywhere.'}
      </InfoBox>
      {zone}
      {pdf && (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            {(kind === 'unlock' || kind === 'change') && <Password label={kind === 'unlock' ? 'Password (blank if it opens without one)' : 'Current password'} value={current} onChange={setCurrent} />}
            {(kind === 'protect' || kind === 'change') && (
              <>
                <Password label="New password" value={next} onChange={setNext} />
                <Password label="Repeat new password" value={repeat} onChange={setRepeat} />
              </>
            )}
            {kind === 'restrict' && <Password label="Owner password" value={next} onChange={setNext} />}
          </div>
          {kind === 'restrict' && (
            <div className="flex flex-wrap gap-4">
              {(
                [
                  ['printing', 'Allow printing'],
                  ['copying', 'Allow copying text'],
                  ['modifying', 'Allow editing'],
                  ['annotating', 'Allow comments'],
                  ['fillingForms', 'Allow filling forms'],
                ] as [keyof Permissions, string][]
              ).map(([key, label]) => (
                <CheckField key={key} label={label} checked={perms[key]} onChange={(v) => setPerms({ ...perms, [key]: v })} />
              ))}
            </div>
          )}
          <ErrorBox message={error} />
          {done && <div className="font-mono text-xs font-bold text-[var(--success)]">{done}</div>}
          <div className="flex items-center gap-3">
            <DownloadButton onClick={run} label={kind === 'unlock' ? 'Unlock and download' : 'Apply and download'} />
            <Busy on={busy} />
          </div>
        </>
      )}
    </div>
  );
}
