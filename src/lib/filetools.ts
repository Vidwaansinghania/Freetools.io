/** Pure helpers for the file tools. Everything here works on names and bytes, nothing touches the network. */

export function splitName(name: string): { stem: string; ext: string } {
  const at = name.lastIndexOf('.');
  return at > 0 ? { stem: name.slice(0, at), ext: name.slice(at) } : { stem: name, ext: '' };
}

export const extOf = (name: string): string => splitName(name).ext.toLowerCase() || '(none)';

export interface RenameRules {
  find: string;
  replace: string;
  regex: boolean;
  caseSensitive: boolean;
  prefix: string;
  suffix: string;
  casing: 'keep' | 'lower' | 'upper' | 'title' | 'kebab' | 'snake';
  number: boolean;
  start: number;
  pad: number;
  numberAt: 'end' | 'start';
  newExt: string;
  clean: boolean;
}

export const DEFAULT_RULES: RenameRules = { find: '', replace: '', regex: false, caseSensitive: false, prefix: '', suffix: '', casing: 'keep', number: false, start: 1, pad: 3, numberAt: 'end', newExt: '', clean: false };

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function applyCase(s: string, c: RenameRules['casing']): string {
  const words = () => s.replace(/([a-z0-9])([A-Z])/g, '$1 $2').split(/[^A-Za-z0-9]+/).filter(Boolean);
  switch (c) {
    case 'lower': return s.toLowerCase();
    case 'upper': return s.toUpperCase();
    case 'title': return s.toLowerCase().replace(/(^|[\s_-])([a-z])/g, (_, a: string, b: string) => a + b.toUpperCase());
    case 'kebab': return words().join('-').toLowerCase();
    case 'snake': return words().join('_').toLowerCase();
    default: return s;
  }
}

export function renameOne(name: string, r: RenameRules, index: number): string {
  let { stem, ext } = splitName(name);
  if (r.find) {
    const re = new RegExp(r.regex ? r.find : esc(r.find), r.caseSensitive ? 'g' : 'gi');
    stem = stem.replace(re, r.regex ? r.replace : r.replace.replace(/\$/g, '$$$$'));
  }
  if (r.clean) stem = stem.normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^\w.\- ]+/g, '').replace(/\s+/g, ' ').trim();
  stem = applyCase(stem, r.casing);
  stem = `${r.prefix}${stem}${r.suffix}`;
  if (r.number) {
    const n = String(r.start + index).padStart(Math.max(1, r.pad), '0');
    stem = r.numberAt === 'start' ? `${n}_${stem}` : `${stem}_${n}`;
  }
  if (r.newExt.trim()) ext = '.' + r.newExt.trim().replace(/^\./, '');
  return `${stem || 'file'}${ext}`.replace(/[\\/:*?"<>|]/g, '_');
}

/** Rename a list, and flag names that would collide */
export function renameAll(names: string[], r: RenameRules): { out: string; clash: boolean }[] {
  const out = names.map((n, i) => renameOne(n, r, i));
  const seen = new Map<string, number>();
  out.forEach((o) => seen.set(o.toLowerCase(), (seen.get(o.toLowerCase()) ?? 0) + 1));
  return out.map((o) => ({ out: o, clash: (seen.get(o.toLowerCase()) ?? 0) > 1 }));
}

export async function sha256Hex(buf: ArrayBuffer): Promise<string> {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', buf));
  return Array.from(d, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function firstDifference(a: Uint8Array, b: Uint8Array): number {
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) if (a[i] !== b[i]) return i;
  return a.length === b.length ? -1 : n;
}

export function countDifferences(a: Uint8Array, b: Uint8Array): number {
  const n = Math.min(a.length, b.length);
  let c = Math.abs(a.length - b.length);
  for (let i = 0; i < n; i++) if (a[i] !== b[i]) c++;
  return c;
}

/* ---------- Encryption: PBKDF2-SHA256 then AES-256-GCM ---------- */

const MAGIC = new Uint8Array([0x46, 0x54, 0x49, 0x4f, 0x01]); // "FTIO" + version 1
const ITER = 250_000;

async function keyFrom(password: string, salt: Uint8Array): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password) as BufferSource, 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: salt as BufferSource, iterations: ITER, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

export async function encryptBytes(data: Uint8Array, password: string): Promise<Uint8Array> {
  if (!password) throw new Error('Enter a password.');
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv as BufferSource }, await keyFrom(password, salt), data as BufferSource));
  const out = new Uint8Array(MAGIC.length + 16 + 12 + ct.length);
  out.set(MAGIC, 0);
  out.set(salt, MAGIC.length);
  out.set(iv, MAGIC.length + 16);
  out.set(ct, MAGIC.length + 28);
  return out;
}

export async function decryptBytes(blob: Uint8Array, password: string): Promise<Uint8Array> {
  if (!password) throw new Error('Enter the password.');
  if (blob.length < MAGIC.length + 28 + 16 || MAGIC.some((b, i) => blob[i] !== b)) throw new Error('This is not a file made by Freetools.io Encrypt File.');
  const salt = blob.slice(MAGIC.length, MAGIC.length + 16);
  const iv = blob.slice(MAGIC.length + 16, MAGIC.length + 28);
  try {
    return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: iv as BufferSource }, await keyFrom(password, salt), blob.slice(MAGIC.length + 28) as BufferSource));
  } catch {
    throw new Error('Wrong password, or the file was changed after it was encrypted.');
  }
}
