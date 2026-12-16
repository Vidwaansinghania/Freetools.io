import { describe, expect, it } from 'vitest';
import { CALCS } from '../specs';
import { amortize, factorize, isPrime, modPow, parseFraction, paymentFor, periodicRate, simplify } from '../specs/utils1';
import { amountToWords, evaluate, fromRoman, intToWords, isoWeek, numberToWords, parseYmd, toRoman, utcMs, ymdDiff, zoneOffsetMinutes, zonedToUtc } from '../specs/utils2';
import { C128, checkDigit, encodeBarcode, encodeCode128, encodeEan13 } from '../barcode';

const run = async (id: string, v: Record<string, string | number | boolean>) => CALCS[id].run(v as never);

describe('money maths', () => {
  it('computes a standard loan payment', () => {
    const pmt = paymentFor(25000, 0.065 / 12, 60);
    expect(pmt).toBeCloseTo(489.15, 1);
    const sched = amortize(25000, 0.065 / 12, pmt, 60);
    expect(sched).toHaveLength(60);
    expect(sched[59].balance).toBeLessThan(0.01);
    expect(sched.reduce((a, r) => a + r.principal, 0)).toBeCloseTo(25000, 1);
  });

  it('uses Canadian semi-annual compounding for mortgages', () => {
    const i = periodicRate(5, 2, 12);
    expect(i).toBeCloseTo(0.0041239, 6);
    expect(paymentFor(500000, i, 300)).toBeGreaterThan(2905);
    expect(paymentFor(500000, i, 300)).toBeLessThan(2911);
    // monthly compounding gives a higher payment than semi-annual at the same rate
    expect(paymentFor(500000, periodicRate(5, 12, 12), 300)).toBeGreaterThan(paymentFor(500000, i, 300));
  });

  it('runs the calculators end to end', async () => {
    const compound = await run('compound-interest', { p: 10000, contrib: 0, rate: 6, years: 10, n: '12' });
    expect(compound.rows![0].value).toBe('18,193.97');
    const cagr = await run('cagr-calculator', { start: 10000, end: 25000, years: 7 });
    expect(cagr.rows![0].value).toBe('13.99%');
    const hourly = await run('hourly-annual', { mode: 'h2a', x: 35, hours: 40, weeks: 52 });
    expect(hourly.rows![0].value).toBe('72,800.00');
    const mort = await run('mortgage-calculator', { price: 625000, down: 20, rate: 5, years: 25, termYears: 5, freq: 'monthly', comp: 'semi' });
    expect(Number(mort.rows![0].value.replace(/,/g, ''))).toBeGreaterThan(2905);
    expect(Number(mort.rows![0].value.replace(/,/g, ''))).toBeLessThan(2911);
    const acc = await run('mortgage-calculator', { price: 625000, down: 20, rate: 5, years: 25, termYears: 5, freq: 'accelerated', comp: 'semi' });
    const monthly = Number(mort.rows![0].value.replace(/,/g, ''));
    expect(Number(acc.rows![0].value.replace(/,/g, ''))).toBeCloseTo(monthly / 2, 1);
    expect(acc.rows!.find((r) => r.label.startsWith('Time to pay off'))!.value).toMatch(/^2[01]\./);
    const sales = await run('sales-tax', { amount: 112, rate: 12, mode: 'remove' });
    expect(sales.rows![1].value).toBe('100.00');
    const down = await run('mortgage-calculator', { price: 500000, down: 10, rate: 5, years: 25, termYears: 5, freq: 'monthly', comp: 'semi' });
    expect(down.note).toMatch(/insurance/);
  });
});

describe('number theory', () => {
  it('factors, tests primes and does modular maths', () => {
    expect(factorize(600851475143n)).toEqual([71n, 839n, 1471n, 6857n]);
    expect(isPrime(2147483647n)).toBe(true);
    expect(isPrime(1n)).toBe(false);
    expect(isPrime(91n)).toBe(false);
    expect(modPow(4n, 13n, 497n)).toBe(445n);
  });
  it('handles fractions', () => {
    expect(parseFraction('1 1/2')).toEqual([3n, 2n]);
    expect(parseFraction('-1 1/2')).toEqual([-3n, 2n]);
    expect(parseFraction('0.75')).toEqual([75n, 100n]);
    expect(simplify([75n, 100n])).toEqual([3n, 4n]);
    expect(() => parseFraction('1/0')).toThrow();
  });
  it('solves a quadratic and a proportion', async () => {
    const q = await run('quadratic-solver', { a: 1, b: -3, c: -4 });
    expect(q.rows![0].value).toContain('x₁ = 4');
    expect(q.rows![0].value).toContain('x₂ = -1');
    const p = await run('proportion-calculator', { a: '3', b: '4', c: '9', d: '' });
    expect(p.rows![0].value).toBe('12');
  });
});

describe('words and numerals', () => {
  it('writes Roman numerals', () => {
    expect(toRoman(1994)).toBe('MCMXCIV');
    expect(toRoman(3999)).toBe('MMMCMXCIX');
    expect(fromRoman('mcmxciv')).toBe(1994);
    expect(() => fromRoman('IIII')).toThrow();
    expect(() => toRoman(4000)).toThrow();
  });
  it('spells numbers and cheque amounts', () => {
    expect(numberToWords('1234567.89', false)).toBe('one million two hundred thirty-four thousand five hundred sixty-seven point eight nine');
    expect(numberToWords('101', true)).toBe('one hundred and one');
    expect(intToWords(1000001n, true)).toBe('one million and one');
    expect(numberToWords('-7', false)).toBe('minus seven');
    expect(numberToWords('0', false)).toBe('zero');
    expect(amountToWords('1234.56', 'CAD', 'cheque')).toBe('One thousand two hundred thirty-four and 56/100 dollars');
    expect(amountToWords('1234.56', 'CAD', 'legal')).toBe('One thousand two hundred thirty-four dollars and fifty-six cents');
    expect(amountToWords('1.00', 'USD', 'legal')).toBe('One dollar');
    expect(amountToWords('0.05', 'GBP', 'legal')).toBe('Five pence');
  });
});

