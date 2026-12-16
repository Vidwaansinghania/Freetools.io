import { computeLineDiff } from '../text-diff';
import { bool, fmt, num, str, type FieldSpec, type TransformSpec, type Values } from './types';
import { escapeRegex, lines, pick, rnd } from './util';

/* =====================================================================
   Fancy text
   ===================================================================== */

type Range = { upper: number; lower: number; digit?: number; except?: Record<string, string> };

function styled(text: string, r: Range): string {
  let out = '';
  for (const ch of text) {
    const c = ch.codePointAt(0)!;
    if (r.except?.[ch]) out += r.except[ch];
    else if (c >= 65 && c <= 90) out += String.fromCodePoint(r.upper + c - 65);
    else if (c >= 97 && c <= 122) out += String.fromCodePoint(r.lower + c - 97);
    else if (c >= 48 && c <= 57 && r.digit) out += String.fromCodePoint(r.digit + c - 48);
    else out += ch;
  }
  return out;
}

export const STYLES: Record<string, Range> = {
  bold: { upper: 0x1d5d4, lower: 0x1d5ee, digit: 0x1d7ec },
  boldSerif: { upper: 0x1d400, lower: 0x1d41a, digit: 0x1d7ce },
  italic: { upper: 0x1d608, lower: 0x1d622 },
  italicSerif: { upper: 0x1d434, lower: 0x1d44e, except: { h: 'ℎ' } },
  boldItalic: { upper: 0x1d63c, lower: 0x1d656 },
  boldItalicSerif: { upper: 0x1d468, lower: 0x1d482 },
  script: { upper: 0x1d49c, lower: 0x1d4b6, digit: 0x30, except: { B: 'ℬ', E: 'ℰ', F: 'ℱ', H: 'ℋ', I: 'ℐ', L: 'ℒ', M: 'ℳ', R: 'ℛ', e: 'ℯ', g: 'ℊ', o: 'ℴ' } },
  boldScript: { upper: 0x1d4d0, lower: 0x1d4ea },
  fraktur: { upper: 0x1d504, lower: 0x1d51e, except: { C: 'ℭ', H: 'ℌ', I: 'ℑ', R: 'ℜ', Z: 'ℨ' } },
  doubleStruck: { upper: 0x1d538, lower: 0x1d552, digit: 0x1d7d8, except: { C: 'ℂ', H: 'ℍ', N: 'ℕ', P: 'ℙ', Q: 'ℚ', R: 'ℝ', Z: 'ℤ' } },
  monospace: { upper: 0x1d670, lower: 0x1d68a, digit: 0x1d7f6 },
  circled: { upper: 0x24b6, lower: 0x24d0 },
  squared: { upper: 0x1f130, lower: 0x1f130 },
  fullwidth: { upper: 0xff21, lower: 0xff41, digit: 0xff10 },
};

const CIRCLED_DIGITS = ['⓪', '①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧', '⑨'];
const SMALL_CAPS: Record<string, string> = { a: 'ᴀ', b: 'ʙ', c: 'ᴄ', d: 'ᴅ', e: 'ᴇ', f: 'ꜰ', g: 'ɢ', h: 'ʜ', i: 'ɪ', j: 'ᴊ', k: 'ᴋ', l: 'ʟ', m: 'ᴍ', n: 'ɴ', o: 'ᴏ', p: 'ᴘ', q: 'ǫ', r: 'ʀ', s: 's', t: 'ᴛ', u: 'ᴜ', v: 'ᴠ', w: 'ᴡ', x: 'x', y: 'ʏ', z: 'ᴢ' };
const FLIP: Record<string, string> = { a: 'ɐ', b: 'q', c: 'ɔ', d: 'p', e: 'ǝ', f: 'ɟ', g: 'ƃ', h: 'ɥ', i: 'ᴉ', j: 'ɾ', k: 'ʞ', l: 'l', m: 'ɯ', n: 'u', o: 'o', p: 'd', q: 'b', r: 'ɹ', s: 's', t: 'ʇ', u: 'n', v: 'ʌ', w: 'ʍ', x: 'x', y: 'ʎ', z: 'z', A: '∀', B: 'ꓭ', C: 'Ɔ', D: 'ꓷ', E: 'Ǝ', F: 'Ⅎ', G: '⅁', H: 'H', I: 'I', J: 'ſ', K: 'ꓘ', L: '⅂', M: 'W', N: 'N', O: 'O', P: 'Ԁ', Q: 'Ό', R: 'ꓤ', S: 'S', T: '⊥', U: '∩', V: 'Λ', W: 'M', X: 'X', Y: '⅄', Z: 'Z', '1': 'Ɩ', '2': 'ᄅ', '3': 'Ɛ', '4': 'ㄣ', '5': 'ϛ', '6': '9', '7': 'ㄥ', '8': '8', '9': '6', '0': '0', '.': '˙', ',': "'", '?': '¿', '!': '¡', "'": ',', '"': '„', '(': ')', ')': '(', '[': ']', ']': '[', '{': '}', '}': '{', '<': '>', '>': '<', '&': '⅋', _: '‾' };

