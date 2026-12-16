import { bool, fmt, money, num, str, type CalcResult, type CalcRow, type CalcSpec, type FieldSpec, type TransformSpec, type Values } from './types';
import { gcd } from './util';

const bad = (...xs: number[]) => xs.some((x) => !Number.isFinite(x));
const err = (error: string): CalcResult => ({ error });
const NUM = 'Fill in every number field.';
const pct = (n: number, d = 2) => `${fmt(n, d)}%`;

/* =====================================================================
   Loans and mortgages
   ===================================================================== */

export function paymentFor(principal: number, periodicRate: number, n: number): number {
  if (periodicRate === 0) return principal / n;
  return (principal * periodicRate) / (1 - (1 + periodicRate) ** -n);
}

export function amortize(principal: number, i: number, pmt: number, maxPeriods: number) {
  const rows: { n: number; interest: number; principal: number; balance: number }[] = [];
  let bal = principal;
  for (let k = 1; k <= maxPeriods && bal > 0.005; k++) {
    const interest = bal * i;
    const pr = Math.min(bal, pmt - interest);
    bal -= pr;
    rows.push({ n: k, interest, principal: pr, balance: Math.max(0, bal) });
  }
  return rows;
}

function loan(v: Values, label: string): CalcResult {
  const P = num(v, 'amount');
  const rate = num(v, 'rate');
  const term = num(v, 'term');
  if (bad(P, rate, term)) return err(NUM);
  if (P <= 0 || term <= 0 || rate < 0) return err('Amount and term must be above zero, and the rate cannot be negative.');
  const n = Math.round(str(v, 'unit') === 'years' ? term * 12 : term);
  const i = rate / 100 / 12;
  const pmt = paymentFor(P, i, n);
  const total = pmt * n;
  const sched = amortize(P, i, pmt, n);
  const yearly: string[][] = [['Year', 'Interest paid', 'Principal paid', 'Balance at year end']];
  for (let y = 1; y <= Math.ceil(n / 12); y++) {
    const slice = sched.slice((y - 1) * 12, y * 12);
    if (!slice.length) break;
    yearly.push([String(y), money(slice.reduce((a, r) => a + r.interest, 0)), money(slice.reduce((a, r) => a + r.principal, 0)), money(slice[slice.length - 1].balance)]);
  }
  return {
    rows: [
      { label: `Monthly ${label}`, value: money(pmt), big: true },
      { label: 'Total of payments', value: money(total) },
      { label: 'Total interest', value: money(total - P) },
      { label: 'Number of payments', value: String(n) },
      { label: 'Interest as share of total', value: pct(((total - P) / total) * 100) },
    ],
    table: yearly,
  };
}

const loanFields = (amount: number, rate: number, term: number): FieldSpec[] => [
  { key: 'amount', label: 'Loan amount', type: 'number', def: amount, min: 0 },
  { key: 'rate', label: 'Annual interest rate (%)', type: 'number', def: rate, min: 0 },
  { key: 'term', label: 'Term', type: 'number', def: term, min: 1 },
  { key: 'unit', label: 'Term in', type: 'select', def: 'years', options: [['years', 'Years'], ['months', 'Months']] },
];

/** Periodic rate for a nominal annual rate compounded `m` times a year, paid `ppy` times a year */
export function periodicRate(annualPct: number, compoundsPerYear: number, paymentsPerYear: number): number {
  return (1 + annualPct / 100 / compoundsPerYear) ** (compoundsPerYear / paymentsPerYear) - 1;
}

function mortgage(v: Values): CalcResult {
  const price = num(v, 'price');
  const downPct = num(v, 'down');
  const rate = num(v, 'rate');
  const years = num(v, 'years');
  if (bad(price, downPct, rate, years)) return err(NUM);
  if (price <= 0 || years <= 0 || downPct < 0 || downPct >= 100 || rate < 0) return err('Check the price, down payment (under 100%), rate and amortization.');
  const principal = price * (1 - downPct / 100);
  const comp = str(v, 'comp') === 'semi' ? 2 : 12;
  const freq = str(v, 'freq');
  const ppy = freq === 'monthly' ? 12 : 26;
  const i = periodicRate(rate, comp, ppy);
  const monthlyI = periodicRate(rate, comp, 12);
  const monthlyPmt = paymentFor(principal, monthlyI, years * 12);
  let pmt: number;
  if (freq === 'monthly') pmt = monthlyPmt;
  else if (freq === 'accelerated') pmt = monthlyPmt / 2;
  else pmt = paymentFor(principal, i, years * ppy);
  const nPay = i === 0 ? principal / pmt : -Math.log(1 - (principal * i) / pmt) / Math.log(1 + i);
  const totalPaid = pmt * nPay;
  const interest = totalPaid - principal;
  const termYears = num(v, 'termYears');
  const periodsInTerm = Math.min(nPay, termYears * ppy);
  let balanceAtTerm = principal;
  if (Number.isFinite(periodsInTerm) && periodsInTerm > 0) {
    balanceAtTerm = i === 0 ? principal - pmt * periodsInTerm : principal * (1 + i) ** periodsInTerm - (pmt * ((1 + i) ** periodsInTerm - 1)) / i;
  }
  const rows = [
    { label: `${freq === 'monthly' ? 'Monthly' : freq === 'accelerated' ? 'Accelerated bi-weekly' : 'Bi-weekly'} payment`, value: money(pmt), big: true },
    { label: 'Mortgage amount', value: money(principal) },
    { label: 'Down payment', value: money(price - principal) },
    { label: 'Total interest over the amortization', value: money(interest) },
    { label: 'Total paid', value: money(totalPaid) },
    { label: 'Time to pay off', value: `${fmt(nPay / ppy, 1)} years (${fmt(Math.ceil(nPay), 0)} payments)` },
  ];
  if (termYears > 0) rows.push({ label: `Balance after a ${termYears}-year term`, value: money(Math.max(0, balanceAtTerm)) });
  const note =
    downPct < 20 ? 'With under 20% down, Canadian lenders require mortgage default insurance, which adds a premium to the loan. Add it to the mortgage amount for a closer figure.' : undefined;
  return { rows, note };
}

/* =====================================================================
   Growth and savings
   ===================================================================== */

