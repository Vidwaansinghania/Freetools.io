import { bool, fmt, num, str, type CalcResult, type CalcSpec, type FieldSpec, type TransformSpec, type Values } from './types';
import { lines, pad2, pick, rnd } from './util';

const bad = (...xs: number[]) => xs.some((x) => !Number.isFinite(x));
const err = (error: string): CalcResult => ({ error });
const DAY = 86400000;

/* =====================================================================
   Dates
   ===================================================================== */

export function parseYmd(s: string): { y: number; m: number; d: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s.trim());
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const t = new Date(Date.UTC(y, mo - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === mo - 1 && t.getUTCDate() === d ? { y, m: mo, d } : null;
}

export const utcMs = (p: { y: number; m: number; d: number }): number => Date.UTC(p.y, p.m - 1, p.d);
const daysInMonth = (y: number, m0: number): number => new Date(Date.UTC(y, m0 + 1, 0)).getUTCDate();
export const isLeap = (y: number): boolean => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;

/** Calendar difference between two dates, a <= b. Months count from a with day-of-month clamping, so 31 Jan to 1 Mar is 1 month 1 day. */
export function ymdDiff(a: { y: number; m: number; d: number }, b: { y: number; m: number; d: number }): { years: number; months: number; days: number } {
  let total = (b.y - a.y) * 12 + (b.m - a.m);
  let cand = addMonths(a, total);
  if (cand > utcMs(b)) {
    total--;
    cand = addMonths(a, total);
  }
  return { years: Math.floor(total / 12), months: total % 12, days: Math.round((utcMs(b) - cand) / DAY) };
}
export function isoWeek(ms: number): { week: number; year: number } {
  const d = new Date(ms);
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = Date.UTC(d.getUTCFullYear(), 0, 1);
  return { week: Math.ceil(((d.getTime() - yearStart) / DAY + 1) / 7), year: d.getUTCFullYear() };
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const ymdStr = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const todayStr = () => new Date().toISOString().slice(0, 10);
const longDate = (ms: number) => `${WEEKDAYS[new Date(ms).getUTCDay()]}, ${ymdStr(ms)}`;

function addMonths(p: { y: number; m: number; d: number }, n: number): number {
  const total = p.y * 12 + (p.m - 1) + n;
  const y = Math.floor(total / 12);
  const m0 = ((total % 12) + 12) % 12;
  return Date.UTC(y, m0, Math.min(p.d, daysInMonth(y, m0)));
}

/* Time zones */
const FALLBACK_ZONES = ['UTC', 'America/Vancouver', 'America/Edmonton', 'America/Toronto', 'America/Halifax', 'America/New_York', 'America/Chicago', 'America/Denver', 'America/Los_Angeles', 'America/Mexico_City', 'America/Sao_Paulo', 'Europe/London', 'Europe/Paris', 'Europe/Berlin', 'Europe/Madrid', 'Europe/Moscow', 'Africa/Cairo', 'Africa/Johannesburg', 'Asia/Dubai', 'Asia/Kolkata', 'Asia/Bangkok', 'Asia/Singapore', 'Asia/Shanghai', 'Asia/Tokyo', 'Asia/Seoul', 'Australia/Sydney', 'Pacific/Auckland'];
export const ZONES: string[] = (() => {
  try {
    const z = (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.('timeZone');
    if (z?.length) return ['UTC', ...z.filter((x) => x !== 'UTC')];
  } catch {
    /* fall through */
  }
  return FALLBACK_ZONES;
})();
const zoneOptions = (): [string, string][] => ZONES.map((z) => [z, z.replace(/_/g, ' ')]);

export function zoneOffsetMinutes(zone: string, utc: number): number {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date(utc));
  const g = (t: string) => Number(parts.find((p) => p.type === t)!.value);
  const wall = Date.UTC(g('year'), g('month') - 1, g('day'), g('hour'), g('minute'), g('second'));
  return Math.round((wall - Math.floor(utc / 1000) * 1000) / 60000);
}

export function zonedToUtc(y: number, mo: number, d: number, h: number, mi: number, zone: string): number {
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  const off1 = zoneOffsetMinutes(zone, guess);
  let utc = guess - off1 * 60000;
  const off2 = zoneOffsetMinutes(zone, utc);
  if (off2 !== off1) utc = guess - off2 * 60000;
  return utc;
}

export const fmtOffset = (min: number): string => `UTC${min < 0 ? '-' : '+'}${pad2(Math.floor(Math.abs(min) / 60))}:${pad2(Math.abs(min) % 60)}`;

export function formatInZone(utc: number, zone: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: zone, weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(utc));
}

function parseLocalInput(s: string): { y: number; m: number; d: number; h: number; mi: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(s.trim());
  return m ? { y: +m[1], m: +m[2], d: +m[3], h: +m[4], mi: +m[5] } : null;
}

const localNowInput = (offsetMs = 0): string => {
  const d = new Date(Date.now() + offsetMs);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
};
const myZone = (): string => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
};

const dur = (ms: number): string => {
  const neg = ms < 0;
  let s = Math.floor(Math.abs(ms) / 1000);
  const d = Math.floor(s / 86400);
  s -= d * 86400;
  const h = Math.floor(s / 3600);
  s -= h * 3600;
  const m = Math.floor(s / 60);
  s -= m * 60;
  return `${neg ? '-' : ''}${d ? `${d}d ` : ''}${h}h ${m}m ${s}s`;
};

