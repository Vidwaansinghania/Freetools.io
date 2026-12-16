import { describe, expect, it } from 'vitest';
import { TRANSFORMS, CALCS } from '../specs';
import { describe as stats, flatten, inferSchema, jsonDiff, jsonToTs, mockRows, quantile, readCsv, runJsonPath, sortKeys, unflatten } from '../specs/data';
import { fancy, formatMarkdown, githubSlug, loremSentence, lorem, markdownToc, sentenceStats, toPlain } from '../specs/text';
import { graphemes, splitThread, xLength } from '../specs/social';
import { palette } from '../specs/design';
import { buildInsert } from '../specs/dev2';
import { WORDS } from '../specs/security';

const t = async (id: string, input: string, v: Record<string, string | number | boolean> = {}) => {
  const spec = TRANSFORMS[id];
  const defaults = Object.fromEntries((spec.fields ?? []).map((f) => [f.key, f.def]));
  const r = await spec.run(input, { ...defaults, ...v } as never);
  return typeof r === 'string' ? { text: r } : r;
};

describe('csv tools', () => {
  it('detects delimiters and keeps quoted commas', () => {
    expect(readCsv('a;b;c\n1;2;3', 'auto').d).toBe(';');
    expect(readCsv('a\tb\n1\t2', 'auto').d).toBe('\t');
    expect(readCsv('n,city\nAva,"Austin, TX"', 'auto').rows[1]).toEqual(['Ava', 'Austin, TX']);
  });
  it('removes duplicates by key and reports the count', async () => {
    const r = await t('csv-dedupe', 'name,age\nAva,1\nava ,2\nLiam,3', { cols: 'name', ci: true });
    expect(r.text).toBe('name,age\nAva,1\nLiam,3');
    expect(r.note).toMatch(/Removed 1/);
    const last = await t('csv-dedupe', 'name,age\nAva,1\nAva,2', { cols: 'name', keep: 'last' });
    expect(last.text).toBe('name,age\nAva,2');
  });
  it('sorts numerically and filters', async () => {
    const r = await t('csv-sort-filter', 'n,v\na,10\nb,9\nc,100', { fcol: '', scol: 'v', sdir: 'desc' });
    expect(r.text).toBe('n,v\nc,100\na,10\nb,9');
    const f = await t('csv-sort-filter', 'n,v\na,10\nb,9\nc,100', { fcol: 'v', fop: 'gt', fval: '9', scol: '' });
    expect(f.text).toBe('n,v\na,10\nc,100');
  });
  it('splits and merges columns', async () => {
    expect((await t('csv-split-column', 'full,x\nAva Singh,1', { col: 'full', by: ' ' })).text).toBe('full 1,full 2,x\nAva,Singh,1');
    expect((await t('csv-merge-columns', 'a,b,c\n1,2,3', { cols: 'a,b', sep: '-', name: 'ab' })).text).toBe('ab,c\n1-2,3');
  });
  it('validates ragged rows', async () => {
    const r = await t('csv-validator', 'a,b\n1,2,3\n4');
    expect(r.table!.filter((x) => x[0] === 'Error')).toHaveLength(2);
  });
  it('builds SQL inserts with escaping', () => {
    expect(buildInsert('t', ['a', 'b'], [['1', "O'Brien"], ['', 'x']], { ident: 'none', multi: true, quoteAll: false })).toBe("INSERT INTO t (a, b)\nVALUES\n  (1, 'O''Brien'),\n  (NULL, 'x');");
  });
});