export function fancy(style: string, text: string): string {
  switch (style) {
    case 'circled': return Array.from(styled(text, STYLES.circled)).map((ch) => (ch >= '0' && ch <= '9' ? CIRCLED_DIGITS[Number(ch)] : ch)).join('');
    case 'squared': return Array.from(text).map((ch) => (/[A-Za-z]/.test(ch) ? String.fromCodePoint(0x1f130 + ch.toUpperCase().charCodeAt(0) - 65) : ch)).join('');
    case 'smallcaps': return Array.from(text).map((ch) => SMALL_CAPS[ch.toLowerCase()] ?? ch).join('');
    case 'flip': return Array.from(text).reverse().map((ch) => FLIP[ch] ?? FLIP[ch.toLowerCase()] ?? ch).join('');
    case 'strike': return Array.from(text).map((ch) => (/\s/.test(ch) ? ch : ch + '̶')).join('');
    case 'underline': return Array.from(text).map((ch) => (/\s/.test(ch) ? ch : ch + '̲')).join('');
    case 'slash': return Array.from(text).map((ch) => (/\s/.test(ch) ? ch : ch + '̸')).join('');
    case 'wide': return Array.from(text).join(' ');
    default: return styled(text, STYLES[style]);
  }
}

const REVERSE = (() => {
  const m = new Map<string, string>();
  for (const [k, r] of Object.entries(STYLES)) {
    if (k === 'squared' || k === 'circled') continue;
    for (const ch of 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789') {
      const f = styled(ch, r);
      if (f !== ch) m.set(f, ch);
    }
  }
  for (const [k, v] of Object.entries(SMALL_CAPS)) if (k !== v) m.set(v, k);
  // Only the non-ASCII flipped glyphs can be mapped back; plain letters and digits must stay as they are.
  for (const [k, v] of Object.entries(FLIP)) if (k !== v && v.charCodeAt(0) > 127 && !m.has(v)) m.set(v, k);
  CIRCLED_DIGITS.forEach((c, i) => m.set(c, String(i)));
  return m;
})();

export function toPlain(text: string): string {
  const un = text.replace(/[̀-̶̸̲ͯ]/g, '');
  return Array.from(un).map((ch) => REVERSE.get(ch) ?? ch.normalize('NFKC')).join('');
}

/* =====================================================================
   Text helpers
   ===================================================================== */

const LOREM_WORDS = 'lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat duis aute irure in reprehenderit voluptate velit esse cillum fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt culpa qui officia deserunt mollit anim id est laborum'.split(' ');

export function loremSentence(): string {
  const n = 6 + rnd(12);
  const words = Array.from({ length: n }, () => pick(LOREM_WORDS));
  if (n > 9 && rnd(2)) words[3 + rnd(3)] += ',';
  return words[0][0].toUpperCase() + words[0].slice(1) + ' ' + words.slice(1).join(' ') + '.';
}

export function lorem(kind: string, count: number, classic: boolean): string {
  const n = Math.min(500, Math.max(1, Math.floor(count) || 1));
  if (kind === 'words') {
    const w = Array.from({ length: n }, (_, i) => (classic && i < 2 ? ['lorem', 'ipsum'][i] : pick(LOREM_WORDS)));
    return w.join(' ');
  }
  if (kind === 'sentences') return Array.from({ length: n }, (_, i) => (classic && i === 0 ? 'Lorem ipsum dolor sit amet, consectetur adipiscing elit.' : loremSentence())).join(' ');
  return Array.from({ length: n }, (_, p) => {
    const s = 3 + rnd(4);
    const sents = Array.from({ length: s }, (_, i) => (classic && p === 0 && i === 0 ? 'Lorem ipsum dolor sit amet, consectetur adipiscing elit.' : loremSentence()));
    return sents.join(' ');
  }).join('\n\n');
}

function extractor(re: RegExp, clean?: (m: string) => string): TransformSpec['run'] {
  return (i, v) => {
    let found = Array.from(i.matchAll(re), (m) => (clean ? clean(m[0]) : m[0]));
    if (bool(v, 'unique')) found = Array.from(new Set(found));
    if (bool(v, 'sort')) found = [...found].sort((a, b) => a.localeCompare(b));
    return { text: found.join('\n'), note: `${found.length} found.` };
  };
}

const extractFields: FieldSpec[] = [{ key: 'unique', label: 'Unique only', type: 'check', def: true }, { key: 'sort', label: 'Sort A to Z', type: 'check', def: false }];

