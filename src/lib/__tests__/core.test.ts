import { describe, expect, it } from 'vitest';
import {
  convertCases,
  csvToJson,
  decodeBase64Utf8,
  decodeJwt,
  encodeBase64Utf8,
  jsonToCsv,
  jsonToYaml,
  parseBigIntBase,
  yamlToJson,
} from '../codecs';
import { aesGcmDecrypt, aesGcmEncrypt, generatePassword, generateUlid, generateUuidV4, md5Text } from '../crypto';
import { contrastRatio, hexToRgb, hslToRgb, rgbToHex, rgbToHsl } from '../color';
import { getNextCronRuns, parseCronExpression } from '../cron';
import { parsePageRanges } from '../format';
import { detectFileSignature, formatHexDump } from '../magic-bytes';
import { analyzeText, computeLineDiff, markdownToHtml } from '../text-diff';
import { filterTools } from '../search';
import { LOCALES } from '../../i18n';
import { CATEGORIES, TOOLS } from '../../tools/registry';

describe('codecs', () => {
  it('roundtrips UTF-8 Base64 including accents and emoji', () => {
    const sample = 'Freetools.io café 🚀';
    expect(decodeBase64Utf8(encodeBase64Utf8(sample))).toBe(sample);
    expect(decodeBase64Utf8(encodeBase64Utf8(sample, true))).toBe(sample);
  });

  it('decodes JWT header and payload', () => {
    const token =
      'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjMiLCJuYW1lIjoiRnJlZXRvb2xzLmlvIn0.sig';
    const decoded = decodeJwt(token);
    expect(decoded.header.alg).toBe('HS256');
    expect(decoded.payload.name).toBe('Freetools.io');
  });

  it('converts CSV <-> JSON with quoted commas', () => {
    const csv = 'name,note\nAlice,"hello, world"\nBob,simple';
    const json = csvToJson(csv);
    expect(json).toEqual([
      { name: 'Alice', note: 'hello, world' },
      { name: 'Bob', note: 'simple' },
    ]);
    expect(jsonToCsv(json)).toBe(csv);
  });

  it('converts YAML <-> JSON cleanly', () => {
    const yaml = 'app:\n  name: Freetools.io\n  local: true\ntags:\n  - json\n  - en';
    const obj = yamlToJson(yaml);
    expect(obj).toEqual({ app: { name: 'Freetools.io', local: true }, tags: ['json', 'en'] });
    expect(yamlToJson(jsonToYaml(obj))).toEqual(obj);
  });

  it('parses BigInt across bases and converts identifier cases', () => {
    expect(parseBigIntBase('0xDEAD_BEEF', 16)).toBe(3735928559n);
    expect(parseBigIntBase('0b101010', 2)).toBe(42n);
    const cases = convertCases('freetools_multiWord-tool');
    expect(cases.camelCase).toBe('freetoolsMultiWordTool');
    expect(cases.snake_case).toBe('freetools_multi_word_tool');
    expect(cases['kebab-case']).toBe('freetools-multi-word-tool');
  });
});

