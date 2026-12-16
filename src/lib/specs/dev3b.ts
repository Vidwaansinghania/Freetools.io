import { bool, num, str, type CalcSpec } from './types';
import { base32Decode } from './dev1';
import { pick, randomBytes, toBase64, toBase64Url, toHex, utf8 } from './util';

const sha = (name: string) => ({ SHA1: 'SHA-1', SHA256: 'SHA-256', SHA384: 'SHA-384', SHA512: 'SHA-512' })[name] ?? 'SHA-1';

/* ---------- TOTP (RFC 6238) ---------- */

export async function hotp(secret: Uint8Array, counter: bigint, digits: number, algo: string): Promise<string> {
  const msg = new Uint8Array(8);
  new DataView(msg.buffer).setBigUint64(0, counter);
  const key = await crypto.subtle.importKey('raw', secret as BufferSource, { name: 'HMAC', hash: sha(algo) }, false, ['sign']);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, msg as BufferSource));
  const off = mac[mac.length - 1] & 15;
  const bin = ((mac[off] & 0x7f) << 24) | (mac[off + 1] << 16) | (mac[off + 2] << 8) | mac[off + 3];
  return String(bin % 10 ** digits).padStart(digits, '0');
}

export async function totp(secretB32: string, unixSeconds: number, period = 30, digits = 6, algo = 'SHA1'): Promise<string> {
  return hotp(base32Decode(secretB32), BigInt(Math.floor(unixSeconds / period)), digits, algo);
}

/* ---------- JWT signing (HMAC only) ---------- */

export async function signJwt(header: object, payload: object, secret: string, alg: string): Promise<string> {
  const hash = { HS256: 'SHA-256', HS384: 'SHA-384', HS512: 'SHA-512' }[alg];
  if (!hash) throw new Error('Pick HS256, HS384 or HS512.');
  const part = (o: object) => toBase64Url(utf8(JSON.stringify(o)));
  const input = `${part(header)}.${part(payload)}`;
  const key = await crypto.subtle.importKey('raw', utf8(secret) as BufferSource, { name: 'HMAC', hash }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, utf8(input) as BufferSource));
  return `${input}.${toBase64Url(sig)}`;
}

/* ---------- Key pairs ---------- */

const pem = (label: string, der: Uint8Array) => `-----BEGIN ${label}-----\n${toBase64(der).match(/.{1,64}/g)!.join('\n')}\n-----END ${label}-----`;

async function exportPair(pair: CryptoKeyPair) {
  const pub = new Uint8Array(await crypto.subtle.exportKey('spki', pair.publicKey));
  const priv = new Uint8Array(await crypto.subtle.exportKey('pkcs8', pair.privateKey));
  return { pub: pem('PUBLIC KEY', pub), priv: pem('PRIVATE KEY', priv) };
}

async function generatePair(kind: string): Promise<CryptoKeyPair> {
  try {
    if (kind.startsWith('rsa')) {
      return await crypto.subtle.generateKey(
        { name: 'RSASSA-PKCS1-v1_5', modulusLength: Number(kind.slice(3)), publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
        true,
        ['sign', 'verify'],
      );
    }
    if (kind === 'p256' || kind === 'p384') {
      return await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: kind === 'p256' ? 'P-256' : 'P-384' }, true, ['sign', 'verify']);
    }
    return (await crypto.subtle.generateKey({ name: 'Ed25519' } as unknown as AlgorithmIdentifier, true, ['sign', 'verify'])) as CryptoKeyPair;
  } catch (e) {
    if (kind === 'ed25519') throw new Error('This browser cannot generate Ed25519 keys yet. Try a current Chrome, Edge, Firefox or Safari, or pick RSA or ECDSA.');
    throw e;
  }
}

const sshString = (b: Uint8Array): Uint8Array => {
  const out = new Uint8Array(4 + b.length);
  new DataView(out.buffer).setUint32(0, b.length);
  out.set(b, 4);
  return out;
};
const mpint = (b: Uint8Array): Uint8Array => {
  let i = 0;
  while (i < b.length - 1 && b[i] === 0) i++;
  const t = b.subarray(i);
  return sshString(t[0] & 0x80 ? new Uint8Array([0, ...t]) : t);
};
const concat = (...a: Uint8Array[]): Uint8Array => {
  const out = new Uint8Array(a.reduce((n, x) => n + x.length, 0));
  let o = 0;
  for (const x of a) {
    out.set(x, o);
    o += x.length;
  }
  return out;
};
const b64uToBytes = (s: string): Uint8Array => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '=')), (c) => c.charCodeAt(0));