export function stripHtml(html: string): string {
  if (typeof DOMParser !== 'undefined') {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    doc.querySelectorAll('script,style,noscript,template').forEach((n) => n.remove());
    doc.querySelectorAll('br').forEach((n) => n.replaceWith('\n'));
    doc.querySelectorAll('p,div,li,tr,h1,h2,h3,h4,h5,h6,section,article,blockquote').forEach((n) => n.append('\n'));
    return (doc.body.textContent ?? '').replace(/\n{3,}/g, '\n\n').trim();
  }
  return html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, '').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim();
}

export function htmlToMarkdown(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const walk = (n: Node, ctx: { list?: 'ul' | 'ol'; depth: number; idx: number } = { depth: 0, idx: 0 }): string => {
    if (n.nodeType === Node.TEXT_NODE) return (n.nodeValue ?? '').replace(/\s+/g, ' ');
    if (n.nodeType !== Node.ELEMENT_NODE) return '';
    const el = n as HTMLElement;
    const tag = el.tagName.toLowerCase();
    const kids = (c = ctx) => Array.from(el.childNodes).map((k) => walk(k, c)).join('');
    switch (tag) {
      case 'script': case 'style': case 'head': return '';
      case 'h1': case 'h2': case 'h3': case 'h4': case 'h5': case 'h6': return `\n\n${'#'.repeat(Number(tag[1]))} ${kids().trim()}\n\n`;
      case 'p': return `\n\n${kids().trim()}\n\n`;
      case 'br': return '  \n';
      case 'hr': return '\n\n---\n\n';
      case 'strong': case 'b': return kids().trim() ? `**${kids().trim()}**` : '';
      case 'em': case 'i': return kids().trim() ? `*${kids().trim()}*` : '';
      case 'del': case 's': return `~~${kids().trim()}~~`;
      case 'code': return el.parentElement?.tagName.toLowerCase() === 'pre' ? kids() : `\`${kids()}\``;
      case 'pre': return `\n\n\`\`\`\n${el.textContent?.replace(/\n$/, '')}\n\`\`\`\n\n`;
      case 'a': return `[${kids().trim()}](${el.getAttribute('href') ?? ''})`;
      case 'img': return `![${el.getAttribute('alt') ?? ''}](${el.getAttribute('src') ?? ''})`;
      case 'blockquote': return `\n\n${kids().trim().split('\n').map((l) => `> ${l}`).join('\n')}\n\n`;
      case 'ul': case 'ol': return `\n${Array.from(el.children).map((li, k) => walk(li, { list: tag, depth: ctx.depth + 1, idx: k })).join('')}\n`;
      case 'li': {
        const pad = '  '.repeat(Math.max(0, ctx.depth - 1));
        const mark = ctx.list === 'ol' ? `${ctx.idx + 1}.` : '-';
        return `${pad}${mark} ${kids({ ...ctx }).trim().replace(/\n{2,}/g, '\n')}\n`;
      }
      case 'table': {
        const rows = Array.from(el.querySelectorAll('tr')).map((tr) => Array.from(tr.children).map((c) => (c.textContent ?? '').trim().replace(/\|/g, '\\|')));
        if (!rows.length) return '';
        const w = Math.max(...rows.map((r) => r.length));
        const row = (r: string[]) => `| ${Array.from({ length: w }, (_, k) => r[k] ?? '').join(' | ')} |`;
        return `\n\n${row(rows[0])}\n| ${Array.from({ length: w }, () => '---').join(' | ')} |\n${rows.slice(1).map(row).join('\n')}\n\n`;
      }
      default: return kids();
    }
  };
  return walk(doc.body).replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

export function githubSlug(h: string, seen: Map<string, number>): string {
  let s = h.toLowerCase().replace(/<[^>]+>/g, '').replace(/[`*_~]/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[^\p{L}\p{N}\s-]/gu, '').trim().replace(/\s/g, '-');
  const n = seen.get(s) ?? 0;
  seen.set(s, n + 1);
  if (n) s += `-${n}`;
  return s;
}

export function markdownToc(md: string, min: number, max: number, numbered: boolean): string {
  const seen = new Map<string, number>();
  let fence = false;
  const out: string[] = [];
  const counters = [0, 0, 0, 0, 0, 0];
  for (const l of lines(md)) {
    if (/^\s*(```|~~~)/.test(l)) fence = !fence;
    if (fence) continue;
    const m = /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(l);
    if (!m) continue;
    const lvl = m[1].length;
    const slug = githubSlug(m[2], seen);
    if (lvl < min || lvl > max) continue;
    const depth = lvl - min;
    counters[depth]++;
    for (let k = depth + 1; k < 6; k++) counters[k] = 0;
    const text = m[2].replace(/[`*_]/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1');
    out.push(`${'  '.repeat(depth)}${numbered ? `${counters[depth]}.` : '-'} [${text}](#${slug})`);
  }
  return out.join('\n');
}

export function formatMarkdown(md: string): string {
  const src = lines(md);
  const out: string[] = [];
  let fence = false;
  const blank = () => {
    if (out.length && out[out.length - 1] !== '') out.push('');
  };
  for (let k = 0; k < src.length; k++) {
    let l = src[k].replace(/[ \t]+$/, '');
    if (/^\s*(```|~~~)/.test(l)) {
      if (!fence) blank();
      fence = !fence;
      out.push(l);
      if (!fence) out.push('');
      continue;
    }
    if (fence) {
      out.push(src[k]);
      continue;
    }
    if (/^#{1,6}\s*\S/.test(l)) {
      l = l.replace(/^(#{1,6})\s*(.*?)\s*#*$/, '$1 $2');
      blank();
      out.push(l, '');
      continue;
    }
    l = l.replace(/^(\s*)[*+]\s+/, '$1- ');
    if (l === '') {
      blank();
      continue;
    }
    if (/^\s*(-|\d+\.)\s/.test(l) && out.length && out[out.length - 1] !== '' && !/^\s*(-|\d+\.)\s/.test(out[out.length - 1]) && !/^\s+/.test(out[out.length - 1])) out.push('');
    out.push(l);
  }
  // tidy tables: pad columns
  const res: string[] = [];
  for (let k = 0; k < out.length; k++) {
    if (/^\s*\|.*\|\s*$/.test(out[k])) {
      const block: string[] = [];
      while (k < out.length && /^\s*\|.*\|\s*$/.test(out[k])) block.push(out[k++]);
      k--;
      const cells = block.map((r) => r.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim()));
      const w = Math.max(...cells.map((r) => r.length));
      const widths = Array.from({ length: w }, (_, c) => Math.max(3, ...cells.map((r) => (/^:?-+:?$/.test(r[c] ?? '') ? 3 : (r[c] ?? '').length))));
      cells.forEach((r, ri) => res.push('| ' + widths.map((wd, c) => { const t = r[c] ?? ''; if (/^:?-+:?$/.test(t) && ri === 1) return (t.startsWith(':') ? ':' : '-') + '-'.repeat(wd - 2) + (t.endsWith(':') ? ':' : '-'); return t.padEnd(wd); }).join(' | ') + ' |'));
    } else res.push(out[k]);
  }
  return res.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}

const syllables = (w: string): number => {
  const t = w.toLowerCase().replace(/[^a-z]/g, '');
  if (!t) return 0;
  if (t.length <= 3) return 1;
  const m = t.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '').match(/[aeiouy]{1,2}/g);
  return Math.max(1, m ? m.length : 1);
};

export function sentenceStats(text: string) {
  const sentences = text.replace(/\s+/g, ' ').match(/[^.!?…]+(?:[.!?…]+["')\]]*|$)/g)?.map((s) => s.trim()).filter((s) => /\w/.test(s)) ?? [];
  const words = text.match(/[\p{L}\p{N}'’-]+/gu) ?? [];
  const syl = words.reduce((a, w) => a + syllables(w), 0);
  return { sentences, words, syl };
}

/* =====================================================================
   Specs
   ===================================================================== */

const wordSample = 'The quick brown fox jumps over the the lazy dog. The quick brown fox is quick and clever, and a clever fox is a happy fox.';

export const TEXT_T: Record<string, TransformSpec> = {
  'lorem-ipsum': {
    noInput: true,
    generate: true,
    outputLabel: 'Placeholder text',
    fields: [
      { key: 'kind', label: 'Make', type: 'select', def: 'paragraphs', options: [['paragraphs', 'Paragraphs'], ['sentences', 'Sentences'], ['words', 'Words']] },
      { key: 'n', label: 'How many', type: 'number', def: 3, min: 1, max: 500 },
      { key: 'classic', label: 'Start with "Lorem ipsum dolor sit amet"', type: 'check', def: true },
    ],
    run: (_i, v) => lorem(str(v, 'kind'), num(v, 'n'), bool(v, 'classic')),
  },
  'reverse-lines': {
    sample: 'first line\nsecond line\nthird line',
    fields: [{ key: 'mode', label: 'Reverse', type: 'select', def: 'lines', options: [['lines', 'The order of the lines'], ['words', 'The words in each line'], ['chars', 'The characters in each line'], ['all', 'The whole text, character by character']] }],
    run: (i, v) => {
      const mode = str(v, 'mode');
      if (mode === 'all') return Array.from(i).reverse().join('');
      const ls = lines(i);
      if (mode === 'lines') return ls.reverse().join('\n');
      if (mode === 'words') return ls.map((l) => l.split(/(\s+)/).reverse().join('')).join('\n');
      return ls.map((l) => Array.from(l).reverse().join('')).join('\n');
    },
  },
  'extract-urls': { sample: 'Docs at https://example.com/docs?a=1, mirror www.example.org/x and http://localhost:3000/test.', fields: extractFields, run: extractor(/\b(?:https?:\/\/|www\.)[^\s<>"')\]]+[^\s<>"')\].,;:!?]/gi) },
  'extract-emails': { sample: 'Contact ana@example.com, Bo <bo.smith+news@test.co.uk>; not.an@email', fields: extractFields, run: extractor(/[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g) },
  'extract-hashtags': { sample: 'Loving the #Freetools launch! #browser_tools #2026 and #café', fields: extractFields, run: extractor(/#[\p{L}\p{N}_]+/gu) },
  'extract-mentions': { sample: 'Thanks @ana and @bo_smith, cc @team.lead', fields: extractFields, run: extractor(/(?<![\w@])@[A-Za-z0-9_.]{1,30}/g) },
  'extract-numbers': {
    sample: 'Order 42 cost $1,234.50 on 2026-12-16; discount -15% and 3.14159.',
    fields: [...extractFields, { key: 'commas', label: 'Read 1,234 as one number', type: 'check', def: true }, { key: 'sum', label: 'Show the sum', type: 'check', def: true }],
    run: (i, v) => {
      const re = bool(v, 'commas') ? /-?\d{1,3}(?:,\d{3})+(?:\.\d+)?|-?\d+(?:\.\d+)?/g : /-?\d+(?:\.\d+)?/g;
      let found = Array.from(i.matchAll(re), (m) => m[0]);
      if (bool(v, 'unique')) found = Array.from(new Set(found));
      if (bool(v, 'sort')) found = [...found].sort((a, b) => Number(a.replace(/,/g, '')) - Number(b.replace(/,/g, '')));
      const total = found.reduce((a, x) => a + Number(x.replace(/,/g, '')), 0);
      return { text: found.join('\n'), note: `${found.length} found${bool(v, 'sum') ? `, sum ${fmt(total, 6)}` : ''}.` };
    },
  },
  'extract-phones': {
    sample: 'Call (250) 555-0199, +1 604-555-0123 or 1.800.555.0100. Ref 12345 is not a phone.',
    fields: extractFields,
    run: extractor(/(?<![\d])(?:\+?\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)|\d{2,4})[\s.-]?\d{3}[\s.-]?\d{3,4}(?![\d])/g, (m) => m.trim()),
  },
  'find-replace': {
    sample: 'The cat sat on the mat. The Cat is happy.',
    fields: [
      { key: 'find', label: 'Find', type: 'text', def: 'cat' },
      { key: 'rep', label: 'Replace with', type: 'text', def: 'dog' },
      { key: 'regex', label: 'Regular expression', type: 'check', def: false },
      { key: 'case', label: 'Match case', type: 'check', def: false },
      { key: 'word', label: 'Whole words only', type: 'check', def: false },
    ],
    run: (i, v) => {
      const f = str(v, 'find');
      if (!f) return { text: i, note: 'Type something to find.' };
      let src = bool(v, 'regex') ? f : escapeRegex(f);
      if (bool(v, 'word')) src = `\\b(?:${src})\\b`;
      const re = new RegExp(src, `g${bool(v, 'case') ? '' : 'i'}`);
      const count = (i.match(re) ?? []).length;
      return { text: i.replace(re, bool(v, 'regex') ? str(v, 'rep') : str(v, 'rep').replace(/\$/g, '$$$$')), note: `${count} replacement${count === 1 ? '' : 's'}.` };
    },
  },
  'line-numbers': {
    sample: 'alpha\nbeta\n\ngamma',
    fields: [
      { key: 'mode', label: 'Action', type: 'select', def: 'add', options: [['add', 'Add line numbers'], ['remove', 'Remove line numbers']] },
      { key: 'start', label: 'Start at', type: 'number', def: 1 },
      { key: 'sep', label: 'Separator', type: 'text', def: '. ' },
      { key: 'pad', label: 'Pad numbers to equal width', type: 'check', def: true },
      { key: 'skip', label: 'Skip blank lines', type: 'check', def: false },
    ],
    run: (i, v) => {
      const ls = lines(i);
      if (str(v, 'mode') === 'remove') return ls.map((l) => l.replace(/^\s*\d+\s*[.):\]|-]*\s?/, '')).join('\n');
      const start = Math.floor(num(v, 'start') || 1);
      const last = start + ls.length - 1;
      const w = bool(v, 'pad') ? String(last).length : 0;
      let n = start;
      return ls.map((l) => (bool(v, 'skip') && !l.trim() ? l : `${String(n++).padStart(w, ' ')}${str(v, 'sep')}${l}`)).join('\n');
    },
  },
  'html-to-markdown': {
    inputLabel: 'HTML',
    ext: 'md',
    sample: '<h1>Title</h1><p>Some <strong>bold</strong> and <em>italic</em> text with a <a href="https://example.com">link</a>.</p><ul><li>One</li><li>Two</li></ul>',
    run: (i) => htmlToMarkdown(i),
  },
  'markdown-toc': {
    inputLabel: 'Markdown',
    sample: '# Guide\n\n## Install\n\n### Windows\n\n### macOS\n\n## Usage\n\n```\n# not a heading\n```\n\n## Usage\n',
    fields: [
      { key: 'min', label: 'Shallowest heading level', type: 'number', def: 1, min: 1, max: 6 },
      { key: 'max', label: 'Deepest heading level', type: 'number', def: 3, min: 1, max: 6 },
      { key: 'numbered', label: 'Numbered list', type: 'check', def: false },
    ],
    run: (i, v) => markdownToc(i, Math.max(1, num(v, 'min') || 1), Math.min(6, num(v, 'max') || 3), bool(v, 'numbered')),
  },
  'markdown-links': {
    inputLabel: 'Markdown',
    sample: 'See [the docs](https://example.com/docs) and ![logo](img/logo.png). Also <https://example.org> and https://plain.example.net/page.',
    run: (i) => {
      const rows: string[][] = [['Type', 'Text', 'URL']];
      const used: [number, number][] = [];
      for (const m of i.matchAll(/(!?)\[([^\]]*)\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g)) {
        rows.push([m[1] ? 'Image' : 'Link', m[2], m[3]]);
        used.push([m.index!, m.index! + m[0].length]);
      }
      for (const m of i.matchAll(/<(https?:\/\/[^>\s]+)>/g)) rows.push(['Autolink', '', m[1]]);
      for (const m of i.matchAll(/\bhttps?:\/\/[^\s<>)\]]+[^\s<>)\].,;:!?]/g)) if (!used.some(([a, b]) => m.index! >= a && m.index! < b) && !i.slice(Math.max(0, m.index! - 1), m.index!).includes('<')) rows.push(['Bare URL', '', m[0]]);
      for (const m of i.matchAll(/^\[([^\]]+)\]:\s*(\S+)/gm)) rows.push(['Reference', m[1], m[2]]);
      return rows.length > 1 ? { table: rows } : { text: '', note: 'No links found.' };
    },
  },
  'markdown-formatter': {
    inputLabel: 'Markdown',
    ext: 'md',
    sample: '#Title\nSome text   \n* item one\n* item two\n## Section\n|a|b|\n|-|-|\n|longer cell|x|\n\n\n\nEnd',
    run: (i) => formatMarkdown(i),
  },
  'duplicate-words': {
    sample: wordSample,
    fields: [{ key: 'case', label: 'Match case', type: 'check', def: false }, { key: 'min', label: 'Show words used at least', type: 'number', def: 3, min: 2 }],
    run: (i, v) => {
      const words = i.match(/[\p{L}\p{N}'’-]+/gu) ?? [];
      const cmp = (w: string) => (bool(v, 'case') ? w : w.toLowerCase());
      const back: string[][] = [];
      for (let k = 1; k < words.length; k++) if (cmp(words[k]) === cmp(words[k - 1])) back.push([`${words[k - 1]} ${words[k]}`, String(k)]);
      const counts = new Map<string, number>();
      for (const w of words) counts.set(cmp(w), (counts.get(cmp(w)) ?? 0) + 1);
      const min = Math.max(2, num(v, 'min') || 3);
      const freq = Array.from(counts).filter(([w, c]) => c >= min && w.length > 2).sort((a, b) => b[1] - a[1]).slice(0, 40);
      return { table: [['Kind', 'Word or phrase', 'Detail'], ...back.map((b) => ['Back to back', b[0], `word ${b[1]}`]), ...freq.map(([w, c]) => ['Repeated', w, `${c} times`])], note: `${back.length} back-to-back repeat${back.length === 1 ? '' : 's'}; ${freq.length} words used ${min}+ times.` };
    },
  },
  'repeated-phrases': {
    sample: wordSample,
    fields: [
      { key: 'min', label: 'Shortest phrase (words)', type: 'number', def: 2, min: 2, max: 8 },
      { key: 'max', label: 'Longest phrase (words)', type: 'number', def: 4, min: 2, max: 8 },
      { key: 'times', label: 'Appears at least', type: 'number', def: 2, min: 2 },
    ],
    run: (i, v) => {
      const words = (i.toLowerCase().match(/[\p{L}\p{N}'’-]+/gu) ?? []);
      const [lo, hi, times] = [Math.max(2, num(v, 'min') || 2), Math.min(8, num(v, 'max') || 4), Math.max(2, num(v, 'times') || 2)];
      const rows: [string, number][] = [];
      for (let n = hi; n >= lo; n--) {
        const counts = new Map<string, number>();
        for (let k = 0; k + n <= words.length; k++) { const p = words.slice(k, k + n).join(' '); counts.set(p, (counts.get(p) ?? 0) + 1); }
        for (const [p, c] of counts) if (c >= times && !rows.some(([q, qc]) => q.includes(p) && qc >= c)) rows.push([p, c]);
      }
      rows.sort((a, b) => b[1] - a[1] || b[0].length - a[0].length);
      return rows.length ? { table: [['Phrase', 'Times', 'Words'], ...rows.slice(0, 100).map(([p, c]) => [p, String(c), String(p.split(' ').length)])] } : { text: '', note: 'No phrase repeats that often.' };
    },
  },
  'remove-extra-spaces': {
    sample: '  Too   many    spaces\there.  \n\n\n   Next   line   ',
    fields: [
      { key: 'collapse', label: 'Collapse repeated spaces', type: 'check', def: true },
      { key: 'trim', label: 'Trim each line', type: 'check', def: true },
      { key: 'tabs', label: 'Turn tabs into spaces', type: 'check', def: true },
      { key: 'blank', label: 'Remove blank lines', type: 'check', def: false },
      { key: 'multi', label: 'Squeeze 3 or more blank lines to one', type: 'check', def: true },
      { key: 'nbsp', label: 'Replace non-breaking and zero-width spaces', type: 'check', def: true },
    ],
    run: (i, v) => {
      let t = i;
      if (bool(v, 'nbsp')) t = t.replace(/ /g, ' ').replace(/[​‌‍﻿]/g, '');
      if (bool(v, 'tabs')) t = t.replace(/\t/g, ' ');
      let ls = lines(t);
      if (bool(v, 'collapse')) ls = ls.map((l) => l.replace(/ {2,}/g, ' '));
      if (bool(v, 'trim')) ls = ls.map((l) => l.trim());
      t = ls.join('\n');
      if (bool(v, 'blank')) t = ls.filter((l) => l.trim() !== '').join('\n');
      else if (bool(v, 'multi')) t = t.replace(/\n{3,}/g, '\n\n');
      return t;
    },
  },
  'strip-html': { inputLabel: 'HTML', sample: '<div><h1>Title</h1><p>Hello &amp; welcome to <b>Freetools</b>.</p><script>alert(1)</script></div>', run: (i) => stripHtml(i) },
  'smart-quotes': {
    sample: '“Smart” quotes — and ‘single’ ones… plus «guillemets» and „low“ quotes.',
    fields: [{ key: 'dash', label: 'Also change dashes and ellipses', type: 'check', def: true }],
    run: (i, v) => {
      let t = i.replace(/[“”„‟«»″]/g, '"').replace(/[‘’‚‛′‹›]/g, "'");
      if (bool(v, 'dash')) t = t.replace(/[–—−]/g, '-').replace(/…/g, '...');
      return t;
    },
  },
  'sentence-counter': {
    sample: 'This is the first sentence. Is this the second? Yes! Here is a longer third sentence that keeps going for a while, with a comma or two.',
    run: (i) => {
      const { sentences, words, syl } = sentenceStats(i);
      if (!sentences.length || !words.length) return { text: '', note: 'Add some text.' };
      const wps = words.length / sentences.length;
      const flesch = 206.835 - 1.015 * wps - 84.6 * (syl / words.length);
      const grade = 0.39 * wps + 11.8 * (syl / words.length) - 15.59;
      const lens = sentences.map((s) => (s.match(/[\p{L}\p{N}'’-]+/gu) ?? []).length);
      const level = flesch >= 90 ? 'Very easy' : flesch >= 70 ? 'Easy' : flesch >= 60 ? 'Plain English' : flesch >= 50 ? 'Fairly difficult' : flesch >= 30 ? 'Difficult' : 'Very difficult';
      return { table: [['Measure', 'Value'], ['Sentences', String(sentences.length)], ['Words', String(words.length)], ['Average words per sentence', fmt(wps, 1)], ['Shortest sentence', `${Math.min(...lens)} words`], ['Longest sentence', `${Math.max(...lens)} words`], ['Syllables (estimated)', String(syl)], ['Flesch reading ease', `${fmt(flesch, 1)} (${level})`], ['Flesch-Kincaid grade', fmt(grade, 1)]] };
    },
  },
  'markdown-diff': {
    inputLabel: 'Original Markdown',
    sample: '# Title\n\nFirst paragraph.\n\n- one\n- two',
    rows: 6,
    outputLabel: 'Differences',
    fields: [{ key: 'b', label: 'Changed Markdown', type: 'area', def: '# Title\n\nFirst paragraph, edited.\n\n- one\n- two\n- three', rows: 6 }, { key: 'ws', label: 'Ignore whitespace changes', type: 'check', def: false }],
    run: (i, v) => {
      const d = computeLineDiff(i, str(v, 'b'), { ignoreWhitespace: bool(v, 'ws') });
      const add = d.filter((x) => x.type === 'add').length;
      const rem = d.filter((x) => x.type === 'remove').length;
      return { text: d.map((x) => `${x.type === 'add' ? '+' : x.type === 'remove' ? '-' : ' '} ${x.text}`).join('\n'), note: `${add} line${add === 1 ? '' : 's'} added, ${rem} removed.` };
    },
  },
  'fancy-text': {
    sample: 'Freetools 2026',
    outputLabel: 'Styles',
    run: (i) => ({
      table: [['Style', 'Result'], ...([['Bold', 'bold'], ['Bold serif', 'boldSerif'], ['Italic', 'italic'], ['Italic serif', 'italicSerif'], ['Bold italic', 'boldItalic'], ['Script', 'script'], ['Bold script', 'boldScript'], ['Fraktur', 'fraktur'], ['Double-struck', 'doubleStruck'], ['Monospace', 'monospace'], ['Circled', 'circled'], ['Squared', 'squared'], ['Small caps', 'smallcaps'], ['Fullwidth', 'fullwidth'], ['Upside down', 'flip'], ['Strikethrough', 'strike'], ['Underline', 'underline'], ['Wide', 'wide']] as [string, string][]).map(([n, k]) => [n, fancy(k, i)])],
      note: 'Copy a line from the table. These are Unicode look-alikes, so some apps and screen readers read them badly.',
    }),
  },
  'bold-text': { sample: 'Make this stand out', fields: [{ key: 'serif', label: 'Serif style', type: 'check', def: false }], run: (i, v) => fancy(bool(v, 'serif') ? 'boldSerif' : 'bold', i) },
  'italic-text': { sample: 'Make this lean', fields: [{ key: 'serif', label: 'Serif style', type: 'check', def: false }, { key: 'bold', label: 'Bold italic', type: 'check', def: false }], run: (i, v) => fancy(bool(v, 'bold') ? (bool(v, 'serif') ? 'boldItalicSerif' : 'boldItalic') : bool(v, 'serif') ? 'italicSerif' : 'italic', i) },
  'cursive-text': { sample: 'Elegant handwriting', fields: [{ key: 'bold', label: 'Bold script', type: 'check', def: false }], run: (i, v) => fancy(bool(v, 'bold') ? 'boldScript' : 'script', i) },
  'strikethrough-text': { sample: 'Cross this out', fields: [{ key: 'kind', label: 'Line', type: 'select', def: 'strike', options: [['strike', 'Strikethrough'], ['underline', 'Underline'], ['slash', 'Slash through']] }], run: (i, v) => fancy(str(v, 'kind'), i) },
  'upside-down-text': { sample: 'Turn this around', run: (i) => fancy('flip', i) },
  'small-caps-text': { sample: 'Small Capitals Look Neat', run: (i) => fancy('smallcaps', i) },
  'bubble-text': { sample: 'Bubble letters 2026', fields: [{ key: 'kind', label: 'Style', type: 'select', def: 'circled', options: [['circled', 'Circled'], ['squared', 'Squared']] }], run: (i, v) => fancy(str(v, 'kind'), i) },
  'fancy-to-plain': { inputLabel: 'Fancy text', sample: '𝗙𝗿𝗲𝗲𝘁𝗼𝗼𝗹𝘀 Ⓑⓤⓑⓑⓛⓔ ｆｕｌｌｗｉｄｔｈ s̶t̶r̶i̶k̶e̶ ꜱᴍᴀʟʟ ᴄᴀᴘꜱ', run: (i) => toPlain(i) },
  'text-redactor': {
    sample: 'Email ana@example.com or call (250) 555-0199. Card 4111 1111 1111 1111. Secret project: Falcon.',
    fields: [
      { key: 'terms', label: 'Words or phrases to hide (one per line)', type: 'area', def: 'Falcon', rows: 3 },
      { key: 'emails', label: 'Email addresses', type: 'check', def: true },
      { key: 'phones', label: 'Phone numbers', type: 'check', def: true },
      { key: 'urls', label: 'Web links', type: 'check', def: false },
      { key: 'digits', label: 'Long digit runs (cards, IDs)', type: 'check', def: true },
      { key: 'style', label: 'Replace with', type: 'select', def: 'block', options: [['block', '█ blocks, same length'], ['tag', '[REDACTED]'], ['star', '* stars, same length']] },
    ],
    run: (i, v) => {
      const mask = (m: string) => (str(v, 'style') === 'tag' ? '[REDACTED]' : (str(v, 'style') === 'star' ? '*' : '█').repeat(m.length));
      let t = i;
      let n = 0;
      const apply = (re: RegExp) => {
        t = t.replace(re, (m) => (n++, mask(m)));
      };
      for (const term of lines(str(v, 'terms')).map((x) => x.trim()).filter(Boolean)) apply(new RegExp(escapeRegex(term), 'gi'));
      if (bool(v, 'emails')) apply(/[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g);
      if (bool(v, 'urls')) apply(/\b(?:https?:\/\/|www\.)[^\s<>"')\]]+/gi);
      if (bool(v, 'phones')) apply(/(?<!\d)(?:\+?\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)|\d{2,4})[\s.-]?\d{3}[\s.-]?\d{3,4}(?!\d)/g);
      if (bool(v, 'digits')) apply(/\b\d(?:[ -]?\d){8,}\b/g);
      return { text: t, note: `${n} item${n === 1 ? '' : 's'} hidden. Check the result yourself before you share it; patterns can miss things.` };
    },
  },
};

export type { Values };
