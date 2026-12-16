import { useMemo, useRef, useState } from 'react';
import { CopyButton } from '../../components/CopyButton';
import { computeTotals, formatMoney, type Line } from '../../lib/money';
import { printHtml } from '../../lib/print';
import { downloadText } from '../../lib/format';

export type DocKind = 'invoice' | 'quote' | 'receipt' | 'bill' | 'expense' | 'packing' | 'po' | 'proforma' | 'credit' | 'timesheet';

interface Cfg {
  title: string;
  prefix: string;
  from: string;
  to: string;
  toDefault?: string;
  dateLabel: string;
  dueLabel?: string;
  dueDays?: number;
  refLabel?: string;
  desc: string;
  qty?: string;
  price?: string;
  prices: boolean;
  rowDate?: boolean;
  rowCat?: boolean;
  shipTo?: boolean;
  tax?: boolean;
  paid?: string;
  payMethod?: boolean;
  banner?: string;
  sign?: boolean;
  negative?: boolean;
  notes: string;
  terms: string;
  fileName: string;
}

const CFG: Record<DocKind, Cfg> = {
  invoice: { title: 'Invoice', prefix: 'INV-', from: 'From', to: 'Bill to', dateLabel: 'Invoice date', dueLabel: 'Due date', dueDays: 30, desc: 'Description', qty: 'Qty', price: 'Unit price', prices: true, tax: true, paid: 'Deposit or amount paid', notes: 'Thank you for your business.', terms: 'Payment is due within 30 days. Late balances may be charged interest.', fileName: 'invoice' },
  quote: { title: 'Quote', prefix: 'Q-', from: 'From', to: 'Prepared for', dateLabel: 'Quote date', dueLabel: 'Valid until', dueDays: 30, desc: 'Item or service', qty: 'Qty', price: 'Unit price', prices: true, tax: true, sign: true, notes: 'This quote is an estimate based on the scope described above.', terms: 'Prices are valid until the date shown. A deposit may be required to start work.', fileName: 'quote' },
  receipt: { title: 'Receipt', prefix: 'R-', from: 'Received by', to: 'Received from', dateLabel: 'Date paid', desc: 'Description', qty: 'Qty', price: 'Unit price', prices: true, tax: true, payMethod: true, banner: 'PAID', notes: 'Thank you for your payment.', terms: '', fileName: 'receipt' },
  bill: { title: 'Bill', prefix: 'B-', from: 'From', to: 'To', dateLabel: 'Bill date', dueLabel: 'Pay by', dueDays: 14, desc: 'Item', qty: 'Qty', price: 'Rate', prices: true, tax: true, paid: 'Amount already paid', notes: '', terms: '', fileName: 'bill' },
  expense: { title: 'Expense report', prefix: 'EXP-', from: 'Employee', to: 'Submitted to', dateLabel: 'Report date', dueLabel: 'Period ends', dueDays: 0, desc: 'Description', price: 'Amount', prices: true, rowDate: true, rowCat: true, sign: true, notes: 'Receipts are attached or kept on file.', terms: '', fileName: 'expense-report' },
  packing: { title: 'Packing slip', prefix: 'PS-', from: 'Ship from', to: 'Ship to', dateLabel: 'Ship date', refLabel: 'Order number', desc: 'Item', qty: 'Qty shipped', prices: false, notes: 'Please check the contents on arrival and report any damage within 5 days.', terms: '', fileName: 'packing-slip' },
  po: { title: 'Purchase order', prefix: 'PO-', from: 'Buyer', to: 'Vendor', dateLabel: 'Order date', dueLabel: 'Delivery by', dueDays: 14, shipTo: true, desc: 'Item', qty: 'Qty', price: 'Unit price', prices: true, tax: true, sign: true, notes: 'Please confirm receipt of this order and the delivery date.', terms: 'Payment terms: net 30 days from receipt of a correct invoice. Quote the PO number on every invoice.', fileName: 'purchase-order' },
  proforma: { title: 'Proforma invoice', prefix: 'PF-', from: 'From', to: 'Bill to', dateLabel: 'Issue date', dueLabel: 'Valid until', dueDays: 30, desc: 'Description', qty: 'Qty', price: 'Unit price', prices: true, tax: true, banner: 'PROFORMA', notes: 'This is a proforma invoice. It is an estimate of charges and is not a request for payment or a tax invoice.', terms: 'A final invoice will be issued when the goods or services are delivered.', fileName: 'proforma-invoice' },
  credit: { title: 'Credit note', prefix: 'CN-', from: 'From', to: 'Credit to', dateLabel: 'Credit date', refLabel: 'Original invoice', desc: 'Description', qty: 'Qty', price: 'Unit price', prices: true, tax: true, negative: true, banner: 'CREDIT', notes: 'This credit reduces the balance owed on the invoice named above.', terms: '', fileName: 'credit-note' },
  timesheet: { title: 'Invoice', prefix: 'INV-', from: 'From', to: 'Bill to', dateLabel: 'Invoice date', dueLabel: 'Due date', dueDays: 30, desc: 'Work done', qty: 'Hours', price: 'Hourly rate', prices: true, rowDate: true, tax: true, notes: 'Hours are billed as logged below.', terms: 'Payment is due within 30 days.', fileName: 'timesheet-invoice' },
};

