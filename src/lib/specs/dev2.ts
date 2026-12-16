import { jsonToYaml, yamlToJson } from '../codecs';
import { bool, num, str, type CalcRow, type CalcSpec, type FieldSpec, type TransformSpec } from './types';
import { lines, nonEmptyLines } from './util';
import { slugify } from './dev1';

/* =====================================================================
   SQL
   ===================================================================== */

const MULTI = [
  'UNION ALL', 'GROUP BY', 'ORDER BY', 'INSERT INTO', 'DELETE FROM', 'LEFT OUTER JOIN', 'RIGHT OUTER JOIN', 'FULL OUTER JOIN',
  'LEFT JOIN', 'RIGHT JOIN', 'INNER JOIN', 'FULL JOIN', 'CROSS JOIN', 'ON CONFLICT', 'ON DUPLICATE KEY UPDATE',
];
const CLAUSE = new Set([
  'SELECT', 'FROM', 'WHERE', 'GROUP BY', 'ORDER BY', 'HAVING', 'LIMIT', 'OFFSET', 'UNION', 'UNION ALL', 'INSERT INTO', 'VALUES', 'UPDATE', 'SET',
  'DELETE FROM', 'RETURNING', 'WITH', 'ON CONFLICT', 'ON DUPLICATE KEY UPDATE',
]);
const JOINS = new Set(['JOIN', 'LEFT JOIN', 'RIGHT JOIN', 'INNER JOIN', 'FULL JOIN', 'CROSS JOIN', 'LEFT OUTER JOIN', 'RIGHT OUTER JOIN', 'FULL OUTER JOIN']);
const KEYWORDS = new Set([
  ...CLAUSE, ...JOINS, 'AND', 'OR', 'NOT', 'IN', 'IS', 'NULL', 'AS', 'ON', 'DISTINCT', 'BETWEEN', 'LIKE', 'ILIKE', 'CASE', 'WHEN', 'THEN', 'ELSE', 'END',
  'ASC', 'DESC', 'EXISTS', 'ALL', 'ANY', 'CREATE', 'TABLE', 'ALTER', 'DROP', 'INDEX', 'PRIMARY', 'KEY', 'DEFAULT', 'COUNT', 'SUM', 'AVG', 'MIN', 'MAX',
  'TRUE', 'FALSE', 'USING', 'INTO', 'OVER', 'PARTITION', 'BY',
]);

const FUNCS = new Set(['COUNT', 'SUM', 'AVG', 'MIN', 'MAX', 'COALESCE', 'NULLIF', 'LOWER', 'UPPER', 'LENGTH', 'ROUND', 'CAST', 'DATE', 'EXTRACT']);

const SQL_TOKEN =
  /'(?:[^']|'')*'|"(?:[^"]|"")*"|`[^`]*`|--[^\n]*|\/\*[\s\S]*?\*\/|[A-Za-z_][\w$]*(?:\.[A-Za-z_*][\w$]*)*|\d+(?:\.\d+)?|<>|<=|>=|!=|\|\||::|[(),;=<>+\-*/%.]|\S/g;

export function tokenizeSql(sql: string): string[] {
  const raw = sql.match(SQL_TOKEN) ?? [];
  const out: string[] = [];
  for (let i = 0; i < raw.length; i++) {
    let merged = false;
    for (const m of MULTI) {
      const words = m.split(' ');
      const cand = raw.slice(i, i + words.length);
      if (cand.length === words.length && cand.every((w, k) => w.toUpperCase() === words[k])) {
        out.push(m);
        i += words.length - 1;
        merged = true;
        break;
      }
    }
    if (!merged) out.push(raw[i]);
  }
  return out;
}

export function formatSql(sql: string, upper = true, indentSize = 2): string {
  const toks = tokenizeSql(sql);
  const ind = ' '.repeat(indentSize);
  let out = '';
  let depth = 0;
  let clause = '';
  const parenClauses: string[] = [];
  const newline = (extra = 0) => {
    out = out.replace(/[ \t]+$/, '');
    out += '\n' + ind.repeat(Math.max(0, depth + extra));
  };
  let prev = '';
  for (const tk of toks) {
    const up = tk.toUpperCase();
    const isKw = KEYWORDS.has(up);
    const word = isKw && upper ? up : tk;
    if (tk.startsWith('--') || tk.startsWith('/*')) {
      out += (out && !out.endsWith('\n') ? ' ' : '') + tk;
      if (tk.startsWith('--')) newline();
      prev = tk;
      continue;
    }
    if (CLAUSE.has(up)) {
      if (out) newline();
      out += word + ' ';
      clause = up;
    } else if (JOINS.has(up)) {
      newline();
      out += word + ' ';
    } else if ((up === 'AND' || up === 'OR') && prev.toUpperCase() !== 'BETWEEN') {
      newline(1);
      out += word + ' ';
    } else if (tk === ',') {
      out = out.replace(/\s+$/, '') + ',';
      if (['SELECT', 'SET', 'GROUP BY', 'ORDER BY', 'RETURNING'].includes(clause) || (clause === 'VALUES' && prev === ')')) newline(1);
      else out += ' ';
    } else if (tk === '(') {
      const isFn = FUNCS.has(prev.toUpperCase()) || (/^[A-Za-z_][\w$.]*$/.test(prev) && !KEYWORDS.has(prev.toUpperCase()) && clause !== 'INSERT INTO');
      const needSpace = !(prev === '' || prev === '(' || isFn);
      out = out.replace(/ +$/, '');
      out += (needSpace && !out.endsWith('\n') && !out.endsWith('(') ? ' ' : '') + '(';
      depth++;
      parenClauses.push(clause);
    } else if (tk === ')') {
      depth = Math.max(0, depth - 1);
      clause = parenClauses.pop() ?? clause;
      out = out.replace(/\s+$/, '') + ')';
      out += ' ';
    } else if (tk === ';') {
      out = out.replace(/\s+$/, '') + ';\n';
      clause = '';
    } else if (tk === '.') {
      out = out.replace(/ +$/, '') + '.';
    } else {
      if (out.endsWith('\n')) out += ind.repeat(depth);
      out += word + ' ';
    }
    prev = tk;
  }
  return out
    .split('\n')
    .map((l) => l.replace(/\s+$/, ''))
    .join('\n')
    .replace(/\(\s+/g, '(')
    .replace(/\s+\)/g, ')')
    .trim();
}

