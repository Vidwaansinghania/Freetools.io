import { describe, expect, it } from 'vitest';
import { CALCS, TRANSFORMS } from '../specs';
import { tieredCommission } from '../specs/business';
import { matchKeywords } from '../specs/career';
import { computeTotals, formatMoney, toCents } from '../money';
import { DEFAULT_RULES, countDifferences, decryptBytes, encryptBytes, firstDifference, renameAll, renameOne, sha256Hex, splitName } from '../filetools';

const run = (id: string, v: Record<string, string | number | boolean>) => CALCS[id].run(v as never) as Promise<{ rows?: { label: string; value: string }[]; error?: string }>;

describe('money in cents', () => {
  it('rounds the way a ledger does', () => {
    expect(toCents(1.005)).toBe(101);
    expect(toCents(19.99 * 3)).toBe(5997);
    expect(toCents(-2.5)).toBe(-250);
    expect(formatMoney(123456, 'CAD')).toBe('CA$1,234.56');
    expect(formatMoney(123456, 'USD')).toBe('$1,234.56');
    expect(formatMoney(1500, 'JPY')).toMatch(/15/);
  });
  it('totals an invoice with discount, tax, shipping and a deposit', () => {
    const t = computeTotals([{ desc: 'a', qty: 3, price: 19.99 }, { desc: 'b', qty: 1.5, price: 80 }], { discountPct: 10, taxPct: 5, shipping: 12.5, paid: 50 });
    expect(t.lines).toEqual([5997, 12000]);
    expect(t.subtotal).toBe(17997);
    expect(t.discount).toBe(1800); // 10% of 179.97 = 17.997 -> 18.00
    expect(t.taxable).toBe(16197);
    expect(t.tax).toBe(810); // 5% of 161.97 = 8.0985 -> 8.10
    expect(t.total).toBe(16197 + 810 + 1250);
    expect(t.due).toBe(t.total - 5000);
  });
  it('never lets a discount exceed the subtotal', () => {
    expect(computeTotals([{ desc: 'a', qty: 1, price: 10 }], { discountPct: 0, discountFlat: 50, taxPct: 0, shipping: 0, paid: 0 }).total).toBe(0);
  });
});

describe('business calculators', () => {
  it('pays commission by tier', () => {
    const t = tieredCommission(42000, '0-10000: 4\n10000-30000: 6\n30000+: 9');
    expect(t.total).toBeCloseTo(400 + 1200 + 1080, 6);
    expect(tieredCommission(5000, '0-10000: 4').total).toBe(200);
    expect(() => tieredCommission(1, 'nonsense')).toThrow(/Cannot read the tier/);
  });
  it('separates margin from markup', async () => {
    const r = await run('margin-calculator', { mode: 'margin', cost: 60, price: 100, m: 0 });
    expect(r.rows![0].value).toBe('40%');
    expect(r.rows!.find((x) => x.label === 'Markup on cost')!.value).toBe('66.67%');
    const p = await run('margin-calculator', { mode: 'price', cost: 60, price: 0, m: 40 });
    expect(p.rows!.find((x) => x.label === 'Selling price')!.value).toBe('100.00');
    expect((await run('margin-calculator', { mode: 'price', cost: 60, price: 0, m: 100 })).error).toBeTruthy();
  });
  it('finds break-even', async () => {
    const r = await run('break-even', { fixed: 12000, price: 40, var: 22, target: 6000 });
    expect(r.rows![0].value).toBe('667'); // 12000 / 18 = 666.67 -> 667
    expect(r.rows!.find((x) => x.label.startsWith('Units for'))!.value).toBe('1,000');
    expect((await run('break-even', { fixed: 1, price: 5, var: 5, target: 0 })).error).toMatch(/higher than the variable cost/);
  });
  it('computes ad metrics', async () => {
    expect((await run('roas-calculator', { rev: 18000, spend: 4500, margin: 40 })).rows![0].value).toBe('4x');
    expect((await run('roas-calculator', { rev: 18000, spend: 4500, margin: 40 })).rows!.find((x) => x.label.startsWith('Break-even'))!.value).toBe('2.5x');
    expect((await run('ctr-calculator', { imp: 84000, clicks: 1260 })).rows![0].value).toBe('1.5%');
    expect((await run('cpm-calculator', { mode: 'cpm', cost: 1500, imp: 250000, cpm: 0 })).rows![0].value).toBe('6.00');
    expect((await run('conversion-rate', { visits: 12500, conv: 310, rev: 0, cost: 0 })).rows![0].value).toBe('2.48%');
    expect((await run('discount-calculator', { mode: 'percent', a: 120, b: 90, tax: 0 })).rows![1].value).toContain('25%');
  });
});