/* =====================================================================
   Words and numerals
   ===================================================================== */

const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const SCALES = ['', 'thousand', 'million', 'billion', 'trillion', 'quadrillion', 'quintillion', 'sextillion', 'septillion', 'octillion', 'nonillion', 'decillion'];

function below1000(n: number, british: boolean): string {
  const parts: string[] = [];
  const h = Math.floor(n / 100);
  const r = n % 100;
  if (h) parts.push(`${ONES[h]} hundred`);
  if (r) {
    const tail = r < 20 ? ONES[r] : TENS[Math.floor(r / 10)] + (r % 10 ? `-${ONES[r % 10]}` : '');
    parts.push(h && british ? `and ${tail}` : tail);
  }
  return parts.join(' ');
}

export function intToWords(n: bigint, british = false): string {
  if (n === 0n) return 'zero';
  if (n < 0n) return 'minus ' + intToWords(-n, british);
  const groups: number[] = [];
  let m = n;
  while (m > 0n) {
    groups.push(Number(m % 1000n));
    m /= 1000n;
  }
  if (groups.length > SCALES.length) throw new Error('That number is too large to spell out (limit is just under 10^36).');
  const out: string[] = [];
  for (let i = groups.length - 1; i >= 0; i--) {
    if (!groups[i]) continue;
    let w = below1000(groups[i], british);
    if (british && i === 0 && groups.length > 1 && groups[0] < 100) w = `and ${w}`;
    out.push(SCALES[i] ? `${w} ${SCALES[i]}` : w);
  }
  return out.join(' ');
}

export function numberToWords(input: string, british: boolean): string {
  const t = input.trim().replace(/,/g, '');
  const m = /^(-)?(\d+)(?:\.(\d+))?$/.exec(t);
  if (!m) throw new Error('Enter a number such as 1234.56 or -7.');
  let s = intToWords(BigInt(m[2]), british);
  if (m[1] && s !== 'zero') s = 'minus ' + s;
  if (m[3]) s += ' point ' + Array.from(m[3], (d) => ONES[Number(d)]).join(' ');
  return s;
}

const CURRENCIES: Record<string, [string, string, string, string]> = {
  CAD: ['dollar', 'dollars', 'cent', 'cents'],
  USD: ['dollar', 'dollars', 'cent', 'cents'],
  AUD: ['dollar', 'dollars', 'cent', 'cents'],
  EUR: ['euro', 'euros', 'cent', 'cents'],
  GBP: ['pound', 'pounds', 'penny', 'pence'],
  INR: ['rupee', 'rupees', 'paisa', 'paise'],
};

export function amountToWords(input: string, cur: string, style: string): string {
  const t = input.trim().replace(/[,$\s]/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(t)) throw new Error('Enter an amount with at most two decimals, such as 1234.56.');
  const [whole, cents = ''] = t.split('.');
  const c = Number((cents + '00').slice(0, 2));
  const [one, many, centOne, centMany] = CURRENCIES[cur];
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  const w = BigInt(whole);
  const words = intToWords(w, false);
  if (style === 'cheque') return `${cap(words)} and ${String(c).padStart(2, '0')}/100 ${many}`;
  const main = `${words} ${w === 1n ? one : many}`;
  const sub = c ? `${intToWords(BigInt(c))} ${c === 1 ? centOne : centMany}` : '';
  return cap(w === 0n && sub ? sub : sub ? `${main} and ${sub}` : main) + (style === 'only' ? ' only' : '');
}

const ROMAN: [number, string][] = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
export function toRoman(n: number): string {
  if (!Number.isInteger(n) || n < 1 || n > 3999) throw new Error('Roman numerals cover 1 to 3999.');
  let out = '';
  for (const [v, s] of ROMAN) while (n >= v) (out += s, (n -= v));
  return out;
}
export function fromRoman(s: string): number {
  const t = s.trim().toUpperCase();
  if (!/^[MDCLXVI]+$/.test(t)) throw new Error('Use only the letters M, D, C, L, X, V and I.');
  let n = 0;
  const val: Record<string, number> = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
  for (let i = 0; i < t.length; i++) {
    const a = val[t[i]];
    const b = val[t[i + 1]] ?? 0;
    n += a < b ? -a : a;
  }
  if (toRoman(n) !== t) throw new Error(`"${s}" is not a standard Roman numeral. Did you mean ${n > 0 && n < 4000 ? toRoman(n) : 'something else'}?`);
  return n;
}

/* =====================================================================
   Expression evaluator (no eval, so it works under the page's CSP)
   ===================================================================== */

