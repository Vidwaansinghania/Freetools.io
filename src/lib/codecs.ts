export function encodeBase64Utf8(text: string, urlSafe = false): string {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  let b64 = btoa(bin);
  if (urlSafe) {
    b64 = b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  return b64;
}

export function decodeBase64Utf8(input: string): string {
  let clean = input.trim().replace(/\s+/g, '');
  clean = clean.replace(/-/g, '+').replace(/_/g, '/');
  while (clean.length % 4 !== 0) clean += '=';
  const bin = atob(clean);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
}

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function unescapeHtml(str: string): string {
  const map: Record<string, string> = {
    '&amp;': '&',
    '&lt;': '<',
    '&gt;': '>',
    '&quot;': '"',
    '&#39;': "'",
    '&#x27;': "'",
    '&nbsp;': ' ',
  };
  return str.replace(/&(amp|lt|gt|quot|#39|#x27|nbsp);/g, (m) => map[m] ?? m);
}

export interface DecodedJwt {
  header: Record<string, unknown>;
  payload: Record<string, unknown>;
  signature: string;
}

export function decodeJwt(token: string): DecodedJwt {
  const parts = token.trim().split('.');
  if (parts.length !== 3) {
    throw new Error('JWT must contain 3 dot-separated segments');
  }
  const header = JSON.parse(decodeBase64Utf8(parts[0])) as Record<string, unknown>;
  const payload = JSON.parse(decodeBase64Utf8(parts[1])) as Record<string, unknown>;
  return { header, payload, signature: parts[2] };
}

/** RFC 4180 style CSV parser supporting quoted fields & newlines inside quotes */
export function parseCsv(text: string, delimiter = ','): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(cell);
      cell = '';
    } else if (ch === '\r') {
      if (text[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else if (ch === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.length > 1 || (r.length === 1 && r[0].trim() !== ''));
}

export function csvToJson(csvText: string, delimiter = ',', hasHeader = true): Record<string, string>[] | string[][] {
  const rows = parseCsv(csvText, delimiter);
  if (rows.length === 0) return [];
  if (!hasHeader) return rows;
  const headers = rows[0].map((h, idx) => h.trim() || `col_${idx + 1}`);
  return rows.slice(1).map((r) => {
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      obj[h] = r[idx] ?? '';
    });
    return obj;
  });
}

export function jsonToCsv(data: unknown, delimiter = ','): string {
  if (!Array.isArray(data) || data.length === 0) {
    throw new Error('JSON input must be a non-empty array');
  }
  const escapeCell = (val: unknown): string => {
    const s = val === null || val === undefined ? '' : typeof val === 'object' ? JSON.stringify(val) : String(val);
    if (s.includes(delimiter) || s.includes('"') || s.includes('\n') || s.includes('\r')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };

  if (typeof data[0] === 'object' && data[0] !== null && !Array.isArray(data[0])) {
    const keys = Array.from(
      new Set(
        data.flatMap((item) => (typeof item === 'object' && item !== null ? Object.keys(item as Record<string, unknown>) : [])),
      ),
    );
    const lines = [
      keys.map(escapeCell).join(delimiter),
      ...data.map((item) => {
        const rec = (typeof item === 'object' && item !== null ? item : {}) as Record<string, unknown>;
        return keys.map((k) => escapeCell(rec[k])).join(delimiter);
      }),
    ];
    return lines.join('\n');
  }
  if (Array.isArray(data[0])) {
    return (data as unknown[][]).map((row) => row.map(escapeCell).join(delimiter)).join('\n');
  }
  throw new Error('JSON array elements must be objects or arrays');
}

/** Lightweight YAML serializer for JSON-compatible values */
export function jsonToYaml(value: unknown, indent = 0): string {
  const pad = ' '.repeat(indent);
  if (value === null || value === undefined) return 'null';
  if (typeof value === 'boolean' || typeof value === 'number') return String(value);
  if (typeof value === 'string') {
    if (
      value === '' ||
      /^(true|false|null|yes|no|on|off|~)$/i.test(value) ||
      /^[\d.+-]+$/.test(value) ||
      /[:#\-\n\r\t{}[\],&*?|<>=!%@`]/.test(value) ||
      value.startsWith(' ') ||
      value.endsWith(' ')
    ) {
      return JSON.stringify(value);
    }
    return value;
  }
  if (Array.isArray(value)) {
    if (value.length === 0) return '[]';
    return value
      .map((item) => {
        if (typeof item === 'object' && item !== null) {
          const nested = jsonToYaml(item, indent + 2);
          return `${pad}- ${nested.trimStart()}`;
        }
        return `${pad}- ${jsonToYaml(item, indent + 2)}`;
      })
      .join('\n');
  }
  const entries = Object.entries(value as Record<string, unknown>);
  if (entries.length === 0) return '{}';
  return entries
    .map(([k, v]) => {
      const safeKey = /[:\s#-]/.test(k) ? JSON.stringify(k) : k;
      if (typeof v === 'object' && v !== null) {
        if (Array.isArray(v) && v.length === 0) return `${pad}${safeKey}: []`;
        if (!Array.isArray(v) && Object.keys(v).length === 0) return `${pad}${safeKey}: {}`;
        return `${pad}${safeKey}:\n${jsonToYaml(v, indent + 2)}`;
      }
      return `${pad}${safeKey}: ${jsonToYaml(v, indent + 2)}`;
    })
    .join('\n');
}

function parseYamlScalar(raw: string): unknown {
  const s = raw.trim();
  if (s === '' || s === 'null' || s === '~') return null;
  if (s === 'true') return true;
  if (s === 'false') return false;
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    if (s.startsWith('"')) {
      try {
        return JSON.parse(s);
      } catch {
        return s.slice(1, -1);
      }
    }
    return s.slice(1, -1).replace(/''/g, "'");
  }
  if (s === '[]') return [];
  if (s === '{}') return {};
  if ((s.startsWith('[') && s.endsWith(']')) || (s.startsWith('{') && s.endsWith('}'))) {
    try {
      return JSON.parse(s);
    } catch {
      return s;
    }
  }
  if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s);
  return s;
}

/** Lightweight YAML parser for standard config objects, lists, and nested blocks */
export function yamlToJson(yamlText: string): unknown {
  const rawLines = yamlText
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => {
      // Strip inline comment outside quotes
      let inSingle = false;
      let inDouble = false;
      for (let i = 0; i < line.length; i++) {
        const c = line[i];
        if (c === "'" && !inDouble) inSingle = !inSingle;
        else if (c === '"' && !inSingle && line[i - 1] !== '\\') inDouble = !inDouble;
        else if (c === '#' && !inSingle && !inDouble && (i === 0 || line[i - 1] === ' ')) {
          return line.slice(0, i);
        }
      }
      return line;
    })
    .filter((l) => l.trim() !== '' && l.trim() !== '---' && l.trim() !== '...');

  if (rawLines.length === 0) return {};

  interface LineNode {
    indent: number;
    content: string;
  }

  const lines: LineNode[] = rawLines.map((l) => ({
    indent: l.length - l.trimStart().length,
    content: l.trim(),
  }));

  let pos = 0;

  function parseBlock(minIndent: number): unknown {
    if (pos >= lines.length) return null;
    const isSeq = lines[pos].content.startsWith('- ') || lines[pos].content === '-';
    if (isSeq) {
      const arr: unknown[] = [];
      const baseIndent = lines[pos].indent;
      while (pos < lines.length && lines[pos].indent === baseIndent && (lines[pos].content.startsWith('- ') || lines[pos].content === '-')) {
        const rest = lines[pos].content.slice(1).trim();
        pos++;
        if (rest === '') {
          arr.push(pos < lines.length && lines[pos].indent > baseIndent ? parseBlock(baseIndent + 1) : null);
        } else {
          const kvIdx = findColonIndex(rest);
          if (kvIdx !== -1) {
            const obj: Record<string, unknown> = {};
            const k = cleanKey(rest.slice(0, kvIdx));
            const vStr = rest.slice(kvIdx + 1).trim();
            obj[k] = vStr === '' && pos < lines.length && lines[pos].indent > baseIndent + 2
              ? parseBlock(baseIndent + 2)
              : parseYamlScalar(vStr);
            while (pos < lines.length && lines[pos].indent > baseIndent) {
              const line = lines[pos];
              const subKv = findColonIndex(line.content);
              if (subKv === -1) break;
              const sk = cleanKey(line.content.slice(0, subKv));
              const sv = line.content.slice(subKv + 1).trim();
              const curIndent = line.indent;
              pos++;
              obj[sk] = sv === '' && pos < lines.length && lines[pos].indent > curIndent
                ? parseBlock(curIndent + 1)
                : parseYamlScalar(sv);
            }
            arr.push(obj);
          } else {
            arr.push(parseYamlScalar(rest));
          }
        }
      }
      return arr;
    }

    const obj: Record<string, unknown> = {};
    const baseIndent = lines[pos].indent;
    if (baseIndent < minIndent) return null;
    while (pos < lines.length && lines[pos].indent === baseIndent) {
      const line = lines[pos];
      if (line.content.startsWith('- ')) break;
      const kvIdx = findColonIndex(line.content);
      if (kvIdx === -1) {
        pos++;
        continue;
      }
      const key = cleanKey(line.content.slice(0, kvIdx));
      const valStr = line.content.slice(kvIdx + 1).trim();
      pos++;
      if (valStr === '') {
        if (pos < lines.length && lines[pos].indent > baseIndent) {
          obj[key] = parseBlock(baseIndent + 1);
        } else {
          obj[key] = null;
        }
      } else {
        obj[key] = parseYamlScalar(valStr);
      }
    }
    return obj;
  }

  return parseBlock(0);
}

function findColonIndex(s: string): number {
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === "'" && !inDouble) inSingle = !inSingle;
    else if (c === '"' && !inSingle && s[i - 1] !== '\\') inDouble = !inDouble;
    else if (c === ':' && !inSingle && !inDouble && (i === s.length - 1 || s[i + 1] === ' ')) {
      return i;
    }
  }
  return -1;
}