const SAMPLE_ITEMS: Record<DocKind, Line[]> = {
  invoice: [{ desc: 'Website design', qty: 1, price: 1800 }, { desc: 'Logo refresh', qty: 1, price: 450 }, { desc: 'Hosting setup (hours)', qty: 3, price: 85 }],
  quote: [{ desc: 'Kitchen cabinet repaint', qty: 1, price: 2400 }, { desc: 'New hardware', qty: 18, price: 6.5 }],
  receipt: [{ desc: 'Consulting session', qty: 2, price: 120 }],
  bill: [{ desc: 'Monthly service', qty: 1, price: 250 }],
  expense: [{ desc: 'Return flight to Toronto', qty: 1, price: 612.4, date: '2026-12-02', cat: 'Travel' }, { desc: 'Hotel, 2 nights', qty: 1, price: 340, date: '2026-12-03', cat: 'Lodging' }, { desc: 'Client dinner', qty: 1, price: 96.35, date: '2026-12-03', cat: 'Meals' }],
  packing: [{ desc: 'Ceramic mug, white', qty: 24, price: 0 }, { desc: 'Gift box', qty: 24, price: 0 }],
  po: [{ desc: 'Printer paper, case of 10', qty: 6, price: 54 }, { desc: 'Toner cartridge', qty: 2, price: 129 }],
  proforma: [{ desc: 'Custom software licence', qty: 5, price: 300 }],
  credit: [{ desc: 'Returned item: desk lamp', qty: 1, price: 64 }],
  timesheet: [{ desc: 'Frontend development', qty: 6.5, price: 75, date: '2026-12-07' }, { desc: 'Code review', qty: 2, price: 75, date: '2026-12-08' }, { desc: 'Client meeting', qty: 1.5, price: 75, date: '2026-12-09' }],
};

const CURRENCIES = ['CAD', 'USD', 'EUR', 'GBP', 'AUD', 'INR', 'JPY', 'CHF', 'MXN', 'NZD', 'SGD', 'AED'];