export function minifySql(sql: string): string {
  const toks = (sql.match(SQL_TOKEN) ?? []).filter((t) => !t.startsWith('--') && !t.startsWith('/*'));
  let out = '';
  let prev = '';
  for (const t of toks) {
    const sym = /^[(),;=<>+\-*/%.]$|^(<>|<=|>=|!=|\|\||::)$/.test(t);
    const prevSym = /^[(),;=<>+\-*/%.]$|^(<>|<=|>=|!=|\|\||::)$/.test(prev);
    if (out && !sym && !prevSym) out += ' ';
    else if (out && sym && t !== '(' && /^\w/.test(prev) && /^(<>|<=|>=|!=|\|\||::|[=<>+\-*/%])$/.test(t)) out += '';
    out += t;
    prev = t;
  }
  return out;
}

/* =====================================================================
   SQL builders
   ===================================================================== */

export function sqlValue(raw: string, quoteAll: boolean): string {
  const t = raw.trim();
  if (t === '' || /^null$/i.test(t)) return 'NULL';
  if (!quoteAll && /^-?\d+(\.\d+)?$/.test(t) && !/^0\d/.test(t)) return t;
  if (/^(true|false)$/i.test(t)) return t.toUpperCase();
  return `'${raw.replace(/'/g, "''")}'`;
}

