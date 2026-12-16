import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { CopyButton } from '../../components/CopyButton';
import { downloadText } from '../../lib/format';
import { printHtml } from '../../lib/print';

interface Job { role: string; org: string; place: string; start: string; end: string; bullets: string }
interface Edu { school: string; degree: string; dates: string; details: string }
interface Data {
  name: string; headline: string; email: string; phone: string; place: string; links: string; summary: string;
  jobs: Job[]; edu: Edu[]; skills: string; extraTitle: string; extra: string;
}

const SAMPLE: Data = {
  name: 'Alex Morgan', headline: 'Business student seeking a finance co-op', email: 'alex@example.com', phone: '(250) 555-0100', place: 'Victoria, BC', links: 'linkedin.com/in/alexmorgan',
  summary: 'Third-year commerce student with experience in financial modelling and club budgeting. Looking for a four-month finance co-op.',
  jobs: [
    { role: 'Treasurer', org: 'Commerce Students Society', place: 'Victoria, BC', start: 'Sep 2025', end: 'Present', bullets: 'Manage a $12,000 annual budget across 8 committees and report monthly to the executive\nCut event spending by 14% by renegotiating three supplier contracts' },
    { role: 'Sales associate', org: 'Harbour Books', place: 'Victoria, BC', start: 'May 2024', end: 'Aug 2024', bullets: 'Served about 80 customers a day and balanced the till to the cent on every close\nBuilt a spreadsheet that tracked best sellers and guided reorders' },
  ],
  edu: [{ school: 'University of Victoria', degree: 'Bachelor of Commerce', dates: 'Expected 2028', details: 'GPA 7.8 / 9. Dean’s list 2025. Courses: Financial Accounting, Statistics, Microeconomics' }],
  skills: 'Excel (pivot tables, financial models), SQL, Bloomberg, PowerPoint, French (intermediate)',
  extraTitle: 'Activities', extra: 'Finalist, regional case competition, 2025\nVolunteer tutor, first-year accounting',
};

const TEMPLATES = ['classic', 'modern', 'compact'] as const;
type Tpl = (typeof TEMPLATES)[number];

export const RESUME_CSS = `
.rs{font-family:Georgia,'Times New Roman',serif;color:#111;background:#fff;box-sizing:border-box;line-height:1.35}
.rs *{box-sizing:border-box}
.rs h1{margin:0;font-weight:700;letter-spacing:.3px}
.rs .contact{color:#333}
.rs h2{margin:0 0 4px;text-transform:uppercase;letter-spacing:1.2px;font-size:.82em;border-bottom:1px solid currentColor;padding-bottom:2px}
.rs section{margin-top:12px}
.rs .row{display:flex;justify-content:space-between;gap:12px;align-items:baseline}
.rs .row b{font-weight:700}
.rs .dim{color:#444;font-style:italic}
.rs ul{margin:3px 0 6px 18px;padding:0}
.rs li{margin:1px 0}
.rs.modern{font-family:Arial,Helvetica,sans-serif}
.rs.modern .head{color:#fff;padding:18px 28px;margin:-0px}
.rs.modern .head .contact{color:#eee}
.rs.compact{font-family:Arial,Helvetica,sans-serif}
.rs.compact ul{margin:2px 0 4px 16px}
.rs.compact section{margin-top:8px}
`;