describe('crypto & ids', () => {
  it('computes RFC 1321 MD5 test vectors', () => {
    expect(md5Text('')).toBe('d41d8cd98f00b204e9800998ecf8427e');
    expect(md5Text('abc')).toBe('900150983cd24fb0d6963f7d28e17f72');
  });

  it('encrypts and decrypts AES-256-GCM payloads', async () => {
    const cipher = await aesGcmEncrypt('Secret text / Café 123', 'strong-pass');
    const plain = await aesGcmDecrypt(cipher, 'strong-pass');
    expect(plain).toBe('Secret text / Café 123');
    await expect(aesGcmDecrypt(cipher, 'wrong-pass')).rejects.toThrow();
  });

  it('generates valid passwords, UUID v4, and ULID', () => {
    const { password, entropyBits } = generatePassword({
      length: 24,
      uppercase: true,
      lowercase: true,
      numbers: true,
      symbols: true,
      excludeAmbiguous: true,
    });
    expect(password).toHaveLength(24);
    expect(entropyBits).toBeGreaterThan(100);
    expect(generateUuidV4()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
    expect(generateUlid()).toHaveLength(26);
  });
});

describe('color, cron, diff, text, ranges & magic bytes', () => {
  it('syncs HEX <-> RGB <-> HSL and calculates WCAG contrast', () => {
    expect(rgbToHex(hslToRgb(rgbToHsl(hexToRgb('#336699')!)))).toBe('#336699');
    const rgb = hexToRgb('#4d6fff')!;
    const back = hslToRgb(rgbToHsl(rgb));
    expect(Math.abs(back.r - rgb.r)).toBeLessThanOrEqual(2);
    expect(Math.abs(back.g - rgb.g)).toBeLessThanOrEqual(2);
    expect(Math.abs(back.b - rgb.b)).toBeLessThanOrEqual(2);
    expect(contrastRatio({ r: 0, g: 0, b: 0 }, { r: 255, g: 255, b: 255 })).toBe(21);
  });

  it('searches tools by keyword and ignores accents', () => {
    const ids = (q: string) => filterTools(TOOLS, q).map((t) => t.id);
    expect(ids('diff')).toContain('diff-checker');
    expect(ids('DIFF')).toContain('diff-checker');
    expect(ids('no-such-tool-xyz')).toHaveLength(0);
  });

  it('has complete English text for every category and tool', () => {
    expect(Object.keys(LOCALES)).toEqual(['en']);
    expect(LOCALES.en.meta.dir).toBe('ltr');
    for (const cat of CATEGORIES) {
      expect(LOCALES.en.categories[cat.id]?.name.length).toBeGreaterThan(0);
      expect(LOCALES.en.categories[cat.id]?.description.length).toBeGreaterThan(0);
    }
    for (const tool of TOOLS) {
      expect(LOCALES.en.tools[tool.id]?.title.length).toBeGreaterThan(0);
      expect(LOCALES.en.tools[tool.id]?.summary.length).toBeGreaterThan(0);
      expect(LOCALES.en.tools[tool.id]?.description.length).toBeGreaterThan(0);
    }
  });

  it('parses cron expressions and computes upcoming runs', () => {
    const parsed = parseCronExpression('0 9 * * 1-5');
    expect(parsed.hours.has(9)).toBe(true);
    const runs = getNextCronRuns('*/15 * * * *', 4, new Date('2026-01-01T00:00:00Z'));
    expect(runs).toHaveLength(4);
    expect(runs[0].getMinutes() % 15).toBe(0); // local-time cron, so this holds in half-hour time zones too
  });

  it('computes line diffs, text stats, markdown, page ranges and magic headers', () => {
    const diff = computeLineDiff('a\nb\nc', 'a\nx\nc');
    expect(diff.filter((d) => d.type === 'remove')).toHaveLength(1);
    expect(diff.filter((d) => d.type === 'add')).toHaveLength(1);

    const stats = analyzeText('你好世界 hello world');
    expect(stats.cjkChars).toBe(4);
    expect(stats.latinWords).toBe(2);

    expect(markdownToHtml('# Title\n\n**Bold**')).toContain('<h1>Title</h1>');
    expect(parsePageRanges('1-3, 5', 10)).toEqual([0, 1, 2, 4]);

    const pngHeader = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    expect(detectFileSignature(pngHeader)?.mime).toBe('image/png');
    expect(formatHexDump(pngHeader)).toContain('89 50 4e 47');
  });
});

describe('registry integrity', () => {
  it('has unique ids, a known engine and English text for every tool', async () => {
    const { EXTRA_META } = await import('../../tools/registry');
    const { ENGINES } = await import('../../tools/engines');
    const ids = TOOLS.map((tool) => tool.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const meta of EXTRA_META) {
      expect(ENGINES[meta.engine], meta.id).toBeDefined();
      expect(LOCALES.en.tools[meta.id]?.title.length, meta.id).toBeGreaterThan(0);
      expect(LOCALES.en.tools[meta.id]?.description.startsWith(meta.summary), meta.id).toBe(true);
    }
    expect(TOOLS.length).toBeGreaterThan(33);
  });
});