export function sqlIdent(name: string, style: string): string {
  const n = name.trim();
  if (style === 'backtick') return '`' + n.replace(/`/g, '``') + '`';
  if (style === 'double') return '"' + n.replace(/"/g, '""') + '"';
  if (style === 'bracket') return '[' + n.replace(/]/g, ']]') + ']';
  return n;
}

export function buildInsert(table: string, cols: string[], rows: string[][], o: { ident: string; multi: boolean; quoteAll: boolean }): string {
  if (!cols.length || !rows.length) return '';
  const head = `INSERT INTO ${sqlIdent(table, o.ident)} (${cols.map((c) => sqlIdent(c, o.ident)).join(', ')})`;
  const vals = rows.map((r) => `(${cols.map((_, i) => sqlValue(r[i] ?? '', o.quoteAll)).join(', ')})`);
  return o.multi ? `${head}\nVALUES\n  ${vals.join(',\n  ')};` : vals.map((v) => `${head} VALUES ${v};`).join('\n');
}

export const identField: FieldSpec = {
  key: 'ident',
  label: 'Quote names with',
  type: 'select',
  def: 'none',
  options: [['none', 'Nothing'], ['double', 'Double quotes (Postgres, SQLite)'], ['backtick', 'Backticks (MySQL)'], ['bracket', 'Brackets (SQL Server)']],
};

/* =====================================================================
   XML, HTML, CSS
   ===================================================================== */

export function prettyXml(xml: string, indent = 2): string {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  const err = doc.querySelector('parsererror');
  if (err) throw new Error(err.textContent?.split('\n')[0]?.trim() || 'The XML is not well formed.');
  const pad = ' '.repeat(indent);
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const escAttr = (s: string) => esc(s).replace(/"/g, '&quot;');
  const walk = (n: Node, d: number): string => {
    const p = pad.repeat(d);
    if (n.nodeType === Node.TEXT_NODE) {
      const t = (n.nodeValue ?? '').trim();
      return t ? p + esc(t) + '\n' : '';
    }
    if (n.nodeType === Node.CDATA_SECTION_NODE) return `${p}<![CDATA[${n.nodeValue}]]>\n`;
    if (n.nodeType === Node.COMMENT_NODE) return `${p}<!--${n.nodeValue}-->\n`;
    if (n.nodeType === Node.PROCESSING_INSTRUCTION_NODE) return `${p}<?${(n as ProcessingInstruction).target} ${n.nodeValue}?>\n`;
    if (n.nodeType !== Node.ELEMENT_NODE) return '';
    const el = n as Element;
    const attrs = Array.from(el.attributes, (a) => ` ${a.name}="${escAttr(a.value)}"`).join('');
    const kids = Array.from(el.childNodes);
    if (!kids.length) return `${p}<${el.tagName}${attrs}/>\n`;
    if (kids.length === 1 && kids[0].nodeType === Node.TEXT_NODE) return `${p}<${el.tagName}${attrs}>${esc((kids[0].nodeValue ?? '').trim())}</${el.tagName}>\n`;
    return `${p}<${el.tagName}${attrs}>\n${kids.map((k) => walk(k, d + 1)).join('')}${p}</${el.tagName}>\n`;
  };
  const decl = /^\s*<\?xml[^>]*\?>/.exec(xml)?.[0];
  return ((decl ? decl.trim() + '\n' : '') + Array.from(doc.childNodes).map((n) => walk(n, 0)).join('')).trimEnd();
}

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);
const RAW_TAGS = new Set(['script', 'style', 'pre', 'textarea']);
const INLINE = new Set(['a', 'abbr', 'b', 'bdi', 'bdo', 'cite', 'code', 'data', 'dfn', 'em', 'i', 'kbd', 'mark', 'q', 's', 'samp', 'small', 'span', 'strong', 'sub', 'sup', 'time', 'u', 'var', 'label', 'button']);

export function formatHtml(html: string, indent = 2): string {
  const pad = ' '.repeat(indent);
  const re = /<!--[\s\S]*?-->|<!doctype[^>]*>|<\/?[a-zA-Z][^>]*>|[^<]+/gi;
  const toks = html.match(re) ?? [];
  const out: string[] = [];
  let depth = 0;
  for (let i = 0; i < toks.length; i++) {
    const tk = toks[i];
    if (tk.startsWith('<!--') || /^<!doctype/i.test(tk)) {
      out.push(pad.repeat(depth) + tk.trim());
      continue;
    }
    if (tk.startsWith('</')) {
      depth = Math.max(0, depth - 1);
      out.push(pad.repeat(depth) + tk.trim());
      continue;
    }
    if (tk.startsWith('<')) {
      const name = /^<\s*([a-zA-Z][\w:-]*)/.exec(tk)![1].toLowerCase();
      const selfClose = VOID.has(name) || /\/>$/.test(tk);
      if (RAW_TAGS.has(name) && !selfClose) {
        let j = i + 1;
        let inner = '';
        while (j < toks.length && !new RegExp(`^</${name}\\s*>`, 'i').test(toks[j])) inner += toks[j++];
        const close = toks[j] ?? `</${name}>`;
        if (name === 'pre' || name === 'textarea') out.push(pad.repeat(depth) + tk + inner + close);
        else {
          out.push(pad.repeat(depth) + tk);
          const body = inner.replace(/^\n+|\s+$/g, '');
          if (body.trim()) {
            const minIndent = Math.min(...body.split('\n').filter((l) => l.trim()).map((l) => /^\s*/.exec(l)![0].length));
            for (const l of body.split('\n')) out.push(pad.repeat(depth + 1) + l.slice(minIndent).trimEnd());
          }
          out.push(pad.repeat(depth) + close);
        }
        i = j;
        continue;
      }
      // Keep short inline elements on one line: <a>text</a>
      if (!selfClose && (INLINE.has(name) || (toks[i + 1] ?? '').trim().length < 80) && toks[i + 1] && !toks[i + 1].startsWith('<') && toks[i + 2] && new RegExp(`^</${name}\\s*>`, 'i').test(toks[i + 2])) {
        out.push(pad.repeat(depth) + tk + toks[i + 1].trim() + toks[i + 2]);
        i += 2;
        continue;
      }
      out.push(pad.repeat(depth) + tk.trim());
      if (!selfClose) depth++;
      continue;
    }
    const text = tk.replace(/\s+/g, ' ').trim();
    if (text) out.push(pad.repeat(depth) + text);
  }
  return out.join('\n');
}

export function minifyHtml(html: string): string {
  const keep: string[] = [];
  let s = html.replace(/<(pre|textarea|script|style)\b[\s\S]*?<\/\1\s*>/gi, (m) => {
    keep.push(m);
    return `\u0000${keep.length - 1}\u0000`;
  });
  s = s.replace(/<!--(?!\[if)[\s\S]*?-->/g, '').replace(/\s+/g, ' ').replace(/>\s+</g, '><').replace(/\s*(\/?>)/g, '$1').trim();
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => {
    const block = keep[Number(i)];
    return /^<(script|style)/i.test(block) ? block.replace(/>\s+/, '>').replace(/\s+<\//, '</') : block;
  });
}

export function formatCss(css: string, indent = 2): string {
  const pad = ' '.repeat(indent);
  const src = css.replace(/\/\*[\s\S]*?\*\//g, (m) => `\u0001${m}\u0001`);
  let out = '';
  let depth = 0;
  let buf = '';
  let quote = '';
  let paren = 0;
  const flush = (suffix: string) => {
    const t = buf.trim();
    buf = '';
    if (!t) return;
    const comment = t.startsWith('\u0001');
    out += pad.repeat(depth) + t.replace(/\u0001/g, '').replace(/\s*:\s*(?![^(]*\))/g, comment ? ': ' : ': ').replace(/\s+/g, ' ') + suffix + '\n';
  };
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quote) {
      buf += c;
      if (c === quote && src[i - 1] !== '\\') quote = '';
      continue;
    }
    if (c === '"' || c === "'") {
      quote = c;
      buf += c;
    } else if (c === '(') {
      paren++;
      buf += c;
    } else if (c === ')') {
      paren--;
      buf += c;
    } else if (c === '{' && paren === 0) {
      const sel = buf.trim().replace(/\s*,\s*/g, ',\n' + pad.repeat(depth));
      buf = '';
      out += pad.repeat(depth) + sel.replace(/\u0001/g, '') + ' {\n';
      depth++;
    } else if (c === '}' && paren === 0) {
      flush(';'.slice(0, 0) === '' ? '' : '');
      depth = Math.max(0, depth - 1);
      out += pad.repeat(depth) + '}\n' + (depth === 0 ? '\n' : '');
    } else if (c === ';' && paren === 0) flush(';');
    else buf += c;
  }
  flush('');
  return out
    .replace(/\u0001/g, '')
    .replace(/^(\s*)([a-z-]+): /gm, '$1$2: ')
    .replace(/(^|\n)(\s*)([^{}\n;]+[^;{}\n\s])\n(\s*\})/g, '$1$2$3;\n$4')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function minifyCss(css: string): string {
  const strings: string[] = [];
  let s = css.replace(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/g, (m) => {
    strings.push(m);
    return `\u0000${strings.length - 1}\u0000`;
  });
  s = s
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s*([{};,>~+])\s*/g, '$1')
    .replace(/\s*:\s*/g, ':')
    .replace(/;}/g, '}')
    .trim();
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => strings[Number(i)]);
}

/* =====================================================================
   User agent
   ===================================================================== */