describe('file helpers', () => {
  it('renames with the rules in order', () => {
    expect(splitName('a.tar.gz')).toEqual({ stem: 'a.tar', ext: '.gz' });
    expect(splitName('.env')).toEqual({ stem: '.env', ext: '' });
    expect(renameOne('IMG_0042.JPG', { ...DEFAULT_RULES, find: 'IMG_', replace: 'holiday-', casing: 'lower', number: true, start: 7, pad: 3 }, 2)).toBe('holiday-0042_009.JPG');
    expect(renameOne('My Report (final).docx', { ...DEFAULT_RULES, casing: 'kebab', clean: true }, 0)).toBe('my-report-final.docx');
    expect(renameOne('a.txt', { ...DEFAULT_RULES, newExt: 'md', prefix: 'x-' }, 0)).toBe('x-a.md');
    expect(renameOne('a$b.txt', { ...DEFAULT_RULES, find: '$', replace: '$&$&', regex: false }, 0)).toBe('a$&$&b.txt');
    expect(renameOne('file.txt', { ...DEFAULT_RULES, find: '(\\w+)', replace: '[$1]', regex: true }, 0)).toBe('[file].txt');
  });
  it('flags name clashes', () => {
    const r = renameAll(['a.txt', 'b.txt'], { ...DEFAULT_RULES, find: '[ab]', regex: true, replace: 'x' });
    expect(r.every((x) => x.clash)).toBe(true);
    expect(renameAll(['a.txt', 'b.txt'], { ...DEFAULT_RULES, number: true }).some((x) => x.clash)).toBe(false);
  });
  it('compares bytes', async () => {
    const a = new Uint8Array([1, 2, 3, 4]);
    expect(firstDifference(a, new Uint8Array([1, 2, 9, 4]))).toBe(2);
    expect(firstDifference(a, a)).toBe(-1);
    expect(firstDifference(a, new Uint8Array([1, 2]))).toBe(2);
    expect(countDifferences(a, new Uint8Array([1, 9, 3, 7, 8]))).toBe(3);
    expect(await sha256Hex(new TextEncoder().encode('abc').buffer as ArrayBuffer)).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });
  it('encrypts and decrypts, and rejects the wrong password or tampering', async () => {
    const data = new Uint8Array(70000);
    for (let o = 0; o < data.length; o += 60000) crypto.getRandomValues(data.subarray(o, Math.min(data.length, o + 60000)));
    const blob = await encryptBytes(data, 'correct horse battery');
    expect(blob.length).toBe(data.length + 5 + 16 + 12 + 16);
    expect(Array.from(await decryptBytes(blob, 'correct horse battery'))).toEqual(Array.from(data));
    await expect(decryptBytes(blob, 'wrong')).rejects.toThrow(/Wrong password/);
    const bad = blob.slice();
    bad[bad.length - 1] ^= 1;
    await expect(decryptBytes(bad, 'correct horse battery')).rejects.toThrow(/Wrong password/);
    await expect(decryptBytes(new Uint8Array(100), 'x')).rejects.toThrow(/not a file made by/);
    expect(Array.from(blob.slice(0, 4))).toEqual([0x46, 0x54, 0x49, 0x4f]);
    // two encryptions of the same data differ (random salt and IV)
    expect(Array.from(await encryptBytes(data.slice(0, 10), 'p'))).not.toEqual(Array.from(await encryptBytes(data.slice(0, 10), 'p')));
  }, 30000);
});

describe('job keyword matcher', () => {
  const job = 'We need strong Excel skills and SQL. You will build financial models, run DCF valuation, and present to stakeholders. Excel modelling is essential. Experience with Bloomberg is an asset.';
  it('weights skills and compares with the résumé', () => {
    const list = matchKeywords(job, 'Built a financial model in Excel and presented valuation work.');
    const by = Object.fromEntries(list.map((k) => [k.term, k]));
    expect(by['excel'].inJob).toBeGreaterThanOrEqual(2);
    expect(by['excel'].inResume).toBe(1);
    expect(by['sql'].inResume).toBe(0);
    expect(by['bloomberg'].inResume).toBe(0);
    expect(list.some((k) => ['the', 'will', 'with', 'and'].includes(k.term))).toBe(false);
    expect(matchKeywords('Support variance analysis each month. Variance analysis matters.', '').map((k) => k.term)).toContain('variance analysis');
    expect(list[0].weight).toBeGreaterThanOrEqual(list[list.length - 1].weight);
  });
  it('runs as a tool and reports missing terms', async () => {
    const r = await TRANSFORMS['job-keywords'].run(job, { resume: 'I know Excel.', limit: 20 } as never);
    const res = typeof r === 'string' ? { text: r } : r;
    expect(res.table![0]).toEqual(['Keyword', 'In the posting', 'In your résumé', 'Status']);
    expect(res.note).toMatch(/Worth adding/);
  });
});