async function fingerprint(blob: Uint8Array): Promise<string> {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', blob as BufferSource));
  return 'SHA256:' + toBase64(d).replace(/=+$/, '');
}

/* ---------- Random generators ---------- */

export function randomString(len: number, sets: { lower: boolean; upper: boolean; digits: boolean; symbols: boolean }, extra: string, noAmbig: boolean): string {
  let chars = '';
  if (sets.lower) chars += 'abcdefghijklmnopqrstuvwxyz';
  if (sets.upper) chars += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  if (sets.digits) chars += '0123456789';
  if (sets.symbols) chars += '!@#$%^&*()-_=+[]{};:,.<>?/~';
  chars += extra;
  if (noAmbig) chars = chars.replace(/[O0oIl1|]/g, '');
  const uniq = Array.from(new Set(chars));
  if (!uniq.length) throw new Error('Pick at least one set of characters.');
  return Array.from({ length: len }, () => pick(uniq)).join('');
}

const cssNum = (n: number, d = 4) => String(Number(n.toFixed(d)));

const unit = (n: number, d = 4) => cssNum(n, d);

export const DEV3B_C: Record<string, CalcSpec> = {
  'chmod-calculator': {
    fields: [
      ...[['u', 'Owner'], ['g', 'Group'], ['o', 'Others']].flatMap(([k, who]) =>
        [['r', 'read'], ['w', 'write'], ['x', 'execute']].map(([p, name]) => ({
          key: `${k}_${p}`,
          label: `${who} can ${name}`,
          type: 'check' as const,
          def: k === 'u' || p === 'r' || (k === 'g' && p === 'x') || (k === 'o' && p === 'x'),
        })),
      ),
      { key: 'suid', label: 'setuid', type: 'check', def: false },
      { key: 'sgid', label: 'setgid', type: 'check', def: false },
      { key: 'sticky', label: 'sticky bit', type: 'check', def: false },
      { key: 'path', label: 'File name', type: 'text', def: 'script.sh' },
    ],
    run: (v) => {
      const d = (k: string) => (bool(v, `${k}_r`) ? 4 : 0) + (bool(v, `${k}_w`) ? 2 : 0) + (bool(v, `${k}_x`) ? 1 : 0);
      const special = (bool(v, 'suid') ? 4 : 0) + (bool(v, 'sgid') ? 2 : 0) + (bool(v, 'sticky') ? 1 : 0);
      const triple = (k: string, sp: boolean, spCh: string) => {
        const x = bool(v, `${k}_x`);
        return (bool(v, `${k}_r`) ? 'r' : '-') + (bool(v, `${k}_w`) ? 'w' : '-') + (sp ? (x ? spCh : spCh.toUpperCase()) : x ? 'x' : '-');
      };
      const octal = `${special ? special : ''}${d('u')}${d('g')}${d('o')}`;
      const sym = triple('u', bool(v, 'suid'), 's') + triple('g', bool(v, 'sgid'), 's') + triple('o', bool(v, 'sticky'), 't');
      const path = str(v, 'path').trim() || 'file';
      return {
        rows: [
          { label: 'Octal', value: octal, big: true },
          { label: 'Symbolic', value: sym },
          { label: 'Command', value: `chmod ${octal} ${path}` },
          { label: 'Symbolic command', value: `chmod u=${triple('u', false, '').replace(/-/g, '') || '-'},g=${triple('g', false, '').replace(/-/g, '') || '-'},o=${triple('o', false, '').replace(/-/g, '') || '-'} ${path}` },
        ],
      };
    },
  },
  'css-clamp': {
    fields: [
      { key: 'min', label: 'Smallest size (px)', type: 'number', def: 16 },
      { key: 'max', label: 'Largest size (px)', type: 'number', def: 32 },
      { key: 'minVw', label: 'At viewport width (px)', type: 'number', def: 360 },
      { key: 'maxVw', label: 'Up to viewport width (px)', type: 'number', def: 1280 },
      { key: 'base', label: 'Root font size (px)', type: 'number', def: 16 },
      { key: 'unit', label: 'Output unit', type: 'select', def: 'rem', options: [['rem', 'rem'], ['px', 'px']] },
    ],
    run: (v) => {
      const [min, max, a, b, base] = ['min', 'max', 'minVw', 'maxVw', 'base'].map((k) => num(v, k));
      if ([min, max, a, b, base].some((x) => !Number.isFinite(x))) return { error: 'Fill in every number.' };
      if (b <= a) return { error: 'The wide viewport must be larger than the narrow one.' };
      if (max < min) return { error: 'The largest size must not be smaller than the smallest.' };
      const slope = (max - min) / (b - a);
      const inter = min - slope * a;
      const u = str(v, 'unit');
      const conv = (px: number) => (u === 'rem' ? px / base : px);
      const css = `clamp(${unit(conv(min))}${u}, ${unit(conv(inter))}${u} + ${unit(slope * 100)}vw, ${unit(conv(max))}${u})`;
      return {
        code: `font-size: ${css};`,
        codeLabel: 'CSS',
        rows: [
          { label: 'clamp() value', value: css, big: true },
          { label: 'Preferred value slope', value: `${unit(slope * 100)}vw` },
          { label: 'Preferred value offset', value: `${unit(conv(inter))}${u}` },
        ],
        preview: { fontSize: `${Math.min(max, Math.max(min, 16))}px` },
        previewText: 'The quick brown fox',
      };
    },
  },
  'px-rem-converter': {
    fields: [
      { key: 'val', label: 'Value', type: 'number', def: 24 },
      { key: 'from', label: 'Convert from', type: 'select', def: 'px', options: [['px', 'px'], ['rem', 'rem'], ['em', 'em'], ['pt', 'pt'], ['pc', 'pc']] },
      { key: 'base', label: 'Base font size (px)', type: 'number', def: 16 },
    ],
    run: (v) => {
      const val = num(v, 'val');
      const base = num(v, 'base');
      if (!Number.isFinite(val) || !(base > 0)) return { error: 'Enter a value and a base size above zero.' };
      const px = ({ px: 1, rem: base, em: base, pt: 96 / 72, pc: 16 })[str(v, 'from')]! * val;
      const common = [8, 10, 12, 14, 16, 18, 20, 24, 28, 32, 40, 48, 64].map((p) => [`${p}px`, `${unit(p / base)}rem`, `${unit((p * 72) / 96, 2)}pt`]);
      return {
        rows: [
          { label: 'px', value: unit(px), big: true },
          { label: 'rem', value: unit(px / base) },
          { label: 'em', value: unit(px / base) },
          { label: 'pt', value: unit((px * 72) / 96) },
          { label: 'pc', value: unit(px / 16) },
          { label: 'Percent of base', value: `${unit((px / base) * 100)}%` },
        ],
        table: [['px', 'rem or em', 'pt'], ...common],
      };
    },
  },
  'viewport-units': {
    fields: [
      { key: 'w', label: 'Viewport width (px)', type: 'number', def: 1440 },
      { key: 'h', label: 'Viewport height (px)', type: 'number', def: 900 },
      { key: 'px', label: 'Size in px', type: 'number', def: 240 },
    ],
    run: (v) => {
      const [w, h, px] = ['w', 'h', 'px'].map((k) => num(v, k));
      if (!(w > 0 && h > 0) || !Number.isFinite(px)) return { error: 'Enter the viewport size and a pixel value.' };
      return {
        rows: [
          { label: 'vw', value: unit((px / w) * 100), big: true },
          { label: 'vh', value: unit((px / h) * 100) },
          { label: 'vmin', value: unit((px / Math.min(w, h)) * 100) },
          { label: 'vmax', value: unit((px / Math.max(w, h)) * 100) },
          { label: '1vw in px', value: unit(w / 100) },
          { label: '1vh in px', value: unit(h / 100) },
          { label: '1vmin in px', value: unit(Math.min(w, h) / 100) },
          { label: '1vmax in px', value: unit(Math.max(w, h) / 100) },
        ],
      };
    },
  },
  'grid-8px': {
    fields: [
      { key: 'val', label: 'Value (px)', type: 'number', def: 37 },
      { key: 'grid', label: 'Grid unit (px)', type: 'number', def: 8, min: 1 },
    ],
    run: (v) => {
      const x = num(v, 'val');
      const g = num(v, 'grid');
      if (!Number.isFinite(x) || !(g > 0)) return { error: 'Enter a value and a grid unit above zero.' };
      return {
        rows: [
          { label: 'Nearest multiple', value: `${Math.round(x / g) * g}px`, big: true },
          { label: 'Round down', value: `${Math.floor(x / g) * g}px` },
          { label: 'Round up', value: `${Math.ceil(x / g) * g}px` },
          { label: 'On the grid', value: x % g === 0 ? 'Yes' : `No, off by ${unit(x % g, 2)}px` },
          { label: 'In grid units', value: unit(x / g, 3) },
        ],
        table: [['Step', 'Size (px)', 'Size (rem at 16px)'], ...Array.from({ length: 16 }, (_, i) => [String(i + 1), String((i + 1) * g), unit(((i + 1) * g) / 16)])],
      };
    },
  },
  'golden-ratio': {
    fields: [
      { key: 'val', label: 'Value', type: 'number', def: 100 },
      { key: 'is', label: 'This value is the', type: 'select', def: 'long', options: [['long', 'Longer part'], ['short', 'Shorter part'], ['whole', 'Whole (both parts)']] },
    ],
    run: (v) => {
      const x = num(v, 'val');
      if (!Number.isFinite(x)) return { error: 'Enter a number.' };
      const phi = (1 + Math.sqrt(5)) / 2;
      const kind = str(v, 'is');
      const long = kind === 'long' ? x : kind === 'short' ? x * phi : x / phi;
      const short = long / phi;
      return {
        rows: [
          { label: 'Longer part', value: unit(long, 3), big: true },
          { label: 'Shorter part', value: unit(short, 3) },
          { label: 'Whole', value: unit(long + short, 3) },
          { label: 'Ratio', value: '1 : 1.6180339887' },
        ],
        table: [['Step', 'Value'], ...Array.from({ length: 7 }, (_, i) => [`${unit(x, 2)} x φ^${i - 3}`, unit(x * phi ** (i - 3), 2)])],
      };
    },
  },
  'totp-generator': {
    fields: [
      { key: 'secret', label: 'Secret (Base32)', type: 'text', def: 'JBSWY3DPEHPK3PXP' },
      { key: 'digits', label: 'Digits', type: 'select', def: '6', options: [['6', '6'], ['7', '7'], ['8', '8']] },
      { key: 'period', label: 'Period (seconds)', type: 'number', def: 30, min: 1, max: 300 },
      { key: 'algo', label: 'Algorithm', type: 'select', def: 'SHA1', options: [['SHA1', 'SHA-1 (default)'], ['SHA256', 'SHA-256'], ['SHA512', 'SHA-512']] },
      { key: 'time', label: 'Unix time (blank = now)', type: 'text', def: '' },
    ],
    generate: true,
    run: async (v) => {
      const secret = str(v, 'secret').replace(/\s+/g, '');
      if (!secret) return { error: 'Enter the Base32 secret from your authenticator setup.' };
      const t = str(v, 'time').trim() ? Number(str(v, 'time')) : Math.floor(Date.now() / 1000);
      if (!Number.isFinite(t)) return { error: 'The Unix time must be a number.' };
      const period = num(v, 'period') || 30;
      const digits = Number(str(v, 'digits'));
      const algo = str(v, 'algo');
      const cur = await totp(secret, t, period, digits, algo);
      const prev = await totp(secret, t - period, period, digits, algo);
      const next = await totp(secret, t + period, period, digits, algo);
      return {
        rows: [
          { label: 'Current code', value: cur, big: true },
          { label: 'Seconds left in this window', value: String(period - (Math.floor(t) % period)) },
          { label: 'Previous code', value: prev },
          { label: 'Next code', value: next },
        ],
        note: 'Press Generate for a fresh code. The secret never leaves this page.',
      };
    },
  },
  'jwt-signer': {
    fields: [
      { key: 'alg', label: 'Algorithm', type: 'select', def: 'HS256', options: [['HS256', 'HS256'], ['HS384', 'HS384'], ['HS512', 'HS512']] },
      { key: 'payload', label: 'Payload (JSON)', type: 'area', def: '{\n  "sub": "1234567890",\n  "name": "Ada Lovelace",\n  "admin": true\n}', rows: 6 },
      { key: 'secret', label: 'Secret', type: 'text', def: 'your-256-bit-secret' },
      { key: 'iat', label: 'Add iat (issued at: now)', type: 'check', def: true },
      { key: 'exp', label: 'Expires in (minutes, 0 for never)', type: 'number', def: 60, min: 0 },
    ],
    generate: true,
    run: async (v) => {
      let payload: Record<string, unknown>;
      try {
        payload = JSON.parse(str(v, 'payload'));
      } catch {
        return { error: 'The payload is not valid JSON.' };
      }
      if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) return { error: 'The payload must be a JSON object.' };
      const now = Math.floor(Date.now() / 1000);
      if (bool(v, 'iat')) payload.iat = now;
      const exp = num(v, 'exp');
      if (exp > 0) payload.exp = now + Math.round(exp * 60);
      if (!str(v, 'secret')) return { error: 'Enter a signing secret.' };
      const alg = str(v, 'alg');
      const token = await signJwt({ alg, typ: 'JWT' }, payload, str(v, 'secret'), alg);
      return { code: token, codeLabel: 'Signed token', rows: [{ label: 'Payload used', value: JSON.stringify(payload) }], note: 'Signing happens in your browser. Use throwaway secrets for tests, not production ones.' };
    },
  },
  'keypair-generator': {
    fields: [
      {
        key: 'kind', label: 'Key type', type: 'select', def: 'p256',
        options: [['p256', 'ECDSA P-256'], ['p384', 'ECDSA P-384'], ['ed25519', 'Ed25519'], ['rsa2048', 'RSA 2048'], ['rsa3072', 'RSA 3072'], ['rsa4096', 'RSA 4096 (slow)']],
      },
    ],
    generate: true,
    run: async (v) => {
      const pair = await generatePair(str(v, 'kind'));
      const { pub, priv } = await exportPair(pair);
      return { code: `${pub}\n\n${priv}`, codeLabel: 'Public key (SPKI) and private key (PKCS#8)', note: 'Keys are created in your browser and are never sent anywhere. Save the private key somewhere safe; this page will not remember it.' };
    },
  },
  'rsa-generator': {
    fields: [
      { key: 'bits', label: 'Modulus length', type: 'select', def: '2048', options: [['2048', '2048 bits'], ['3072', '3072 bits'], ['4096', '4096 bits (slow)']] },
      { key: 'purpose', label: 'Use for', type: 'select', def: 'sign', options: [['sign', 'Signing (RSASSA-PKCS1-v1_5)'], ['pss', 'Signing (RSA-PSS)'], ['oaep', 'Encryption (RSA-OAEP)']] },
    ],
    generate: true,
    run: async (v) => {
      const purpose = str(v, 'purpose');
      const name = purpose === 'sign' ? 'RSASSA-PKCS1-v1_5' : purpose === 'pss' ? 'RSA-PSS' : 'RSA-OAEP';
      const pair = await crypto.subtle.generateKey({ name, modulusLength: Number(str(v, 'bits')), publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, purpose === 'oaep' ? ['encrypt', 'decrypt'] : ['sign', 'verify']);
      const { pub, priv } = await exportPair(pair as CryptoKeyPair);
      const jwk = await crypto.subtle.exportKey('jwk', (pair as CryptoKeyPair).publicKey);
      return { code: `${pub}\n\n${priv}`, codeLabel: 'Public and private key (PEM)', rows: [{ label: 'Public JWK', value: JSON.stringify({ kty: jwk.kty, n: jwk.n, e: jwk.e }) }] };
    },
  },
  'ssh-keygen': {
    fields: [
      { key: 'kind', label: 'Key type', type: 'select', def: 'ed25519', options: [['ed25519', 'Ed25519 (recommended)'], ['rsa3072', 'RSA 3072'], ['rsa4096', 'RSA 4096 (slow)']] },
      { key: 'comment', label: 'Comment', type: 'text', def: 'me@example.com' },
    ],
    generate: true,
    run: async (v) => {
      const kind = str(v, 'kind');
      const pair = await generatePair(kind);
      const comment = str(v, 'comment').trim();
      let blob: Uint8Array;
      let label: string;
      if (kind === 'ed25519') {
        const raw = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
        blob = concat(sshString(utf8('ssh-ed25519')), sshString(raw));
        label = 'ssh-ed25519';
      } else {
        const jwk = await crypto.subtle.exportKey('jwk', pair.publicKey);
        blob = concat(sshString(utf8('ssh-rsa')), mpint(b64uToBytes(jwk.e!)), mpint(b64uToBytes(jwk.n!)));
        label = 'ssh-rsa';
      }
      const { priv } = await exportPair(pair);
      const pub = `${label} ${toBase64(blob)}${comment ? ' ' + comment : ''}`;
      return {
        code: `${pub}\n\n${priv}`,
        codeLabel: 'Public key line (for authorized_keys), then private key',
        rows: [{ label: 'Fingerprint', value: await fingerprint(blob) }],
        note: 'The private key is PKCS#8 PEM, which OpenSSH 7.8 and newer accept with ssh -i. Save it as a file and run chmod 600 on it.',
      };
    },
  },
  'random-string': {
    fields: [
      { key: 'len', label: 'Length', type: 'number', def: 24, min: 1, max: 4096 },
      { key: 'count', label: 'How many', type: 'number', def: 5, min: 1, max: 200 },
      { key: 'lower', label: 'a-z', type: 'check', def: true },
      { key: 'upper', label: 'A-Z', type: 'check', def: true },
      { key: 'digits', label: '0-9', type: 'check', def: true },
      { key: 'symbols', label: 'Symbols', type: 'check', def: false },
      { key: 'ambig', label: 'Skip look-alikes (O 0 I l 1)', type: 'check', def: false },
      { key: 'extra', label: 'Extra characters', type: 'text', def: '' },
    ],
    generate: true,
    run: (v) => {
      const len = Math.min(4096, Math.max(1, Math.floor(num(v, 'len') || 24)));
      const count = Math.min(200, Math.max(1, Math.floor(num(v, 'count') || 1)));
      const sets = { lower: bool(v, 'lower'), upper: bool(v, 'upper'), digits: bool(v, 'digits'), symbols: bool(v, 'symbols') };
      const out = Array.from({ length: count }, () => randomString(len, sets, str(v, 'extra'), bool(v, 'ambig')));
      return { code: out.join('\n'), codeLabel: 'Random strings' };
    },
  },
  'secret-key': {
    fields: [
      { key: 'bytes', label: 'Key size', type: 'select', def: '32', options: [['16', '128 bits (16 bytes)'], ['24', '192 bits'], ['32', '256 bits (32 bytes)'], ['48', '384 bits'], ['64', '512 bits']] },
      { key: 'enc', label: 'Encoding', type: 'select', def: 'hex', options: [['hex', 'Hex'], ['base64', 'Base64'], ['base64url', 'Base64 URL-safe']] },
      { key: 'count', label: 'How many', type: 'number', def: 1, min: 1, max: 50 },
    ],
    generate: true,
    run: (v) => {
      const n = Number(str(v, 'bytes'));
      const enc = str(v, 'enc');
      const count = Math.min(50, Math.max(1, Math.floor(num(v, 'count') || 1)));
      const one = () => {
        const b = randomBytes(n);
        return enc === 'hex' ? toHex(b) : enc === 'base64' ? toBase64(b) : toBase64Url(b);
      };
      return { code: Array.from({ length: count }, one).join('\n'), codeLabel: 'Secret key', rows: [{ label: 'Strength', value: `${n * 8} bits from the browser's secure random source` }] };
    },
  },
  'browser-info': {
    fields: [],
    run: () => {
      const n = navigator as Navigator & { deviceMemory?: number };
      const mq = (q: string) => (window.matchMedia(q).matches ? 'Yes' : 'No');
      const rows: [string, string][] = [
        ['User agent', n.userAgent],
        ['Platform', n.platform || '-'],
        ['Language', n.language],
        ['All languages', (n.languages ?? []).join(', ')],
        ['Time zone', Intl.DateTimeFormat().resolvedOptions().timeZone],
        ['Screen size', `${screen.width} x ${screen.height} px`],
        ['Window size', `${innerWidth} x ${innerHeight} px`],
        ['Pixel ratio', String(devicePixelRatio)],
        ['Color depth', `${screen.colorDepth}-bit`],
        ['CPU threads', String(n.hardwareConcurrency ?? '-')],
        ['Device memory', n.deviceMemory ? `${n.deviceMemory} GB or more` : 'Not reported'],
        ['Touch points', String(n.maxTouchPoints ?? 0)],
        ['Cookies enabled', n.cookieEnabled ? 'Yes' : 'No'],
        ['Online', n.onLine ? 'Yes' : 'No'],
        ['Do Not Track', n.doNotTrack === '1' ? 'On' : 'Off or unset'],
        ['Prefers dark mode', mq('(prefers-color-scheme: dark)')],
        ['Prefers reduced motion', mq('(prefers-reduced-motion: reduce)')],
        ['Secure context (HTTPS)', window.isSecureContext ? 'Yes' : 'No'],
        ['Web Crypto available', typeof crypto?.subtle === 'object' ? 'Yes' : 'No'],
      ];
      return { table: [['Property', 'Value'], ...rows] };
    },
  },
};