export function parseUserAgent(ua: string): [string, string][] {
  const pick = (re: RegExp) => re.exec(ua)?.[1];
  let browser = 'Unknown';
  let version = '';
  const tests: [string, RegExp][] = [
    ['Edge', /Edg(?:e|A|iOS)?\/([\d.]+)/],
    ['Opera', /(?:OPR|Opera)\/([\d.]+)/],
    ['Samsung Internet', /SamsungBrowser\/([\d.]+)/],
    ['Firefox', /(?:Firefox|FxiOS)\/([\d.]+)/],
    ['Chrome', /(?:Chrome|CriOS)\/([\d.]+)/],
    ['Safari', /Version\/([\d.]+).*Safari/],
    ['Internet Explorer', /(?:MSIE |rv:)([\d.]+)\)?.*(?:Trident|MSIE)|MSIE ([\d.]+)/],
  ];
  for (const [name, re] of tests) {
    const m = re.exec(ua);
    if (m) {
      browser = name;
      version = m[1] || m[2] || '';
      break;
    }
  }
  const engine = /Gecko\/\d/.test(ua) && /Firefox/.test(ua) ? 'Gecko' : /AppleWebKit/.test(ua) ? (/Chrome|CriOS|Edg|OPR/.test(ua) ? 'Blink' : 'WebKit') : /Trident/.test(ua) ? 'Trident' : 'Unknown';
  let os = 'Unknown';
  const nt = pick(/Windows NT ([\d.]+)/);
  if (nt) os = `Windows (NT ${nt}${nt === '10.0' ? ', 10 or 11' : nt === '6.3' ? ', 8.1' : nt === '6.1' ? ', 7' : ''})`;
  else if (/Android/.test(ua)) os = 'Android ' + (pick(/Android ([\d.]+)/) ?? '');
  else if (/iPhone|iPad|iPod/.test(ua)) os = 'iOS ' + (pick(/OS ([\d_]+)/)?.replace(/_/g, '.') ?? '');
  else if (/Mac OS X/.test(ua)) os = 'macOS ' + (pick(/Mac OS X ([\d_.]+)/)?.replace(/_/g, '.') ?? '');
  else if (/CrOS/.test(ua)) os = 'ChromeOS';
  else if (/Linux/.test(ua)) os = 'Linux';
  const bot = /bot|crawl|spider|slurp|bingpreview|facebookexternalhit|headless/i.test(ua);
  const device = /iPad|Tablet/.test(ua) || (/Android/.test(ua) && !/Mobile/.test(ua)) ? 'Tablet' : /Mobi|iPhone|Android/.test(ua) ? 'Mobile' : bot ? 'Bot' : 'Desktop';
  const arch = /x86_64|x64|Win64|WOW64|amd64/i.test(ua) ? '64-bit x86' : /arm64|aarch64/i.test(ua) ? 'ARM64' : /i686|x86/.test(ua) ? '32-bit x86' : 'Not stated';
  return [
    ['Browser', browser],
    ['Browser version', version || '-'],
    ['Engine', engine],
    ['Operating system', os],
    ['Device type', device],
    ['Architecture', arch],
    ['Looks like a bot', bot ? 'Yes' : 'No'],
    ['String length', `${ua.length} characters`],
  ];
}

/* =====================================================================
   HTTP request code generators
   ===================================================================== */

export interface Req {
  method: string;
  url: string;
  headers: [string, string][];
  body?: string;
}

const shq = (s: string) => `'${s.replace(/'/g, `'\\''`)}'`;
const jsq = (s: string) => JSON.stringify(s);

function bodyIsJson(r: Req): unknown | undefined {
  if (!r.body) return undefined;
  const ct = r.headers.find(([k]) => k.toLowerCase() === 'content-type')?.[1] ?? '';
  if (!/json/i.test(ct) && !/^\s*[{[]/.test(r.body)) return undefined;
  try {
    return JSON.parse(r.body);
  } catch {
    return undefined;
  }
}

function indentJson(v: unknown, pad: string): string {
  return JSON.stringify(v, null, 2).replace(/\n/g, '\n' + pad);
}

export function genCurl(r: Req): string {
  const parts = [`curl${r.method !== 'GET' ? ` -X ${r.method}` : ''} ${shq(r.url)}`];
  for (const [k, v] of r.headers) parts.push(`-H ${shq(`${k}: ${v}`)}`);
  if (r.body) parts.push(`--data-raw ${shq(r.body)}`);
  return parts.join(' \\\n  ');
}

export function genFetch(r: Req): string {
  const opts: string[] = [];
  if (r.method !== 'GET') opts.push(`  method: ${jsq(r.method)}`);
  if (r.headers.length) opts.push(`  headers: {\n${r.headers.map(([k, v]) => `    ${jsq(k)}: ${jsq(v)}`).join(',\n')}\n  }`);
  const j = bodyIsJson(r);
  if (r.body) opts.push(j !== undefined ? `  body: JSON.stringify(${indentJson(j, '  ')})` : `  body: ${jsq(r.body)}`);
  return `const response = await fetch(${jsq(r.url)}${opts.length ? `, {\n${opts.join(',\n')}\n}` : ''});\nif (!response.ok) throw new Error(\`HTTP \${response.status}\`);\nconst data = await response.json();\nconsole.log(data);`;
}

export function genAxios(r: Req): string {
  const opts = [`  method: ${jsq(r.method.toLowerCase())}`, `  url: ${jsq(r.url)}`];
  if (r.headers.length) opts.push(`  headers: {\n${r.headers.map(([k, v]) => `    ${jsq(k)}: ${jsq(v)}`).join(',\n')}\n  }`);
  const j = bodyIsJson(r);
  if (r.body) opts.push(j !== undefined ? `  data: ${indentJson(j, '  ')}` : `  data: ${jsq(r.body)}`);
  return `import axios from "axios";\n\nconst { data } = await axios({\n${opts.join(',\n')}\n});\nconsole.log(data);`;
}

export function genHttpie(r: Req): string {
  const head = `http ${r.method} ${shq(r.url)}${r.headers.map(([k, v]) => ` ${shq(`${k}:${v}`)}`).join('')}`;
  return r.body ? `echo ${shq(r.body)} | ${head}` : head;
}

export function genPython(r: Req): string {
  const j = bodyIsJson(r);
  const args = [`${jsq(r.method)}`, jsq(r.url)];
  const kw: string[] = [];
  if (r.headers.length) kw.push(`    headers={\n${r.headers.map(([k, v]) => `        ${jsq(k)}: ${jsq(v)}`).join(',\n')}\n    }`);
  if (r.body) kw.push(j !== undefined ? `    json=${JSON.stringify(j, null, 4).replace(/\n/g, '\n    ').replace(/\btrue\b/g, 'True').replace(/\bfalse\b/g, 'False').replace(/\bnull\b/g, 'None')}` : `    data=${jsq(r.body)}`);
  return `import requests\n\nresponse = requests.request(\n    ${args.join(', ')}${kw.length ? ',\n' + kw.join(',\n') : ''}\n)\nresponse.raise_for_status()\nprint(response.text)`;
}

export function parseHeaderLines(text: string): [string, string][] {
  return nonEmptyLines(text).map((l) => {
    const at = l.indexOf(':');
    if (at < 1) throw new Error(`Header "${l}" needs the form Name: value.`);
    return [l.slice(0, at).trim(), l.slice(at + 1).trim()];
  });
}