export function evaluate(expr: string, degrees = true, ans = 0): number {
  const src = expr.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/π/g, 'pi').replace(/√/g, 'sqrt');
  let i = 0;
  const peek = () => src[i];
  const ws = () => {
    while (src[i] === ' ' || src[i] === '\t') i++;
  };
  const toRad = (x: number) => (degrees ? (x * Math.PI) / 180 : x);
  const fromRad = (x: number) => (degrees ? (x * 180) / Math.PI : x);
  const fact = (n: number) => {
    if (!Number.isInteger(n) || n < 0 || n > 170) throw new Error('Factorial needs a whole number from 0 to 170.');
    let r = 1;
    for (let k = 2; k <= n; k++) r *= k;
    return r;
  };
  const FN: Record<string, (x: number) => number> = {
    sin: (x) => Math.sin(toRad(x)), cos: (x) => Math.cos(toRad(x)), tan: (x) => Math.tan(toRad(x)),
    asin: (x) => fromRad(Math.asin(x)), acos: (x) => fromRad(Math.acos(x)), atan: (x) => fromRad(Math.atan(x)),
    sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh, sqrt: Math.sqrt, cbrt: Math.cbrt, ln: Math.log, log: Math.log10, log10: Math.log10, log2: Math.log2,
    exp: Math.exp, abs: Math.abs, floor: Math.floor, ceil: Math.ceil, round: Math.round, trunc: Math.trunc, sign: Math.sign, fact, factorial: fact,
  };
  const CONST: Record<string, number> = { pi: Math.PI, e: Math.E, tau: 2 * Math.PI, phi: (1 + Math.sqrt(5)) / 2, ans };

  function primary(): number {
    ws();
    const c = peek();
    if (c === '(') {
      i++;
      const v = additive();
      ws();
      if (peek() !== ')') throw new Error('A closing parenthesis is missing.');
      i++;
      return v;
    }
    const num = /^(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/.exec(src.slice(i));
    if (num) {
      i += num[0].length;
      return Number(num[0]);
    }
    const id = /^[A-Za-z_][A-Za-z0-9_]*/.exec(src.slice(i));
    if (id) {
      const name = id[0].toLowerCase();
      i += id[0].length;
      ws();
      if (peek() === '(' && FN[name]) {
        i++;
        const arg = additive();
        ws();
        if (peek() !== ')') throw new Error(`Close the parenthesis after ${name}(.`);
        i++;
        return FN[name](arg);
      }
      if (name in CONST) return CONST[name];
      if (FN[name]) return FN[name](unary());
      throw new Error(`Unknown name "${id[0]}".`);
    }
    throw new Error(c === undefined ? 'The expression ends too early.' : `Unexpected "${c}".`);
  }
  function postfix(): number {
    let v = primary();
    for (;;) {
      ws();
      if (peek() === '!') {
        i++;
        v = fact(v);
      } else if (peek() === '%' && !/^%\s*[\d(A-Za-z.]/.test(src.slice(i))) {
        i++;
        v /= 100;
      } else return v;
    }
  }
  function power(): number {
    const base = postfix();
    ws();
    if (peek() === '^' || (peek() === '*' && src[i + 1] === '*')) {
      i += peek() === '^' ? 1 : 2;
      return base ** unary();
    }
    return base;
  }
  function unary(): number {
    ws();
    if (peek() === '-') {
      i++;
      return -unary();
    }
    if (peek() === '+') {
      i++;
      return unary();
    }
    return power();
  }
  function multiplicative(): number {
    let v = unary();
    for (;;) {
      ws();
      const c = peek();
      if (c === '*' && src[i + 1] !== '*') {
        i++;
        v *= unary();
      } else if (c === '/') {
        i++;
        v /= unary();
      } else if (c === '%') {
        i++;
        v %= unary();
      } else if (c === '(' || (c !== undefined && /[A-Za-z]/.test(c))) {
        v *= unary(); // implicit multiplication such as 2(3+4) or 2pi
      } else return v;
    }
  }
  function additive(): number {
    let v = multiplicative();
    for (;;) {
      ws();
      if (peek() === '+') {
        i++;
        v += multiplicative();
      } else if (peek() === '-') {
        i++;
        v -= multiplicative();
      } else return v;
    }
  }
  const out = additive();
  ws();
  if (i < src.length) throw new Error(`Unexpected "${src[i]}".`);
  return out;
}

/* =====================================================================
   Specs
   ===================================================================== */

const NAMES_F = ['Ava', 'Noor', 'Mei', 'Sofia', 'Amara', 'Priya', 'Chloé', 'Yuki', 'Isabella', 'Fatima', 'Elena', 'Zoe', 'Hana', 'Layla', 'Maya', 'Olivia', 'Aaliyah', 'Ingrid', 'Camila', 'Nadia', 'Tara', 'Leila', 'Anya', 'Grace', 'Jasmine'];
const NAMES_M = ['Liam', 'Arjun', 'Kenji', 'Mateo', 'Omar', 'Noah', 'Ethan', 'Samir', 'Lucas', 'Hiro', 'Daniel', 'Kwame', 'Felix', 'Rohan', 'Andre', 'Mohammed', 'Sven', 'Diego', 'Theo', 'Ravi', 'Jonas', 'Ali', 'Marcus', 'Yusuf', 'Ben'];
const NAMES_L = ['Singh', 'Nguyen', 'Tanaka', 'Garcia', 'Okafor', 'Müller', 'Khan', 'Silva', 'Chen', 'Patel', 'Johnson', 'Rossi', 'Kim', 'Haddad', 'Larsen', 'Dubois', 'Ivanov', 'Mensah', 'Fernandez', 'Sato', 'Murphy', 'Cohen', 'Lopez', 'Wong', 'Novak', 'Brown', 'Gupta', 'Ahmed', 'Smith', 'Costa'];

const rangeNum = (v: Values, k: string) => num(v, k);

function dateDiff(v: Values): CalcResult {
  const a = parseYmd(str(v, 'a'));
  const b = parseYmd(str(v, 'b'));
  if (!a || !b) return err('Pick both dates.');
  let [x, y] = [a, b];
  let sign = '';
  if (utcMs(a) > utcMs(b)) [x, y, sign] = [b, a, '-'];
  const d = ymdDiff(x, y);
  const days = Math.round((utcMs(y) - utcMs(x)) / DAY) + (bool(v, 'inc') ? 1 : 0);
  return {
    rows: [
      { label: 'Difference', value: `${sign}${d.years} years, ${d.months} months, ${d.days} days`, big: true },
      { label: 'Total days', value: `${sign}${fmt(days, 0)}` },
      { label: 'Weeks and days', value: `${sign}${Math.floor(days / 7)} weeks, ${days % 7} days` },
      { label: 'Total months', value: `${sign}${d.years * 12 + d.months} months and ${d.days} days` },
      { label: 'Hours', value: `${sign}${fmt(days * 24, 0)}` },
      { label: 'Weekdays', value: `${longDate(utcMs(a))}  to  ${longDate(utcMs(b))}` },
    ],
  };
}

function workingDays(v: Values): CalcResult {
  const a = parseYmd(str(v, 'a'));
  if (!a) return err('Pick a start date.');
  const wk = str(v, 'weekend');
  const weekend = new Set(wk === 'fri-sat' ? [5, 6] : wk === 'sun' ? [0] : wk === 'none' ? [] : [0, 6]);
  const holidays = new Set(lines(str(v, 'hol')).map((l) => l.trim()).filter((l) => parseYmd(l)).map((l) => ymdStr(utcMs(parseYmd(l)!))));
  const isWork = (ms: number) => !weekend.has(new Date(ms).getUTCDay()) && !holidays.has(ymdStr(ms));
  if (str(v, 'mode') === 'add') {
    const n = Math.round(num(v, 'n'));
    if (!Number.isInteger(n) || Math.abs(n) > 100000) return err('Enter a whole number of working days.');
    let cur = utcMs(a);
    let left = Math.abs(n);
    const step = n < 0 ? -1 : 1;
    while (left > 0) {
      cur += step * DAY;
      if (isWork(cur)) left--;
    }
    return { rows: [{ label: `${Math.abs(n)} working days ${n < 0 ? 'before' : 'after'} the start`, value: longDate(cur), big: true }, { label: 'Calendar days apart', value: String(Math.round(Math.abs(cur - utcMs(a)) / DAY)) }] };
  }
  const b = parseYmd(str(v, 'b'));
  if (!b) return err('Pick an end date.');
  let [s, e] = [utcMs(a), utcMs(b)];
  if (s > e) [s, e] = [e, s];
  let work = 0;
  let total = 0;
  for (let t = s; t <= e; t += DAY) {
    total++;
    if (isWork(t)) work++;
  }
  if (!bool(v, 'inc')) {
    if (isWork(s)) work--;
    total--;
  }
  return { rows: [{ label: 'Working days', value: String(Math.max(0, work)), big: true }, { label: 'Calendar days', value: String(Math.max(0, total)) }, { label: 'Weekend days and holidays skipped', value: String(Math.max(0, total) - Math.max(0, work)) }] };
}

function tzConvert(v: Values): CalcResult {
  const p = parseLocalInput(str(v, 'when'));
  if (!p) return err('Pick a date and time.');
  const from = str(v, 'from');
  const utc = zonedToUtc(p.y, p.m, p.d, p.h, p.mi, from);
  const rows = [str(v, 'to'), str(v, 'to2')].filter(Boolean).map((z, i) => ({ label: `${z.replace(/_/g, ' ')} (${fmtOffset(zoneOffsetMinutes(z, utc))})`, value: formatInZone(utc, z), big: i === 0 }));
  rows.push({ label: `In ${from.replace(/_/g, ' ')} (${fmtOffset(zoneOffsetMinutes(from, utc))})`, value: formatInZone(utc, from), big: false });
  rows.push({ label: 'UTC', value: new Date(utc).toISOString().replace('T', ' ').slice(0, 16), big: false });
  return { rows };
}

function runningPace(v: Values): CalcResult {
  const [d, h, m, s] = [num(v, 'dist'), num(v, 'h'), num(v, 'm'), num(v, 's')];
  if (bad(d, h, m, s) || d <= 0) return err('Enter a distance above zero and a time.');
  const sec = h * 3600 + m * 60 + s;
  if (sec <= 0) return err('Enter a time above zero.');
  const km = str(v, 'unit') === 'km' ? d : d * 1.609344;
  const perKm = sec / km;
  const mmss = (x: number) => `${Math.floor(x / 60)}:${pad2(Math.round(x % 60) === 60 ? 59 : Math.round(x % 60))}`;
  const hms = (x: number) => `${Math.floor(x / 3600)}:${pad2(Math.floor((x % 3600) / 60))}:${pad2(Math.round(x % 60) === 60 ? 59 : Math.round(x % 60))}`;
  return {
    rows: [
      { label: 'Pace per km', value: `${mmss(perKm)} /km`, big: true },
      { label: 'Pace per mile', value: `${mmss(perKm * 1.609344)} /mi` },
      { label: 'Speed', value: `${fmt(3600 / perKm, 2)} km/h  (${fmt(3600 / perKm / 1.609344, 2)} mph)` },
    ],
    table: [['Race', 'Distance', 'Finish time at this pace'], ...([['5K', 5], ['10K', 10], ['15K', 15], ['Half marathon', 21.0975], ['Marathon', 42.195]] as [string, number][]).map(([n, k]) => [n, `${k} km`, hms(perKm * k)])],
  };
}

export const U2_C: Record<string, CalcSpec> = {
  'date-difference': {
    fields: [
      { key: 'a', label: 'From', type: 'date', def: '2026-01-01' },
      { key: 'b', label: 'To', type: 'date', def: todayStr() },
      { key: 'inc', label: 'Count the end date too', type: 'check', def: false },
    ],
    run: dateDiff,
  },
  'working-days': {
    fields: [
      { key: 'mode', label: 'Find', type: 'select', def: 'between', options: [['between', 'Working days between two dates'], ['add', 'Date after N working days']] },
      { key: 'a', label: 'Start date', type: 'date', def: todayStr() },
      { key: 'b', label: 'End date (between mode)', type: 'date', def: ymdStr(Date.now() + 30 * DAY) },
      { key: 'n', label: 'Working days to add (negative goes back)', type: 'number', def: 10 },
      { key: 'weekend', label: 'Weekend', type: 'select', def: 'sat-sun', options: [['sat-sun', 'Saturday and Sunday'], ['fri-sat', 'Friday and Saturday'], ['sun', 'Sunday only'], ['none', 'No weekend']] },
      { key: 'inc', label: 'Include the start date (between mode)', type: 'check', def: true },
      { key: 'hol', label: 'Holidays to skip (YYYY-MM-DD, one per line)', type: 'area', def: '', rows: 3 },
    ],
    run: workingDays,
  },
  'add-days': {
    fields: [
      { key: 'date', label: 'Start date', type: 'date', def: todayStr() },
      { key: 'op', label: 'Operation', type: 'select', def: '+', options: [['+', 'Add'], ['-', 'Subtract']] },
      { key: 'n', label: 'Amount', type: 'number', def: 90 },
      { key: 'unit', label: 'Unit', type: 'select', def: 'days', options: [['days', 'Days'], ['weeks', 'Weeks'], ['months', 'Months'], ['years', 'Years']] },
    ],
    run: (v) => {
      const p = parseYmd(str(v, 'date'));
      const n = num(v, 'n');
      if (!p || bad(n) || !Number.isInteger(n)) return err('Pick a date and enter a whole number.');
      const k = str(v, 'op') === '-' ? -n : n;
      const u = str(v, 'unit');
      const ms = u === 'days' ? utcMs(p) + k * DAY : u === 'weeks' ? utcMs(p) + k * 7 * DAY : addMonths(p, u === 'months' ? k : k * 12);
      return { rows: [{ label: 'Result', value: longDate(ms), big: true }, { label: 'Days from the start', value: fmt(Math.round((ms - utcMs(p)) / DAY), 0) }, { label: 'Week number (ISO)', value: String(isoWeek(ms).week) }] };
    },
  },
  'week-number': {
    fields: [{ key: 'date', label: 'Date', type: 'date', def: todayStr() }],
    run: (v) => {
      const p = parseYmd(str(v, 'date'));
      if (!p) return err('Pick a date.');
      const ms = utcMs(p);
      const iso = isoWeek(ms);
      const jan1 = Date.UTC(p.y, 0, 1);
      const doy = Math.round((ms - jan1) / DAY) + 1;
      const usWeek = Math.floor((doy - 1 + new Date(jan1).getUTCDay()) / 7) + 1;
      return { rows: [{ label: 'ISO week', value: `Week ${iso.week} of ${iso.year}`, big: true }, { label: 'US week (Sunday start)', value: `Week ${usWeek}` }, { label: 'Day of the year', value: `${doy} of ${isLeap(p.y) ? 366 : 365}` }, { label: 'Quarter', value: `Q${Math.ceil(p.m / 3)}` }, { label: 'Weekday', value: WEEKDAYS[new Date(ms).getUTCDay()] }, { label: 'Days left in the year', value: String((isLeap(p.y) ? 366 : 365) - doy) }, { label: 'ISO week date', value: `${iso.year}-W${pad2(iso.week)}-${new Date(ms).getUTCDay() || 7}` }] };
    },
  },
  'age-calculator': {
    fields: [
      { key: 'dob', label: 'Date of birth', type: 'date', def: '2000-06-15' },
      { key: 'asof', label: 'Age on', type: 'date', def: todayStr() },
    ],
    run: (v) => {
      const a = parseYmd(str(v, 'dob'));
      const b = parseYmd(str(v, 'asof'));
      if (!a || !b) return err('Pick both dates.');
      if (utcMs(a) > utcMs(b)) return err('The birth date is after the date you are measuring to.');
      const d = ymdDiff(a, b);
      const days = Math.round((utcMs(b) - utcMs(a)) / DAY);
      let next = Date.UTC(b.y, a.m - 1, a.d);
      if (a.m === 2 && a.d === 29 && !isLeap(b.y)) next = Date.UTC(b.y, 2, 1);
      if (next < utcMs(b)) {
        const y = b.y + 1;
        next = a.m === 2 && a.d === 29 && !isLeap(y) ? Date.UTC(y, 2, 1) : Date.UTC(y, a.m - 1, a.d);
      }
      return { rows: [{ label: 'Age', value: `${d.years} years, ${d.months} months, ${d.days} days`, big: true }, { label: 'Total days lived', value: fmt(days, 0) }, { label: 'Total weeks', value: fmt(Math.floor(days / 7), 0) }, { label: 'Total months', value: String(d.years * 12 + d.months) }, { label: 'Next birthday', value: `${longDate(next)} (in ${Math.round((next - utcMs(b)) / DAY)} days)` }, { label: 'Born on a', value: WEEKDAYS[new Date(utcMs(a)).getUTCDay()] }] };
    },
  },
  'time-zone-converter': {
    fields: [
      { key: 'when', label: 'Date and time', type: 'datetime-local', def: localNowInput() },
      { key: 'from', label: 'Time zone of that time', type: 'select', def: ZONES.includes(myZone()) ? myZone() : 'UTC', options: zoneOptions() },
      { key: 'to', label: 'Convert to', type: 'select', def: ZONES.includes('Europe/Paris') ? 'Europe/Paris' : 'UTC', options: zoneOptions() },
      { key: 'to2', label: 'And also to (optional)', type: 'select', def: ZONES.includes('Asia/Kolkata') ? 'Asia/Kolkata' : '', options: [['', 'None'], ...zoneOptions()] },
    ],
    run: tzConvert,
  },
  'iso-8601': {
    fields: [
      { key: 'when', label: 'Date and time (local to the zone below)', type: 'datetime-local', def: localNowInput() },
      { key: 'zone', label: 'Zone', type: 'select', def: ZONES.includes(myZone()) ? myZone() : 'UTC', options: zoneOptions() },
    ],
    run: (v) => {
      const p = parseLocalInput(str(v, 'when'));
      if (!p) return err('Pick a date and time.');
      const zone = str(v, 'zone');
      const utc = zonedToUtc(p.y, p.m, p.d, p.h, p.mi, zone);
      const off = zoneOffsetMinutes(zone, utc);
      const wall = new Date(utc + off * 60000).toISOString().slice(0, 16);
      const iso = new Date(utc).toISOString();
      const wk = isoWeek(utc + off * 60000);
      const wd = new Date(utc + off * 60000).getUTCDay() || 7;
      const doy = Math.round((Date.UTC(p.y, p.m - 1, p.d) - Date.UTC(p.y, 0, 1)) / DAY) + 1;
      return { rows: [
        { label: 'ISO 8601 with offset', value: `${wall}:00${off === 0 ? 'Z' : fmtOffset(off).slice(3)}`, big: true },
        { label: 'UTC', value: iso },
        { label: 'Date only', value: wall.slice(0, 10) },
        { label: 'Week date', value: `${wk.year}-W${pad2(wk.week)}-${wd}` },
        { label: 'Ordinal date', value: `${p.y}-${String(doy).padStart(3, '0')}` },
        { label: 'Basic format (UTC)', value: iso.replace(/[-:]/g, '').replace(/\.\d+/, '') },
        { label: 'Unix seconds', value: String(Math.floor(utc / 1000)) },
        { label: 'Unix milliseconds', value: String(utc) },
        { label: 'RFC 2822 / HTTP date', value: new Date(utc).toUTCString() },
      ] };
    },
  },
  'relative-time': {
    fields: [{ key: 'when', label: 'Date and time (your local time)', type: 'datetime-local', def: localNowInput(-3 * DAY - 4 * 3600000) }],
    run: (v) => {
      const p = parseLocalInput(str(v, 'when'));
      if (!p) return err('Pick a date and time.');
      const target = new Date(p.y, p.m - 1, p.d, p.h, p.mi).getTime();
      const diff = target - Date.now();
      const abs = Math.abs(diff) / 1000;
      const units: [Intl.RelativeTimeFormatUnit, number][] = [['year', 31557600], ['month', 2629800], ['week', 604800], ['day', 86400], ['hour', 3600], ['minute', 60], ['second', 1]];
      const [u, secs] = units.find(([, s]) => abs >= s) ?? units[units.length - 1];
      const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
      return { rows: [{ label: 'In words', value: rtf.format(Math.round(diff / 1000 / secs), u), big: true }, { label: 'Exact', value: `${diff < 0 ? '' : 'in '}${dur(Math.abs(diff))}${diff < 0 ? ' ago' : ''}` }, { label: 'Total hours', value: fmt(diff / 3600000, 2) }, { label: 'Total days', value: fmt(diff / DAY, 3) }] };
    },
  },
  'duration-calculator': {
    fields: [
      { key: 'a', label: 'Start', type: 'datetime-local', def: localNowInput(-2 * DAY) },
      { key: 'b', label: 'End', type: 'datetime-local', def: localNowInput() },
    ],
    run: (v) => {
      const [a, b] = [parseLocalInput(str(v, 'a')), parseLocalInput(str(v, 'b'))];
      if (!a || !b) return err('Pick both date and times.');
      const ms = new Date(b.y, b.m - 1, b.d, b.h, b.mi).getTime() - new Date(a.y, a.m - 1, a.d, a.h, a.mi).getTime();
      return { rows: [{ label: 'Duration', value: dur(ms), big: true }, { label: 'Total hours', value: fmt(ms / 3600000, 3) }, { label: 'Total minutes', value: fmt(ms / 60000, 1) }, { label: 'Total seconds', value: fmt(ms / 1000, 0) }, { label: 'Total days', value: fmt(ms / DAY, 4) }] };
    },
  },
  'time-calculator': {
    fields: [
      ...['d1', 'h1', 'm1', 's1'].map((k, i) => ({ key: k, label: ['Days', 'Hours', 'Minutes', 'Seconds'][i] + ' (first)', type: 'number' as const, def: [0, 7, 45, 0][i] })),
      { key: 'op', label: 'Operation', type: 'select', def: '+', options: [['+', 'Add'], ['-', 'Subtract']] },
      ...['d2', 'h2', 'm2', 's2'].map((k, i) => ({ key: k, label: ['Days', 'Hours', 'Minutes', 'Seconds'][i] + ' (second)', type: 'number' as const, def: [0, 2, 30, 0][i] })),
    ],
    run: (v) => {
      const ms = (p: string) => (num(v, `d${p}`) * 86400 + num(v, `h${p}`) * 3600 + num(v, `m${p}`) * 60 + num(v, `s${p}`)) * 1000;
      const [x, y] = [ms('1'), ms('2')];
      if (bad(x, y)) return err('Fill in every field, using 0 where needed.');
      const r = str(v, 'op') === '+' ? x + y : x - y;
      return { rows: [{ label: 'Result', value: dur(r), big: true }, { label: 'In hours', value: fmt(r / 3600000, 4) }, { label: 'In minutes', value: fmt(r / 60000, 2) }, { label: 'In seconds', value: fmt(r / 1000, 0) }] };
    },
  },
  'running-pace': {
    fields: [
      { key: 'dist', label: 'Distance', type: 'number', def: 10 },
      { key: 'unit', label: 'Unit', type: 'select', def: 'km', options: [['km', 'Kilometres'], ['mi', 'Miles']] },
      { key: 'h', label: 'Hours', type: 'number', def: 0 },
      { key: 'm', label: 'Minutes', type: 'number', def: 52 },
      { key: 's', label: 'Seconds', type: 'number', def: 30 },
    ],
    run: runningPace,
  },
  'random-number': {
    generate: true,
    fields: [
      { key: 'min', label: 'Minimum', type: 'number', def: 1 },
      { key: 'max', label: 'Maximum', type: 'number', def: 100 },
      { key: 'count', label: 'How many', type: 'number', def: 5, min: 1, max: 1000 },
      { key: 'dec', label: 'Decimal places (0 for whole numbers)', type: 'number', def: 0, min: 0, max: 10 },
      { key: 'uniq', label: 'No repeats', type: 'check', def: false },
    ],
    run: (v) => {
      const [lo, hi] = [rangeNum(v, 'min'), rangeNum(v, 'max')];
      const count = Math.min(1000, Math.max(1, Math.floor(num(v, 'count') || 1)));
      const dec = Math.min(10, Math.max(0, Math.floor(num(v, 'dec') || 0)));
      if (bad(lo, hi) || lo > hi) return err('The minimum must not be above the maximum.');
      const scale = 10 ** dec;
      const a = Math.ceil(lo * scale);
      const b = Math.floor(hi * scale);
      const span = b - a + 1;
      if (span < 1) return err('No value fits between those limits at this precision.');
      if (bool(v, 'uniq') && count > span) return err(`Only ${fmt(span, 0)} different values fit in that range.`);
      const out: number[] = [];
      const seen = new Set<number>();
      while (out.length < count) {
        const x = a + rnd(span);
        if (bool(v, 'uniq') && seen.has(x)) continue;
        seen.add(x);
        out.push(x / scale);
      }
      return { code: out.map((x) => x.toFixed(dec)).join('\n'), codeLabel: 'Random numbers', rows: out.length === 1 ? [{ label: 'Result', value: out[0].toFixed(dec), big: true }] : undefined, note: 'Numbers come from the browser’s cryptographic random source.' };
    },
  },
  'random-color': {
    generate: true,
    fields: [
      { key: 'count', label: 'How many', type: 'number', def: 8, min: 1, max: 100 },
      { key: 'fmt', label: 'Format', type: 'select', def: 'hex', options: [['hex', 'Hex'], ['rgb', 'rgb()'], ['hsl', 'hsl()']] },
    ],
    run: (v) => {
      const count = Math.min(100, Math.max(1, Math.floor(num(v, 'count') || 1)));
      const cols = Array.from({ length: count }, () => ({ r: rnd(256), g: rnd(256), b: rnd(256) }));
      const hex = cols.map((c) => '#' + [c.r, c.g, c.b].map((x) => x.toString(16).padStart(2, '0')).join(''));
      const f = str(v, 'fmt');
      const text = cols.map((c, i) => {
        if (f === 'hex') return hex[i];
        if (f === 'rgb') return `rgb(${c.r}, ${c.g}, ${c.b})`;
        const [r, g, b] = [c.r / 255, c.g / 255, c.b / 255];
        const mx = Math.max(r, g, b);
        const mn = Math.min(r, g, b);
        const l = (mx + mn) / 2;
        const d = mx - mn;
        const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
        const h = d === 0 ? 0 : mx === r ? ((g - b) / d + (g < b ? 6 : 0)) * 60 : mx === g ? ((b - r) / d + 2) * 60 : ((r - g) / d + 4) * 60;
        return `hsl(${Math.round(h)}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%)`;
      });
      return { swatches: hex, code: text.join('\n'), codeLabel: 'Colors' };
    },
  },
  'random-name': {
    generate: true,
    fields: [
      { key: 'count', label: 'How many', type: 'number', def: 10, min: 1, max: 200 },
      { key: 'style', label: 'Names from', type: 'select', def: 'any', options: [['any', 'Mixed'], ['f', 'Feminine first names'], ['m', 'Masculine first names']] },
      { key: 'last', label: 'Include a last name', type: 'check', def: true },
    ],
    run: (v) => {
      const count = Math.min(200, Math.max(1, Math.floor(num(v, 'count') || 1)));
      const pool = str(v, 'style') === 'f' ? NAMES_F : str(v, 'style') === 'm' ? NAMES_M : [...NAMES_F, ...NAMES_M];
      return { code: Array.from({ length: count }, () => `${pick(pool)}${bool(v, 'last') ? ' ' + pick(NAMES_L) : ''}`).join('\n'), codeLabel: 'Names', note: 'Made-up combinations for test data. They are not real people.' };
    },
  },
  'random-picker': {
    generate: true,
    fields: [
      { key: 'items', label: 'Options (one per line)', type: 'area', def: 'Pizza\nSushi\nTacos\nCurry\nSalad', rows: 6 },
      { key: 'count', label: 'How many to pick', type: 'number', def: 1, min: 1, max: 100 },
    ],
    run: (v) => {
      const items = lines(str(v, 'items')).map((l) => l.trim()).filter(Boolean);
      if (!items.length) return err('Add at least one option.');
      const count = Math.min(items.length, Math.max(1, Math.floor(num(v, 'count') || 1)));
      const pool = [...items];
      const out: string[] = [];
      for (let k = 0; k < count; k++) out.push(pool.splice(rnd(pool.length), 1)[0]);
      return { rows: out.map((x, i) => ({ label: count === 1 ? 'Winner' : `Pick ${i + 1}`, value: x, big: count === 1 })) };
    },
  },
  'dice-coin': {
    generate: true,
    fields: [
      { key: 'mode', label: 'Roll', type: 'select', def: 'dice', options: [['dice', 'Dice'], ['coin', 'Coin']] },
      { key: 'n', label: 'How many dice or flips', type: 'number', def: 2, min: 1, max: 100 },
      { key: 'sides', label: 'Sides per die', type: 'select', def: '6', options: ['4', '6', '8', '10', '12', '20', '100'].map((x) => [x, `d${x}`]) },
    ],
    run: (v) => {
      const n = Math.min(100, Math.max(1, Math.floor(num(v, 'n') || 1)));
      if (str(v, 'mode') === 'coin') {
        const flips = Array.from({ length: n }, () => (rnd(2) ? 'Heads' : 'Tails'));
        const heads = flips.filter((f) => f === 'Heads').length;
        return { rows: [{ label: n === 1 ? 'Result' : 'Flips', value: flips.join(', '), big: true }, { label: 'Heads', value: String(heads) }, { label: 'Tails', value: String(n - heads) }] };
      }
      const sides = Number(str(v, 'sides'));
      const rolls = Array.from({ length: n }, () => rnd(sides) + 1);
      return { rows: [{ label: 'Rolls', value: rolls.join(', '), big: true }, { label: 'Total', value: String(rolls.reduce((a, b) => a + b, 0)) }, { label: 'Highest', value: String(Math.max(...rolls)) }, { label: 'Lowest', value: String(Math.min(...rolls)) }] };
    },
  },
};

const dirField = (a: string, b: string): FieldSpec => ({ key: 'mode', label: 'Direction', type: 'select', def: 'enc', options: [['enc', a], ['dec', b]] });

export const U2_T: Record<string, TransformSpec> = {
  'roman-numerals': {
    inputLabel: 'Number or Roman numeral',
    rows: 3,
    sample: '1994',
    note: undefined,
    run: (i) => {
      const t = i.trim();
      if (!t) return '';
      return /^\d+$/.test(t) ? toRoman(Number(t)) : String(fromRoman(t));
    },
  } as TransformSpec,
  'number-to-words': {
    inputLabel: 'Number',
    rows: 2,
    sample: '1234567.89',
    fields: [{ key: 'uk', label: 'British style ("one hundred and one")', type: 'check', def: false }],
    run: (i, v) => (i.trim() ? numberToWords(i, bool(v, 'uk')) : ''),
  },
  'amount-in-words': {
    inputLabel: 'Amount',
    rows: 2,
    sample: '1234.56',
    fields: [
      { key: 'cur', label: 'Currency', type: 'select', def: 'CAD', options: [['CAD', 'Canadian dollars'], ['USD', 'US dollars'], ['AUD', 'Australian dollars'], ['EUR', 'Euros'], ['GBP', 'British pounds'], ['INR', 'Indian rupees']] },
      { key: 'style', label: 'Style', type: 'select', def: 'cheque', options: [['cheque', 'Cheque: "… and 56/100 dollars"'], ['legal', 'Full words: "… and fifty-six cents"'], ['only', 'Full words with "only"']] },
    ],
    run: (i, v) => (i.trim() ? amountToWords(i, str(v, 'cur'), str(v, 'style')) : ''),
  },
  'scientific-calculator': {
    inputLabel: 'Expressions, one per line (ans = previous result)',
    rows: 6,
    sample: 'sin(30) + cos(60)\n2^10 / 4\nsqrt(144) * 3!\nln(e^2)\n(5 + 3) * 2.5\nans * 2',
    outputLabel: 'Results',
    fields: [{ key: 'deg', label: 'Angles in', type: 'select', def: 'deg', options: [['deg', 'Degrees'], ['rad', 'Radians']] }],
    run: (i, v) => {
      let ans = 0;
      const out: string[] = [];
      for (const raw of lines(i)) {
        const l = raw.trim();
        if (!l) {
          out.push('');
          continue;
        }
        try {
          const r = evaluate(l, str(v, 'deg') === 'deg', ans);
          ans = r;
          out.push(`${l} = ${Number.isFinite(r) ? Number(r.toPrecision(14)).toString() : r > 0 ? '∞' : r < 0 ? '-∞' : 'undefined'}`);
        } catch (e) {
          out.push(`${l} = error: ${e instanceof Error ? e.message : 'invalid'}`);
        }
      }
      return out.join('\n');
    },
  },
};

export { dirField };