export default function ResumeTool() {
  const [d, setD] = useState<Data>(SAMPLE);
  const [tpl, setTpl] = useState<Tpl>('classic');
  const [accent, setAccent] = useState('#1f3a5f');
  const [size, setSize] = useState(11);
  const [paper, setPaper] = useState<'letter' | 'a4'>('letter');
  const [fit, setFit] = useState('');
  const sheet = useRef<HTMLDivElement>(null);
  const file = useRef<HTMLInputElement>(null);

  const W = paper === 'letter' ? 816 : 794;
  const H = paper === 'letter' ? 1056 : 1123;
  const set = <K extends keyof Data>(k: K, v: Data[K]) => setD((o) => ({ ...o, [k]: v }));
  const lines = (s: string) => s.split('\n').map((l) => l.trim()).filter(Boolean);

  useLayoutEffect(() => {
    const h = sheet.current?.scrollHeight ?? 0;
    const used = h / H;
    setFit(used <= 1 ? `Fits on one page (${Math.round(used * 100)}% full)` : `Runs onto a second page by ${Math.round((used - 1) * 100)}%. Trim a bullet or lower the font size.`);
  }, [d, tpl, size, paper, H]);

  const contact = [d.email, d.phone, d.place, ...lines(d.links)].filter(Boolean);
  const pad = tpl === 'compact' ? 36 : 54;

  const plain = useMemo(() => {
    const out = [d.name, d.headline, contact.join(' | '), '', d.summary && `SUMMARY\n${d.summary}`, ''];
    out.push('EXPERIENCE');
    d.jobs.forEach((j) => out.push(`${j.role}, ${j.org} (${j.start} - ${j.end})`, ...lines(j.bullets).map((b) => `- ${b}`), ''));
    out.push('EDUCATION', ...d.edu.map((e) => `${e.degree}, ${e.school} (${e.dates})${e.details ? `\n${e.details}` : ''}`), '', 'SKILLS', d.skills);
    if (d.extra.trim()) out.push('', d.extraTitle.toUpperCase(), ...lines(d.extra).map((b) => `- ${b}`));
    return out.join('\n');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d]);

  const load = async (f?: File) => {
    if (!f) return;
    try {
      const j = JSON.parse(await f.text());
      if (j && typeof j.name === 'string' && Array.isArray(j.jobs)) setD({ ...SAMPLE, ...j });
    } catch {
      /* not a résumé file */
    }
  };

  const inp = (label: string, k: keyof Data, cls = '') => (
    <label className={`block ${cls}`}><span className="jk-label mb-1.5 block">{label}</span><input className="jk-input" value={d[k] as string} onChange={(e) => set(k, e.target.value as never)} /></label>
  );

  const secHead = (t: string) => <h2 style={{ color: tpl === 'modern' ? accent : '#111', fontSize: `${size * 0.82}px` }}>{t}</h2>;

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">{inp('Full name', 'name')}{inp('Headline', 'headline')}{inp('Email', 'email')}{inp('Phone', 'phone')}{inp('Location', 'place')}
          <label className="block"><span className="jk-label mb-1.5 block">Links (one per line)</span><textarea rows={2} className="jk-textarea text-sm" value={d.links} onChange={(e) => set('links', e.target.value)} /></label></div>
        <label className="block"><span className="jk-label mb-1.5 block">Summary (optional)</span><textarea rows={3} className="jk-textarea text-sm" value={d.summary} onChange={(e) => set('summary', e.target.value)} /></label>

        <div className="space-y-3">
          <div className="jk-label">Experience</div>
          {d.jobs.map((j, i) => (
            <div key={i} className="jk-card-flat space-y-2 p-3">
              <div className="grid grid-cols-2 gap-2">
                {(['role', 'org', 'place', 'start', 'end'] as const).map((k) => <input key={k} aria-label={k} placeholder={{ role: 'Role', org: 'Organization', place: 'Place', start: 'Start', end: 'End' }[k]} className="jk-input text-sm" value={j[k]} onChange={(e) => set('jobs', d.jobs.map((x, n) => (n === i ? { ...x, [k]: e.target.value } : x)))} />)}
                <button type="button" className="jk-btn" onClick={() => set('jobs', d.jobs.filter((_, n) => n !== i))}>Remove</button>
              </div>
              <textarea rows={3} aria-label="Bullets" placeholder="One bullet per line. Start with a verb and add a number." className="jk-textarea text-sm" value={j.bullets} onChange={(e) => set('jobs', d.jobs.map((x, n) => (n === i ? { ...x, bullets: e.target.value } : x)))} />
            </div>
          ))}
          <button type="button" className="jk-btn" onClick={() => set('jobs', [...d.jobs, { role: '', org: '', place: '', start: '', end: '', bullets: '' }])}>Add experience</button>
        </div>

        <div className="space-y-3">
          <div className="jk-label">Education</div>
          {d.edu.map((e, i) => (
            <div key={i} className="jk-card-flat space-y-2 p-3">
              <div className="grid grid-cols-2 gap-2">
                {(['school', 'degree', 'dates'] as const).map((k) => <input key={k} aria-label={k} placeholder={{ school: 'School', degree: 'Degree', dates: 'Dates' }[k]} className="jk-input text-sm" value={e[k]} onChange={(ev) => set('edu', d.edu.map((x, n) => (n === i ? { ...x, [k]: ev.target.value } : x)))} />)}
                <button type="button" className="jk-btn" onClick={() => set('edu', d.edu.filter((_, n) => n !== i))}>Remove</button>
              </div>
              <input aria-label="Details" placeholder="GPA, honours, relevant courses" className="jk-input text-sm" value={e.details} onChange={(ev) => set('edu', d.edu.map((x, n) => (n === i ? { ...x, details: ev.target.value } : x)))} />
            </div>
          ))}
          <button type="button" className="jk-btn" onClick={() => set('edu', [...d.edu, { school: '', degree: '', dates: '', details: '' }])}>Add education</button>
        </div>

        <label className="block"><span className="jk-label mb-1.5 block">Skills (comma separated)</span><textarea rows={2} className="jk-textarea text-sm" value={d.skills} onChange={(e) => set('skills', e.target.value)} /></label>
        <div className="grid gap-3 sm:grid-cols-2">
          {inp('Extra section title', 'extraTitle')}
          <label className="block"><span className="jk-label mb-1.5 block">Extra section (one line each)</span><textarea rows={3} className="jk-textarea text-sm" value={d.extra} onChange={(e) => set('extra', e.target.value)} /></label>
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex flex-wrap items-end gap-3">
          <label className="block"><span className="jk-label mb-1.5 block">Layout</span><select className="jk-select w-32" value={tpl} onChange={(e) => setTpl(e.target.value as Tpl)}>{TEMPLATES.map((t) => <option key={t} value={t}>{t[0].toUpperCase() + t.slice(1)}</option>)}</select></label>
          <label className="block"><span className="jk-label mb-1.5 block">Paper</span><select className="jk-select w-32" value={paper} onChange={(e) => setPaper(e.target.value as 'letter' | 'a4')}><option value="letter">US Letter</option><option value="a4">A4</option></select></label>
          <label className="block"><span className="jk-label mb-1.5 block">Font size: {size}px</span><input type="range" min={9} max={13} step={0.5} value={size} onChange={(e) => setSize(Number(e.target.value))} className="accent-[var(--papaya)]" /></label>
          <label className="block"><span className="jk-label mb-1.5 block">Accent</span><input type="color" value={accent} onChange={(e) => setAccent(e.target.value)} className="h-9 w-14 cursor-pointer border border-[var(--line-mid)] bg-[var(--field)] p-0.5" /></label>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="jk-btn jk-btn-primary" onClick={() => sheet.current && printHtml(sheet.current.outerHTML, `${RESUME_CSS}.rs{width:100%!important;min-height:0!important}`, `${d.name} resume`)}>Print or save as PDF</button>
          <button type="button" className="jk-btn" onClick={() => downloadText(JSON.stringify(d, null, 2), 'resume-data.json', 'application/json')}>Save my data</button>
          <button type="button" className="jk-btn" onClick={() => file.current?.click()}>Load saved data</button>
          <input ref={file} type="file" accept="application/json,.json" className="hidden" onChange={(e) => load(e.target.files?.[0])} />
          <CopyButton text={plain} label="Copy as plain text" />
        </div>
        <div className="text-xs font-bold" style={{ color: fit.startsWith('Fits') ? 'var(--success)' : 'var(--danger)' }}>{fit}</div>
        <div className="overflow-auto border border-[var(--line-soft)] bg-neutral-300 p-3">
          <style>{RESUME_CSS}</style>
          <div style={{ width: W, minHeight: H, margin: '0 auto', background: '#fff' }}><div ref={sheet} className={`rs ${tpl}`} style={{ width: W, fontSize: size, padding: tpl === 'modern' ? `0 ${pad}px ${pad}px` : pad }}>
            {tpl === 'modern' ? (
              <div className="head" style={{ background: accent, margin: `0 -${pad}px 6px`, padding: `22px ${pad}px` }}>
                <h1 style={{ fontSize: size * 2.3 }}>{d.name}</h1>
                {d.headline && <div style={{ fontSize: size * 1.1 }}>{d.headline}</div>}
                <div className="contact" style={{ marginTop: 4 }}>{contact.join('  |  ')}</div>
              </div>
            ) : (
              <div style={{ textAlign: tpl === 'classic' ? 'center' : 'left', borderBottom: tpl === 'compact' ? `2px solid ${accent}` : undefined, paddingBottom: tpl === 'compact' ? 6 : 0 }}>
                <h1 style={{ fontSize: size * (tpl === 'compact' ? 2 : 2.2), color: tpl === 'compact' ? accent : '#111' }}>{d.name}</h1>
                {d.headline && <div style={{ fontSize: size * 1.05 }}>{d.headline}</div>}
                <div className="contact">{contact.join('  |  ')}</div>
              </div>
            )}
            {d.summary.trim() && <section>{secHead('Summary')}<div>{d.summary}</div></section>}
            {d.jobs.length > 0 && <section>{secHead('Experience')}{d.jobs.map((j, i) => (
              <div key={i} style={{ marginBottom: 6 }}>
                <div className="row"><span><b>{j.role}</b>{j.org && `, ${j.org}`}</span><span>{[j.start, j.end].filter(Boolean).join(' – ')}</span></div>
                {j.place && <div className="dim">{j.place}</div>}
                <ul>{lines(j.bullets).map((b, n) => <li key={n}>{b}</li>)}</ul>
              </div>))}</section>}
            {d.edu.length > 0 && <section>{secHead('Education')}{d.edu.map((e, i) => (
              <div key={i} style={{ marginBottom: 4 }}>
                <div className="row"><span><b>{e.degree}</b>{e.school && `, ${e.school}`}</span><span>{e.dates}</span></div>
                {e.details && <div>{e.details}</div>}
              </div>))}</section>}
            {d.skills.trim() && <section>{secHead('Skills')}<div>{d.skills}</div></section>}
            {d.extra.trim() && <section>{secHead(d.extraTitle || 'More')}<ul>{lines(d.extra).map((b, n) => <li key={n}>{b}</li>)}</ul></section>}
          </div></div>
        </div>
        <p className="text-xs text-[var(--ink-3)]">The sample is made up. Plain layouts like these read well in applicant tracking systems. Your data stays in this tab, so use Save my data to keep it.</p>
      </div>
    </div>
  );
}