export function shellSplit(cmd: string): string[] {
  const out: string[] = [];
  let cur = '';
  let q = '';
  let has = false;
  const s = cmd.replace(/\\\r?\n/g, ' ');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) {
      if (c === q) q = '';
      else if (c === '\\' && q === '"' && i + 1 < s.length) cur += s[++i];
      else cur += c;
    } else if (c === "'" || c === '"') {
      q = c;
      has = true;
    } else if (/\s/.test(c)) {
      if (has || cur) out.push(cur);
      cur = '';
      has = false;
    } else if (c === '\\' && i + 1 < s.length) cur += s[++i];
    else cur += c;
  }
  if (has || cur) out.push(cur);
  return out;
}

export function parseCurl(cmd: string): Req {
  const t = shellSplit(cmd.trim());
  if (!t.length || t[0] !== 'curl') throw new Error('The command should start with curl.');
  const req: Req = { method: '', url: '', headers: [] };
  const body: string[] = [];
  for (let i = 1; i < t.length; i++) {
    const a = t[i];
    const next = () => {
      if (i + 1 >= t.length) throw new Error(`${a} needs a value.`);
      return t[++i];
    };
    if (a === '-X' || a === '--request') req.method = next().toUpperCase();
    else if (a === '-H' || a === '--header') {
      const h = next();
      const at = h.indexOf(':');
      if (at > 0) req.headers.push([h.slice(0, at).trim(), h.slice(at + 1).trim()]);
    } else if (['-d', '--data', '--data-raw', '--data-binary', '--data-ascii', '--data-urlencode'].includes(a)) body.push(next());
    else if (a === '--json') {
      body.push(next());
      if (!req.headers.some(([k]) => k.toLowerCase() === 'content-type')) req.headers.push(['Content-Type', 'application/json']);
    } else if (a === '-u' || a === '--user') req.headers.push(['Authorization', 'Basic ' + btoa(next())]);
    else if (a === '-A' || a === '--user-agent') req.headers.push(['User-Agent', next()]);
    else if (a === '-b' || a === '--cookie') req.headers.push(['Cookie', next()]);
    else if (a === '-e' || a === '--referer') req.headers.push(['Referer', next()]);
    else if (a === '-I' || a === '--head') req.method = 'HEAD';
    else if (a === '--url') req.url = next();
    else if (a.startsWith('-')) {
      // flags with no meaning for code generation; skip a value for the few that take one
      if (['-o', '--output', '-m', '--max-time', '--connect-timeout', '-w', '--write-out', '--proxy', '-x', '--cacert', '--cert', '--key'].includes(a)) next();
    } else if (!req.url) req.url = a;
  }
  if (!req.url) throw new Error('No URL found in the command.');
  if (body.length) req.body = body.join('&');
  if (!req.method) req.method = req.body ? 'POST' : 'GET';
  return req;
}

const TARGETS: Record<string, (r: Req) => string> = { curl: genCurl, fetch: genFetch, axios: genAxios, httpie: genHttpie, python: genPython };

const methodField: FieldSpec = {
  key: 'method',
  label: 'Method',
  type: 'select',
  def: 'POST',
  options: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'].map((m) => [m, m]),
};

function reqSpec(target: string): CalcSpec {
  return {
    fields: [
      methodField,
      { key: 'url', label: 'URL', type: 'text', def: 'https://api.example.com/v1/items' },
      { key: 'headers', label: 'Headers (Name: value, one per line)', type: 'area', def: 'Content-Type: application/json\nAuthorization: Bearer YOUR_TOKEN', rows: 3 },
      { key: 'body', label: 'Body', type: 'area', def: '{"name":"Widget","qty":3}', rows: 4 },
    ],
    run: (v) => {
      const url = str(v, 'url').trim();
      if (!url) return { error: 'Enter a URL.' };
      const method = str(v, 'method');
      const req: Req = { method, url, headers: parseHeaderLines(str(v, 'headers')), body: ['GET', 'HEAD'].includes(method) ? undefined : str(v, 'body').trim() || undefined };
      return { code: TARGETS[target](req), codeLabel: 'Code' };
    },
  };
}

export const DEV2_C: Record<string, CalcSpec> = {
  'curl-generator': reqSpec('curl'),
  'fetch-generator': reqSpec('fetch'),
  'axios-generator': reqSpec('axios'),
  'httpie-generator': reqSpec('httpie'),
};

/* =====================================================================
   Git, semver, GitHub
   ===================================================================== */

const IGNORE: Record<string, [string, string[]]> = {
  node: ['Node', ['node_modules/', 'npm-debug.log*', 'yarn-error.log*', 'pnpm-debug.log*', '.npm/', '.eslintcache', 'dist/', 'build/', 'coverage/', '*.tsbuildinfo']],
  python: ['Python', ['__pycache__/', '*.py[cod]', '*.egg-info/', '.venv/', 'venv/', 'env/', '.pytest_cache/', '.mypy_cache/', '.ruff_cache/', 'dist/', 'build/', '.ipynb_checkpoints/']],
  java: ['Java', ['*.class', '*.jar', '*.war', 'target/', 'hs_err_pid*', '.gradle/', 'build/']],
  go: ['Go', ['*.exe', '*.test', '*.out', 'vendor/', 'bin/']],
  rust: ['Rust', ['target/', '**/*.rs.bk', 'Cargo.lock']],
  dotnet: ['.NET', ['bin/', 'obj/', '*.user', '*.suo', '.vs/', 'packages/', '*.nupkg']],
  ruby: ['Ruby', ['*.gem', '.bundle/', 'vendor/bundle/', 'log/', 'tmp/', '.byebug_history']],
  php: ['PHP', ['vendor/', 'composer.phar', '.phpunit.result.cache']],
  cpp: ['C and C++', ['*.o', '*.obj', '*.so', '*.dylib', '*.dll', '*.a', '*.lib', '*.exe', 'build/', 'cmake-build-*/']],
  swift: ['Swift and Xcode', ['xcuserdata/', '*.xcworkspace/xcuserdata/', 'DerivedData/', '.build/', 'Pods/', '*.ipa']],
  macos: ['macOS', ['.DS_Store', '.AppleDouble', '.LSOverride', '._*', '.Spotlight-V100', '.Trashes']],
  windows: ['Windows', ['Thumbs.db', 'ehthumbs.db', 'Desktop.ini', '$RECYCLE.BIN/', '*.lnk']],
  linux: ['Linux', ['*~', '.directory', '.Trash-*', '.nfs*']],
  jetbrains: ['JetBrains IDEs', ['.idea/', '*.iml', '*.iws', 'out/']],
  vscode: ['VS Code', ['.vscode/*', '!.vscode/settings.json', '!.vscode/tasks.json', '!.vscode/launch.json', '!.vscode/extensions.json', '*.code-workspace']],
  vim: ['Vim', ['*.swp', '*.swo', '*~', 'Session.vim', '.netrwhist']],
  env: ['Environment files', ['.env', '.env.*', '!.env.example', '*.pem', '*.key']],
  logs: ['Logs', ['*.log', 'logs/', 'npm-debug.log*']],
  terraform: ['Terraform', ['.terraform/', '*.tfstate', '*.tfstate.*', 'crash.log', '*.tfvars']],
  docker: ['Docker', ['.docker/', 'docker-compose.override.yml']],
};

