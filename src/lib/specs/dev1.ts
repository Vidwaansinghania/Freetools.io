import { bool, num, str, type CalcSpec, type FieldSpec, type TransformSpec, type Values } from './types';
import { escapeRegex, fromHex, fromUtf8, lines, toHex, utf8 } from './util';

const dir = (a: string, b: string): FieldSpec => ({
  key: 'mode',
  label: 'Direction',
  type: 'select',
  def: 'enc',
  options: [
    ['enc', a],
    ['dec', b],
  ],
});

/* ---------- Encoders ---------- */

const SEPS: [string, string][] = [
  ['space', 'Space'],
  ['none', 'None'],
  ['comma', 'Comma'],
  ['newline', 'New line'],
];
const sepOf = (k: string) => ({ space: ' ', none: '', comma: ', ', newline: '\n' })[k] ?? ' ';

export function hexEncode(text: string, sep: string, upper: boolean, prefix: string): string {
  const parts = Array.from(utf8(text), (b) => prefix + b.toString(16).padStart(2, '0'));
  const out = parts.join(sepOf(sep));
  return upper ? out.toUpperCase().replace(/X/g, 'x') : out;
}

export function hexDecode(hex: string): string {
  return fromUtf8(fromHex(hex.replace(/0x|\\x/gi, '')));
}

export function textToBinary(text: string, base: 2 | 8 | 10, sep: string): string {
  const width = base === 2 ? 8 : base === 8 ? 3 : 1;
  return Array.from(utf8(text), (b) => b.toString(base).padStart(width, '0')).join(sepOf(sep));
}

export function binaryToText(s: string, base: 2 | 8 | 10): string {
  const tokens = s.trim().split(/[\s,]+/).filter(Boolean);
  const bytes: number[] = [];
  const src = tokens.length === 1 && base === 2 && tokens[0].length > 8 ? tokens[0].match(/.{1,8}/g)! : tokens;
  for (const t of src) {
    const n = parseInt(t, base);
    if (Number.isNaN(n) || n < 0 || n > 255) throw new Error(`"${t}" is not a valid base-${base} byte.`);
    bytes.push(n);
  }
  return fromUtf8(new Uint8Array(bytes));
}

export function toUnicodeEscapes(text: string, all: boolean, style: string): string {
  let out = '';
  for (const ch of text) {
    const cp = ch.codePointAt(0)!;
    if (!all && cp < 128) {
      out += ch;
      continue;
    }
    if (style === 'braces') out += `\\u{${cp.toString(16)}}`;
    else if (style === 'html') out += `&#x${cp.toString(16)};`;
    else if (style === 'css') out += `\\${cp.toString(16)} `;
    else if (cp > 0xffff) {
      const v = cp - 0x10000;
      out += `\\u${(0xd800 + (v >> 10)).toString(16)}\\u${(0xdc00 + (v & 0x3ff)).toString(16)}`;
    } else out += `\\u${cp.toString(16).padStart(4, '0')}`;
  }
  return out;
}

export function fromUnicodeEscapes(s: string): string {
  return s
    .replace(/\\u\{([0-9a-fA-F]+)\}/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/\\([0-9a-fA-F]{1,6}) ?/g, (m, h) => {
      const cp = parseInt(h, 16);
      return cp <= 0x10ffff ? String.fromCodePoint(cp) : m;
    });
}

