import { useLayoutEffect, useRef, useState } from 'react';
import { CopyButton } from '../../components/CopyButton';
import { printHtml } from '../../lib/print';

const CSS = `
.cl{font-family:Georgia,'Times New Roman',serif;color:#111;background:#fff;box-sizing:border-box;line-height:1.5}
.cl.sans{font-family:Arial,Helvetica,sans-serif}
.cl *{box-sizing:border-box}
.cl .me{white-space:pre-wrap}
.cl .me b{font-size:1.5em;display:block;margin-bottom:2px}
.cl p{margin:0 0 .9em;white-space:pre-wrap}
.cl .gap{height:1.1em}
`;

const today = () => new Date().toLocaleDateString('en-CA', { year: 'numeric', month: 'long', day: 'numeric' });

export default function CoverLetterTool() {
  const [me, setMe] = useState('Alex Morgan\nalex@example.com | (250) 555-0100\nVictoria, BC');
  const [date, setDate] = useState(today());
  const [to, setTo] = useState('Priya Shah\nHiring Manager, Finance\nNorthwind Capital\n100 Bay Street, Toronto, ON');
  const [subject, setSubject] = useState('Application: Financial Analyst Co-op');
  const [greet, setGreet] = useState('Dear Ms. Shah,');
  const [body, setBody] = useState(
    'I am a third-year commerce student at the University of Victoria, and I am applying for the Financial Analyst Co-op at Northwind Capital. Your team’s work on mid-market valuation is the kind of work I want to learn from.\n\nAs treasurer of the Commerce Students Society, I manage a $12,000 budget and report to the executive each month. I cut event spending by 14% by renegotiating three supplier contracts. In a regional case competition I built a three-statement model in Excel and presented the valuation to the judges, and our team reached the final.\n\nI would bring careful spreadsheet work, clear writing and a habit of checking my numbers twice. I would welcome the chance to talk about how I can help your team this summer.',
  );
  const [close, setClose] = useState('Sincerely,');
  const [sign, setSign] = useState('Alex Morgan');
  const [font, setFont] = useState<'serif' | 'sans'>('serif');
  const [size, setSize] = useState(12);
  const [paper, setPaper] = useState<'letter' | 'a4'>('letter');
  const [fit, setFit] = useState('');
  const sheet = useRef<HTMLDivElement>(null);
  const W = paper === 'letter' ? 816 : 794;
  const H = paper === 'letter' ? 1056 : 1123;

  const words = body.trim() ? body.trim().split(/\s+/).length : 0;

  useLayoutEffect(() => {
    const used = (sheet.current?.scrollHeight ?? 0) / H;
    setFit(used <= 1 ? `Fits on one page (${Math.round(used * 100)}% full)` : `Runs onto a second page by ${Math.round((used - 1) * 100)}%. Shorten the letter or lower the font size.`);
  }, [me, to, body, subject, greet, close, sign, size, font, paper, H, date]);

  const plain = [me, '', date, '', to, '', subject && `Re: ${subject}`, '', greet, '', body, '', close, sign].join('\n');

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <div className="space-y-3">
        <label className="block"><span className="jk-label mb-1.5 block">Your details</span><textarea rows={3} className="jk-textarea text-sm" value={me} onChange={(e) => setMe(e.target.value)} /></label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block"><span className="jk-label mb-1.5 block">Date</span><input className="jk-input" value={date} onChange={(e) => setDate(e.target.value)} /></label>
          <label className="block"><span className="jk-label mb-1.5 block">Subject line</span><input className="jk-input" value={subject} onChange={(e) => setSubject(e.target.value)} /></label>
        </div>
        <label className="block"><span className="jk-label mb-1.5 block">Recipient</span><textarea rows={4} className="jk-textarea text-sm" value={to} onChange={(e) => setTo(e.target.value)} /></label>
        <label className="block"><span className="jk-label mb-1.5 block">Greeting</span><input className="jk-input" value={greet} onChange={(e) => setGreet(e.target.value)} /></label>
        <label className="block"><span className="jk-label mb-1.5 block">Letter ({words} words; 250 to 400 is a good range)</span><textarea rows={14} className="jk-textarea text-sm" value={body} onChange={(e) => setBody(e.target.value)} /></label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block"><span className="jk-label mb-1.5 block">Closing</span><input className="jk-input" value={close} onChange={(e) => setClose(e.target.value)} /></label>
          <label className="block"><span className="jk-label mb-1.5 block">Name under the closing</span><input className="jk-input" value={sign} onChange={(e) => setSign(e.target.value)} /></label>
        </div>
      </div>
      <div className="space-y-3">
        <div className="flex flex-wrap items-end gap-3">
          <label className="block"><span className="jk-label mb-1.5 block">Font</span><select className="jk-select w-32" value={font} onChange={(e) => setFont(e.target.value as 'serif' | 'sans')}><option value="serif">Serif</option><option value="sans">Sans</option></select></label>
          <label className="block"><span className="jk-label mb-1.5 block">Paper</span><select className="jk-select w-32" value={paper} onChange={(e) => setPaper(e.target.value as 'letter' | 'a4')}><option value="letter">US Letter</option><option value="a4">A4</option></select></label>
          <label className="block"><span className="jk-label mb-1.5 block">Size: {size}px</span><input type="range" min={10} max={14} step={0.5} value={size} onChange={(e) => setSize(Number(e.target.value))} className="accent-[var(--papaya)]" /></label>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="jk-btn jk-btn-primary" onClick={() => sheet.current && printHtml(sheet.current.outerHTML, `${CSS}.cl{width:100%!important;min-height:0!important}`, `Cover letter ${sign}`)}>Print or save as PDF</button>
          <CopyButton text={plain} label="Copy as plain text" />
        </div>
        <div className="text-xs font-bold" style={{ color: fit.startsWith('Fits') ? 'var(--success)' : 'var(--danger)' }}>{fit}</div>
        <div className="overflow-auto border border-[var(--line-soft)] bg-neutral-300 p-3">
          <style>{CSS}</style>
          <div style={{ width: W, minHeight: H, margin: '0 auto', background: '#fff' }}><div ref={sheet} className={`cl ${font === 'sans' ? 'sans' : ''}`} style={{ width: W, padding: 72, fontSize: size }}>
            <div className="me"><b>{me.split('\n')[0]}</b>{me.split('\n').slice(1).join('\n')}</div>
            <div className="gap" /><p>{date}</p>
            <p>{to}</p>
            {subject.trim() && <p><b>Re: {subject}</b></p>}
            <p>{greet}</p>
            {body.split(/\n{2,}/).map((para, i) => <p key={i}>{para}</p>)}
            <p>{close}</p>
            <p style={{ marginTop: '2.2em' }}>{sign}</p>
          </div></div>
        </div>
      </div>
    </div>
  );
}