export const DEV2_C_MORE: Record<string, CalcSpec> = {
  'gitignore-generator': {
    fields: Object.entries(IGNORE).map(([k, [label]]) => ({ key: k, label, type: 'check' as const, def: ['node', 'macos', 'windows', 'vscode', 'env'].includes(k) })),
    run: (v) => {
      const blocks = Object.entries(IGNORE).filter(([k]) => bool(v, k)).map(([, [label, rules]]) => `# ${label}\n${rules.join('\n')}`);
      return blocks.length ? { code: blocks.join('\n\n') + '\n', codeLabel: '.gitignore' } : { error: 'Tick at least one template.' };
    },
  },
  'commit-builder': {
    fields: [
      {
        key: 'type', label: 'Type', type: 'select', def: 'feat',
        options: [['feat', 'feat: a new feature'], ['fix', 'fix: a bug fix'], ['docs', 'docs: documentation only'], ['style', 'style: formatting, no code change'], ['refactor', 'refactor: neither fix nor feature'], ['perf', 'perf: performance'], ['test', 'test: tests'], ['build', 'build: build system or dependencies'], ['ci', 'ci: CI configuration'], ['chore', 'chore: other upkeep'], ['revert', 'revert: undo a commit']],
      },
      { key: 'scope', label: 'Scope (optional)', type: 'text', def: 'auth' },
      { key: 'desc', label: 'Short description', type: 'text', def: 'add password reset flow' },
      { key: 'body', label: 'Body (optional)', type: 'area', def: '', rows: 3 },
      { key: 'breaking', label: 'Breaking change', type: 'check', def: false },
      { key: 'breakText', label: 'Breaking change description', type: 'text', def: '' },
      { key: 'refs', label: 'Issue references (for example Closes #42)', type: 'text', def: '' },
    ],
    run: (v) => {
      const desc = str(v, 'desc').trim().replace(/\.$/, '');
      if (!desc) return { error: 'Add a short description.' };
      const scope = str(v, 'scope').trim();
      const head = `${str(v, 'type')}${scope ? `(${scope})` : ''}${bool(v, 'breaking') ? '!' : ''}: ${desc}`;
      const parts = [head];
      if (str(v, 'body').trim()) parts.push(str(v, 'body').trim());
      const foot: string[] = [];
      if (bool(v, 'breaking')) foot.push(`BREAKING CHANGE: ${str(v, 'breakText').trim() || desc}`);
      if (str(v, 'refs').trim()) foot.push(str(v, 'refs').trim());
      if (foot.length) parts.push(foot.join('\n'));
      return { code: parts.join('\n\n'), codeLabel: 'Commit message', rows: [{ label: 'Header length', value: `${head.length} characters${head.length > 72 ? ' (over 72, consider shortening)' : ''}` }] };
    },
  },
  'branch-name': {
    fields: [
      { key: 'type', label: 'Type', type: 'select', def: 'feature', options: ['feature', 'fix', 'hotfix', 'chore', 'docs', 'refactor', 'test', 'release'].map((x) => [x, x]) },
      { key: 'ticket', label: 'Ticket or issue ID (optional)', type: 'text', def: 'PROJ-123' },
      { key: 'desc', label: 'Description', type: 'text', def: 'Add dark mode toggle' },
      { key: 'max', label: 'Max length', type: 'number', def: 60, min: 20, max: 200 },
    ],
    run: (v) => {
      const body = [str(v, 'ticket').trim(), slugify(str(v, 'desc'), '-', 0, false)].filter(Boolean).join('-');
      if (!body) return { error: 'Add a description or a ticket ID.' };
      let name = `${str(v, 'type')}/${body}`;
      const max = num(v, 'max') || 60;
      if (name.length > max) name = name.slice(0, max).replace(/-+$/, '');
      return { code: name, codeLabel: 'Branch name', rows: [{ label: 'Command', value: `git switch -c ${name}` }] };
    },
  },
};

const SEMVER = /^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?(?:\+([0-9a-zA-Z-]+(?:\.[0-9a-zA-Z-]+)*))?$/;

export interface Semver {
  major: number;
  minor: number;
  patch: number;
  pre: string[];
  build: string;
}

export function parseSemver(s: string): Semver | null {
  const m = SEMVER.exec(s.trim());
  if (!m) return null;
  return { major: +m[1], minor: +m[2], patch: +m[3], pre: m[4] ? m[4].split('.') : [], build: m[5] ?? '' };
}

export const fmtSemver = (v: Semver): string => `${v.major}.${v.minor}.${v.patch}${v.pre.length ? '-' + v.pre.join('.') : ''}${v.build ? '+' + v.build : ''}`;