function compound(v: Values): CalcResult {
  const P = num(v, 'p');
  const r = num(v, 'rate');
  const t = num(v, 'years');
  const n = Number(str(v, 'n'));
  const c = num(v, 'contrib') || 0;
  if (bad(P, r, t)) return err(NUM);
  if (t <= 0 || P < 0 || r < 0) return err('Years must be above zero; principal and rate cannot be negative.');
  const rm = (1 + r / 100 / n) ** (n / 12) - 1;
  const months = Math.round(t * 12);
  const table: string[][] = [['Year', 'Contributed', 'Interest earned', 'Balance']];
  let bal = P;
  let contributed = P;
  let interestTotal = 0;
  for (let m = 1; m <= months; m++) {
    const gain = bal * rm;
    bal += gain + c;
    interestTotal += gain;
    contributed += c;
    if (m % 12 === 0 || m === months) table.push([String(Math.ceil(m / 12)), money(contributed), money(interestTotal), money(bal)]);
  }
  return {
    rows: [
      { label: 'Final balance', value: money(bal), big: true },
      { label: 'Total contributed', value: money(contributed) },
      { label: 'Interest earned', value: money(interestTotal) },
      { label: 'Effective annual rate', value: pct(((1 + r / 100 / n) ** n - 1) * 100, 3) },
      { label: 'Growth multiple', value: `${fmt(bal / Math.max(contributed, 1e-9), 2)}x` },
    ],
    table,
  };
}

export function cagr(start: number, end: number, years: number): number {
  return (end / start) ** (1 / years) - 1;
}

const unitTable = (rows: [string, number][]) => rows;

export function convertUnit(value: number, from: string, table: [string, number][], factors: Record<string, number>): { unit: string; value: number }[] {
  const base = value * factors[from];
  return table.map(([u]) => ({ unit: u, value: base / factors[u] }));
}

const SPEED: [string, number][] = unitTable([['m/s', 1], ['km/h', 1000 / 3600], ['mph', 0.44704], ['knots', 1852 / 3600], ['ft/s', 0.3048], ['Mach (sea level)', 340.29], ['speed of light', 299792458]]);
const AREA: [string, number][] = unitTable([['m²', 1], ['km²', 1e6], ['cm²', 1e-4], ['mm²', 1e-6], ['hectare', 1e4], ['acre', 4046.8564224], ['ft²', 0.09290304], ['yd²', 0.83612736], ['in²', 0.00064516], ['mi²', 2589988.110336]]);
const VOLUME: [string, number][] = unitTable([['litre', 1], ['millilitre', 0.001], ['m³', 1000], ['cm³', 0.001], ['US gallon', 3.785411784], ['US quart', 0.946352946], ['US pint', 0.473176473], ['US cup', 0.2365882365], ['US fl oz', 0.0295735295625], ['Imperial gallon', 4.54609], ['Imperial pint', 0.56826125], ['tablespoon (US)', 0.01478676478125], ['teaspoon (US)', 0.00492892159375], ['ft³', 28.316846592], ['in³', 0.016387064]]);

function unitSpec(table: [string, number][], def: string): CalcSpec {
  const factors = Object.fromEntries(table);
  return {
    fields: [
      { key: 'val', label: 'Value', type: 'number', def: 1 },
      { key: 'from', label: 'From', type: 'select', def, options: table.map(([u]) => [u, u]) },
    ],
    run: (v) => {
      const x = num(v, 'val');
      if (bad(x)) return err('Enter a number.');
      const out = convertUnit(x, str(v, 'from'), table, factors);
      return { rows: out.map((o) => ({ label: o.unit, value: Math.abs(o.value) >= 1e9 || (Math.abs(o.value) < 1e-4 && o.value !== 0) ? o.value.toExponential(6) : fmt(o.value, 8) })) };
    },
  };
}

/* =====================================================================
   Number theory
   ===================================================================== */

export function factorize(n: bigint): bigint[] {
  const out: bigint[] = [];
  let m = n;
  for (const p of [2n, 3n, 5n]) while (m % p === 0n) (out.push(p), (m /= p));
  let d = 7n;
  const inc = [4n, 2n, 4n, 2n, 4n, 6n, 2n, 6n];
  let k = 0;
  while (d * d <= m) {
    while (m % d === 0n) (out.push(d), (m /= d));
    d += inc[k++ % 8];
  }
  if (m > 1n) out.push(m);
  return out;
}

export function isPrime(n: bigint): boolean {
  if (n < 2n) return false;
  const f = factorize(n);
  return f.length === 1;
}

const gcdBig = (a: bigint, b: bigint): bigint => {
  a = a < 0n ? -a : a;
  b = b < 0n ? -b : b;
  while (b) [a, b] = [b, a % b];
  return a;
};

export function modPow(base: bigint, exp: bigint, mod: bigint): bigint {
  let r = 1n;
  base %= mod;
  while (exp > 0n) {
    if (exp & 1n) r = (r * base) % mod;
    base = (base * base) % mod;
    exp >>= 1n;
  }
  return r;
}

export function parseFraction(s: string): [bigint, bigint] {
  const t = s.trim();
  let m = /^(-?\d+)\s+(\d+)\/(\d+)$/.exec(t);
  if (m) {
    const w = BigInt(m[1]);
    const neg = m[1].startsWith('-');
    const num = BigInt(m[2]);
    const den = BigInt(m[3]);
    if (den === 0n) throw new Error('A denominator cannot be zero.');
    return [w * den + (neg ? -num : num), den];
  }
  m = /^(-?\d+)\/(-?\d+)$/.exec(t);
  if (m) {
    if (BigInt(m[2]) === 0n) throw new Error('A denominator cannot be zero.');
    return [BigInt(m[1]), BigInt(m[2])];
  }
  m = /^(-?)(\d*)\.(\d+)$/.exec(t);
  if (m) return [BigInt(`${m[1]}${m[2] || '0'}${m[3]}`), 10n ** BigInt(m[3].length)];
  if (/^-?\d+$/.test(t)) return [BigInt(t), 1n];
  throw new Error(`"${s}" is not a fraction. Try 3/4, 1 1/2 or 0.75.`);
}

export function simplify([n, d]: [bigint, bigint]): [bigint, bigint] {
  if (d < 0n) [n, d] = [-n, -d];
  const g = gcdBig(n, d) || 1n;
  return [n / g, d / g];
}

const fracStr = ([n, d]: [bigint, bigint]) => (d === 1n ? String(n) : `${n}/${d}`);
const mixedStr = ([n, d]: [bigint, bigint]) => {
  if (d === 1n) return String(n);
  const neg = n < 0n;
  const a = neg ? -n : n;
  const w = a / d;
  const r = a % d;
  if (w === 0n) return `${neg ? '-' : ''}${r}/${d}`;
  return `${neg ? '-' : ''}${w} ${r}/${d}`;
};
const fracDecimal = ([n, d]: [bigint, bigint]) => (Number(n) / Number(d)).toString();

/* =====================================================================
   Health
   ===================================================================== */

export function bmiCategory(b: number): string {
  return b < 16 ? 'Severe thinness' : b < 17 ? 'Moderate thinness' : b < 18.5 ? 'Mild thinness' : b < 25 ? 'Normal range' : b < 30 ? 'Overweight' : b < 35 ? 'Obese class I' : b < 40 ? 'Obese class II' : 'Obese class III';
}

/* =====================================================================
   Specs
   ===================================================================== */