describe('json tools', () => {
  it('round trips flatten and unflatten', () => {
    const data = { a: { b: [1, { c: 2 }], d: null }, e: 'x' };
    const flat = flatten(data);
    expect(flat['a.b[1].c']).toBe(2);
    expect(unflatten(flat)).toEqual(data);
  });
  it('diffs by path', () => {
    const d = jsonDiff({ a: 1, b: [1, 2], c: { d: 1 } }, { a: 2, b: [1, 2, 3], e: 1 });
    expect(d).toEqual([['Changed', '$.a', '1', '2'], ['Added', '$.b[2]', '', '3'], ['Removed', '$.c', '{"d":1}', ''], ['Added', '$.e', '', '1']]);
  });
  it('runs JSONPath queries with filters', () => {
    const doc = { store: { book: [{ t: 'A', p: 8.95, c: 'x' }, { t: 'B', p: 12.99, c: 'x' }, { t: 'C', p: 22.99, c: 'y' }] } };
    expect(runJsonPath(doc, '$.store.book[*].t').map((h) => h.value)).toEqual(['A', 'B', 'C']);
    expect(runJsonPath(doc, '$.store.book[?(@.p < 15)].t').map((h) => h.value)).toEqual(['A', 'B']);
    expect(runJsonPath(doc, "$.store.book[?(@.p > 10 && @.c == 'x')].t").map((h) => h.value)).toEqual(['B']);
    expect(runJsonPath(doc, '$..p').map((h) => h.value)).toEqual([8.95, 12.99, 22.99]);
    expect(runJsonPath(doc, '$.store.book[-1].t')[0].value).toBe('C');
    expect(runJsonPath(doc, '$.store.book[0:2].t').map((h) => h.value)).toEqual(['A', 'B']);
    expect(() => runJsonPath(doc, 'store')).toThrow();
  });
  it('infers a schema and TypeScript types', () => {
    const sample = [{ id: 1, tags: ['a'], when: '2026-01-01T00:00:00Z' }, { id: 2 }];
    const s = inferSchema([sample]) as { items: { required: string[]; properties: Record<string, { format?: string }> } };
    expect(s.items.required).toEqual(['id']);
    expect(s.items.properties.when.format).toBe('date-time');
    const ts = jsonToTs({ id: 1, name: 'a', address: { city: 'x' }, orders: [{ sku: 's', note: 'n' }, { sku: 't' }] }, 'Person');
    expect(ts).toContain('export interface Person');
    expect(ts).toContain('address: Address;');
    expect(ts).toContain('note?: string;');
    expect(ts).toContain('orders: Order[];');
    expect(JSON.stringify(sortKeys({ b: 1, a: { d: 1, c: 2 } }))).toBe('{"a":{"c":2,"d":1},"b":1}');
  });
});

describe('statistics', () => {
  it('matches textbook values', () => {
    const xs = [2, 4, 4, 4, 5, 5, 7, 9];
    expect(stats(xs, false).sd).toBe(2);
    expect(stats(xs, false).variance).toBe(4);
    expect(stats(xs, true).variance).toBeCloseTo(4.5714, 4);
    expect(quantile([1, 2, 3, 4, 5], 0.5)).toBe(3);
    expect(quantile([1, 2, 3, 4], 0.25)).toBe(1.75);
  });
  it('generates the requested rows', () => {
    const m = mockRows('id:id\nname:name\nage:int(18..20)\nok:bool', 7);
    expect(m.rows).toHaveLength(7);
    expect(m.cols).toEqual(['id', 'name', 'age', 'ok']);
    expect(m.rows.every((r) => Number(r[2]) >= 18 && Number(r[2]) <= 20)).toBe(true);
    expect(() => mockRows('x:nope', 1)).toThrow(/Unknown type/);
  });
});

describe('text tools', () => {
  it('styles and unstyles fancy text', () => {
    expect(fancy('boldSerif', 'Ab1')).toBe('𝐀𝐛𝟏');
    expect(fancy('script', 'Hello')).toBe('ℋℯ𝓁𝓁ℴ');
    expect(fancy('circled', 'A1')).toBe('Ⓐ①');
    expect(fancy('smallcaps', 'Hello')).toBe('ʜᴇʟʟᴏ');
    expect(fancy('flip', 'abc')).toBe('ɔqɐ');
    for (const style of ['bold', 'boldSerif', 'italic', 'italicSerif', 'script', 'boldScript', 'fraktur', 'doubleStruck', 'monospace', 'circled', 'fullwidth', 'smallcaps', 'strike']) {
      expect(toPlain(fancy(style, 'Hello World 2026')).toLowerCase(), style).toBe('hello world 2026');
    }
  });
  it('builds a Markdown table of contents with GitHub slugs', () => {
    const toc = markdownToc('# Guide\n## Install\n### Windows\n## Usage\n```\n# no\n```\n## Usage', 1, 3, false);
    expect(toc).toBe('- [Guide](#guide)\n  - [Install](#install)\n    - [Windows](#windows)\n  - [Usage](#usage)\n  - [Usage](#usage-1)');
    expect(githubSlug('Hello, World! (v2)', new Map())).toBe('hello-world-v2');
  });
  it('formats Markdown without touching code fences', () => {
    const out = formatMarkdown('#Title\n* a\n* b\n```\n#keep\n```\n|a|b|\n|-|-|\n|long|x|');
    expect(out).toContain('# Title');
    expect(out).toContain('- a');
    expect(out).toContain('#keep');
    expect(out).toContain('| long | x   |');
  });
  it('extracts and cleans', async () => {
    expect((await t('extract-emails', 'a@x.com, b@y.org a@x.com')).text).toBe('a@x.com\nb@y.org');
    expect((await t('extract-urls', 'See https://a.com/x?y=1, and www.b.org.')).text).toBe('https://a.com/x?y=1\nwww.b.org');
    expect((await t('extract-numbers', 'a 1,234.5 b -2', { sum: true })).note).toMatch(/sum 1,232\.5/);
    expect((await t('smart-quotes', '“hi” – it’s…')).text).toBe('"hi" - it\'s...');
    expect((await t('find-replace', 'Cat cat', { find: 'cat', rep: 'dog', case: false })).text).toBe('dog dog');
    expect((await t('find-replace', 'a.b', { find: '.', rep: '$&', regex: false })).text).toBe('a$&b');
    expect((await t('line-numbers', 'a\nb', { mode: 'add', pad: true })).text).toBe('1. a\n2. b');
    expect((await t('reverse-lines', 'a\nb\nc')).text).toBe('c\nb\na');
    expect((await t('text-redactor', 'mail ana@x.com now', { terms: '' })).text).toBe('mail █████████ now');
  });
  it('counts sentences and words', () => {
    const s = sentenceStats('One. Two words! Is this three?');
    expect(s.sentences).toHaveLength(3);
    expect(s.words).toHaveLength(6);
  });
  it('makes lorem ipsum of the requested size', () => {
    expect(lorem('words', 12, true).split(' ')).toHaveLength(12);
    expect(lorem('words', 5, true).startsWith('lorem ipsum')).toBe(true);
    expect(lorem('paragraphs', 3, false).split('\n\n')).toHaveLength(3);
    expect(loremSentence().endsWith('.')).toBe(true);
  });
});