export function compareSemver(a: Semver, b: Semver): number {
  for (const k of ['major', 'minor', 'patch'] as const) if (a[k] !== b[k]) return a[k] < b[k] ? -1 : 1;
  if (!a.pre.length && !b.pre.length) return 0;
  if (!a.pre.length) return 1;
  if (!b.pre.length) return -1;
  for (let i = 0; i < Math.max(a.pre.length, b.pre.length); i++) {
    const x = a.pre[i];
    const y = b.pre[i];
    if (x === undefined) return -1;
    if (y === undefined) return 1;
    const nx = /^\d+$/.test(x);
    const ny = /^\d+$/.test(y);
    if (nx && ny) {
      if (+x !== +y) return +x < +y ? -1 : 1;
    } else if (nx !== ny) return nx ? -1 : 1;
    else if (x !== y) return x < y ? -1 : 1;
  }
  return 0;
}

export function bumpSemver(v: Semver, kind: string, pre = 'rc'): Semver {
  const base: Semver = { ...v, pre: [], build: '' };
  switch (kind) {
    case 'major': return { ...base, major: v.major + 1, minor: 0, patch: 0 };
    case 'minor': return { ...base, minor: v.minor + 1, patch: 0 };
    case 'patch': return v.pre.length ? base : { ...base, patch: v.patch + 1 };
    case 'premajor': return { ...base, major: v.major + 1, minor: 0, patch: 0, pre: [pre, '0'] };
    case 'preminor': return { ...base, minor: v.minor + 1, patch: 0, pre: [pre, '0'] };
    case 'prepatch': return { ...base, patch: v.patch + 1, pre: [pre, '0'] };
    default: {
      // prerelease: bump the trailing number, or start a new one
      if (v.pre.length && v.pre[0] === pre && /^\d+$/.test(v.pre[v.pre.length - 1])) {
        const p = [...v.pre];
        p[p.length - 1] = String(+p[p.length - 1] + 1);
        return { ...base, pre: p };
      }
      return v.pre.length ? { ...base, pre: [pre, '0'] } : { ...base, patch: v.patch + 1, pre: [pre, '0'] };
    }
  }
}

export const DEV2_C_SEMVER: Record<string, CalcSpec> = {
  'semver-calculator': {
    fields: [
      { key: 'v', label: 'Current version', type: 'text', def: '1.4.2' },
      { key: 'pre', label: 'Pre-release tag', type: 'text', def: 'rc' },
      { key: 'other', label: 'Compare with (optional)', type: 'text', def: '1.5.0-beta.1' },
    ],
    run: (v) => {
      const cur = parseSemver(str(v, 'v'));
      if (!cur) return { error: 'That is not a valid semantic version (for example 1.4.2 or 2.0.0-rc.1).' };
      const tag = str(v, 'pre').trim() || 'rc';
      const rows: CalcRow[] = (['major', 'minor', 'patch', 'premajor', 'preminor', 'prepatch', 'prerelease'] as const).map((k) => ({ label: k, value: fmtSemver(bumpSemver(cur, k, tag)) }));
      const o = str(v, 'other').trim();
      if (o) {
        const other = parseSemver(o);
        if (!other) return { error: 'The version to compare with is not valid.' };
        const c = compareSemver(cur, other);
        rows.unshift({ label: 'Comparison', value: c === 0 ? `${fmtSemver(cur)} equals ${fmtSemver(other)}` : c < 0 ? `${fmtSemver(cur)} is lower than ${fmtSemver(other)}` : `${fmtSemver(cur)} is higher than ${fmtSemver(other)}` });
      }
      return { rows };
    },
  },
};

