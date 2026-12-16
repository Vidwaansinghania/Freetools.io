import { jsonToYaml, parseCsv } from '../codecs';
import { bool, fmt, num, str, type CalcResult, type CalcSpec, type FieldSpec, type TransformSpec, type Values } from './types';
import { buildInsert, identField, sqlIdent } from './dev2';
import { lines, pad2, pick, rnd, tableToCsv, nonEmptyLines } from './util';

const DELIMS: [string, string][] = [['auto', 'Detect automatically'], [',', 'Comma'], [';', 'Semicolon'], ['\t', 'Tab'], ['|', 'Pipe']];
const delimField = (key = 'delim', label = 'Delimiter'): FieldSpec => ({ key, label, type: 'select', def: 'auto', options: DELIMS });
const outDelimField: FieldSpec = { key: 'out', label: 'Output delimiter', type: 'select', def: ',', options: DELIMS.slice(1) };

export function detectDelimiter(text: string): string {
  const sample = text.split(/\r?\n/).filter(Boolean).slice(0, 5);
  let best = ',';
  let bestScore = -1;
  for (const d of [',', ';', '\t', '|']) {
    const counts = sample.map((l) => l.split(d).length - 1);
    const min = Math.min(...counts, 0);
    const score = counts.length && counts.every((c) => c === counts[0]) ? counts[0] * 2 : min;
    if (score > bestScore) [best, bestScore] = [d, score];
  }
  return best;
}

export function readCsv(input: string, delim: string): { rows: string[][]; d: string } {
  const text = input.replace(/^﻿/, '');
  const d = delim === 'auto' ? detectDelimiter(text) : delim;
  const rows = parseCsv(text, d).filter((r) => !(r.length === 1 && r[0] === '' && false));
  while (rows.length && rows[rows.length - 1].every((c) => c === '')) rows.pop();
  return { rows, d };
}

const delimName = (d: string) => (d === '\t' ? 'tab' : d === ',' ? 'comma' : d === ';' ? 'semicolon' : 'pipe');

/** Turn a column reference (1-based number or header name) into an index */
export function colIndex(ref: string, header: string[]): number {
  const t = ref.trim();
  if (!t) return -1;
  const byName = header.findIndex((h) => h.trim().toLowerCase() === t.toLowerCase());
  if (byName >= 0) return byName;
  if (/^\d+$/.test(t) && Number(t) >= 1 && Number(t) <= header.length) return Number(t) - 1;
  throw new Error(`There is no column "${t}". Use a header name or a number from 1 to ${header.length}.`);
}

const toNum = (s: string): number => (s.trim() === '' ? NaN : Number(s.replace(/[,$%\s]/g, '')));

/* =====================================================================
   JSON helpers
   ===================================================================== */

type J = unknown;
const isObj = (v: J): v is Record<string, J> => typeof v === 'object' && v !== null && !Array.isArray(v);

export function flatten(v: J, sep = '.', arrays: 'brackets' | 'dots' = 'brackets', prefix = '', out: Record<string, J> = {}): Record<string, J> {
  if (Array.isArray(v)) {
    if (!v.length && prefix) out[prefix] = [];
    v.forEach((x, i) => flatten(x, sep, arrays, prefix ? (arrays === 'brackets' ? `${prefix}[${i}]` : `${prefix}${sep}${i}`) : arrays === 'brackets' ? `[${i}]` : String(i), out));
  } else if (isObj(v)) {
    const keys = Object.keys(v);
    if (!keys.length && prefix) out[prefix] = {};
    for (const k of keys) flatten(v[k], sep, arrays, prefix ? `${prefix}${sep}${k}` : k, out);
  } else out[prefix || '$'] = v;
  return out;
}

export function unflatten(flat: Record<string, J>, sep = '.'): J {
  const root: Record<string, J> = {};
  for (const [path, value] of Object.entries(flat)) {
    const parts = path.replace(/\[(\d+)\]/g, `${sep}$1`).split(sep).filter((p) => p !== '');
    let cur: Record<string, J> | J[] = root;
    parts.forEach((p, i) => {
      const last = i === parts.length - 1;
      const nextIsIdx = /^\d+$/.test(parts[i + 1] ?? '');
      const key = Array.isArray(cur) ? Number(p) : p;
      if (last) (cur as Record<string, J>)[key as string] = value;
      else {
        const holder = cur as Record<string, J>;
        if (holder[key as string] === undefined || typeof holder[key as string] !== 'object' || holder[key as string] === null) holder[key as string] = nextIsIdx ? [] : {};
        cur = holder[key as string] as Record<string, J>;
      }
    });
  }
  const fix = (n: J): J => {
    if (Array.isArray(n)) return n.map(fix);
    if (isObj(n)) {
      const keys = Object.keys(n);
      if (keys.length && keys.every((k) => /^\d+$/.test(k))) return keys.sort((a, b) => Number(a) - Number(b)).map((k) => fix(n[k]));
      return Object.fromEntries(keys.map((k) => [k, fix(n[k])]));
    }
    return n;
  };
  return fix(root);
}

export function sortKeys(v: J): J {
  if (Array.isArray(v)) return v.map(sortKeys);
  if (isObj(v)) return Object.fromEntries(Object.keys(v).sort().map((k) => [k, sortKeys(v[k])]));
  return v;
}

export function jsonDiff(a: J, b: J, path = '$', out: string[][] = []): string[][] {
  if (JSON.stringify(a) === JSON.stringify(b)) return out;
  if (Array.isArray(a) && Array.isArray(b)) {
    const n = Math.max(a.length, b.length);
    for (let i = 0; i < n; i++) {
      if (i >= a.length) out.push(['Added', `${path}[${i}]`, '', JSON.stringify(b[i])]);
      else if (i >= b.length) out.push(['Removed', `${path}[${i}]`, JSON.stringify(a[i]), '']);
      else jsonDiff(a[i], b[i], `${path}[${i}]`, out);
    }
  } else if (isObj(a) && isObj(b)) {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
      const p = /^[A-Za-z_]\w*$/.test(k) ? `${path}.${k}` : `${path}['${k}']`;
      if (!(k in a)) out.push(['Added', p, '', JSON.stringify(b[k])]);
      else if (!(k in b)) out.push(['Removed', p, JSON.stringify(a[k]), '']);
      else jsonDiff(a[k], b[k], p, out);
    }
  } else out.push(['Changed', path, JSON.stringify(a), JSON.stringify(b)]);
  return out;
}

/* ----- JSON schema inference ----- */

type Schema = Record<string, unknown>;
function typeOf(v: J): string {
  if (v === null) return 'null';
  if (Array.isArray(v)) return 'array';
  if (typeof v === 'number') return Number.isInteger(v) ? 'integer' : 'number';
  return typeof v;
}

function inferFormat(s: string): string | undefined {
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(s)) return 'date-time';
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return 'date';
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) return 'email';
  if (/^https?:\/\/\S+$/.test(s)) return 'uri';
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s)) return 'uuid';
  return undefined;
}

export function inferSchema(samples: J[], formats = true): Schema {
  const types = Array.from(new Set(samples.map(typeOf)));
  const mergedTypes = types.includes('number') ? types.filter((t) => t !== 'integer') : types;
  const schema: Schema = { type: mergedTypes.length === 1 ? mergedTypes[0] : mergedTypes };
  const objs = samples.filter(isObj);
  if (objs.length) {
    const keys = Array.from(new Set(objs.flatMap((o) => Object.keys(o))));
    schema.properties = Object.fromEntries(keys.map((k) => [k, inferSchema(objs.filter((o) => k in o).map((o) => o[k]), formats)]));
    const req = keys.filter((k) => objs.every((o) => k in o));
    if (req.length) schema.required = req;
  }
  const arrs = samples.filter(Array.isArray) as J[][];
  if (arrs.length) {
    const items = arrs.flat();
    if (items.length) schema.items = inferSchema(items, formats);
  }
  if (formats) {
    const strs = samples.filter((s): s is string => typeof s === 'string');
    if (strs.length && strs.length === samples.length) {
      const fs = Array.from(new Set(strs.map(inferFormat)));
      if (fs.length === 1 && fs[0]) schema.format = fs[0];
    }
  }
  return schema;
}

/* ----- JSON to TypeScript ----- */

const identRe = /^[A-Za-z_$][\w$]*$/;
const pascal = (s: string) => s.replace(/(^|[^A-Za-z0-9]+)([A-Za-z0-9])/g, (_, __, c: string) => c.toUpperCase()).replace(/[^A-Za-z0-9]/g, '') || 'Item';
const singular = (s: string) => (/ies$/i.test(s) ? s.replace(/ies$/i, 'y') : /(ss|us)$/i.test(s) ? s : s.replace(/s$/i, ''));