describe('social tools', () => {
  it('counts graphemes and X-weighted length', () => {
    expect(graphemes('a👨‍👩‍👧b')).toHaveLength(3);
    expect(xLength('hi https://example.com/very/long/path')).toBe(3 + 23);
    expect(xLength('日本')).toBe(4);
  });
  it('splits threads under the limit, with correct numbering', () => {
    const text = 'Sentence number one is here. ' .repeat(30).trim();
    const posts = splitThread(text, 100, 'slash');
    expect(posts.length).toBeGreaterThan(1);
    posts.forEach((p, i) => {
      expect(p.length).toBeLessThanOrEqual(100);
      expect(p.endsWith(` ${i + 1}/${posts.length}`)).toBe(true);
    });
    const long = splitThread('x'.repeat(250), 100, 'none');
    expect(long.every((p) => p.length <= 100)).toBe(true);
    expect(long.join('')).toBe('x'.repeat(250));
    expect(splitThread('', 100, 'none')).toEqual([]);
  });
  it('formats hashtags', async () => {
    expect((await t('hashtag-formatter', 'travel photography\nBuild in public', { style: 'pascal' })).text).toBe('#TravelPhotography\n#BuildInPublic');
    expect((await t('hashtag-organizer', '#A #b #a #B #c #c #c', { sort: 'freq', max: 0 })).text).toBe('#c #A #b');
  });
});

describe('design and security', () => {
  it('builds color harmonies', () => {
    expect(palette('#ff0000', 'complementary')).toEqual(['#ff0000', '#00ffff']);
    expect(palette('#ff0000', 'triadic')).toEqual(['#ff0000', '#00ff00', '#0000ff']);
  });
  it('computes a type scale and clamp-ready values', async () => {
    const r = await CALCS['type-scale'].run({ base: 16, ratio: '1.25', up: 2, down: 1, root: 16 } as never);
    expect(r.table![1][1]).toBe('25'); // two steps up from 16px at 1.25
    expect(r.table![3][1]).toBe('16');
    const dpi = await CALCS['dpi-print-size'].run({ mode: 'size', w: 3000, h: 2000, dpi: 300 } as never);
    expect(dpi.rows![0].value).toContain('10 x 6.67 in');
  });
  it('has a clean word list', () => {
    expect(WORDS.length).toBeGreaterThan(450);
    expect(new Set(WORDS).size).toBe(WORDS.length);
    expect(WORDS.every((w) => /^[a-z]{2,8}$/.test(w))).toBe(true);
  });
  it('inspects tokens', async () => {
    const r = await CALCS['token-inspector'].run({ token: 'eyJhbGciOiJIUzI1NiJ9.eyJleHAiOjE1MDAwMDAwMDAsInN1YiI6ImEifQ.abc' } as never);
    expect(r.rows![0].value).toMatch(/JWT/);
    expect(r.rows!.some((x) => x.label === 'JWT exp' && /EXPIRED/.test(x.value))).toBe(true);
  });
});