export const DEV2_T: Record<string, TransformSpec> = {
  'sql-formatter': {
    inputLabel: 'SQL',
    ext: 'sql',
    rows: 8,
    sample: "select u.id, u.name, count(o.id) as orders from users u left join orders o on o.user_id = u.id where u.active = 1 and o.total > 50 group by u.id, u.name having count(o.id) > 2 order by orders desc limit 20;",
    fields: [
      { key: 'upper', label: 'Uppercase keywords', type: 'check', def: true },
      { key: 'indent', label: 'Indent size', type: 'number', def: 2, min: 1, max: 8 },
    ],
    run: (i, v) => formatSql(i, bool(v, 'upper'), num(v, 'indent') || 2),
  },
  'sql-minifier': {
    inputLabel: 'SQL',
    ext: 'sql',
    sample: 'SELECT id,\n       name\n  FROM users\n -- active only\n WHERE active = 1\n ORDER BY name;',
    run: (i) => minifySql(i),
  },
  'yaml-formatter': {
    inputLabel: 'YAML',
    ext: 'yaml',
    sample: 'name:   freetools\nitems:\n  - a\n  -   b\nnested:\n    key: value\n    list:\n        - 1\n        - 2',
    run: (i) => jsonToYaml(yamlToJson(i)),
  },
  'xml-formatter': {
    inputLabel: 'XML',
    ext: 'xml',
    sample: '<?xml version="1.0"?><catalog><book id="1"><title>Tools</title><price>9.99</price></book><book id="2"><title>More</title></book></catalog>',
    fields: [{ key: 'indent', label: 'Indent size', type: 'number', def: 2, min: 1, max: 8 }],
    run: (i, v) => prettyXml(i, num(v, 'indent') || 2),
  },
  'xml-validator': {
    inputLabel: 'XML',
    sample: '<root><item id="1">One</item><item id="2">Two</item></root>',
    run: (i) => {
      const doc = new DOMParser().parseFromString(i, 'application/xml');
      const err = doc.querySelector('parsererror');
      if (err) return { error: err.textContent?.split('\n').find((l) => l.trim())?.trim() ?? 'The XML is not well formed.' };
      const all = doc.getElementsByTagName('*');
      let depth = 0;
      for (const el of Array.from(all)) {
        let d = 0;
        for (let n: Node | null = el; n && n.nodeType === 1; n = n.parentNode) d++;
        depth = Math.max(depth, d);
      }
      const tags = new Set(Array.from(all, (e) => e.tagName));
      return { table: [['Check', 'Result'], ['Well formed', 'Yes'], ['Root element', doc.documentElement.tagName], ['Elements', String(all.length)], ['Distinct tag names', String(tags.size)], ['Maximum depth', String(depth)]] };
    },
  },
  'html-formatter': {
    inputLabel: 'HTML',
    ext: 'html',
    sample: '<!doctype html><html><head><title>Hi</title><style>body{margin:0}</style></head><body><div class="a"><p>Hello <b>world</b></p><ul><li>One</li><li>Two</li></ul><img src="a.png"></div></body></html>',
    fields: [{ key: 'indent', label: 'Indent size', type: 'number', def: 2, min: 1, max: 8 }],
    run: (i, v) => formatHtml(i, num(v, 'indent') || 2),
  },
  'html-minifier': {
    inputLabel: 'HTML',
    ext: 'html',
    sample: '<div class="a">\n  <!-- note -->\n  <p>\n    Hello   world\n  </p>\n</div>',
    run: (i) => minifyHtml(i),
  },
  'css-formatter': {
    inputLabel: 'CSS',
    ext: 'css',
    sample: 'body{margin:0;font:16px/1.4 sans-serif}.card,.panel{padding:8px 12px;background:#fff}@media (min-width:600px){.card{display:grid;gap:8px}}',
    fields: [{ key: 'indent', label: 'Indent size', type: 'number', def: 2, min: 1, max: 8 }],
    run: (i, v) => formatCss(i, num(v, 'indent') || 2),
  },
  'css-minifier': {
    inputLabel: 'CSS',
    ext: 'css',
    sample: '/* header */\n.card {\n  padding: 8px 12px;\n  background: #ffffff;\n}\n',
    run: (i) => minifyCss(i),
  },
  'user-agent-inspector': {
    inputLabel: 'User-Agent string',
    rows: 3,
    sample: typeof navigator !== 'undefined' ? navigator.userAgent : 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
    run: (i) => ({ table: [['Property', 'Value'], ...parseUserAgent(i.trim())] }),
  },
  'curl-converter': {
    inputLabel: 'curl command',
    rows: 6,
    sample: `curl -X POST 'https://api.example.com/v1/items' \\\n  -H 'Content-Type: application/json' \\\n  -H 'Authorization: Bearer TOKEN' \\\n  -d '{"name":"Widget","qty":3}'`,
    fields: [
      { key: 'target', label: 'Convert to', type: 'select', def: 'fetch', options: [['fetch', 'JavaScript fetch'], ['axios', 'JavaScript axios'], ['python', 'Python requests'], ['httpie', 'HTTPie']] },
    ],
    run: (i, v) => TARGETS[str(v, 'target')](parseCurl(i)),
  },
  'semver-parser': {
    inputLabel: 'Version',
    rows: 2,
    sample: '2.1.0-beta.3+build.45',
    run: (i) => {
      const v = parseSemver(i);
      if (!v) return { error: 'That is not a valid semantic version.' };
      return {
        table: [
          ['Part', 'Value'],
          ['Major', String(v.major)],
          ['Minor', String(v.minor)],
          ['Patch', String(v.patch)],
          ['Pre-release', v.pre.join('.') || '(none)'],
          ['Build metadata', v.build || '(none)'],
          ['Stable release', v.pre.length || v.major === 0 ? 'No' : 'Yes'],
          ['Normalized', fmtSemver(v)],
        ],
      };
    },
  },
  'github-url-parser': {
    inputLabel: 'GitHub URL',
    rows: 2,
    sample: 'https://github.com/vitejs/vite/blob/main/packages/vite/src/node/index.ts',
    run: (i) => {
      const t = i.trim().replace(/\.git$/, '');
      const ssh = /^git@github\.com:([^/]+)\/(.+)$/.exec(t);
      let owner = '';
      let repo = '';
      let rest: string[] = [];
      if (ssh) [owner, repo] = [ssh[1], ssh[2]];
      else {
        const u = new URL(/^https?:/.test(t) ? t : `https://${t}`);
        if (!/github\.com$/.test(u.hostname)) throw new Error('That is not a github.com URL.');
        [owner, repo, ...rest] = u.pathname.split('/').filter(Boolean);
      }
      if (!owner || !repo) throw new Error('A GitHub URL needs an owner and a repository name.');
      const kind = rest[0] ?? 'repository';
      const ref = ['blob', 'tree', 'raw', 'commits', 'commit'].includes(kind) ? rest[1] : undefined;
      const path = ['blob', 'tree', 'raw'].includes(kind) ? rest.slice(2).join('/') : '';
      const table: string[][] = [['Part', 'Value'], ['Owner', owner], ['Repository', repo], ['Page type', kind], ['Branch, tag or commit', ref ?? '(default branch)'], ['Path', path || '(none)']];
      if (['issues', 'pull'].includes(kind) && rest[1]) table.push(['Number', rest[1]]);
      table.push(
        ['HTTPS clone', `https://github.com/${owner}/${repo}.git`],
        ['SSH clone', `git@github.com:${owner}/${repo}.git`],
        ['API URL', `https://api.github.com/repos/${owner}/${repo}`],
        ['ZIP download', `https://github.com/${owner}/${repo}/archive/refs/heads/${ref ?? 'main'}.zip`],
      );
      if (path && kind === 'blob') table.push(['Raw file', `https://raw.githubusercontent.com/${owner}/${repo}/${ref}/${path}`]);
      return { table };
    },
  },
  'sql-in-clause': {
    inputLabel: 'Values, one per line',
    ext: 'sql',
    sample: '101\n102\n103',
    fields: [
      { key: 'col', label: 'Column name', type: 'text', def: 'id' },
      { key: 'quote', label: 'Quote values', type: 'select', def: 'auto', options: [['auto', 'Auto (numbers bare)'], ['always', 'Always quote'], ['never', 'Never quote']] },
      { key: 'not', label: 'Use NOT IN', type: 'check', def: false },
      { key: 'wrap', label: 'One value per line', type: 'check', def: false },
    ],
    run: (i, v) => {
      const vals = nonEmptyLines(i);
      if (!vals.length) return { error: 'Add at least one value.' };
      const q = str(v, 'quote');
      const items = vals.map((x) => (q === 'never' ? x : sqlValue(x, q === 'always')));
      const body = bool(v, 'wrap') ? `\n  ${items.join(',\n  ')}\n` : items.join(', ');
      return `${str(v, 'col') || 'id'} ${bool(v, 'not') ? 'NOT IN' : 'IN'} (${body})`;
    },
  },
};

export { lines };