export function jsonToTs(value: J, root = 'Root', useInterface = true, exp = true, readonly = false): string {
  const decls = new Map<string, string>();
  const ro = readonly ? 'readonly ' : '';

  const tsType = (samples: J[], name: string, indent: string): string => {
    const parts = new Set<string>();
    const objs = samples.filter(isObj);
    for (const s of samples) {
      if (s === null) parts.add('null');
      else if (typeof s === 'string') parts.add('string');
      else if (typeof s === 'number') parts.add('number');
      else if (typeof s === 'boolean') parts.add('boolean');
    }
    const arrs = samples.filter(Array.isArray) as J[][];
    if (arrs.length) {
      const items = arrs.flat();
      parts.add(items.length ? (() => { const t = tsType(items, singular(name), indent); return /[|&]/.test(t) && !t.startsWith('{') ? `(${t})[]` : `${ro ? 'readonly ' : ''}${t}[]`; })() : 'unknown[]');
    }
    if (objs.length) {
      const keys = Array.from(new Set(objs.flatMap((o) => Object.keys(o))));
      const lines = keys.map((k) => {
        const have = objs.filter((o) => k in o);
        const opt = have.length < objs.length ? '?' : '';
        const key = identRe.test(k) ? k : JSON.stringify(k);
        return `${indent}  ${ro}${key}${opt}: ${tsType(have.map((o) => o[k]), pascal(k), indent + '  ')};`;
      });
      const body = `{\n${lines.join('\n')}\n${indent}}`;
      if (indent === '' || objs.length) {
        let n = pascal(name);
        let i = 2;
        while (decls.has(n) && decls.get(n) !== (useInterface ? `${exp ? 'export ' : ''}interface ${n} ${body}` : `${exp ? 'export ' : ''}type ${n} = ${body};`)) n = `${pascal(name)}${i++}`;
        decls.set(n, useInterface ? `${exp ? 'export ' : ''}interface ${n} ${body}` : `${exp ? 'export ' : ''}type ${n} = ${body};`);
        parts.add(n);
      }
    }
    return parts.size ? Array.from(parts).join(' | ') : 'unknown';
  };

  const top = tsType([value], root, '');
  const out = Array.from(decls.values());
  if (!decls.has(pascal(root)) || top !== pascal(root)) out.push(`${exp ? 'export ' : ''}type ${pascal(root)} = ${top};`);
  return out.reverse().join('\n\n');
}

/* ----- JSONPath (subset, no eval) ----- */

type PathStep = { kind: 'child'; key: string } | { kind: 'index'; idx: number[] } | { kind: 'slice'; a?: number; b?: number; s: number } | { kind: 'wild' } | { kind: 'deep'; key: string } | { kind: 'filter'; expr: string };