function cleanKey(k: string): string {
  const t = k.trim();
  if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) {
    return t.slice(1, -1);
  }
  return t;
}

/** BigInt parser supporting bases 2, 8, 10, 16 */
export function parseBigIntBase(input: string, base: 2 | 8 | 10 | 16): bigint {
  const clean = input.trim().replace(/[_\s]/g, '');
  if (!clean) throw new Error('Empty number');
  const negative = clean.startsWith('-');
  const body = negative || clean.startsWith('+') ? clean.slice(1) : clean;
  if (!body) throw new Error('Invalid number');

  const prefixMap: Record<2 | 8 | 10 | 16, string> = { 2: '0b', 8: '0o', 10: '', 16: '0x' };
  const stripMap: Record<2 | 8 | 10 | 16, RegExp> = {
    2: /^0b/i,
    8: /^0o/i,
    10: /^/,
    16: /^0x/i,
  };
  const validMap: Record<2 | 8 | 10 | 16, RegExp> = {
    2: /^[01]+$/,
    8: /^[0-7]+$/,
    10: /^[0-9]+$/,
    16: /^[0-9a-fA-F]+$/,
  };
  const digits = body.replace(stripMap[base], '');
  if (!validMap[base].test(digits)) {
    throw new Error(`Invalid base-${base} digit`);
  }
  const val = BigInt(prefixMap[base] + digits);
  return negative ? -val : val;
}

export function splitIdentifierWords(input: string): string[] {
  return input
    .trim()
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .replace(/[_\-./\\]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

export function convertCases(input: string): Record<string, string> {
  const words = splitIdentifierWords(input);
  const lower = words.map((w) => w.toLowerCase());
  const cap = (w: string) => (w ? w[0].toUpperCase() + w.slice(1).toLowerCase() : '');
  return {
    camelCase: lower.map((w, i) => (i === 0 ? w : cap(w))).join(''),
    PascalCase: lower.map(cap).join(''),
    snake_case: lower.join('_'),
    SCREAMING_SNAKE_CASE: lower.join('_').toUpperCase(),
    'kebab-case': lower.join('-'),
    'COBOL-CASE': lower.join('-').toUpperCase(),
    'dot.case': lower.join('.'),
    'path/case': lower.join('/'),
    'Title Case': lower.map(cap).join(' '),
    'Sentence case': lower.length > 0 ? [cap(lower[0]), ...lower.slice(1)].join(' ') : '',
  };
}