export const DOC_CSS = `
.ft-doc{font-family:Arial,Helvetica,sans-serif;color:#111;background:#fff;padding:36px 40px;font-size:13px;line-height:1.45;position:relative;box-sizing:border-box}
.ft-doc *{box-sizing:border-box}
.ft-doc h1{margin:0;font-size:30px;letter-spacing:.5px;text-transform:uppercase}
.ft-doc .top{display:flex;justify-content:space-between;gap:24px;align-items:flex-start;margin-bottom:28px}
.ft-doc .logo{max-height:64px;max-width:200px;margin-bottom:10px;display:block}
.ft-doc .meta{text-align:right;font-size:12.5px}
.ft-doc .meta div{margin-bottom:3px}
.ft-doc .meta b{display:inline-block;min-width:86px;color:#555;font-weight:600}
.ft-doc .parties{display:flex;gap:32px;margin-bottom:26px}
.ft-doc .parties>div{flex:1;white-space:pre-wrap}
.ft-doc .label{font-size:10.5px;letter-spacing:1px;text-transform:uppercase;color:#666;margin-bottom:4px;font-weight:700}
.ft-doc table{width:100%;border-collapse:collapse;margin-bottom:18px}
.ft-doc th{text-align:left;font-size:10.5px;letter-spacing:.8px;text-transform:uppercase;color:#fff;padding:8px 10px}
.ft-doc td{padding:9px 10px;border-bottom:1px solid #e3e3e3;vertical-align:top}
.ft-doc .r{text-align:right;white-space:nowrap}
.ft-doc .totals{margin-left:auto;width:290px}
.ft-doc .totals div{display:flex;justify-content:space-between;padding:4px 0}
.ft-doc .totals .grand{border-top:2px solid #111;margin-top:6px;padding-top:9px;font-size:16px;font-weight:700}
.ft-doc .notes{margin-top:26px;white-space:pre-wrap}
.ft-doc .banner{position:absolute;top:120px;right:56px;font-size:46px;font-weight:800;letter-spacing:4px;border:5px solid;padding:2px 16px;transform:rotate(-12deg);opacity:.18}
.ft-doc .sign{display:flex;gap:40px;margin-top:46px}
.ft-doc .sign div{flex:1;border-top:1px solid #111;padding-top:5px;font-size:11px;color:#555}
.ft-doc .bycat{margin-top:6px;font-size:12px;color:#444}
`;

const today = () => new Date().toISOString().slice(0, 10);
const plusDays = (d: number) => new Date(Date.now() + d * 86400000).toISOString().slice(0, 10);

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