export function parseJsonPath(p: string): PathStep[] {
  let i = 0;
  const s = p.trim();
  if (s[0] !== '$') throw new Error('A JSONPath starts with $.');
  i = 1;
  const steps: PathStep[] = [];
  while (i < s.length) {
    if (s[i] === '.' && s[i + 1] === '.') {
      i += 2;
      if (s[i] === '*') {
        steps.push({ kind: 'deep', key: '*' });
        i++;
      } else {
        const m = /^[^.[\s]+/.exec(s.slice(i));
        if (!m) throw new Error('Expected a name after "..".');
        steps.push({ kind: 'deep', key: m[0] });
        i += m[0].length;
      }
    } else if (s[i] === '.') {
      i++;
      if (s[i] === '*') {
        steps.push({ kind: 'wild' });
        i++;
      } else {
        const m = /^[^.[\s]+/.exec(s.slice(i));
        if (!m) throw new Error('Expected a name after ".".');
        steps.push({ kind: 'child', key: m[0] });
        i += m[0].length;
      }
    } else if (s[i] === '[') {
      let depth = 0;
      let j = i;
      let q = '';
      for (; j < s.length; j++) {
        const c = s[j];
        if (q) {
          if (c === q) q = '';
        } else if (c === "'" || c === '"') q = c;
        else if (c === '[') depth++;
        else if (c === ']' && --depth === 0) break;
      }
      if (j >= s.length) throw new Error('A bracket is not closed.');
      const inner = s.slice(i + 1, j).trim();
      i = j + 1;
      if (inner === '*') steps.push({ kind: 'wild' });
      else if (inner.startsWith('?')) steps.push({ kind: 'filter', expr: inner.replace(/^\?\s*\(?/, '').replace(/\)\s*$/, '') });
      else if (/^(-?\d*):(-?\d*)(?::(-?\d+))?$/.test(inner)) {
        const m = /^(-?\d*):(-?\d*)(?::(-?\d+))?$/.exec(inner)!;
        steps.push({ kind: 'slice', a: m[1] === '' ? undefined : Number(m[1]), b: m[2] === '' ? undefined : Number(m[2]), s: m[3] ? Number(m[3]) : 1 });
      } else if (/^-?\d+(\s*,\s*-?\d+)*$/.test(inner)) steps.push({ kind: 'index', idx: inner.split(',').map((x) => Number(x.trim())) });
      else if (/^(['"]).*\1(\s*,\s*(['"]).*\3)*$/.test(inner)) for (const k of inner.split(/\s*,\s*/)) steps.push({ kind: 'child', key: k.slice(1, -1) });
      else throw new Error(`Cannot read the bracket expression [${inner}].`);
    } else throw new Error(`Unexpected "${s[i]}" at position ${i}.`);
  }
  return steps;
}

function filterTest(expr: string, node: J): boolean {
  const getAt = (path: string): J => {
    let cur: J = node;
    for (const part of path.replace(/^@\.?/, '').split('.').filter(Boolean)) {
      const m = /^([^[]+)((?:\[\d+\])*)$/.exec(part);
      if (!m) return undefined;
      cur = isObj(cur) ? cur[m[1]] : Array.isArray(cur) && m[1] === 'length' ? cur.length : undefined;
      for (const ix of m[2].matchAll(/\[(\d+)\]/g)) cur = Array.isArray(cur) ? cur[Number(ix[1])] : undefined;
    }
    return cur;
  };
  const literal = (t: string): J => {
    const x = t.trim();
    if (x.startsWith('@')) return getAt(x);
    if (/^(['"]).*\1$/.test(x)) return x.slice(1, -1);
    if (x === 'true') return true;
    if (x === 'false') return false;
    if (x === 'null') return null;
    if (/^-?\d+(\.\d+)?$/.test(x)) return Number(x);
    return x;
  };
  const atom = (a: string): boolean => {
    const t = a.trim().replace(/^\((.*)\)$/, '$1').trim();
    const neg = t.startsWith('!');
    const body = neg ? t.slice(1).trim() : t;
    const m = /^(.+?)\s*(==|!=|<=|>=|<|>|=~)\s*(.+)$/.exec(body);
    let r: boolean;
    if (!m) r = (v => v !== undefined && v !== null && v !== false)(literal(body));
    else {
      const [l, r2] = [literal(m[1]), literal(m[3])];
      switch (m[2]) {
        case '==': r = l === r2; break;
        case '!=': r = l !== r2; break;
        case '<': r = (l as number) < (r2 as number); break;
        case '>': r = (l as number) > (r2 as number); break;
        case '<=': r = (l as number) <= (r2 as number); break;
        case '>=': r = (l as number) >= (r2 as number); break;
        default: {
          const rm = /^\/(.*)\/([a-z]*)$/.exec(m[3].trim());
          r = typeof l === 'string' && !!rm && new RegExp(rm[1], rm[2]).test(l);
        }
      }
    }
    return neg ? !r : r;
  };
  return expr.split('||').some((or) => or.split('&&').every(atom));
}

export function runJsonPath(root: J, path: string): { path: string; value: J }[] {
  let cur: { path: string; value: J }[] = [{ path: '$', value: root }];
  const kids = (n: { path: string; value: J }): { path: string; value: J }[] =>
    Array.isArray(n.value) ? n.value.map((v, i) => ({ path: `${n.path}[${i}]`, value: v })) : isObj(n.value) ? Object.keys(n.value).map((k) => ({ path: `${n.path}['${k}']`, value: (n.value as Record<string, J>)[k] })) : [];
  const descend = (n: { path: string; value: J }, acc: { path: string; value: J }[]) => {
    acc.push(n);
    for (const c of kids(n)) descend(c, acc);
    return acc;
  };
  for (const st of parseJsonPath(path)) {
    const next: { path: string; value: J }[] = [];
    for (const n of cur) {
      switch (st.kind) {
        case 'child':
          if (isObj(n.value) && st.key in n.value) next.push({ path: `${n.path}['${st.key}']`, value: n.value[st.key] });
          else if (Array.isArray(n.value) && st.key === 'length') next.push({ path: `${n.path}.length`, value: n.value.length });
          break;
        case 'index':
          if (Array.isArray(n.value)) for (const ix of st.idx) { const k = ix < 0 ? n.value.length + ix : ix; if (k >= 0 && k < n.value.length) next.push({ path: `${n.path}[${k}]`, value: n.value[k] }); }
          break;
        case 'slice':
          if (Array.isArray(n.value)) {
            const len = n.value.length;
            const norm = (x: number | undefined, d: number) => (x === undefined ? d : x < 0 ? Math.max(0, len + x) : Math.min(len, x));
            const [a, b] = [norm(st.a, 0), norm(st.b, len)];
            for (let k = a; k < b; k += Math.max(1, st.s)) next.push({ path: `${n.path}[${k}]`, value: n.value[k] });
          }
          break;
        case 'wild': next.push(...kids(n)); break;
        case 'deep':
          for (const d of descend(n, [])) {
            if (st.key === '*') { if (d !== n) next.push(d); }
            else if (isObj(d.value) && st.key in d.value) next.push({ path: `${d.path}['${st.key}']`, value: d.value[st.key] });
          }
          break;
        case 'filter':
          for (const c of kids(n)) if (filterTest(st.expr, c.value)) next.push(c);
          break;
      }
    }
    cur = next;
  }
  return cur;
}

/* =====================================================================
   Mock data
   ===================================================================== */

const FIRST = ['Ava', 'Liam', 'Noor', 'Mateo', 'Mei', 'Arjun', 'Sofia', 'Omar', 'Chloé', 'Kenji', 'Amara', 'Lucas', 'Priya', 'Noah', 'Elena', 'Samir', 'Zoe', 'Felix', 'Hana', 'Andre'];
const LAST = ['Singh', 'Nguyen', 'Tanaka', 'Garcia', 'Okafor', 'Müller', 'Khan', 'Silva', 'Chen', 'Patel', 'Johnson', 'Rossi', 'Kim', 'Haddad', 'Larsen', 'Dubois', 'Ivanov', 'Mensah', 'Sato', 'Murphy'];
const CITIES = ['Victoria', 'Vancouver', 'Toronto', 'Bangalore', 'Paris', 'Lyon', 'Mumbai', 'Berlin', 'Lisbon', 'Osaka', 'Austin', 'Nairobi', 'Sydney', 'Oslo', 'Lima'];
const COUNTRIES = ['Canada', 'India', 'France', 'Germany', 'Japan', 'Brazil', 'Kenya', 'Australia', 'Norway', 'Mexico', 'Spain', 'Italy'];
const COMPANIES = ['Northwind', 'Contoso', 'Globex', 'Initech', 'Umbrella', 'Hooli', 'Stark & Co', 'Wayne Group', 'Acme', 'Pied Piper', 'Soylent', 'Vandelay'];
const JOBS = ['Analyst', 'Engineer', 'Designer', 'Manager', 'Consultant', 'Accountant', 'Researcher', 'Developer', 'Coordinator', 'Associate'];
const WORDS = ['alpha', 'river', 'quiet', 'bright', 'forest', 'market', 'signal', 'harbor', 'copper', 'meadow', 'lantern', 'summit', 'velvet', 'anchor', 'breeze', 'cinder', 'domino', 'ember', 'falcon', 'glacier'];

export const MOCK_TYPES = ['id', 'uuid', 'firstName', 'lastName', 'name', 'email', 'phone', 'city', 'country', 'company', 'jobTitle', 'int', 'float', 'bool', 'date', 'datetime', 'word', 'sentence', 'color', 'url', 'ipv4', 'username'];

function mockValue(spec: string, row: number): string | number | boolean {
  const [type, argRaw] = spec.trim().split(/[(:]/, 2);
  const arg = (argRaw ?? '').replace(/\)$/, '');
  const [a, b] = arg.split(/\.\.|,/).map((x) => Number(x.trim()));
  switch (type.trim()) {
    case 'id': return row + 1;
    case 'uuid': return crypto.randomUUID();
    case 'firstName': return pick(FIRST);
    case 'lastName': return pick(LAST);
    case 'name': return `${pick(FIRST)} ${pick(LAST)}`;
    case 'email': return `${pick(FIRST).toLowerCase().normalize('NFD').replace(/[^a-z]/g, '')}.${pick(LAST).toLowerCase().normalize('NFD').replace(/[^a-z]/g, '')}${rnd(100)}@example.com`;
    case 'phone': return `+1 ${200 + rnd(800)} 555 ${String(rnd(10000)).padStart(4, '0')}`;
    case 'city': return pick(CITIES);
    case 'country': return pick(COUNTRIES);
    case 'company': return pick(COMPANIES);
    case 'jobTitle': return pick(JOBS);
    case 'int': return Number.isFinite(a) && Number.isFinite(b) ? a + rnd(Math.max(1, b - a + 1)) : rnd(1000);
    case 'float': { const lo = Number.isFinite(a) ? a : 0; const hi = Number.isFinite(b) ? b : 1000; return Math.round((lo + (rnd(1_000_000) / 1_000_000) * (hi - lo)) * 100) / 100; }
    case 'bool': return rnd(2) === 1;
    case 'date': { const d = new Date(Date.now() - rnd(3 * 365) * 86400000); return d.toISOString().slice(0, 10); }
    case 'datetime': return new Date(Date.now() - rnd(3 * 365 * 86400) * 1000).toISOString();
    case 'word': return pick(WORDS);
    case 'sentence': { const n = 5 + rnd(6); const w = Array.from({ length: n }, () => pick(WORDS)); return w[0][0].toUpperCase() + w[0].slice(1) + ' ' + w.slice(1).join(' ') + '.'; }
    case 'color': return '#' + Array.from({ length: 3 }, () => rnd(256).toString(16).padStart(2, '0')).join('');
    case 'url': return `https://${pick(WORDS)}${rnd(100)}.example.com/${pick(WORDS)}`;
    case 'ipv4': return `${1 + rnd(254)}.${rnd(256)}.${rnd(256)}.${1 + rnd(254)}`;
    case 'username': return `${pick(WORDS)}_${pick(WORDS)}${rnd(100)}`;
    default: throw new Error(`Unknown type "${type}". Use one of: ${MOCK_TYPES.join(', ')}. For ranges write int(1..100) or float(0..5).`);
  }
}

export function mockRows(schema: string, n: number): { cols: string[]; rows: (string | number | boolean)[][] } {
  const defs = nonEmptyLines(schema).map((l) => {
    const at = l.indexOf(':');
    if (at < 1) throw new Error(`"${l}" needs the form name:type, for example email:email.`);
    return { name: l.slice(0, at).trim(), type: l.slice(at + 1).trim() };
  });
  if (!defs.length) throw new Error('Describe at least one column, such as name:name.');
  const count = Math.min(5000, Math.max(1, Math.floor(n) || 1));
  const rows = Array.from({ length: count }, (_, r) => defs.map((d) => mockValue(d.type, r)));
  return { cols: defs.map((d) => d.name), rows };
}

const SCHEMA_SAMPLE = 'id:id\nname:name\nemail:email\ncity:city\nage:int(18..80)\nactive:bool\njoined:date';

export function mockAs(format: string, schema: string, n: number, table = 'people'): string {
  const { cols, rows } = mockRows(schema, n);
  if (format === 'csv') return tableToCsv([cols, ...rows.map((r) => r.map(String))]);
  if (format === 'sql') return buildInsert(table, cols, rows.map((r) => r.map(String)), { ident: 'none', multi: true, quoteAll: false });
  const objs = rows.map((r) => Object.fromEntries(cols.map((c, i) => [c, r[i]])));
  return format === 'ndjson' ? objs.map((o) => JSON.stringify(o)).join('\n') : JSON.stringify(objs, null, 2);
}

/* =====================================================================
   Statistics
   ===================================================================== */

export function parseNumbers(s: string): number[] {
  const xs = s.split(/[\s,;]+/).filter(Boolean).map(Number);
  if (!xs.length || xs.some((x) => !Number.isFinite(x))) throw new Error('Enter numbers only, separated by commas, spaces or new lines.');
  return xs;
}

export function quantile(sorted: number[], p: number): number {
  if (sorted.length === 1) return sorted[0];
  const pos = (sorted.length - 1) * p;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

export function describe(xs: number[], sample: boolean) {
  const n = xs.length;
  const sum = xs.reduce((a, b) => a + b, 0);
  const mean = sum / n;
  const ss = xs.reduce((a, x) => a + (x - mean) ** 2, 0);
  const denom = sample ? n - 1 : n;
  const variance = denom > 0 ? ss / denom : NaN;
  return { n, sum, mean, ss, variance, sd: Math.sqrt(variance) };
}

const sampleField: FieldSpec = { key: 'type', label: 'Data is a', type: 'select', def: 'sample', options: [['sample', 'Sample (divide by n - 1)'], ['pop', 'Whole population (divide by n)']] };

/* =====================================================================
   Specs
   ===================================================================== */

const csvSample = 'name,city,age,score\nAva,Victoria,29,88.5\nLiam,Vancouver,34,\nNoor,Victoria,29,92\nAva,Victoria,29,88.5\nMateo,"Austin, TX",41,75';

function csvOp(rows: string[][], f: (r: string[][]) => string[][], d: string): string {
  return tableToCsv(f(rows), d);
}

export const DATA_T: Record<string, TransformSpec> = {
  'csv-preview': {
    inputLabel: 'CSV',
    sample: csvSample,
    fields: [delimField(), { key: 'header', label: 'First row is the header', type: 'check', def: true }],
    run: (i, v) => {
      const { rows, d } = readCsv(i, str(v, 'delim'));
      if (!rows.length) return { text: '' };
      const w = Math.max(...rows.map((r) => r.length));
      const pad = (r: string[]) => Array.from({ length: w }, (_, k) => r[k] ?? '');
      const table = bool(v, 'header') ? rows.map(pad) : [Array.from({ length: w }, (_, k) => `Column ${k + 1}`), ...rows.map(pad)];
      return { table, note: `${rows.length - (bool(v, 'header') ? 1 : 0)} data rows, ${w} columns, ${delimName(d)}-separated.` };
    },
  },
  'csv-cleaner': {
    inputLabel: 'CSV',
    ext: 'csv',
    sample: ' name , city \n Ava , Victoria \n\n Liam,  Vancouver  \n,,\n',
    fields: [
      delimField(),
      { key: 'trim', label: 'Trim spaces in cells', type: 'check', def: true },
      { key: 'collapse', label: 'Collapse repeated spaces', type: 'check', def: true },
      { key: 'blankRows', label: 'Remove empty rows', type: 'check', def: true },
      { key: 'blankCols', label: 'Remove empty columns', type: 'check', def: true },
      { key: 'pad', label: 'Pad short rows to the same width', type: 'check', def: true },
      { key: 'headers', label: 'Tidy the header (lowercase, underscores)', type: 'check', def: false },
    ],
    run: (i, v) => {
      let { rows, d } = readCsv(i, str(v, 'delim'));
      if (bool(v, 'trim')) rows = rows.map((r) => r.map((c) => c.trim()));
      if (bool(v, 'collapse')) rows = rows.map((r) => r.map((c) => c.replace(/\s{2,}/g, ' ')));
      if (bool(v, 'blankRows')) rows = rows.filter((r) => r.some((c) => c !== ''));
      const w = Math.max(0, ...rows.map((r) => r.length));
      if (bool(v, 'pad')) rows = rows.map((r) => Array.from({ length: w }, (_, k) => r[k] ?? ''));
      if (bool(v, 'blankCols') && rows.length) {
        const keep = Array.from({ length: w }, (_, k) => k).filter((k) => rows.some((r) => (r[k] ?? '') !== ''));
        rows = rows.map((r) => keep.map((k) => r[k] ?? ''));
      }
      if (bool(v, 'headers') && rows.length) rows[0] = rows[0].map((h) => h.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, ''));
      return tableToCsv(rows, d);
    },
  },
  'csv-dedupe': {
    inputLabel: 'CSV',
    ext: 'csv',
    sample: csvSample,
    fields: [
      delimField(),
      { key: 'cols', label: 'Compare only these columns (names or numbers, comma separated; blank = whole row)', type: 'text', def: '' },
      { key: 'keep', label: 'Keep', type: 'select', def: 'first', options: [['first', 'First occurrence'], ['last', 'Last occurrence']] },
      { key: 'ci', label: 'Ignore case and outer spaces', type: 'check', def: true },
      { key: 'header', label: 'First row is a header', type: 'check', def: true },
    ],
    run: (i, v) => {
      const { rows, d } = readCsv(i, str(v, 'delim'));
      if (!rows.length) return '';
      const head = bool(v, 'header') ? rows[0] : null;
      const data = head ? rows.slice(1) : rows;
      const ref = head ?? rows[0];
      const idx = str(v, 'cols').split(',').map((x) => x.trim()).filter(Boolean).map((x) => colIndex(x, ref));
      const norm = (c: string) => (bool(v, 'ci') ? c.trim().toLowerCase() : c);
      const keyOf = (r: string[]) => JSON.stringify((idx.length ? idx.map((k) => r[k] ?? '') : r).map(norm));
      const order = str(v, 'keep') === 'last' ? [...data].reverse() : data;
      const seen = new Set<string>();
      let kept = order.filter((r) => (seen.has(keyOf(r)) ? false : (seen.add(keyOf(r)), true)));
      if (str(v, 'keep') === 'last') kept = kept.reverse();
      return { text: tableToCsv(head ? [head, ...kept] : kept, d), note: `Removed ${data.length - kept.length} duplicate row${data.length - kept.length === 1 ? '' : 's'}; ${kept.length} left.` };
    },
  },
  'csv-studio': {
    inputLabel: 'CSV',
    ext: 'csv',
    sample: csvSample,
    fields: [
      delimField(),
      {
        key: 'op', label: 'Operation', type: 'select', def: 'transpose',
        options: [['transpose', 'Transpose (swap rows and columns)'], ['reverse', 'Reverse row order'], ['shuffle', 'Shuffle rows'], ['numbers', 'Add a row-number column'], ['drop', 'Remove columns'], ['keep', 'Keep only some columns'], ['order', 'Reorder columns'], ['rename', 'Rename a column'], ['head', 'Keep the first N rows'], ['tail', 'Keep the last N rows'], ['json', 'Convert to JSON'], ['md', 'Convert to a Markdown table'], ['html', 'Convert to an HTML table']],
      },
      { key: 'cols', label: 'Columns for drop, keep or reorder (names or numbers, comma separated)', type: 'text', def: 'name,age' },
      { key: 'from', label: 'Rename: current name', type: 'text', def: 'age' },
      { key: 'to', label: 'Rename: new name', type: 'text', def: 'years' },
      { key: 'n', label: 'N for first or last rows', type: 'number', def: 3, min: 1 },
    ],
    run: (i, v) => {
      const { rows, d } = readCsv(i, str(v, 'delim'));
      if (!rows.length) return '';
      const head = rows[0];
      const list = () => str(v, 'cols').split(',').map((x) => x.trim()).filter(Boolean).map((x) => colIndex(x, head));
      switch (str(v, 'op')) {
        case 'transpose': return csvOp(rows, (r) => Array.from({ length: Math.max(...r.map((x) => x.length)) }, (_, c) => r.map((x) => x[c] ?? '')), d);
        case 'reverse': return csvOp(rows, (r) => [r[0], ...r.slice(1).reverse()], d);
        case 'shuffle': return csvOp(rows, (r) => { const a = r.slice(1); for (let k = a.length - 1; k > 0; k--) { const j = rnd(k + 1); [a[k], a[j]] = [a[j], a[k]]; } return [r[0], ...a]; }, d);
        case 'numbers': return csvOp(rows, (r) => r.map((x, k) => [k === 0 ? '#' : String(k), ...x]), d);
        case 'drop': { const drop = new Set(list()); return csvOp(rows, (r) => r.map((x) => x.filter((_, k) => !drop.has(k))), d); }
        case 'keep': { const keep = list(); return csvOp(rows, (r) => r.map((x) => keep.map((k) => x[k] ?? '')), d); }
        case 'order': { const first = list(); const rest = head.map((_, k) => k).filter((k) => !first.includes(k)); const ord = [...first, ...rest]; return csvOp(rows, (r) => r.map((x) => ord.map((k) => x[k] ?? '')), d); }
        case 'rename': { const k = colIndex(str(v, 'from'), head); return csvOp(rows, (r) => [r[0].map((h, c) => (c === k ? str(v, 'to') : h)), ...r.slice(1)], d); }
        case 'head': return csvOp(rows, (r) => r.slice(0, 1 + Math.max(0, Math.floor(num(v, 'n')))), d);
        case 'tail': return csvOp(rows, (r) => [r[0], ...r.slice(1).slice(-Math.max(0, Math.floor(num(v, 'n'))))], d);
        case 'json': return JSON.stringify(rows.slice(1).map((r) => Object.fromEntries(head.map((h, k) => [h || `col_${k + 1}`, r[k] ?? '']))), null, 2);
        case 'md': return [`| ${head.join(' | ')} |`, `| ${head.map(() => '---').join(' | ')} |`, ...rows.slice(1).map((r) => `| ${head.map((_, k) => (r[k] ?? '').replace(/\|/g, '\\|')).join(' | ')} |`)].join('\n');
        default: {
          const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
          return `<table>\n  <thead>\n    <tr>${head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr>\n  </thead>\n  <tbody>\n${rows.slice(1).map((r) => `    <tr>${head.map((_, k) => `<td>${esc(r[k] ?? '')}</td>`).join('')}</tr>`).join('\n')}\n  </tbody>\n</table>`;
        }
      }
    },
  },
  'csv-analyzer': {
    inputLabel: 'CSV with a header row',
    sample: csvSample,
    fields: [delimField()],
    run: (i, v) => {
      const { rows } = readCsv(i, str(v, 'delim'));
      if (rows.length < 2) return { error: 'Add a header row and at least one data row.' };
      const [head, ...data] = rows;
      const table = [['Column', 'Type', 'Filled', 'Missing', 'Unique', 'Min', 'Max', 'Mean', 'Median', 'Top value']];
      head.forEach((h, k) => {
        const col = data.map((r) => (r[k] ?? '').trim());
        const filled = col.filter((c) => c !== '');
        const nums = filled.map(toNum);
        const allNum = filled.length > 0 && nums.every(Number.isFinite);
        const counts = new Map<string, number>();
        for (const c of filled) counts.set(c, (counts.get(c) ?? 0) + 1);
        const top = Array.from(counts).sort((a, b) => b[1] - a[1])[0];
        const type = !filled.length ? 'empty' : allNum ? (nums.every(Number.isInteger) ? 'integer' : 'decimal') : filled.every((c) => /^\d{4}-\d{2}-\d{2}/.test(c)) ? 'date' : filled.every((c) => /^(true|false|yes|no)$/i.test(c)) ? 'boolean' : 'text';
        const sorted = [...nums].sort((a, b) => a - b);
        table.push([h || `col_${k + 1}`, type, String(filled.length), String(col.length - filled.length), String(counts.size), allNum ? fmt(sorted[0], 4) : '', allNum ? fmt(sorted[sorted.length - 1], 4) : '', allNum ? fmt(nums.reduce((a, b) => a + b, 0) / nums.length, 4) : '', allNum ? fmt(quantile(sorted, 0.5), 4) : '', top ? `${top[0]} (${top[1]})` : '']);
      });
      return { table, note: `${data.length} rows and ${head.length} columns.` };
    },
  },
  'csv-missing': {
    inputLabel: 'CSV with a header row',
    sample: csvSample,
    fields: [delimField(), { key: 'tokens', label: 'Also treat as missing (comma separated)', type: 'text', def: 'NA, N/A, null, -' }],
    run: (i, v) => {
      const { rows } = readCsv(i, str(v, 'delim'));
      if (rows.length < 2) return { error: 'Add a header row and at least one data row.' };
      const miss = new Set(['', ...str(v, 'tokens').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean)]);
      const [head, ...data] = rows;
      const isMiss = (c: string | undefined) => miss.has((c ?? '').trim().toLowerCase());
      const table = [['Column', 'Missing', 'Share missing', 'Filled']];
      head.forEach((h, k) => {
        const m = data.filter((r) => isMiss(r[k])).length;
        table.push([h || `col_${k + 1}`, String(m), `${fmt((m / data.length) * 100, 1)}%`, String(data.length - m)]);
      });
      const bad = data.map((r, k) => ({ k, n: head.filter((_, c) => isMiss(r[c])).length })).filter((x) => x.n > 0);
      table.push(['', '', '', ''], ['Rows with any gap', String(bad.length), `${fmt((bad.length / data.length) * 100, 1)}%`, bad.slice(0, 20).map((x) => `row ${x.k + 2}`).join(', ') + (bad.length > 20 ? '…' : '')]);
      return { table };
    },
  },
  'csv-split-column': {
    inputLabel: 'CSV',
    ext: 'csv',
    sample: 'full name,city\nAva Singh,Victoria\nLiam Nguyen Tran,Vancouver',
    fields: [
      delimField(),
      { key: 'col', label: 'Column to split (name or number)', type: 'text', def: 'full name' },
      { key: 'by', label: 'Split on', type: 'text', def: ' ' },
      { key: 'regex', label: 'Treat "split on" as a regular expression', type: 'check', def: false },
      { key: 'max', label: 'Maximum parts', type: 'number', def: 2, min: 2, max: 20 },
      { key: 'keep', label: 'Keep the original column', type: 'check', def: false },
    ],
    run: (i, v) => {
      const { rows, d } = readCsv(i, str(v, 'delim'));
      if (!rows.length) return '';
      const k = colIndex(str(v, 'col'), rows[0]);
      const sep = bool(v, 'regex') ? new RegExp(str(v, 'by')) : str(v, 'by');
      if (!sep) return { error: 'Say what to split on.' };
      const max = Math.max(2, Math.floor(num(v, 'max') || 2));
      const split = (c: string): string[] => {
        const parts = c.split(sep as string);
        return parts.length > max ? [...parts.slice(0, max - 1), parts.slice(max - 1).join(typeof sep === 'string' ? sep : ' ')] : parts;
      };
      const body = rows.slice(1).map((r) => split(r[k] ?? ''));
      const width = Math.max(1, ...body.map((p) => p.length));
      const newHead = Array.from({ length: width }, (_, n) => `${rows[0][k]} ${n + 1}`);
      const out = [rows[0], ...rows.slice(1)].map((r, ri) => {
        const parts = ri === 0 ? newHead : Array.from({ length: width }, (_, n) => body[ri - 1][n] ?? '');
        const before = r.slice(0, k + (bool(v, 'keep') ? 1 : 0));
        return [...before, ...parts, ...r.slice(k + 1)];
      });
      return tableToCsv(out, d);
    },
  },
  'csv-merge-columns': {
    inputLabel: 'CSV',
    ext: 'csv',
    sample: 'first,last,city\nAva,Singh,Victoria\nLiam,Nguyen,Vancouver',
    fields: [
      delimField(),
      { key: 'cols', label: 'Columns to merge, in order (names or numbers, comma separated)', type: 'text', def: 'first,last' },
      { key: 'sep', label: 'Join with', type: 'text', def: ' ' },
      { key: 'name', label: 'New column name', type: 'text', def: 'full name' },
      { key: 'drop', label: 'Remove the original columns', type: 'check', def: true },
      { key: 'skip', label: 'Skip empty parts', type: 'check', def: true },
    ],
    run: (i, v) => {
      const { rows, d } = readCsv(i, str(v, 'delim'));
      if (!rows.length) return '';
      const idx = str(v, 'cols').split(',').map((x) => colIndex(x, rows[0])).filter((k) => k >= 0);
      if (idx.length < 2) return { error: 'Name at least two columns to merge.' };
      const first = Math.min(...idx);
      const out = rows.map((r, ri) => {
        const joined = ri === 0 ? str(v, 'name') : idx.map((k) => r[k] ?? '').filter((x) => !bool(v, 'skip') || x.trim() !== '').join(str(v, 'sep'));
        const base = bool(v, 'drop') ? r.filter((_, k) => !idx.includes(k)) : [...r];
        const at = bool(v, 'drop') ? Math.min(first, base.length) : r.length;
        return [...base.slice(0, at), joined, ...base.slice(at)];
      });
      return tableToCsv(out, d);
    },
  },
  'csv-sort-filter': {
    inputLabel: 'CSV with a header row',
    ext: 'csv',
    sample: csvSample,
    fields: [
      delimField(),
      { key: 'fcol', label: 'Filter column (blank for none)', type: 'text', def: 'city' },
      { key: 'fop', label: 'Filter rule', type: 'select', def: 'contains', options: [['contains', 'contains'], ['equals', 'equals'], ['not', 'does not contain'], ['starts', 'starts with'], ['gt', 'is greater than'], ['lt', 'is less than'], ['regex', 'matches regex'], ['empty', 'is empty'], ['filled', 'is not empty']] },
      { key: 'fval', label: 'Filter value', type: 'text', def: 'Vic' },
      { key: 'scol', label: 'Sort column (blank for none)', type: 'text', def: 'age' },
      { key: 'sdir', label: 'Sort order', type: 'select', def: 'asc', options: [['asc', 'Ascending'], ['desc', 'Descending']] },
      { key: 'smode', label: 'Sort as', type: 'select', def: 'auto', options: [['auto', 'Numbers when possible'], ['text', 'Text'], ['num', 'Numbers']] },
    ],
    run: (i, v) => {
      const { rows, d } = readCsv(i, str(v, 'delim'));
      if (rows.length < 2) return { error: 'Add a header row and at least one data row.' };
      const [head, ...data0] = rows;
      let data = data0;
      const fk = str(v, 'fcol').trim() ? colIndex(str(v, 'fcol'), head) : -1;
      if (fk >= 0) {
        const val = str(v, 'fval');
        const lc = val.toLowerCase();
        const test: Record<string, (c: string) => boolean> = {
          contains: (c) => c.toLowerCase().includes(lc), equals: (c) => c.trim().toLowerCase() === lc.trim(), not: (c) => !c.toLowerCase().includes(lc), starts: (c) => c.toLowerCase().startsWith(lc),
          gt: (c) => toNum(c) > Number(val), lt: (c) => toNum(c) < Number(val), regex: (c) => new RegExp(val, 'i').test(c), empty: (c) => c.trim() === '', filled: (c) => c.trim() !== '',
        };
        data = data.filter((r) => test[str(v, 'fop')](r[fk] ?? ''));
      }
      const sk = str(v, 'scol').trim() ? colIndex(str(v, 'scol'), head) : -1;
      if (sk >= 0) {
        const mode = str(v, 'smode');
        const numeric = mode === 'num' || (mode === 'auto' && data.every((r) => Number.isFinite(toNum(r[sk] ?? '')) || (r[sk] ?? '').trim() === ''));
        const dir = str(v, 'sdir') === 'desc' ? -1 : 1;
        data = [...data].sort((a, b) => {
          const [x, y] = [a[sk] ?? '', b[sk] ?? ''];
          if (numeric) return ((toNum(x) || 0) - (toNum(y) || 0)) * dir;
          return x.localeCompare(y, undefined, { numeric: true, sensitivity: 'base' }) * dir;
        });
      }
      return { text: tableToCsv([head, ...data], d), note: `${data.length} of ${data0.length} rows kept.` };
    },
  },
  'tsv-to-csv': { inputLabel: 'TSV', ext: 'csv', sample: 'name\tcity\nAva\tVictoria\nLiam\tVancouver', run: (i) => tableToCsv(parseCsv(i.replace(/^﻿/, ''), '\t').filter((r) => r.some((c) => c !== '')), ',') },
  'csv-to-tsv': { inputLabel: 'CSV', ext: 'tsv', sample: csvSample, fields: [delimField('delim', 'Input delimiter')], run: (i, v) => { const { rows } = readCsv(i, str(v, 'delim')); return rows.map((r) => r.map((c) => c.replace(/[\t\r\n]+/g, ' ')).join('\t')).join('\n'); } },
  'csv-delimiter': {
    inputLabel: 'CSV',
    ext: 'csv',
    sample: csvSample,
    fields: [delimField('delim', 'Input delimiter'), outDelimField, { key: 'quote', label: 'Quote every cell', type: 'check', def: false }],
    run: (i, v) => {
      const { rows } = readCsv(i, str(v, 'delim'));
      const out = str(v, 'out');
      return bool(v, 'quote') ? rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(out)).join('\n') : tableToCsv(rows, out);
    },
  },
  'csv-validator': {
    inputLabel: 'CSV',
    sample: 'id,name,name,score\n1,Ava,x,90\n2,Liam,"unclosed,80\n3,Noor,x',
    fields: [delimField()],
    run: (i, v) => {
      const text = i.replace(/^﻿/, '');
      const d = str(v, 'delim') === 'auto' ? detectDelimiter(text) : str(v, 'delim');
      const issues: string[][] = [];
      if (i.startsWith('﻿')) issues.push(['Info', '1', 'The file starts with a byte-order mark (BOM). Some tools show it as odd characters in the first header.']);
      let quotes = 0;
      for (const ch of text) if (ch === '"') quotes++;
      if (quotes % 2) issues.push(['Error', '-', 'A quote character is never closed, so the rest of the file may be read as one cell.']);
      const rows = parseCsv(text, d);
      while (rows.length && rows[rows.length - 1].every((c) => c === '')) rows.pop();
      if (!rows.length) return { error: 'There is no data.' };
      const w = rows[0].length;
      rows[0].forEach((h, k) => {
        if (!h.trim()) issues.push(['Warning', '1', `Header ${k + 1} is empty.`]);
      });
      const seen = new Map<string, number>();
      rows[0].forEach((h, k) => {
        const key = h.trim().toLowerCase();
        if (key && seen.has(key)) issues.push(['Warning', '1', `Header "${h}" appears twice (columns ${seen.get(key)! + 1} and ${k + 1}).`]);
        else seen.set(key, k);
      });
      rows.forEach((r, k) => {
        if (r.length !== w) issues.push(['Error', String(k + 1), `Row has ${r.length} cells but the header has ${w}.`]);
        if (k > 0 && r.every((c) => c.trim() === '')) issues.push(['Warning', String(k + 1), 'The row is empty.']);
        r.forEach((c) => {
          if (/^\s|\s$/.test(c) && c.trim() !== '' && issues.filter((x) => x[2].startsWith('Cell has leading')).length < 3) issues.push(['Info', String(k + 1), 'Cell has leading or trailing spaces.']);
        });
      });
      if (!issues.length) return { table: [['Check', 'Result'], ['Valid', `Yes: ${rows.length - 1} data rows, ${w} columns, ${delimName(d)}-separated.`]] };
      return { table: [['Level', 'Row', 'Problem'], ...issues.slice(0, 200)], note: `${issues.filter((x) => x[0] === 'Error').length} errors, ${issues.filter((x) => x[0] === 'Warning').length} warnings.` };
    },
  },
  'csv-formatter': {
    inputLabel: 'CSV',
    ext: 'csv',
    sample: csvSample,
    fields: [
      delimField('delim', 'Input delimiter'),
      outDelimField,
      { key: 'quote', label: 'Quoting', type: 'select', def: 'min', options: [['min', 'Only when needed'], ['all', 'Every cell'], ['text', 'Text cells only']] },
      { key: 'eol', label: 'Line endings', type: 'select', def: '\n', options: [['\n', 'Unix (LF)'], ['\r\n', 'Windows (CRLF)']] },
      { key: 'align', label: 'Align columns in plain text (for reading, not for import)', type: 'check', def: false },
      { key: 'trim', label: 'Trim cells', type: 'check', def: true },
    ],
    run: (i, v) => {
      let { rows } = readCsv(i, str(v, 'delim'));
      if (bool(v, 'trim')) rows = rows.map((r) => r.map((c) => c.trim()));
      const out = str(v, 'out');
      if (bool(v, 'align')) {
        const w = Math.max(0, ...rows.map((r) => r.length));
        const widths = Array.from({ length: w }, (_, k) => Math.max(...rows.map((r) => (r[k] ?? '').length)));
        return rows.map((r) => widths.map((n, k) => (r[k] ?? '').padEnd(n)).join(' | ').trimEnd()).join(str(v, 'eol'));
      }
      const q = str(v, 'quote');
      const cell = (c: string) => (q === 'all' || (q === 'text' && !Number.isFinite(toNum(c)) && c !== '') ? `"${c.replace(/"/g, '""')}"` : /["\n\r]/.test(c) || c.includes(out) ? `"${c.replace(/"/g, '""')}"` : c);
      return rows.map((r) => r.map(cell).join(out)).join(str(v, 'eol'));
    },
  },
  'json-studio': {
    inputLabel: 'JSON',
    ext: 'json',
    sample: '{"name":"Freetools","tags":["a","b"],"owner":{"id":7,"email":null},"items":[{"id":1,"price":9.5},{"id":2,"price":3}]}',
    rows: 8,
    fields: [
      { key: 'op', label: 'Operation', type: 'select', def: 'format', options: [['format', 'Format (pretty print)'], ['minify', 'Minify'], ['sort', 'Sort keys A to Z'], ['nulls', 'Remove null values'], ['empty', 'Remove null, empty strings, empty arrays and objects'], ['keys', 'List every key path'], ['values', 'List leaf values'], ['yaml', 'Convert to YAML'], ['stats', 'Summarize structure'], ['unique', 'De-duplicate an array']] },
      { key: 'indent', label: 'Indent', type: 'select', def: '2', options: [['2', '2 spaces'], ['4', '4 spaces'], ['tab', 'Tab']] },
    ],
    run: (i, v) => {
      const data: J = JSON.parse(i);
      const ind = str(v, 'indent') === 'tab' ? '\t' : Number(str(v, 'indent'));
      const strip = (n: J, empty: boolean): J => {
        if (Array.isArray(n)) return n.map((x) => strip(x, empty)).filter((x) => !(x === null || (empty && (x === '' || (Array.isArray(x) && !x.length) || (isObj(x) && !Object.keys(x).length)))));
        if (isObj(n)) return Object.fromEntries(Object.entries(n).map(([k, x]) => [k, strip(x, empty)] as [string, J]).filter(([, x]) => !(x === null || (empty && (x === '' || (Array.isArray(x) && !x.length) || (isObj(x) && !Object.keys(x).length))))));
        return n;
      };
      switch (str(v, 'op')) {
        case 'format': return JSON.stringify(data, null, ind);
        case 'minify': return JSON.stringify(data);
        case 'sort': return JSON.stringify(sortKeys(data), null, ind);
        case 'nulls': return JSON.stringify(strip(data, false), null, ind);
        case 'empty': return JSON.stringify(strip(data, true), null, ind);
        case 'keys': return Object.keys(flatten(data)).join('\n');
        case 'values': return Object.entries(flatten(data)).map(([k, x]) => `${k} = ${JSON.stringify(x)}`).join('\n');
        case 'yaml': return jsonToYaml(data);
        case 'unique': {
          if (!Array.isArray(data)) throw new Error('The input must be a JSON array.');
          const seen = new Set<string>();
          return JSON.stringify(data.filter((x) => { const k = JSON.stringify(x); return seen.has(k) ? false : (seen.add(k), true); }), null, ind);
        }
        default: {
          const counts: Record<string, number> = {};
          let depth = 0;
          const walk = (n: J, dp: number) => {
            depth = Math.max(depth, dp);
            counts[typeOf(n) === 'integer' ? 'number' : typeOf(n)] = (counts[typeOf(n) === 'integer' ? 'number' : typeOf(n)] ?? 0) + 1;
            if (Array.isArray(n)) n.forEach((x) => walk(x, dp + 1));
            else if (isObj(n)) Object.values(n).forEach((x) => walk(x, dp + 1));
          };
          walk(data, 1);
          return { table: [['Measure', 'Value'], ['Size', `${new TextEncoder().encode(i).length} bytes`], ['Minified size', `${new TextEncoder().encode(JSON.stringify(data)).length} bytes`], ['Maximum depth', String(depth)], ['Leaf paths', String(Object.keys(flatten(data)).length)], ...Object.entries(counts).map(([k, n]) => [`Count of ${k}`, String(n)])] };
        }
      }
    },
  },
  'json-diff': {
    inputLabel: 'Original JSON',
    sample: '{"name":"Freetools","version":1,"tags":["a","b"],"owner":{"id":7}}',
    rows: 6,
    outputLabel: 'Differences',
    fields: [{ key: 'b', label: 'Changed JSON', type: 'area', def: '{"name":"Freetools","version":2,"tags":["a","b","c"],"owner":{"id":7,"email":"a@b.co"},"extra":true}', rows: 6 }],
    run: (i, v) => {
      const diff = jsonDiff(JSON.parse(i), JSON.parse(str(v, 'b')));
      return diff.length ? { table: [['Change', 'Path', 'Before', 'After'], ...diff], note: `${diff.length} difference${diff.length === 1 ? '' : 's'}.` } : { text: 'The two documents are identical.' };
    },
  },
  'json-schema': {
    inputLabel: 'Sample JSON',
    ext: 'json',
    sample: '[{"id":1,"name":"Ava","email":"ava@example.com","joined":"2026-01-05","tags":["a"]},{"id":2,"name":"Liam","email":"liam@example.com","joined":"2026-02-11"}]',
    fields: [{ key: 'formats', label: 'Detect formats (date, email, uri, uuid)', type: 'check', def: true }, { key: 'draft', label: 'Add $schema line', type: 'check', def: true }],
    run: (i, v) => {
      const s = inferSchema([JSON.parse(i)], bool(v, 'formats'));
      return JSON.stringify(bool(v, 'draft') ? { $schema: 'http://json-schema.org/draft-07/schema#', ...s } : s, null, 2);
    },
  },
  'json-to-ts': {
    inputLabel: 'JSON',
    ext: 'ts',
    sample: '{"id":1,"name":"Ava","tags":["a","b"],"address":{"city":"Victoria","zip":null},"orders":[{"sku":"X1","qty":2},{"sku":"Y2","qty":1,"note":"gift"}]}',
    fields: [
      { key: 'root', label: 'Root type name', type: 'text', def: 'Person' },
      { key: 'style', label: 'Declare with', type: 'select', def: 'interface', options: [['interface', 'interface'], ['type', 'type']] },
      { key: 'exp', label: 'export each type', type: 'check', def: true },
      { key: 'ro', label: 'readonly properties', type: 'check', def: false },
    ],
    run: (i, v) => jsonToTs(JSON.parse(i), str(v, 'root') || 'Root', str(v, 'style') === 'interface', bool(v, 'exp'), bool(v, 'ro')),
  },
  'json-flatten': {
    inputLabel: 'JSON',
    ext: 'json',
    sample: '{"user":{"name":"Ava","langs":["en","fr"]},"active":true}',
    fields: [
      { key: 'sep', label: 'Key separator', type: 'text', def: '.' },
      { key: 'arr', label: 'Array keys', type: 'select', def: 'brackets', options: [['brackets', 'user.langs[0]'], ['dots', 'user.langs.0']] },
    ],
    run: (i, v) => JSON.stringify(flatten(JSON.parse(i), str(v, 'sep') || '.', str(v, 'arr') === 'dots' ? 'dots' : 'brackets'), null, 2),
  },
  'json-unflatten': {
    inputLabel: 'Flat JSON',
    ext: 'json',
    sample: '{"user.name":"Ava","user.langs[0]":"en","user.langs[1]":"fr","active":true}',
    fields: [{ key: 'sep', label: 'Key separator', type: 'text', def: '.' }],
    run: (i, v) => {
      const d = JSON.parse(i);
      if (!isObj(d)) throw new Error('The input must be a flat JSON object.');
      return JSON.stringify(unflatten(d, str(v, 'sep') || '.'), null, 2);
    },
  },
  'jsonpath-tester': {
    inputLabel: 'JSON',
    sample: '{"store":{"book":[{"title":"A","price":8.95,"cat":"fiction"},{"title":"B","price":12.99,"cat":"fiction"},{"title":"C","price":22.99,"cat":"ref"}],"bicycle":{"color":"red","price":19.95}}}',
    rows: 8,
    outputLabel: 'Matches',
    fields: [{ key: 'path', label: 'JSONPath', type: 'text', def: '$.store.book[?(@.price < 15)].title' }],
    run: (i, v) => {
      const hits = runJsonPath(JSON.parse(i), str(v, 'path'));
      if (!hits.length) return { text: '', note: 'No matches.' };
      return { table: [['Path', 'Value'], ...hits.map((h) => [h.path, JSON.stringify(h.value)])], note: `${hits.length} match${hits.length === 1 ? '' : 'es'}. Supports $, .key, ['key'], [n], [start:end], [*], .., and [?(@.x < 5 && @.y == "a")] filters.` };
    },
  },
  'csv-to-sql': {
    inputLabel: 'CSV with a header row',
    ext: 'sql',
    sample: csvSample,
    fields: [
      delimField(),
      { key: 'table', label: 'Table name', type: 'text', def: 'people' },
      identField,
      { key: 'multi', label: 'One INSERT with many rows', type: 'check', def: true },
      { key: 'quoteAll', label: 'Quote numbers as text', type: 'check', def: false },
      { key: 'create', label: 'Add a CREATE TABLE statement', type: 'check', def: false },
    ],
    run: (i, v) => {
      const { rows } = readCsv(i, str(v, 'delim'));
      if (rows.length < 2) return { error: 'Add a header row and at least one data row.' };
      const [head, ...data] = rows;
      const cols = head.map((h, k) => h.trim() || `col_${k + 1}`);
      const ins = buildInsert(str(v, 'table') || 'my_table', cols, data, { ident: str(v, 'ident'), multi: bool(v, 'multi'), quoteAll: bool(v, 'quoteAll') });
      if (!bool(v, 'create')) return ins;
      const ty = (k: number) => (data.every((r) => Number.isInteger(toNum(r[k] ?? '')) || (r[k] ?? '') === '') ? 'INTEGER' : data.every((r) => Number.isFinite(toNum(r[k] ?? '')) || (r[k] ?? '') === '') ? 'NUMERIC' : 'TEXT');
      return `CREATE TABLE ${sqlIdent(str(v, 'table') || 'my_table', str(v, 'ident'))} (\n${cols.map((c, k) => `  ${sqlIdent(c, str(v, 'ident'))} ${ty(k)}`).join(',\n')}\n);\n\n${ins}`;
    },
  },
  'json-to-sql': {
    inputLabel: 'JSON array of objects',
    ext: 'sql',
    sample: '[{"id":1,"name":"Ava","active":true},{"id":2,"name":"Liam","active":false,"note":"O\'Brien"}]',
    fields: [{ key: 'table', label: 'Table name', type: 'text', def: 'people' }, identField, { key: 'multi', label: 'One INSERT with many rows', type: 'check', def: true }],
    run: (i, v) => {
      const d = JSON.parse(i);
      const arr = Array.isArray(d) ? d : [d];
      if (!arr.length || !arr.every(isObj)) throw new Error('The input must be an array of JSON objects.');
      const cols = Array.from(new Set(arr.flatMap((o) => Object.keys(o as object))));
      const rows = arr.map((o) => cols.map((c) => { const x = (o as Record<string, J>)[c]; return x === undefined || x === null ? '' : typeof x === 'object' ? JSON.stringify(x) : String(x); }));
      return buildInsert(str(v, 'table') || 'my_table', cols, rows, { ident: str(v, 'ident'), multi: bool(v, 'multi'), quoteAll: false });
    },
  },
  'mock-data': {
    noInput: true,
    generate: true,
    ext: 'json',
    outputLabel: 'Generated data',
    fields: [
      { key: 'schema', label: 'Columns, one per line as name:type', type: 'area', def: SCHEMA_SAMPLE, rows: 7 },
      { key: 'n', label: 'Rows', type: 'number', def: 10, min: 1, max: 5000 },
      { key: 'format', label: 'Format', type: 'select', def: 'json', options: [['json', 'JSON'], ['ndjson', 'JSON Lines'], ['csv', 'CSV'], ['sql', 'SQL INSERT']] },
      { key: 'table', label: 'Table name (SQL)', type: 'text', def: 'people' },
    ],
    run: (_i, v) => ({ text: mockAs(str(v, 'format'), str(v, 'schema'), num(v, 'n'), str(v, 'table') || 'people'), note: `Types: ${MOCK_TYPES.join(', ')}. Write int(1..100) or float(0..5) for ranges.` }),
  },
  'mock-csv': {
    noInput: true,
    generate: true,
    ext: 'csv',
    outputLabel: 'Generated CSV',
    fields: [{ key: 'schema', label: 'Columns, one per line as name:type', type: 'area', def: SCHEMA_SAMPLE, rows: 7 }, { key: 'n', label: 'Rows', type: 'number', def: 10, min: 1, max: 5000 }],
    run: (_i, v) => ({ text: mockAs('csv', str(v, 'schema'), num(v, 'n')), note: `Types: ${MOCK_TYPES.join(', ')}.` }),
  },
  'mock-json': {
    noInput: true,
    generate: true,
    ext: 'json',
    outputLabel: 'Generated JSON',
    fields: [{ key: 'schema', label: 'Fields, one per line as name:type', type: 'area', def: SCHEMA_SAMPLE, rows: 7 }, { key: 'n', label: 'Objects', type: 'number', def: 5, min: 1, max: 5000 }],
    run: (_i, v) => ({ text: mockAs('json', str(v, 'schema'), num(v, 'n')), note: `Types: ${MOCK_TYPES.join(', ')}.` }),
  },
};

/* ----- Numeric tools (calc style) ----- */

const numList: FieldSpec = { key: 'list', label: 'Numbers (comma, space or line separated)', type: 'area', def: '12, 15, 15, 18, 22, 30, 41', rows: 3 };

function err(error: string): CalcResult {
  return { error };
}

export const DATA_C: Record<string, CalcSpec> = {
  'statistics-calculator': {
    fields: [numList, sampleField],
    run: (v) => {
      const xs = parseNumbers(str(v, 'list'));
      const sorted = [...xs].sort((a, b) => a - b);
      const s = describe(xs, str(v, 'type') === 'sample');
      const counts = new Map<number, number>();
      for (const x of xs) counts.set(x, (counts.get(x) ?? 0) + 1);
      const top = Math.max(...counts.values());
      const [q1, q2, q3] = [quantile(sorted, 0.25), quantile(sorted, 0.5), quantile(sorted, 0.75)];
      const m3 = xs.reduce((a, x) => a + (x - s.mean) ** 3, 0) / xs.length;
      const sdPop = Math.sqrt(s.ss / xs.length);
      const rows = [
        { label: 'Count', value: String(s.n) }, { label: 'Sum', value: fmt(s.sum, 8) }, { label: 'Mean', value: fmt(s.mean, 8), big: true }, { label: 'Median', value: fmt(q2, 8) },
        { label: 'Mode', value: top === 1 ? 'No repeated value' : Array.from(counts).filter(([, c]) => c === top).map(([x]) => x).join(', ') },
        { label: 'Minimum', value: fmt(sorted[0], 8) }, { label: 'Maximum', value: fmt(sorted[sorted.length - 1], 8) }, { label: 'Range', value: fmt(sorted[sorted.length - 1] - sorted[0], 8) },
        { label: 'Variance', value: fmt(s.variance, 8) }, { label: 'Standard deviation', value: fmt(s.sd, 8) }, { label: 'Standard error of the mean', value: fmt(s.sd / Math.sqrt(s.n), 8) },
        { label: 'Q1 (25th percentile)', value: fmt(q1, 8) }, { label: 'Q3 (75th percentile)', value: fmt(q3, 8) }, { label: 'Interquartile range', value: fmt(q3 - q1, 8) },
        { label: 'Skewness', value: sdPop > 0 ? fmt(m3 / sdPop ** 3, 6) : '-' },
      ];
      const fence = 1.5 * (q3 - q1);
      const out = xs.filter((x) => x < q1 - fence || x > q3 + fence);
      rows.push({ label: 'Outliers (1.5 x IQR rule)', value: out.length ? out.join(', ') : 'None' });
      return { rows };
    },
  },
  'std-deviation': {
    fields: [numList, sampleField],
    run: (v) => {
      const xs = parseNumbers(str(v, 'list'));
      if (xs.length < 2 && str(v, 'type') === 'sample') return err('A sample needs at least two numbers.');
      const s = describe(xs, str(v, 'type') === 'sample');
      return { rows: [{ label: str(v, 'type') === 'sample' ? 'Sample standard deviation (s)' : 'Population standard deviation (σ)', value: fmt(s.sd, 10), big: true }, { label: 'Variance', value: fmt(s.variance, 10) }, { label: 'Mean', value: fmt(s.mean, 10) }, { label: 'Count', value: String(s.n) }, { label: 'Sum of squared differences', value: fmt(s.ss, 10) }, { label: 'Coefficient of variation', value: s.mean ? `${fmt((s.sd / Math.abs(s.mean)) * 100, 4)}%` : '-' }, { label: 'Standard error of the mean', value: fmt(s.sd / Math.sqrt(s.n), 10) }] };
    },
  },
  'percentile-calculator': {
    fields: [numList, { key: 'p', label: 'Percentiles to find (comma separated)', type: 'text', def: '10, 25, 50, 75, 90' }, { key: 'method', label: 'Method', type: 'select', def: 'inc', options: [['inc', 'Interpolated (Excel PERCENTILE.INC)'], ['exc', 'Exclusive (Excel PERCENTILE.EXC)'], ['nearest', 'Nearest rank']] }, { key: 'x', label: 'Percentile rank of this value (optional)', type: 'text', def: '22' }],
    run: (v) => {
      const xs = parseNumbers(str(v, 'list')).sort((a, b) => a - b);
      const ps = str(v, 'p').split(/[\s,;]+/).filter(Boolean).map(Number);
      if (!ps.length || ps.some((p) => !Number.isFinite(p) || p < 0 || p > 100)) return err('Percentiles must be numbers from 0 to 100.');
      const n = xs.length;
      const rows = ps.map((p) => {
        let val: number;
        const m = str(v, 'method');
        if (m === 'nearest') val = xs[Math.min(n - 1, Math.max(0, Math.ceil((p / 100) * n) - 1))];
        else if (m === 'exc') {
          const pos = (p / 100) * (n + 1);
          if (pos < 1 || pos > n) return { label: `${p}th percentile`, value: 'Out of range for this method' };
          val = xs[Math.floor(pos) - 1] + (pos - Math.floor(pos)) * ((xs[Math.ceil(pos) - 1] ?? xs[n - 1]) - xs[Math.floor(pos) - 1]);
        } else val = quantile(xs, p / 100);
        return { label: `${p}th percentile`, value: fmt(val, 8) };
      });
      const x = str(v, 'x').trim();
      if (x !== '' && Number.isFinite(Number(x))) {
        const below = xs.filter((y) => y < Number(x)).length;
        const equal = xs.filter((y) => y === Number(x)).length;
        rows.push({ label: `Percentile rank of ${x}`, value: `${fmt(((below + 0.5 * equal) / n) * 100, 2)}%` });
      }
      return { rows };
    },
  },
};

export const _DATA_UNUSED = { lines, pad2 };
export type { Values };
