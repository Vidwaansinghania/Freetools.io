import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { CopyButton } from '../../components/CopyButton';
import { downloadText } from '../../lib/format';

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');

export function buildVcard(f: Record<string, string>): string {
  const lines = ['BEGIN:VCARD', 'VERSION:3.0', `N:${esc(f.last)};${esc(f.first)};;;`, `FN:${esc(`${f.first} ${f.last}`.trim())}`];
  if (f.org) lines.push(`ORG:${esc(f.org)}`);
  if (f.title) lines.push(`TITLE:${esc(f.title)}`);
  if (f.phone) lines.push(`TEL;TYPE=CELL:${f.phone}`);
  if (f.work) lines.push(`TEL;TYPE=WORK:${f.work}`);
  if (f.email) lines.push(`EMAIL:${f.email}`);
  if (f.url) lines.push(`URL:${f.url}`);
  if (f.street || f.city || f.region || f.zip || f.country) lines.push(`ADR;TYPE=WORK:;;${esc(f.street)};${esc(f.city)};${esc(f.region)};${esc(f.zip)};${esc(f.country)}`);
  if (f.note) lines.push(`NOTE:${esc(f.note)}`);
  lines.push('END:VCARD');
  return lines.join('\n');
}

const FIELDS: [string, string][] = [['first', 'First name'], ['last', 'Last name'], ['org', 'Company'], ['title', 'Job title'], ['phone', 'Mobile phone'], ['work', 'Work phone'], ['email', 'Email'], ['url', 'Website'], ['street', 'Street'], ['city', 'City'], ['region', 'Province or state'], ['zip', 'Postal code'], ['country', 'Country'], ['note', 'Note']];

export default function VcardQrTool() {
  const [f, setF] = useState<Record<string, string>>({ first: 'Ada', last: 'Lovelace', org: 'Analytical Engines Ltd', title: 'Mathematician', phone: '+1 250 555 0100', work: '', email: 'ada@example.com', url: 'https://example.com', street: '', city: 'Victoria', region: 'BC', zip: '', country: 'Canada', note: '' });
  const [ec, setEc] = useState<'L' | 'M' | 'Q' | 'H'>('M');
  const [png, setPng] = useState('');
  const [svg, setSvg] = useState('');
  const vcard = useMemo(() => buildVcard(f), [f]);

  useEffect(() => {
    let off = false;
    void (async () => {
      try {
        const [p, s] = await Promise.all([
          QRCode.toDataURL(vcard, { width: 360, margin: 2, errorCorrectionLevel: ec }),
          QRCode.toString(vcard, { type: 'svg', width: 360, margin: 2, errorCorrectionLevel: ec }),
        ]);
        if (!off) {
          setPng(p);
          setSvg(s);
        }
      } catch {
        if (!off) {
          setPng('');
          setSvg('');
        }
      }
    })();
    return () => {
      off = true;
    };
  }, [vcard, ec]);

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          {FIELDS.map(([k, label]) => (
            <label key={k} className={`block ${k === 'note' ? 'sm:col-span-2' : ''}`}>
              <span className="jk-label mb-1.5 block">{label}</span>
              <input className="jk-input" value={f[k]} onChange={(e) => setF((o) => ({ ...o, [k]: e.target.value }))} />
            </label>
          ))}
        </div>
        <label className="block">
          <span className="jk-label mb-1.5 block">Error correction</span>
          <select className="jk-select" value={ec} onChange={(e) => setEc(e.target.value as 'L' | 'M' | 'Q' | 'H')}>
            <option value="L">Low (smaller code)</option><option value="M">Medium</option><option value="Q">Quartile</option><option value="H">High</option>
          </select>
        </label>
      </div>
      <div className="space-y-3">
        <div className="flex min-h-64 items-center justify-center border border-[var(--line-soft)] bg-white p-4">
          {png ? <img src={png} alt="QR code containing the contact card" width={300} height={300} /> : <span className="text-sm text-[var(--ink-3)]">The card is too long for a QR code. Remove some fields.</span>}
        </div>
        <div className="flex flex-wrap gap-2">
          <a className={`jk-btn jk-btn-primary ${png ? '' : 'pointer-events-none opacity-50'}`} href={png} download="contact-qr.png">Download PNG</a>
          <button type="button" className="jk-btn" disabled={!svg} onClick={() => downloadText(svg, 'contact-qr.svg', 'image/svg+xml')}>Download SVG</button>
          <button type="button" className="jk-btn" onClick={() => downloadText(vcard, `${(f.first + '-' + f.last).replace(/\W+/g, '-')}.vcf`, 'text/vcard')}>Download .vcf</button>
          <CopyButton text={vcard} label="Copy vCard text" />
        </div>
        <textarea readOnly rows={8} value={vcard} className="jk-textarea font-mono text-xs" aria-label="vCard text" />
      </div>
    </div>
  );
}