export default function DocumentTool({ kind }: { kind: DocKind }) {
  const cfg = CFG[kind];
  const sheet = useRef<HTMLDivElement>(null);
  const [from, setFrom] = useState('Your Company Ltd\n123 Main Street\nVictoria, BC V8W 1A1\nyou@example.com');
  const [to, setTo] = useState(cfg.toDefault ?? 'Client Name\n456 Client Road\nVancouver, BC V5K 0A1');
  const [shipTo, setShipTo] = useState('Receiving Dock\n789 Warehouse Way\nVictoria, BC V9A 2B2');
  const [number, setNumber] = useState(`${cfg.prefix}${String(new Date().getFullYear())}-001`);
  const [date, setDate] = useState(today());
  const [due, setDue] = useState(cfg.dueDays !== undefined ? plusDays(cfg.dueDays) : '');
  const [ref, setRef] = useState('');
  const [currency, setCurrency] = useState('CAD');
  const [items, setItems] = useState<Line[]>(SAMPLE_ITEMS[kind]);
  const [taxName, setTaxName] = useState('GST');
  const [taxPct, setTaxPct] = useState(cfg.tax ? 5 : 0);
  const [discountPct, setDiscountPct] = useState(0);
  const [shipping, setShipping] = useState(0);
  const [paid, setPaid] = useState(0);
  const [method, setMethod] = useState('Credit card');
  const [notes, setNotes] = useState(cfg.notes);
  const [terms, setTerms] = useState(cfg.terms);
  const [accent, setAccent] = useState('#1f2937');
  const [logo, setLogo] = useState('');

  const sign = cfg.negative ? -1 : 1;
  const totals = useMemo(() => computeTotals(items, { discountPct, taxPct: cfg.tax ? taxPct : 0, shipping: kind === 'packing' || kind === 'expense' ? 0 : shipping, paid: cfg.paid ? paid : 0 }), [items, discountPct, taxPct, shipping, paid, cfg.tax, cfg.paid, kind]);
  const m = (c: number) => formatMoney(c * sign, currency);

  const setItem = (i: number, patch: Partial<Line>) => setItems((a) => a.map((x, k) => (k === i ? { ...x, ...patch } : x)));
  const num = (s: string) => (s.trim() === '' ? 0 : Number(s));

  const byCat = useMemo(() => {
    if (!cfg.rowCat) return [] as [string, number][];
    const mp = new Map<string, number>();
    items.forEach((l, i) => mp.set(l.cat || 'Other', (mp.get(l.cat || 'Other') ?? 0) + totals.lines[i]));
    return Array.from(mp);
  }, [items, totals.lines, cfg.rowCat]);

  const onLogo = (f?: File) => {
    if (!f) return;
    const r = new FileReader();
    r.onload = () => setLogo(String(r.result));
    r.readAsDataURL(f);
  };

  const printIt = () => sheet.current && printHtml(sheet.current.outerHTML, DOC_CSS, `${cfg.title} ${number}`);
  const plain = () => {
    const rows = items.map((l, i) => (cfg.prices ? `${l.desc}\t${l.qty}\t${l.price}\t${(totals.lines[i] / 100).toFixed(2)}` : `${l.desc}\t${l.qty}`));
    return `${cfg.title} ${number}\n${cfg.dateLabel}: ${date}\n\n${rows.join('\n')}${cfg.prices ? `\n\nTotal: ${m(totals.total)}` : ''}`;
  };

  const showQty = cfg.qty !== undefined;
  const dueLabel = cfg.dueLabel;
  const hasBalance = !!cfg.paid && totals.paid > 0;

  const field = (label: string, el: React.ReactNode, cls = '') => (
    <label className={`block ${cls}`}><span className="jk-label mb-1.5 block">{label}</span>{el}</label>
  );

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          {field(cfg.from, <textarea rows={4} className="jk-textarea text-sm" value={from} onChange={(e) => setFrom(e.target.value)} />)}
          {field(cfg.to, <textarea rows={4} className="jk-textarea text-sm" value={to} onChange={(e) => setTo(e.target.value)} />)}
          {cfg.shipTo && field('Ship to', <textarea rows={3} className="jk-textarea text-sm" value={shipTo} onChange={(e) => setShipTo(e.target.value)} />, 'sm:col-span-2')}
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {field(`${cfg.title.split(' ')[0]} number`, <input className="jk-input" value={number} onChange={(e) => setNumber(e.target.value)} />)}
          {field(cfg.dateLabel, <input type="date" className="jk-input" value={date} onChange={(e) => setDate(e.target.value)} />)}
          {dueLabel && field(dueLabel, <input type="date" className="jk-input" value={due} onChange={(e) => setDue(e.target.value)} />)}
          {cfg.refLabel && field(cfg.refLabel, <input className="jk-input" value={ref} onChange={(e) => setRef(e.target.value)} />)}
          {field('Currency', <select className="jk-select" value={currency} onChange={(e) => setCurrency(e.target.value)}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select>)}
          {field('Accent color', <input type="color" value={accent} onChange={(e) => setAccent(e.target.value)} className="h-9 w-full cursor-pointer border border-[var(--line-mid)] bg-[var(--field)] p-0.5" />)}
          {field('Logo (optional)', <input type="file" accept="image/*" className="jk-input text-xs" onChange={(e) => onLogo(e.target.files?.[0])} />)}
        </div>

        <div>
          <div className="jk-label mb-1.5">Lines</div>
          <div className="space-y-2">
            {items.map((l, i) => (
              <div key={i} className="grid grid-cols-12 gap-2">
                {cfg.rowDate && <input type="date" aria-label="Date" className="jk-input col-span-3 text-xs" value={l.date ?? ''} onChange={(e) => setItem(i, { date: e.target.value })} />}
                <input aria-label={cfg.desc} placeholder={cfg.desc} className={`jk-input ${cfg.rowDate ? (cfg.rowCat ? 'col-span-3' : 'col-span-4') : cfg.rowCat ? 'col-span-5' : showQty ? 'col-span-6' : 'col-span-9'}`} value={l.desc} onChange={(e) => setItem(i, { desc: e.target.value })} />
                {cfg.rowCat && <input aria-label="Category" placeholder="Category" className="jk-input col-span-2" value={l.cat ?? ''} onChange={(e) => setItem(i, { cat: e.target.value })} />}
                {showQty && <input aria-label={cfg.qty} type="number" step="any" className={`jk-input font-mono ${cfg.rowDate ? 'col-span-1' : 'col-span-2'}`} value={l.qty} onChange={(e) => setItem(i, { qty: num(e.target.value) })} />}
                {cfg.prices && <input aria-label={cfg.price ?? 'Amount'} type="number" step="any" className={`jk-input font-mono ${cfg.rowDate && !cfg.rowCat ? 'col-span-2' : 'col-span-2'}`} value={l.price} onChange={(e) => setItem(i, { price: num(e.target.value), qty: showQty ? l.qty : 1 })} />}
                <button type="button" aria-label="Remove line" className="jk-btn col-span-1 px-0" onClick={() => setItems((a) => a.filter((_, k) => k !== i))}>×</button>
              </div>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button type="button" className="jk-btn" onClick={() => setItems((a) => [...a, { desc: '', qty: 1, price: 0, date: today(), cat: '' }])}>Add a line</button>
            <span className="text-xs text-[var(--ink-3)]">{showQty ? `${cfg.qty} and ` : ''}{cfg.prices ? (cfg.price ?? 'Amount').toLowerCase() : ''} per line</span>
          </div>
        </div>

        {cfg.prices && (
          <div className="grid gap-3 sm:grid-cols-4">
            {cfg.tax && field('Tax name', <input className="jk-input" value={taxName} onChange={(e) => setTaxName(e.target.value)} />)}
            {cfg.tax && field('Tax rate (%)', <input type="number" step="any" className="jk-input font-mono" value={taxPct} onChange={(e) => setTaxPct(num(e.target.value))} />)}
            {kind !== 'expense' && field('Discount (%)', <input type="number" step="any" className="jk-input font-mono" value={discountPct} onChange={(e) => setDiscountPct(num(e.target.value))} />)}
            {kind !== 'expense' && field('Shipping or fees', <input type="number" step="any" className="jk-input font-mono" value={shipping} onChange={(e) => setShipping(num(e.target.value))} />)}
            {cfg.paid && field(cfg.paid, <input type="number" step="any" className="jk-input font-mono" value={paid} onChange={(e) => setPaid(num(e.target.value))} />)}
            {cfg.payMethod && field('Payment method', <select className="jk-select" value={method} onChange={(e) => setMethod(e.target.value)}>{['Credit card', 'Debit card', 'Cash', 'Cheque', 'E-transfer', 'Bank transfer', 'PayPal'].map((x) => <option key={x}>{x}</option>)}</select>)}
          </div>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          {field('Notes', <textarea rows={3} className="jk-textarea text-sm" value={notes} onChange={(e) => setNotes(e.target.value)} />)}
          {field('Terms', <textarea rows={3} className="jk-textarea text-sm" value={terms} onChange={(e) => setTerms(e.target.value)} />)}
        </div>
        <p className="text-xs text-[var(--ink-3)]">Your details stay in this tab. Nothing is saved or uploaded, so keep a copy of anything you send.</p>
      </div>

      <div className="space-y-3">
        <div className="flex flex-wrap gap-2">
          <button type="button" className="jk-btn jk-btn-primary" onClick={printIt}>Print or save as PDF</button>
          <button type="button" className="jk-btn" onClick={() => sheet.current && downloadText(`<!doctype html><meta charset="utf-8"><title>${esc(cfg.title)} ${esc(number)}</title><style>${DOC_CSS}</style>${sheet.current.outerHTML}`, `${cfg.fileName}-${number}.html`, 'text/html')}>Download HTML</button>
          <CopyButton text={plain()} label="Copy as text" />
        </div>
        <div className="overflow-auto border border-[var(--line-soft)] bg-white">
          <style>{DOC_CSS}</style>
          <div ref={sheet} className="ft-doc">
            {cfg.banner && <div className="banner" style={{ color: accent, borderColor: accent }}>{cfg.banner}</div>}
            <div className="top">
              <div>
                {logo && <img className="logo" src={logo} alt="" />}
                <h1 style={{ color: accent }}>{cfg.title}</h1>
              </div>
              <div className="meta">
                <div><b>{cfg.title.split(' ')[0]} no.</b> {number}</div>
                <div><b>{cfg.dateLabel}</b> {date}</div>
                {dueLabel && due && <div><b>{dueLabel}</b> {due}</div>}
                {cfg.refLabel && ref && <div><b>{cfg.refLabel}</b> {ref}</div>}
                {cfg.payMethod && <div><b>Paid by</b> {method}</div>}
              </div>
            </div>
            <div className="parties">
              <div><div className="label">{cfg.from}</div>{from}</div>
              <div><div className="label">{cfg.to}</div>{to}</div>
              {cfg.shipTo && <div><div className="label">Ship to</div>{shipTo}</div>}
            </div>
            <table>
              <thead>
                <tr style={{ background: accent }}>
                  {cfg.rowDate && <th>Date</th>}
                  <th>{cfg.desc}</th>
                  {cfg.rowCat && <th>Category</th>}
                  {showQty && <th className="r">{cfg.qty}</th>}
                  {cfg.prices && showQty && <th className="r">{cfg.price}</th>}
                  {cfg.prices && <th className="r">{showQty ? 'Amount' : 'Amount'}</th>}
                </tr>
              </thead>
              <tbody>
                {items.map((l, i) => (
                  <tr key={i}>
                    {cfg.rowDate && <td>{l.date}</td>}
                    <td>{l.desc}</td>
                    {cfg.rowCat && <td>{l.cat}</td>}
                    {showQty && <td className="r">{l.qty}</td>}
                    {cfg.prices && showQty && <td className="r">{formatMoney(Math.round(l.price * 100), currency)}</td>}
                    {cfg.prices && <td className="r">{m(totals.lines[i])}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
            {cfg.prices && (
              <div className="totals">
                {(cfg.tax || totals.discount > 0 || totals.shipping > 0) && <div><span>Subtotal</span><span>{m(totals.subtotal)}</span></div>}
                {totals.discount > 0 && <div><span>Discount ({discountPct}%)</span><span>-{m(totals.discount)}</span></div>}
                {cfg.tax && taxPct > 0 && <div><span>{taxName} ({taxPct}%)</span><span>{m(totals.tax)}</span></div>}
                {totals.shipping > 0 && <div><span>Shipping or fees</span><span>{m(totals.shipping)}</span></div>}
                <div className="grand" style={{ borderColor: accent }}><span>{kind === 'receipt' ? 'Total paid' : kind === 'credit' ? 'Credit total' : 'Total'}</span><span>{m(totals.total)}</span></div>
                {hasBalance && <><div><span>Paid</span><span>-{formatMoney(totals.paid, currency)}</span></div><div style={{ fontWeight: 700 }}><span>Balance due</span><span>{formatMoney(totals.due, currency)}</span></div></>}
              </div>
            )}
            {byCat.length > 0 && <div className="bycat"><b>By category:</b> {byCat.map(([c, v]) => `${c} ${formatMoney(v, currency)}`).join('  ·  ')}</div>}
            {notes.trim() && <div className="notes"><div className="label">Notes</div>{notes}</div>}
            {terms.trim() && <div className="notes"><div className="label">Terms</div>{terms}</div>}
            {cfg.sign && <div className="sign"><div>{kind === 'expense' ? 'Employee signature' : kind === 'po' ? 'Authorized by' : 'Accepted by (signature and date)'}</div><div>{kind === 'expense' ? 'Approved by' : 'Date'}</div></div>}
          </div>
        </div>
      </div>
    </div>
  );
}