export const U1_C: Record<string, CalcSpec> = {
  'loan-calculator': { fields: loanFields(25000, 6.5, 5), run: (v) => loan(v, 'payment') },
  'emi-calculator': { fields: loanFields(1000000, 8.5, 20), run: (v) => loan(v, 'EMI') },
  'mortgage-calculator': {
    fields: [
      { key: 'price', label: 'Home price', type: 'number', def: 750000, min: 0 },
      { key: 'down', label: 'Down payment (%)', type: 'number', def: 20, min: 0, max: 99 },
      { key: 'rate', label: 'Annual interest rate (%)', type: 'number', def: 4.99, min: 0 },
      { key: 'years', label: 'Amortization (years)', type: 'number', def: 25, min: 1, max: 40 },
      { key: 'termYears', label: 'Term (years, for the balance)', type: 'number', def: 5, min: 0, max: 40 },
      { key: 'freq', label: 'Payment frequency', type: 'select', def: 'monthly', options: [['monthly', 'Monthly'], ['biweekly', 'Bi-weekly'], ['accelerated', 'Accelerated bi-weekly']] },
      { key: 'comp', label: 'Rate compounding', type: 'select', def: 'semi', options: [['semi', 'Semi-annual (Canadian fixed rates)'], ['monthly', 'Monthly (typical in the US)']] },
    ],
    run: mortgage,
  },
  'compound-interest': {
    fields: [
      { key: 'p', label: 'Starting amount', type: 'number', def: 10000, min: 0 },
      { key: 'contrib', label: 'Monthly contribution', type: 'number', def: 200, min: 0 },
      { key: 'rate', label: 'Annual rate (%)', type: 'number', def: 6, min: 0 },
      { key: 'years', label: 'Years', type: 'number', def: 20, min: 1 },
      { key: 'n', label: 'Compounded', type: 'select', def: '12', options: [['1', 'Yearly'], ['2', 'Semi-annually'], ['4', 'Quarterly'], ['12', 'Monthly'], ['52', 'Weekly'], ['365', 'Daily']] },
    ],
    run: compound,
  },
  'simple-interest': {
    fields: [
      { key: 'p', label: 'Principal', type: 'number', def: 5000 },
      { key: 'rate', label: 'Annual rate (%)', type: 'number', def: 4.5 },
      { key: 'years', label: 'Years', type: 'number', def: 3 },
    ],
    run: (v) => {
      const [p, r, t] = [num(v, 'p'), num(v, 'rate'), num(v, 'years')];
      if (bad(p, r, t)) return err(NUM);
      const i = (p * r * t) / 100;
      return { rows: [{ label: 'Interest', value: money(i), big: true }, { label: 'Total amount', value: money(p + i) }, { label: 'Interest per year', value: money(i / t) }] };
    },
  },
  'cagr-calculator': {
    fields: [
      { key: 'start', label: 'Starting value', type: 'number', def: 10000 },
      { key: 'end', label: 'Ending value', type: 'number', def: 25000 },
      { key: 'years', label: 'Years', type: 'number', def: 7 },
    ],
    run: (v) => {
      const [s, e, y] = [num(v, 'start'), num(v, 'end'), num(v, 'years')];
      if (bad(s, e, y)) return err(NUM);
      if (s <= 0 || e <= 0 || y <= 0) return err('Values and years must be above zero.');
      return {
        rows: [
          { label: 'CAGR', value: pct(cagr(s, e, y) * 100), big: true },
          { label: 'Total return', value: pct(((e - s) / s) * 100) },
          { label: 'Growth multiple', value: `${fmt(e / s, 3)}x` },
          { label: 'Average simple return per year', value: pct((((e - s) / s) * 100) / y) },
        ],
      };
    },
  },
  'sip-calculator': {
    fields: [
      { key: 'm', label: 'Monthly investment', type: 'number', def: 500 },
      { key: 'rate', label: 'Expected annual return (%)', type: 'number', def: 12 },
      { key: 'years', label: 'Years', type: 'number', def: 10 },
    ],
    run: (v) => {
      const [m, r, y] = [num(v, 'm'), num(v, 'rate'), num(v, 'years')];
      if (bad(m, r, y)) return err(NUM);
      const i = r / 100 / 12;
      const n = Math.round(y * 12);
      const fv = i === 0 ? m * n : m * (((1 + i) ** n - 1) / i) * (1 + i);
      return { rows: [{ label: 'Future value', value: money(fv), big: true }, { label: 'Amount invested', value: money(m * n) }, { label: 'Estimated gains', value: money(fv - m * n) }], note: 'Each payment is made at the start of the month, which is how SIP calculators usually work. Returns are not guaranteed.' };
    },
  },
  'inflation-calculator': {
    fields: [
      { key: 'amount', label: 'Amount today', type: 'number', def: 1000 },
      { key: 'rate', label: 'Average annual inflation (%)', type: 'number', def: 3 },
      { key: 'years', label: 'Years', type: 'number', def: 10 },
    ],
    run: (v) => {
      const [a, r, y] = [num(v, 'amount'), num(v, 'rate'), num(v, 'years')];
      if (bad(a, r, y)) return err(NUM);
      const f = (1 + r / 100) ** y;
      return {
        rows: [
          { label: `What costs ${money(a)} today will cost`, value: money(a * f), big: true },
          { label: `Buying power of ${money(a)} in ${fmt(y, 1)} years`, value: money(a / f) },
          { label: 'Loss of buying power', value: pct((1 - 1 / f) * 100) },
        ],
      };
    },
  },
  'savings-goal': {
    fields: [
      { key: 'goal', label: 'Goal amount', type: 'number', def: 50000 },
      { key: 'have', label: 'Saved so far', type: 'number', def: 5000 },
      { key: 'rate', label: 'Annual return (%)', type: 'number', def: 4 },
      { key: 'years', label: 'Years to reach it', type: 'number', def: 5 },
    ],
    run: (v) => {
      const [g, s, r, y] = [num(v, 'goal'), num(v, 'have'), num(v, 'rate'), num(v, 'years')];
      if (bad(g, s, r, y)) return err(NUM);
      if (y <= 0) return err('Years must be above zero.');
      const i = r / 100 / 12;
      const n = Math.round(y * 12);
      const shortfall = g - s * (1 + i) ** n;
      if (shortfall <= 0) return { rows: [{ label: 'Monthly saving needed', value: money(0), big: true }], note: 'What you have already will grow to the goal on its own at this rate.' };
      const pmt = i === 0 ? shortfall / n : (shortfall * i) / ((1 + i) ** n - 1);
      return { rows: [{ label: 'Monthly saving needed', value: money(pmt), big: true }, { label: 'Total you will pay in', value: money(pmt * n) }, { label: 'Growth from interest', value: money(g - s - pmt * n) }] };
    },
  },
  'rule-of-72': {
    fields: [
      { key: 'mode', label: 'Find', type: 'select', def: 'years', options: [['years', 'Years to double, from a rate'], ['rate', 'Rate needed, from years']] },
      { key: 'x', label: 'Rate (%) or years', type: 'number', def: 8 },
    ],
    run: (v) => {
      const x = num(v, 'x');
      if (bad(x) || x <= 0) return err('Enter a number above zero.');
      if (str(v, 'mode') === 'years') return { rows: [{ label: 'Rule of 72', value: `${fmt(72 / x, 2)} years`, big: true }, { label: 'Exact', value: `${fmt(Math.log(2) / Math.log(1 + x / 100), 2)} years` }] };
      return { rows: [{ label: 'Rule of 72', value: pct(72 / x), big: true }, { label: 'Exact', value: pct((2 ** (1 / x) - 1) * 100) }] };
    },
  },
  'roi-calculator': {
    fields: [
      { key: 'cost', label: 'Amount invested', type: 'number', def: 10000 },
      { key: 'value', label: 'Final value', type: 'number', def: 14500 },
      { key: 'years', label: 'Years held (optional)', type: 'number', def: 3, min: 0 },
    ],
    run: (v) => {
      const [c, f, y] = [num(v, 'cost'), num(v, 'value'), num(v, 'years')];
      if (bad(c, f) || c <= 0) return err('Enter the amount invested and the final value.');
      const rows = [{ label: 'ROI', value: pct(((f - c) / c) * 100), big: true }, { label: 'Net gain or loss', value: money(f - c) }];
      if (y > 0 && f > 0) rows.push({ label: 'Annualized return', value: pct(cagr(c, f, y) * 100) });
      return { rows };
    },
  },
  'unit-price': {
    fields: ['A', 'B', 'C'].flatMap((k) => [
      { key: `p${k}`, label: `Price ${k}`, type: 'number' as const, def: k === 'A' ? 4.5 : k === 'B' ? 7.2 : 0 },
      { key: `q${k}`, label: `Quantity ${k} (size or count)`, type: 'number' as const, def: k === 'A' ? 500 : k === 'B' ? 900 : 0 },
    ]),
    run: (v) => {
      const items = ['A', 'B', 'C'].map((k) => ({ k, p: num(v, `p${k}`), q: num(v, `q${k}`) })).filter((x) => x.p > 0 && x.q > 0);
      if (items.length < 2) return err('Fill in at least two items with a price and quantity above zero.');
      const best = items.reduce((a, b) => (a.p / a.q < b.p / b.q ? a : b));
      return {
        rows: [
          { label: 'Best value', value: `Item ${best.k}`, big: true },
          ...items.map((x) => ({ label: `Item ${x.k} per unit`, value: `${fmt(x.p / x.q, 4)}${x.k === best.k ? '  (cheapest)' : `  (${pct((x.p / x.q / (best.p / best.q) - 1) * 100, 1)} more)`}` })),
        ],
      };
    },
  },
  'sales-tax': {
    fields: [
      { key: 'amount', label: 'Amount', type: 'number', def: 100 },
      { key: 'rate', label: 'Tax rate (%)', type: 'number', def: 5 },
      { key: 'mode', label: 'The amount', type: 'select', def: 'add', options: [['add', 'Is before tax (add tax)'], ['remove', 'Includes tax (take it out)']] },
    ],
    run: (v) => {
      const [a, r] = [num(v, 'amount'), num(v, 'rate')];
      if (bad(a, r)) return err(NUM);
      const net = str(v, 'mode') === 'add' ? a : a / (1 + r / 100);
      const tax = net * (r / 100);
      return { rows: [{ label: 'Total with tax', value: money(net + tax), big: true }, { label: 'Before tax', value: money(net) }, { label: 'Tax', value: money(tax) }] };
    },
  },
  'tip-calculator': {
    fields: [
      { key: 'bill', label: 'Bill', type: 'number', def: 84.5 },
      { key: 'tip', label: 'Tip (%)', type: 'number', def: 18 },
      { key: 'people', label: 'People', type: 'number', def: 2, min: 1 },
      { key: 'round', label: 'Round the total up to a whole amount', type: 'check', def: false },
    ],
    run: (v) => {
      const [b, t, p] = [num(v, 'bill'), num(v, 'tip'), Math.max(1, Math.floor(num(v, 'people')))];
      if (bad(b, t, p)) return err(NUM);
      let total = b * (1 + t / 100);
      if (bool(v, 'round')) total = Math.ceil(total);
      return { rows: [{ label: 'Total', value: money(total), big: true }, { label: 'Tip', value: money(total - b) }, { label: 'Each person pays', value: money(total / p) }, { label: 'Effective tip', value: pct(((total - b) / b) * 100) }] };
    },
  },
  'split-bill': {
    fields: [
      { key: 'total', label: 'Bill total (with tax)', type: 'number', def: 142.6 },
      { key: 'tip', label: 'Tip (%)', type: 'number', def: 15 },
      { key: 'shares', label: 'Shares per person (comma separated)', type: 'text', def: '1, 1, 2' },
    ],
    run: (v) => {
      const [t, tip] = [num(v, 'total'), num(v, 'tip')];
      const shares = str(v, 'shares').split(/[,\s]+/).filter(Boolean).map(Number);
      if (bad(t, tip) || !shares.length || shares.some((s) => !(s > 0))) return err('Enter the total and a share above zero for each person, such as 1, 1, 2.');
      const grand = t * (1 + tip / 100);
      const sum = shares.reduce((a, b) => a + b, 0);
      return { rows: [{ label: 'Grand total', value: money(grand), big: true }, ...shares.map((s, i) => ({ label: `Person ${i + 1} (${s} share${s === 1 ? '' : 's'})`, value: money((grand * s) / sum) }))] };
    },
  },
  'hourly-annual': {
    fields: [
      { key: 'mode', label: 'Convert', type: 'select', def: 'h2a', options: [['h2a', 'Hourly to annual'], ['a2h', 'Annual to hourly']] },
      { key: 'x', label: 'Hourly rate or annual salary', type: 'number', def: 35 },
      { key: 'hours', label: 'Hours per week', type: 'number', def: 40 },
      { key: 'weeks', label: 'Paid weeks per year', type: 'number', def: 52 },
    ],
    run: (v) => {
      const [x, h, w] = [num(v, 'x'), num(v, 'hours'), num(v, 'weeks')];
      if (bad(x, h, w) || h <= 0 || w <= 0) return err(NUM);
      const annual = str(v, 'mode') === 'h2a' ? x * h * w : x;
      return { rows: [{ label: 'Annual', value: money(annual), big: true }, { label: 'Monthly', value: money(annual / 12) }, { label: 'Semi-monthly', value: money(annual / 24) }, { label: 'Bi-weekly', value: money((annual / w) * 2) }, { label: 'Weekly', value: money(annual / w) }, { label: 'Daily (5 days)', value: money(annual / w / 5) }, { label: 'Hourly', value: money(annual / w / h) }] };
    },
  },
  'freelance-rate': {
    fields: [
      { key: 'income', label: 'Take-home income you want per year', type: 'number', def: 80000 },
      { key: 'costs', label: 'Business costs per year', type: 'number', def: 6000 },
      { key: 'tax', label: 'Tax and savings set-aside (%)', type: 'number', def: 25 },
      { key: 'hours', label: 'Billable hours per week', type: 'number', def: 25 },
      { key: 'weeks', label: 'Working weeks per year', type: 'number', def: 46 },
    ],
    run: (v) => {
      const [inc, cost, tax, h, w] = ['income', 'costs', 'tax', 'hours', 'weeks'].map((k) => num(v, k));
      if (bad(inc, cost, tax, h, w) || h <= 0 || w <= 0 || tax >= 100) return err(NUM);
      const gross = inc / (1 - tax / 100) + cost;
      return { rows: [{ label: 'Hourly rate', value: money(gross / (h * w)), big: true }, { label: 'Day rate (8 hours)', value: money((gross / (h * w)) * 8) }, { label: 'Revenue needed per year', value: money(gross) }, { label: 'Billable hours per year', value: fmt(h * w, 0) }] };
    },
  },
  'percentage-calculator': {
    fields: [
      { key: 'mode', label: 'Question', type: 'select', def: 'of', options: [['of', 'What is X% of Y?'], ['is', 'X is what % of Y?'], ['inc', 'Increase Y by X%'], ['dec', 'Decrease Y by X%']] },
      { key: 'x', label: 'X', type: 'number', def: 15 },
      { key: 'y', label: 'Y', type: 'number', def: 240 },
    ],
    run: (v) => {
      const [x, y] = [num(v, 'x'), num(v, 'y')];
      if (bad(x, y)) return err(NUM);
      switch (str(v, 'mode')) {
        case 'of': return { rows: [{ label: `${fmt(x)}% of ${fmt(y)}`, value: fmt((x / 100) * y, 6), big: true }] };
        case 'is': return y === 0 ? err('Y cannot be zero.') : { rows: [{ label: `${fmt(x)} as a share of ${fmt(y)}`, value: pct((x / y) * 100, 6), big: true }] };
        case 'inc': return { rows: [{ label: 'Result', value: fmt(y * (1 + x / 100), 6), big: true }, { label: 'Amount added', value: fmt((y * x) / 100, 6) }] };
        default: return { rows: [{ label: 'Result', value: fmt(y * (1 - x / 100), 6), big: true }, { label: 'Amount removed', value: fmt((y * x) / 100, 6) }] };
      }
    },
  },
  'percentage-change': {
    fields: [
      { key: 'from', label: 'From', type: 'number', def: 80 },
      { key: 'to', label: 'To', type: 'number', def: 100 },
    ],
    run: (v) => {
      const [a, b] = [num(v, 'from'), num(v, 'to')];
      if (bad(a, b)) return err(NUM);
      if (a === 0) return err('The starting value cannot be zero.');
      const ch = ((b - a) / Math.abs(a)) * 100;
      return {
        rows: [
          { label: ch >= 0 ? 'Increase' : 'Decrease', value: pct(Math.abs(ch), 4), big: true },
          { label: 'Absolute change', value: fmt(b - a, 6) },
          ...(b !== 0 ? [{ label: `Change needed to get back to ${fmt(a)}`, value: pct(((a - b) / Math.abs(b)) * 100, 4) }] : []),
        ],
      };
    },
  },
  'ratio-calculator': {
    fields: [
      { key: 'a', label: 'A', type: 'number', def: 16 },
      { key: 'b', label: 'B', type: 'number', def: 12 },
      { key: 'c', label: 'Scale A to this value (optional)', type: 'number', def: 40 },
    ],
    run: (v) => {
      const [a, b, c] = [num(v, 'a'), num(v, 'b'), num(v, 'c')];
      if (bad(a, b) || a <= 0 || b <= 0) return err('Enter A and B above zero.');
      let k = 1;
      while (k < 1e6 && (!Number.isInteger(a * k) || !Number.isInteger(b * k))) k *= 10;
      const g = gcd(Math.round(a * k), Math.round(b * k));
      const rows = [{ label: 'Simplified ratio', value: `${Math.round(a * k) / g} : ${Math.round(b * k) / g}`, big: true }, { label: 'A as a share of the total', value: pct((a / (a + b)) * 100) }, { label: 'Decimal ratio (A ÷ B)', value: fmt(a / b, 6) }];
      if (!bad(c) && c > 0) rows.push({ label: `B when A is ${fmt(c)}`, value: fmt((c * b) / a, 6) });
      return { rows };
    },
  },
  'proportion-calculator': {
    fields: [
      { key: 'a', label: 'A', type: 'text', def: '3' },
      { key: 'b', label: 'B', type: 'text', def: '4' },
      { key: 'c', label: 'C', type: 'text', def: '9' },
      { key: 'd', label: 'D (leave blank to solve)', type: 'text', def: '' },
    ],
    run: (v) => {
      const keys = ['a', 'b', 'c', 'd'];
      const raw = keys.map((k) => str(v, k).trim());
      const blanks = raw.filter((x) => x === '').length;
      if (blanks !== 1) return err('Leave exactly one of the four boxes blank, and it will be solved.');
      const n = raw.map((x) => (x === '' ? NaN : Number(x)));
      if (n.some((x, i) => raw[i] !== '' && !Number.isFinite(x))) return err('Use numbers only.');
      const [a, b, c, d] = n;
      let x: number;
      let which: string;
      if (Number.isNaN(a)) [x, which] = [(b * c) / d, 'A'];
      else if (Number.isNaN(b)) [x, which] = [(a * d) / c, 'B'];
      else if (Number.isNaN(c)) [x, which] = [(a * d) / b, 'C'];
      else [x, which] = [(b * c) / a, 'D'];
      if (!Number.isFinite(x)) return err('That would divide by zero.');
      return { rows: [{ label: `${which}`, value: fmt(x, 8), big: true }], note: 'Solves A : B = C : D.' };
    },
  },
  'aspect-ratio': {
    fields: [
      { key: 'w', label: 'Width', type: 'number', def: 1920 },
      { key: 'h', label: 'Height', type: 'number', def: 1080 },
      { key: 'nw', label: 'New width (to find the matching height)', type: 'number', def: 1280 },
    ],
    run: (v) => {
      const [w, h, nw] = [num(v, 'w'), num(v, 'h'), num(v, 'nw')];
      if (bad(w, h) || w <= 0 || h <= 0) return err('Enter a width and height above zero.');
      const g = gcd(Math.round(w), Math.round(h));
      const rows = [{ label: 'Aspect ratio', value: `${Math.round(w) / g}:${Math.round(h) / g}`, big: true }, { label: 'Decimal', value: fmt(w / h, 4) }, { label: 'Megapixels', value: fmt((w * h) / 1e6, 2) }];
      if (!bad(nw) && nw > 0) rows.push({ label: `Height at ${fmt(nw)} wide`, value: fmt((nw * h) / w, 2) });
      return { rows };
    },
  },
  'resolution-calculator': {
    fields: [
      { key: 'w', label: 'Width (px)', type: 'number', def: 2560 },
      { key: 'h', label: 'Height (px)', type: 'number', def: 1440 },
      { key: 'diag', label: 'Screen diagonal (inches)', type: 'number', def: 27 },
    ],
    run: (v) => {
      const [w, h, d] = [num(v, 'w'), num(v, 'h'), num(v, 'diag')];
      if (bad(w, h, d) || w <= 0 || h <= 0 || d <= 0) return err('Enter the resolution and the diagonal.');
      const ppi = Math.hypot(w, h) / d;
      const ar = Math.hypot(w, h);
      const wi = (d * w) / ar;
      const hi = (d * h) / ar;
      const g = gcd(Math.round(w), Math.round(h));
      return { rows: [{ label: 'Pixel density', value: `${fmt(ppi, 1)} PPI`, big: true }, { label: 'Megapixels', value: fmt((w * h) / 1e6, 2) }, { label: 'Aspect ratio', value: `${Math.round(w) / g}:${Math.round(h) / g}` }, { label: 'Physical size', value: `${fmt(wi, 2)} x ${fmt(hi, 2)} in (${fmt(wi * 2.54, 1)} x ${fmt(hi * 2.54, 1)} cm)` }, { label: 'Dot pitch', value: `${fmt(25.4 / ppi, 4)} mm` }] };
    },
  },
  'prime-checker': {
    fields: [{ key: 'n', label: 'Whole number', type: 'text', def: '600851475143' }],
    run: (v) => {
      const raw = str(v, 'n').trim();
      if (!/^\d+$/.test(raw)) return err('Enter a whole number, no decimals or signs.');
      const n = BigInt(raw);
      if (n > 10n ** 15n) return err('Numbers above 10^15 take too long to test in a browser. Try a smaller one.');
      const f = factorize(n < 2n ? 1n : n);
      const prime = n >= 2n && f.length === 1;
      const count = new Map<string, number>();
      for (const p of f) count.set(String(p), (count.get(String(p)) ?? 0) + 1);
      const expr = Array.from(count, ([p, e]) => (e > 1 ? `${p}^${e}` : p)).join(' x ');
      let next = n + 1n;
      let guard = 0;
      while (!isPrime(next) && guard++ < 2000) next++;
      let prev = n - 1n;
      while (prev >= 2n && !isPrime(prev)) prev--;
      return { rows: [{ label: `${raw} is`, value: n < 2n ? 'Neither prime nor composite' : prime ? 'Prime' : 'Composite', big: true }, ...(n >= 2n && !prime ? [{ label: 'Prime factors', value: expr }, { label: 'Smallest factor', value: String(f[0]) }] : []), { label: 'Next prime', value: guard < 2000 ? String(next) : 'Too far to find' }, ...(prev >= 2n ? [{ label: 'Previous prime', value: String(prev) }] : [])] };
    },
  },
  'gcd-lcm': {
    fields: [{ key: 'nums', label: 'Whole numbers (comma or space separated)', type: 'text', def: '12, 18, 30' }],
    run: (v) => {
      const list = str(v, 'nums').split(/[,\s]+/).filter(Boolean);
      if (list.length < 2 || list.some((x) => !/^\d+$/.test(x) || x === '0')) return err('Enter at least two whole numbers above zero.');
      const ns = list.map(BigInt);
      const g = ns.reduce(gcdBig);
      const l = ns.reduce((a, b) => (a * b) / gcdBig(a, b));
      return { rows: [{ label: 'GCD (greatest common divisor)', value: String(g), big: true }, { label: 'LCM (least common multiple)', value: String(l), big: true }] };
    },
  },
  'factorial-calculator': {
    fields: [{ key: 'n', label: 'n (0 to 2000)', type: 'number', def: 25, min: 0, max: 2000 }],
    run: (v) => {
      const n = num(v, 'n');
      if (!Number.isInteger(n) || n < 0 || n > 2000) return err('Enter a whole number from 0 to 2000.');
      let f = 1n;
      for (let k = 2n; k <= BigInt(n); k++) f *= k;
      const s = f.toString();
      const sci = s.length > 6 ? `${s[0]}.${s.slice(1, 8)} x 10^${s.length - 1}` : s;
      return { rows: [{ label: `${n}!`, value: s.length > 60 ? `${s.slice(0, 40)}… (${s.length} digits)` : s, big: true }, { label: 'Digits', value: String(s.length) }, { label: 'Scientific', value: sci }, { label: 'Trailing zeros', value: String(s.length - s.replace(/0+$/, '').length) }], code: s.length > 60 ? s : undefined, codeLabel: 'Full value' };
    },
  },
  'exponent-root': {
    fields: [
      { key: 'x', label: 'Number (x)', type: 'number', def: 2 },
      { key: 'n', label: 'Exponent or root (n)', type: 'number', def: 10 },
    ],
    run: (v) => {
      const [x, n] = [num(v, 'x'), num(v, 'n')];
      if (bad(x, n)) return err(NUM);
      const f = (k: number) => (Number.isFinite(k) ? (Math.abs(k) >= 1e15 || (Math.abs(k) < 1e-6 && k !== 0) ? k.toExponential(8) : fmt(k, 10)) : 'Not a real number');
      return { rows: [{ label: `x^n (${fmt(x)} to the power ${fmt(n)})`, value: f(x ** n), big: true }, { label: `n-th root of x`, value: f(x < 0 && n % 2 !== 0 ? -((-x) ** (1 / n)) : x ** (1 / n)) }, { label: 'Square root of x', value: f(Math.sqrt(x)) }, { label: 'Cube root of x', value: f(Math.cbrt(x)) }, { label: 'x squared', value: f(x * x) }, { label: 'x cubed', value: f(x ** 3) }] };
    },
  },
  'logarithm-calculator': {
    fields: [
      { key: 'x', label: 'Number (x)', type: 'number', def: 1000 },
      { key: 'b', label: 'Base (b)', type: 'number', def: 10 },
    ],
    run: (v) => {
      const [x, b] = [num(v, 'x'), num(v, 'b')];
      if (bad(x, b)) return err(NUM);
      if (x <= 0) return err('The logarithm is defined only for numbers above zero.');
      if (b <= 0 || b === 1) return err('The base must be above zero and not 1.');
      return { rows: [{ label: `log base ${fmt(b)} of ${fmt(x)}`, value: fmt(Math.log(x) / Math.log(b), 10), big: true }, { label: 'ln (natural log)', value: fmt(Math.log(x), 10) }, { label: 'log10', value: fmt(Math.log10(x), 10) }, { label: 'log2', value: fmt(Math.log2(x), 10) }] };
    },
  },
  'modulo-calculator': {
    fields: [
      { key: 'a', label: 'Dividend (a)', type: 'text', def: '-17' },
      { key: 'b', label: 'Divisor (b)', type: 'text', def: '5' },
      { key: 'e', label: 'Power for modular exponentiation (optional)', type: 'text', def: '' },
    ],
    run: (v) => {
      const [as, bs, es] = ['a', 'b', 'e'].map((k) => str(v, k).trim());
      if (!/^-?\d+$/.test(as) || !/^-?\d+$/.test(bs)) return err('Use whole numbers.');
      const a = BigInt(as);
      const b = BigInt(bs);
      if (b === 0n) return err('The divisor cannot be zero.');
      const trunc = a % b;
      const floor = ((a % b) + b) % (b < 0n ? -b : b);
      const rows = [{ label: 'a mod b (always non-negative)', value: String(floor), big: true }, { label: 'Remainder with the sign of a (JavaScript %)', value: String(trunc) }, { label: 'Quotient (rounded down)', value: String((a - floor) / b) }];
      if (es) {
        if (!/^\d+$/.test(es) || b < 0n) return err('For modular exponentiation use a whole power and a positive divisor.');
        rows.push({ label: `a^${es} mod b`, value: String(modPow(a, BigInt(es), b)) });
      }
      return { rows };
    },
  },
  'quadratic-solver': {
    fields: [
      { key: 'a', label: 'a', type: 'number', def: 1 },
      { key: 'b', label: 'b', type: 'number', def: -3 },
      { key: 'c', label: 'c', type: 'number', def: -4 },
    ],
    run: (v) => {
      const [a, b, c] = [num(v, 'a'), num(v, 'b'), num(v, 'c')];
      if (bad(a, b, c)) return err(NUM);
      if (a === 0) return err('a cannot be zero, or it is not a quadratic. The solution of bx + c = 0 is x = ' + (b === 0 ? 'undefined' : fmt(-c / b, 8)) + '.');
      const D = b * b - 4 * a * c;
      const rows: CalcRow[] = [{ label: 'Equation', value: `${fmt(a)}x² ${b < 0 ? '-' : '+'} ${fmt(Math.abs(b))}x ${c < 0 ? '-' : '+'} ${fmt(Math.abs(c))} = 0` }, { label: 'Discriminant', value: fmt(D, 8) }];
      if (D > 0) rows.unshift({ label: 'Two real roots', value: `x₁ = ${fmt((-b + Math.sqrt(D)) / (2 * a), 8)}   x₂ = ${fmt((-b - Math.sqrt(D)) / (2 * a), 8)}`, big: true });
      else if (D === 0) rows.unshift({ label: 'One repeated root', value: `x = ${fmt(-b / (2 * a), 8)}`, big: true });
      else rows.unshift({ label: 'Two complex roots', value: `x = ${fmt(-b / (2 * a), 6)} ± ${fmt(Math.sqrt(-D) / (2 * Math.abs(a)), 6)}i`, big: true });
      rows.push({ label: 'Vertex', value: `(${fmt(-b / (2 * a), 6)}, ${fmt(c - (b * b) / (4 * a), 6)})` }, { label: 'Opens', value: a > 0 ? 'Upward' : 'Downward' });
      return { rows };
    },
  },
  'fraction-calculator': {
    fields: [
      { key: 'a', label: 'First fraction', type: 'text', def: '3/4' },
      { key: 'op', label: 'Operation', type: 'select', def: '+', options: [['+', '+ add'], ['-', '− subtract'], ['*', '× multiply'], ['/', '÷ divide']] },
      { key: 'b', label: 'Second fraction', type: 'text', def: '1 1/2' },
    ],
    run: (v) => {
      const [an, ad] = parseFraction(str(v, 'a'));
      const [bn, bd] = parseFraction(str(v, 'b'));
      let r: [bigint, bigint];
      switch (str(v, 'op')) {
        case '+': r = [an * bd + bn * ad, ad * bd]; break;
        case '-': r = [an * bd - bn * ad, ad * bd]; break;
        case '*': r = [an * bn, ad * bd]; break;
        default:
          if (bn === 0n) return err('You cannot divide by zero.');
          r = [an * bd, ad * bn];
      }
      const s = simplify(r);
      return { rows: [{ label: 'Result', value: fracStr(s), big: true }, { label: 'Mixed number', value: mixedStr(s) }, { label: 'Decimal', value: fracDecimal(s) }, { label: 'Percent', value: pct(Number(s[0]) / Number(s[1]) * 100, 4) }] };
    },
  },
  'average-calculator': {
    fields: [{ key: 'list', label: 'Numbers (comma, space or line separated)', type: 'area', def: '12, 15, 15, 18, 22, 30', rows: 3 }],
    run: (v) => {
      const xs = str(v, 'list').split(/[\s,;]+/).filter(Boolean).map(Number);
      if (!xs.length || xs.some((x) => !Number.isFinite(x))) return err('Enter numbers only, separated by commas, spaces or new lines.');
      const sorted = [...xs].sort((a, b) => a - b);
      const sum = xs.reduce((a, b) => a + b, 0);
      const mid = Math.floor(sorted.length / 2);
      const median = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
      const counts = new Map<number, number>();
      for (const x of xs) counts.set(x, (counts.get(x) ?? 0) + 1);
      const top = Math.max(...counts.values());
      const modes = top === 1 ? 'No repeated value' : Array.from(counts).filter(([, c]) => c === top).map(([x]) => x).join(', ');
      return { rows: [{ label: 'Mean (average)', value: fmt(sum / xs.length, 8), big: true }, { label: 'Median', value: fmt(median, 8) }, { label: 'Mode', value: modes }, { label: 'Count', value: String(xs.length) }, { label: 'Sum', value: fmt(sum, 8) }, { label: 'Smallest', value: fmt(sorted[0], 8) }, { label: 'Largest', value: fmt(sorted[sorted.length - 1], 8) }, { label: 'Range', value: fmt(sorted[sorted.length - 1] - sorted[0], 8) }] };
    },
  },
  'weighted-average': {
    fields: [{ key: 'pairs', label: 'One "value, weight" per line (grades, for example)', type: 'area', def: '85, 30\n92, 20\n78, 50', rows: 5 }],
    run: (v) => {
      const rows = str(v, 'pairs').split('\n').map((l) => l.trim()).filter(Boolean).map((l) => l.split(/[\s,;:]+/).map(Number));
      if (!rows.length || rows.some((r) => r.length < 2 || r.some((x) => !Number.isFinite(x)))) return err('Each line needs two numbers: a value and a weight.');
      const w = rows.reduce((a, r) => a + r[1], 0);
      if (w === 0) return err('The weights add up to zero.');
      const total = rows.reduce((a, r) => a + r[0] * r[1], 0);
      return { rows: [{ label: 'Weighted average', value: fmt(total / w, 6), big: true }, { label: 'Total weight', value: fmt(w, 6) }, { label: 'Plain average of the values', value: fmt(rows.reduce((a, r) => a + r[0], 0) / rows.length, 6) }] };
    },
  },
  'bmi-calculator': {
    fields: [
      { key: 'units', label: 'Units', type: 'select', def: 'metric', options: [['metric', 'Metric (kg, cm)'], ['imperial', 'Imperial (lb, in)']] },
      { key: 'weight', label: 'Weight (kg or lb)', type: 'number', def: 70 },
      { key: 'height', label: 'Height (cm or in)', type: 'number', def: 175 },
    ],
    run: (v) => {
      const [w, h] = [num(v, 'weight'), num(v, 'height')];
      if (bad(w, h) || w <= 0 || h <= 0) return err('Enter a weight and height above zero.');
      const kg = str(v, 'units') === 'metric' ? w : w * 0.45359237;
      const m = str(v, 'units') === 'metric' ? h / 100 : h * 0.0254;
      const b = kg / (m * m);
      return { rows: [{ label: 'BMI', value: fmt(b, 1), big: true }, { label: 'Category (WHO adult ranges)', value: bmiCategory(b) }, { label: 'Healthy weight range for this height', value: `${fmt(18.5 * m * m, 1)} to ${fmt(24.9 * m * m, 1)} kg (${fmt(18.5 * m * m * 2.2046226, 0)} to ${fmt(24.9 * m * m * 2.2046226, 0)} lb)` }], note: 'BMI is a rough screening number. It ignores muscle, age and body shape, so treat it as a starting point for a conversation with a clinician, not a diagnosis.' };
    },
  },
  'calorie-calculator': {
    fields: [
      { key: 'sex', label: 'Sex (for the formula)', type: 'select', def: 'm', options: [['m', 'Male'], ['f', 'Female']] },
      { key: 'age', label: 'Age', type: 'number', def: 30 },
      { key: 'units', label: 'Units', type: 'select', def: 'metric', options: [['metric', 'Metric (kg, cm)'], ['imperial', 'Imperial (lb, in)']] },
      { key: 'weight', label: 'Weight', type: 'number', def: 72 },
      { key: 'height', label: 'Height', type: 'number', def: 175 },
      { key: 'act', label: 'Activity', type: 'select', def: '1.55', options: [['1.2', 'Sedentary (desk job, little exercise)'], ['1.375', 'Light (1 to 3 workouts a week)'], ['1.55', 'Moderate (3 to 5 workouts)'], ['1.725', 'Very active (6 to 7 workouts)'], ['1.9', 'Extra active (physical job plus training)']] },
    ],
    run: (v) => {
      const [age, w, h] = [num(v, 'age'), num(v, 'weight'), num(v, 'height')];
      if (bad(age, w, h) || age <= 0 || w <= 0 || h <= 0) return err(NUM);
      const kg = str(v, 'units') === 'metric' ? w : w * 0.45359237;
      const cm = str(v, 'units') === 'metric' ? h : h * 2.54;
      const bmr = 10 * kg + 6.25 * cm - 5 * age + (str(v, 'sex') === 'm' ? 5 : -161);
      const tdee = bmr * Number(str(v, 'act'));
      return { rows: [{ label: 'Maintenance calories (TDEE)', value: `${fmt(tdee, 0)} kcal/day`, big: true }, { label: 'Basal metabolic rate (Mifflin-St Jeor)', value: `${fmt(bmr, 0)} kcal/day` }, { label: 'Lose about 0.5 kg (1 lb) a week', value: `${fmt(tdee - 500, 0)} kcal/day` }, { label: 'Gain about 0.5 kg (1 lb) a week', value: `${fmt(tdee + 500, 0)} kcal/day` }], note: 'Estimates only. Do not go below roughly 1,200 kcal a day without medical advice.' };
    },
  },
  'fuel-cost': {
    fields: [
      { key: 'dist', label: 'Trip distance', type: 'number', def: 450 },
      { key: 'unit', label: 'Units', type: 'select', def: 'l100', options: [['l100', 'km, litres per 100 km'], ['mpg-us', 'miles, US MPG'], ['mpg-uk', 'miles, imperial MPG']] },
      { key: 'eff', label: 'Fuel use (L/100 km or MPG)', type: 'number', def: 8.5 },
      { key: 'price', label: 'Fuel price per litre or gallon', type: 'number', def: 1.85 },
      { key: 'people', label: 'People sharing the cost', type: 'number', def: 1, min: 1 },
    ],
    run: (v) => {
      const [d, e, p, n] = [num(v, 'dist'), num(v, 'eff'), num(v, 'price'), Math.max(1, num(v, 'people'))];
      if (bad(d, e, p) || d <= 0 || e <= 0) return err(NUM);
      const u = str(v, 'unit');
      const fuel = u === 'l100' ? (d * e) / 100 : d / e;
      const cost = fuel * p;
      return { rows: [{ label: 'Trip cost', value: money(cost), big: true }, { label: u === 'l100' ? 'Fuel needed (litres)' : 'Fuel needed (gallons)', value: fmt(fuel, 2) }, { label: 'Cost per person', value: money(cost / n) }, { label: u === 'l100' ? 'Cost per km' : 'Cost per mile', value: money(cost / d, 3) }] };
    },
  },
  'electricity-cost': {
    fields: [
      { key: 'watts', label: 'Power (watts)', type: 'number', def: 150 },
      { key: 'hours', label: 'Hours used per day', type: 'number', def: 6 },
      { key: 'price', label: 'Price per kWh', type: 'number', def: 0.13 },
    ],
    run: (v) => {
      const [w, h, p] = [num(v, 'watts'), num(v, 'hours'), num(v, 'price')];
      if (bad(w, h, p)) return err(NUM);
      const kwh = (w / 1000) * h;
      return { rows: [{ label: 'Cost per month (30 days)', value: money(kwh * p * 30), big: true }, { label: 'Energy per day', value: `${fmt(kwh, 3)} kWh` }, { label: 'Cost per day', value: money(kwh * p, 3) }, { label: 'Cost per year', value: money(kwh * p * 365) }, { label: 'Energy per year', value: `${fmt(kwh * 365, 1)} kWh` }] };
    },
  },
};

export const U1_T: Record<string, TransformSpec> = {};

export const U1_UNITS: Record<string, CalcSpec> = {
  'speed-converter': unitSpec(SPEED, 'km/h'),
  'area-converter': unitSpec(AREA, 'm²'),
  'volume-converter': unitSpec(VOLUME, 'litre'),
};