describe('expression evaluator', () => {
  it('follows precedence and functions', () => {
    expect(evaluate('sin(30)', true)).toBeCloseTo(0.5, 10);
    expect(evaluate('2^3^2')).toBe(512);
    expect(evaluate('-2^2')).toBe(-4);
    expect(evaluate('5!')).toBe(120);
    expect(evaluate('2(3+4)')).toBe(14);
    expect(evaluate('10 % 3')).toBe(1);
    expect(evaluate('50%')).toBe(0.5);
    expect(evaluate('sqrt(16)+2*3')).toBe(10);
    expect(evaluate('ln(e^2)')).toBeCloseTo(2, 12);
    expect(evaluate('ans * 2', true, 21)).toBe(42);
    expect(evaluate('2e3 + 1')).toBe(2001);
    expect(() => evaluate('2 +')).toThrow();
    expect(() => evaluate('foo(2)')).toThrow();
    expect(() => evaluate('(1+2')).toThrow();
  });
});

describe('dates and zones', () => {
  it('computes calendar differences', () => {
    expect(ymdDiff(parseYmd('2000-06-15')!, parseYmd('2026-12-16')!)).toEqual({ years: 26, months: 6, days: 1 });
    expect(ymdDiff(parseYmd('2024-01-31')!, parseYmd('2024-03-01')!)).toEqual({ years: 0, months: 1, days: 1 });
    expect(parseYmd('2026-02-30')).toBeNull();
  });
  it('numbers ISO weeks', () => {
    expect(isoWeek(utcMs(parseYmd('2026-12-31')!))).toEqual({ week: 53, year: 2026 });
    expect(isoWeek(utcMs(parseYmd('2021-01-03')!))).toEqual({ week: 53, year: 2020 });
    expect(isoWeek(utcMs(parseYmd('2026-01-05')!))).toEqual({ week: 2, year: 2026 });
  });
  it('handles daylight saving when converting zones', () => {
    expect(new Date(zonedToUtc(2026, 7, 1, 12, 0, 'America/New_York')).toISOString()).toBe('2026-07-01T16:00:00.000Z');
    expect(new Date(zonedToUtc(2026, 12, 1, 12, 0, 'America/New_York')).toISOString()).toBe('2026-12-01T17:00:00.000Z');
    expect(zoneOffsetMinutes('Asia/Kolkata', Date.UTC(2026, 0, 1))).toBe(330);
  });
  it('counts working days', async () => {
    const r = await run('working-days', { mode: 'between', a: '2026-12-14', b: '2026-12-18', n: 0, weekend: 'sat-sun', inc: true, hol: '' });
    expect(r.rows![0].value).toBe('5');
    const h = await run('working-days', { mode: 'between', a: '2026-12-14', b: '2026-12-18', n: 0, weekend: 'sat-sun', inc: true, hol: '2026-12-16' });
    expect(h.rows![0].value).toBe('4');
    const add = await run('working-days', { mode: 'add', a: '2026-12-18', b: '', n: 1, weekend: 'sat-sun', inc: true, hol: '' });
    expect(add.rows![0].value).toContain('2026-12-21');
  });
  it('adds months without overflowing', async () => {
    const r = await run('add-days', { date: '2026-01-31', op: '+', n: 1, unit: 'months' });
    expect(r.rows![0].value).toContain('2026-02-28');
  });
});

describe('barcodes', () => {
  it('works out check digits', () => {
    expect(checkDigit('590123412345')).toBe(7);
    expect(checkDigit('9638507')).toBe(4);
    expect(checkDigit('03600029145')).toBe(2);
    expect(checkDigit('400638133393')).toBe(1);
  });
  it('has a valid Code 128 table', () => {
    expect(C128).toHaveLength(107);
    C128.slice(0, 106).forEach((w, i) => expect([...w].reduce((a, d) => a + Number(d), 0), `symbol ${i}`).toBe(11));
    expect([...C128[106]].reduce((a, d) => a + Number(d), 0)).toBe(13);
  });
  it('encodes to the right module counts', () => {
    expect(encodeEan13('5901234123457').bars).toHaveLength(95);
    expect(encodeEan13('590123412345').text).toBe('5901234123457');
    expect(encodeEan13('5901234123450').note).toMatch(/corrected/);
    expect(encodeBarcode('upca', '03600029145').bars).toHaveLength(95);
    expect(encodeBarcode('ean8', '9638507').bars).toHaveLength(67);
    const c = encodeCode128('Hi');
    expect(c.bars).toHaveLength(11 * 4 + 13); // start, H, i, check, plus the 13-module stop
    expect(c.bars.startsWith('11010010000')).toBe(true); // Start B
    expect(() => encodeEan13('123')).toThrow();
    // Code 128 checksum for "Hi": 104 + 40*1 + 73*2 = 290; 290 mod 103 = 84
    expect(encodeCode128('Hi').bars.slice(33, 44)).toBe('11'.repeat(0) + [...C128[84]].map((w, k) => (k % 2 ? '0' : '1').repeat(Number(w))).join(''));
  });
});