const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export function base32Encode(bytes: Uint8Array, pad = true): string {
  let bits = 0;
  let val = 0;
  let out = '';
  for (const b of bytes) {
    val = (val << 8) | b;
    bits += 8;
    while (bits >= 5) {
      out += B32[(val >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += B32[(val << (5 - bits)) & 31];
  if (pad) while (out.length % 8) out += '=';
  return out;
}

export function base32Decode(s: string): Uint8Array {
  const clean = s.toUpperCase().replace(/[\s=]/g, '');
  let bits = 0;
  let val = 0;
  const out: number[] = [];
  for (const ch of clean) {
    const i = B32.indexOf(ch);
    if (i < 0) throw new Error(`"${ch}" is not a Base32 character.`);
    val = (val << 5) | i;
    bits += 5;
    if (bits >= 8) {
      out.push((val >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return new Uint8Array(out);
}

export function rot(text: string, shift: number, rot47: boolean): string {
  if (rot47) {
    return text.replace(/[!-~]/g, (c) => String.fromCharCode(33 + ((c.charCodeAt(0) - 33 + 47) % 94)));
  }
  const s = ((shift % 26) + 26) % 26;
  return text.replace(/[a-z]/gi, (c) => {
    const base = c <= 'Z' ? 65 : 97;
    return String.fromCharCode(((c.charCodeAt(0) - base + s) % 26) + base);
  });
}

const MORSE: Record<string, string> = {
  A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---', K: '-.-', L: '.-..', M: '--',
  N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..',
  '0': '-----', '1': '.----', '2': '..---', '3': '...--', '4': '....-', '5': '.....', '6': '-....', '7': '--...', '8': '---..', '9': '----.',
  '.': '.-.-.-', ',': '--..--', '?': '..--..', "'": '.----.', '!': '-.-.--', '/': '-..-.', '(': '-.--.', ')': '-.--.-', '&': '.-...',
  ':': '---...', ';': '-.-.-.', '=': '-...-', '+': '.-.-.', '-': '-....-', _: '..--.-', '"': '.-..-.', $: '...-..-', '@': '.--.-.',
};
const MORSE_REV = Object.fromEntries(Object.entries(MORSE).map(([k, v]) => [v, k]));

export function toMorse(text: string): string {
  return text
    .toUpperCase()
    .split(/\s+/)
    .map((w) =>
      Array.from(w)
        .map((c) => MORSE[c] ?? '?')
        .join(' '),
    )
    .filter(Boolean)
    .join(' / ');
}

export function fromMorse(code: string): string {
  return code
    .trim()
    .split(/\s*\/\s*|\s{3,}/)
    .map((w) =>
      w
        .split(/\s+/)
        .filter(Boolean)
        .map((c) => MORSE_REV[c.replace(/[·•]/g, '.').replace(/[–—_]/g, '-')] ?? '?')
        .join(''),
    )
    .join(' ');
}

/* ---------- URLs and query strings ---------- */

const TRACKING = /^(utm_[a-z0-9_]+|fbclid|gclid|gclsrc|dclid|msclkid|mc_cid|mc_eid|igshid|yclid|_ga|_gl|ref_src|ref_url|twclid|li_fat_id|vero_id|oly_enc_id|oly_anon_id|spm|scid|s_cid)$/i;

export function cleanUrl(raw: string, onlyUtm: boolean, dropHash: boolean): string {
  try {
    const u = new URL(raw);
    for (const k of Array.from(u.searchParams.keys())) {
      if (onlyUtm ? /^utm_/i.test(k) : TRACKING.test(k)) u.searchParams.delete(k);
    }
    if (dropHash) u.hash = '';
    return u.toString();
  } catch {
    return raw;
  }
}

export function parseQuery(input: string): [string, string][] {
  let q = input.trim();
  try {
    if (/^[a-z][a-z0-9+.-]*:\/\//i.test(q)) q = new URL(q).search;
  } catch {
    /* use as given */
  }
  q = q.replace(/^[^?]*\?/, '').replace(/#.*$/, '');
  return Array.from(new URLSearchParams(q).entries());
}

function slugify(s: string, sep: string, max: number, keepCase: boolean): string {
  let out = s.normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss').replace(/&/g, ' and ');
  if (!keepCase) out = out.toLowerCase();
  out = out.replace(/[^A-Za-z0-9]+/g, sep).replace(new RegExp(`^${escapeRegex(sep)}+|${escapeRegex(sep)}+$`, 'g'), '');
  if (max > 0 && out.length > max) out = out.slice(0, max).replace(new RegExp(`${escapeRegex(sep)}+$`), '');
  return out;
}
export { slugify };

/* ---------- Regex helpers ---------- */

function makeRegex(pattern: string, flags: string, forceGlobal = true): RegExp {
  const f = forceGlobal && !flags.includes('g') ? flags + 'g' : flags;
  return new RegExp(pattern, f.replace(/[^dgimsuvy]/g, ''));
}

const regexFields: FieldSpec[] = [
  { key: 'pattern', label: 'Pattern', type: 'text', def: '(\\w+)@(\\w+\\.com)' },
  { key: 'flags', label: 'Flags', type: 'text', def: 'g' },
];

/* ---------- Specs ---------- */

export const DEV1_T: Record<string, TransformSpec> = {
  'hex-encode': {
    sample: 'Hello, Freetools!',
    fields: [
      { key: 'sep', label: 'Separator', type: 'select', def: 'space', options: SEPS },
      { key: 'prefix', label: 'Prefix', type: 'select', def: '', options: [['', 'None'], ['0x', '0x'], ['\\x', '\\x']] },
      { key: 'upper', label: 'Uppercase', type: 'check', def: false },
    ],
    run: (i, v) => hexEncode(i, str(v, 'sep'), bool(v, 'upper'), str(v, 'prefix')),
  },
  'hex-decode': {
    inputLabel: 'Hex bytes',
    sample: '48 65 6c 6c 6f 2c 20 46 72 65 65 74 6f 6f 6c 73 21',
    run: (i) => hexDecode(i),
  },
  'text-binary': {
    sample: 'Hello',
    fields: [dir('Text to binary', 'Binary to text'), { key: 'sep', label: 'Separator', type: 'select', def: 'space', options: SEPS }],
    run: (i, v) => (str(v, 'mode') === 'enc' ? textToBinary(i, 2, str(v, 'sep')) : binaryToText(i, 2)),
  },
  'text-ascii': {
    sample: 'Hello',
    fields: [dir('Text to codes', 'Codes to text'), { key: 'sep', label: 'Separator', type: 'select', def: 'space', options: SEPS }],
    run: (i, v) =>
      str(v, 'mode') === 'enc'
        ? Array.from(i, (c) => c.codePointAt(0)!).join(sepOf(str(v, 'sep')))
        : String.fromCodePoint(...i.trim().split(/[\s,]+/).filter(Boolean).map((t) => {
            const n = Number(t);
            if (!Number.isInteger(n) || n < 0 || n > 0x10ffff) throw new Error(`"${t}" is not a valid code.`);
            return n;
          })),
  },
  'text-octal': {
    sample: 'Hello',
    fields: [dir('Text to octal', 'Octal to text'), { key: 'sep', label: 'Separator', type: 'select', def: 'space', options: SEPS }],
    run: (i, v) => (str(v, 'mode') === 'enc' ? textToBinary(i, 8, str(v, 'sep')) : binaryToText(i, 8)),
  },
  'unicode-escape': {
    sample: 'Café ☕ 😀',
    fields: [
      dir('Text to escapes', 'Escapes to text'),
      {
        key: 'style',
        label: 'Escape style',
        type: 'select',
        def: 'js',
        options: [['js', '\\uXXXX (JavaScript, JSON)'], ['braces', '\\u{X} (ES2015)'], ['html', '&#xX; (HTML)'], ['css', '\\X (CSS)']],
      },
      { key: 'all', label: 'Escape ASCII too', type: 'check', def: false },
    ],
    run: (i, v) => (str(v, 'mode') === 'enc' ? toUnicodeEscapes(i, bool(v, 'all'), str(v, 'style')) : fromUnicodeEscapes(i)),
  },
  'text-codepoints': {
    sample: 'A é 😀',
    fields: [dir('Text to code points', 'Code points to text')],
    run: (i, v) =>
      str(v, 'mode') === 'enc'
        ? Array.from(i, (c) => 'U+' + c.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')).join(' ')
        : String.fromCodePoint(
            ...(i.match(/(?:U\+|0x)?[0-9a-fA-F]{1,6}/g) ?? []).map((t) => parseInt(t.replace(/^(U\+|0x)/i, ''), 16)),
          ),
  },
  base32: {
    sample: 'Hello, Freetools!',
    fields: [dir('Encode', 'Decode'), { key: 'pad', label: 'Padding (=)', type: 'check', def: true }],
    run: (i, v) => (str(v, 'mode') === 'enc' ? base32Encode(utf8(i), bool(v, 'pad')) : fromUtf8(base32Decode(i))),
  },
  rot13: {
    sample: 'Hello, Freetools!',
    fields: [
      { key: 'shift', label: 'Shift (ROT-N)', type: 'number', def: 13, min: 1, max: 25 },
      { key: 'r47', label: 'Use ROT47 instead', type: 'check', def: false },
    ],
    run: (i, v) => rot(i, num(v, 'shift') || 13, bool(v, 'r47')),
  },
  morse: {
    sample: 'SOS HELLO',
    fields: [dir('Text to Morse', 'Morse to text')],
    note: 'Letters are separated by a space and words by a slash.',
    run: (i, v) => (str(v, 'mode') === 'enc' ? toMorse(i) : fromMorse(i)),
  } as TransformSpec,
  'unicode-inspector': {
    sample: 'Aé€😀 ',
    outputLabel: 'Characters',
    run: (i) => {
      const cats: [string, RegExp][] = [
        ['Letter', /^\p{L}$/u], ['Mark', /^\p{M}$/u], ['Number', /^\p{N}$/u], ['Punctuation', /^\p{P}$/u],
        ['Symbol', /^\p{S}$/u], ['Separator', /^\p{Z}$/u], ['Control', /^\p{Cc}$/u], ['Format', /^\p{Cf}$/u],
      ];
      const table = [['Char', 'Code point', 'Category', 'UTF-8', 'UTF-16', 'HTML']];
      for (const ch of Array.from(i).slice(0, 400)) {
        const cp = ch.codePointAt(0)!;
        const cat = cats.find(([, re]) => re.test(ch))?.[0] ?? 'Other';
        const u16 = Array.from({ length: ch.length }, (_, k) => ch.charCodeAt(k).toString(16).toUpperCase().padStart(4, '0')).join(' ');
        table.push([cp < 32 || cp === 0xa0 ? '·' : ch, 'U+' + cp.toString(16).toUpperCase().padStart(4, '0'), cat, toHex(utf8(ch)), u16, `&#${cp};`]);
      }
      return { table };
    },
  },
  'url-parser': {
    inputLabel: 'URL',
    rows: 3,
    sample: 'https://user:pw@example.com:8443/path/to/page.html?q=search&lang=en#section-2',
    run: (i) => {
      const u = new URL(i.trim());
      const table = [
        ['Part', 'Value'],
        ['Protocol', u.protocol],
        ['Username', u.username],
        ['Password', u.password],
        ['Host', u.host],
        ['Hostname', u.hostname],
        ['Port', u.port || '(default)'],
        ['Origin', u.origin],
        ['Path', u.pathname],
        ['Query', u.search],
        ['Hash', u.hash],
      ];
      for (const [k, val] of u.searchParams.entries()) table.push([`Param: ${k}`, val]);
      return { table };
    },
  },
  'url-cleaner': {
    inputLabel: 'URLs, one per line',
    sample: 'https://example.com/post?id=7&utm_source=news&utm_medium=email&fbclid=abc123#top',
    fields: [{ key: 'hash', label: 'Remove #fragment too', type: 'check', def: false }],
    run: (i, v) => lines(i).map((l) => (l.trim() ? cleanUrl(l.trim(), false, bool(v, 'hash')) : l)).join('\n'),
  },
  'utm-cleaner': {
    inputLabel: 'URLs, one per line',
    sample: 'https://example.com/shop?item=42&utm_source=twitter&utm_campaign=spring&ref=home',
    fields: [{ key: 'hash', label: 'Remove #fragment too', type: 'check', def: false }],
    run: (i, v) => lines(i).map((l) => (l.trim() ? cleanUrl(l.trim(), true, bool(v, 'hash')) : l)).join('\n'),
  },
  'query-parser': {
    inputLabel: 'Query string or URL',
    rows: 3,
    sample: 'https://example.com/search?q=free+tools&tag=a&tag=b&page=2',
    fields: [{ key: 'json', label: 'Output as JSON', type: 'check', def: false }],
    run: (i, v) => {
      const pairs = parseQuery(i);
      if (bool(v, 'json')) {
        const obj: Record<string, string | string[]> = {};
        for (const [k, val] of pairs) {
          const cur = obj[k];
          obj[k] = cur === undefined ? val : Array.isArray(cur) ? [...cur, val] : [cur, val];
        }
        return JSON.stringify(obj, null, 2);
      }
      return { table: [['Key', 'Value'], ...pairs.map(([k, val]) => [k, val])] };
    },
  },
  'query-builder': {
    inputLabel: 'One key=value per line',
    sample: 'q=free tools\ntag=a\ntag=b\npage=2',
    fields: [
      { key: 'space', label: 'Encode spaces as', type: 'select', def: 'pct', options: [['pct', '%20'], ['plus', '+']] },
      { key: 'q', label: 'Add leading ?', type: 'check', def: true },
    ],
    run: (i, v) => {
      const parts = lines(i)
        .filter((l) => l.trim())
        .map((l) => {
          const at = l.indexOf('=');
          const k = at < 0 ? l : l.slice(0, at);
          const val = at < 0 ? '' : l.slice(at + 1);
          const e = (s: string) => (str(v, 'space') === 'plus' ? encodeURIComponent(s).replace(/%20/g, '+') : encodeURIComponent(s));
          return `${e(k.trim())}=${e(val.trim())}`;
        });
      return (bool(v, 'q') && parts.length ? '?' : '') + parts.join('&');
    },
  },
  'regex-escape': {
    sample: 'price: $5.00 (approx) [a+b]*?',
    run: (i) => escapeRegex(i).replace(/\\\//g, '/').replace(/\\-/g, '-'),
  },
  'regex-split': {
    inputLabel: 'Text to split',
    sample: 'one, two;three  four',
    fields: [
      { key: 'pattern', label: 'Split pattern', type: 'text', def: '[,;\\s]+' },
      { key: 'flags', label: 'Flags', type: 'text', def: '' },
    ],
    run: (i, v) => {
      const re = makeRegex(str(v, 'pattern'), str(v, 'flags'), false);
      const parts = i.split(re).filter((p) => p !== undefined);
      return { table: [['#', 'Piece'], ...parts.map((p, k) => [String(k + 1), p])], note: `${parts.length} pieces.` };
    },
  },
  'regex-extract': {
    inputLabel: 'Text to search',
    sample: 'Write to ana@example.com or bo@test.org for help.',
    fields: [
      ...regexFields.map((f) => (f.key === 'pattern' ? ({ ...f, def: '[\\w.+-]+@[\\w-]+\\.[\\w.]+' } as FieldSpec) : f)),
      { key: 'group', label: 'Group number (0 = whole match)', type: 'number', def: 0, min: 0, max: 20 },
      { key: 'unique', label: 'Unique only', type: 'check', def: false },
    ],
    run: (i, v) => {
      const re = makeRegex(str(v, 'pattern'), str(v, 'flags'));
      const g = Math.max(0, Math.floor(num(v, 'group') || 0));
      let out = Array.from(i.matchAll(re), (m) => m[g] ?? '');
      if (bool(v, 'unique')) out = Array.from(new Set(out));
      return { text: out.join('\n'), note: `${out.length} match${out.length === 1 ? '' : 'es'}.` };
    },
  },
  'whitespace-visualizer': {
    sample: 'Tabs\tand  double spaces \nTrailing   \r\nNon-breaking space',
    outputLabel: 'Visible whitespace',
    run: (i) => {
      const t = i
        .replace(/ /g, '·')
        .replace(/\t/g, '→\t')
        .replace(/ /g, '°')
        .replace(/​/g, '␣')
        .replace(/\r\n/g, '␍␊\n')
        .replace(/(?<!␍)\n/g, '¶\n');
      const count = (re: RegExp) => (i.match(re) ?? []).length;
      return {
        text: t,
        note: `Spaces ${count(/ /g)} (·), tabs ${count(/\t/g)} (→), line breaks ${count(/\n/g)} (¶), non-breaking spaces ${count(/ /g)} (°), zero-width spaces ${count(/​/g)} (␣).`,
      };
    },
  },
  lowercase: { sample: 'Make THIS all Lower Case', run: (i) => i.toLowerCase() },
  uppercase: { sample: 'Make this all Upper Case', run: (i) => i.toUpperCase() },
  'slug-generator': {
    sample: 'Hello, World! A Café Menu — 2026 Edition',
    inputLabel: 'Titles, one per line',
    fields: [
      { key: 'sep', label: 'Separator', type: 'select', def: '-', options: [['-', 'Hyphen -'], ['_', 'Underscore _'], ['.', 'Dot .']] },
      { key: 'max', label: 'Max length (0 = none)', type: 'number', def: 0, min: 0, max: 500 },
      { key: 'keep', label: 'Keep letter case', type: 'check', def: false },
    ],
    run: (i, v) => lines(i).map((l) => slugify(l, str(v, 'sep'), num(v, 'max') || 0, bool(v, 'keep'))).join('\n'),
  },
};

/* ---------- Calc specs that live with the encoders ---------- */

function utmLink(v: Values) {
  const base = str(v, 'url').trim();
  if (!base) return { error: 'Enter the page URL.' };
  let u: URL;
  try {
    u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(base) ? base : `https://${base}`);
  } catch {
    return { error: 'That URL does not parse.' };
  }
  for (const k of ['source', 'medium', 'campaign', 'term', 'content', 'id']) {
    const val = str(v, k).trim();
    if (val) u.searchParams.set(`utm_${k}`, val);
  }
  if (!str(v, 'source').trim() || !str(v, 'medium').trim() || !str(v, 'campaign').trim()) {
    return { error: 'Source, medium and campaign are the three required UTM fields.' };
  }
  return { code: u.toString(), codeLabel: 'Tagged link', rows: [{ label: 'Length', value: `${u.toString().length} characters` }] };
}

export const DEV1_C: Record<string, CalcSpec> = {
  'utm-builder': {
    fields: [
      { key: 'url', label: 'Page URL', type: 'text', def: 'https://example.com/landing' },
      { key: 'source', label: 'Source (utm_source)', type: 'text', def: 'newsletter' },
      { key: 'medium', label: 'Medium (utm_medium)', type: 'text', def: 'email' },
      { key: 'campaign', label: 'Campaign (utm_campaign)', type: 'text', def: 'spring_launch' },
      { key: 'term', label: 'Term (optional)', type: 'text', def: '' },
      { key: 'content', label: 'Content (optional)', type: 'text', def: '' },
      { key: 'id', label: 'Campaign ID (optional)', type: 'text', def: '' },
    ],
    run: utmLink,
  },
};
