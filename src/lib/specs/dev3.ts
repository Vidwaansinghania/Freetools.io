import { fmt, num, str, type CalcSpec } from './types';

/* =====================================================================
   IPv4 / IPv6
   ===================================================================== */

export function ipv4ToInt(ip: string): number {
  const p = ip.trim().split('.');
  if (p.length !== 4 || p.some((x) => !/^\d{1,3}$/.test(x) || Number(x) > 255)) throw new Error(`"${ip}" is not a valid IPv4 address.`);
  return ((Number(p[0]) << 24) | (Number(p[1]) << 16) | (Number(p[2]) << 8) | Number(p[3])) >>> 0;
}
export const intToIpv4 = (n: number): string => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.');
const maskOf = (prefix: number): number => (prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0);

export function parseCidr(s: string): { ip: number; prefix: number } {
  const [a, b] = s.trim().split('/');
  const prefix = b === undefined ? 32 : Number(b);
  if (!Number.isInteger(prefix) || prefix < 0 || prefix > 32) throw new Error('The prefix length must be between 0 and 32.');
  return { ip: ipv4ToInt(a), prefix };
}

export function subnetInfo(ip: number, prefix: number) {
  const mask = maskOf(prefix);
  const net = (ip & mask) >>> 0;
  const bcast = (net | (~mask >>> 0)) >>> 0;
  const total = 2 ** (32 - prefix);
  const usable = prefix >= 31 ? (prefix === 31 ? 2 : 1) : total - 2;
  const first = prefix >= 31 ? net : net + 1;
  const last = prefix >= 31 ? bcast : bcast - 1;
  return { mask, wildcard: (~mask) >>> 0, net, bcast, total, usable, first, last };
}

function ipClass(ip: number): string {
  const a = ip >>> 24;
  return a < 128 ? 'A' : a < 192 ? 'B' : a < 224 ? 'C' : a < 240 ? 'D (multicast)' : 'E (reserved)';
}

function ipKind(ip: number): string {
  const a = ip >>> 24;
  const b = (ip >>> 16) & 255;
  if (a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168)) return 'Private (RFC 1918)';
  if (a === 127) return 'Loopback';
  if (a === 169 && b === 254) return 'Link-local';
  if (a === 100 && b >= 64 && b <= 127) return 'Carrier-grade NAT';
  if (a >= 224 && a < 240) return 'Multicast';
  if (a === 0) return 'This network';
  return 'Public';
}

export function rangeToCidrs(start: number, end: number): string[] {
  const out: string[] = [];
  let cur = start;
  while (cur <= end) {
    let size = cur === 0 ? 2 ** 32 : (cur & -cur) >>> 0;
    while (cur + size - 1 > end) size /= 2;
    out.push(`${intToIpv4(cur)}/${32 - Math.log2(size)}`);
    cur += size;
    if (cur > 0xffffffff) break;
  }
  return out;
}

/* IPv6 */
export function parseIpv6(s: string): bigint {
  let t = s.trim().toLowerCase().replace(/^\[|\]$/g, '').replace(/%.*$/, '');
  const v4 = /(\d+\.\d+\.\d+\.\d+)$/.exec(t);
  if (v4) {
    const n = ipv4ToInt(v4[1]);
    t = t.replace(v4[1], `${(n >>> 16).toString(16)}:${(n & 0xffff).toString(16)}`);
  }
  const halves = t.split('::');
  if (halves.length > 2) throw new Error('An IPv6 address can contain :: only once.');
  const head = halves[0] ? halves[0].split(':') : [];
  const tail = halves[1] ? halves[1].split(':') : [];
  const missing = 8 - head.length - tail.length;
  if (halves.length === 1 ? head.length !== 8 : missing < 1) throw new Error(`"${s}" is not a valid IPv6 address.`);
  const groups = [...head, ...Array(halves.length === 2 ? missing : 0).fill('0'), ...tail];
  if (groups.length !== 8 || groups.some((g) => !/^[0-9a-f]{1,4}$/.test(g))) throw new Error(`"${s}" is not a valid IPv6 address.`);
  return groups.reduce((acc, g) => (acc << 16n) | BigInt(parseInt(g, 16)), 0n);
}

export function ipv6Groups(n: bigint): string[] {
  return Array.from({ length: 8 }, (_, i) => Number((n >> BigInt((7 - i) * 16)) & 0xffffn).toString(16));
}
export const ipv6Full = (n: bigint): string => ipv6Groups(n).map((g) => g.padStart(4, '0')).join(':');
export function ipv6Short(n: bigint): string {
  const g = ipv6Groups(n);
  let bestAt = -1;
  let bestLen = 0;
  for (let i = 0; i < 8; ) {
    if (g[i] !== '0') {
      i++;
      continue;
    }
    let j = i;
    while (j < 8 && g[j] === '0') j++;
    if (j - i > bestLen && j - i > 1) [bestAt, bestLen] = [i, j - i];
    i = j;
  }
  if (bestAt < 0) return g.join(':');
  const a = g.slice(0, bestAt).join(':');
  const b = g.slice(bestAt + bestLen).join(':');
  return `${a}::${b}`;
}

/* =====================================================================
   Specs
   ===================================================================== */

export const DEV3_C: Record<string, CalcSpec> = {
  'cidr-calculator': {
    fields: [{ key: 'cidr', label: 'IPv4 address with prefix (CIDR)', type: 'text', def: '192.168.10.77/26' }],
    run: (v) => {
      const { ip, prefix } = parseCidr(str(v, 'cidr'));
      const s = subnetInfo(ip, prefix);
      return {
        rows: [
          { label: 'Network address', value: `${intToIpv4(s.net)}/${prefix}`, big: true },
          { label: 'Subnet mask', value: intToIpv4(s.mask) },
          { label: 'Wildcard mask', value: intToIpv4(s.wildcard) },
          { label: 'Broadcast address', value: intToIpv4(s.bcast) },
          { label: 'First usable host', value: intToIpv4(s.first) },
          { label: 'Last usable host', value: intToIpv4(s.last) },
          { label: 'Total addresses', value: fmt(s.total, 0) },
          { label: 'Usable hosts', value: fmt(s.usable, 0) },
          { label: 'Class', value: ipClass(ip) },
          { label: 'Address type', value: ipKind(ip) },
          { label: 'Mask in binary', value: s.mask.toString(2).padStart(32, '0').replace(/(.{8})(?=.)/g, '$1.') },
        ],
      };
    },
  },
  'subnet-splitter': {
    fields: [
      { key: 'cidr', label: 'Network to split', type: 'text', def: '10.0.0.0/16' },
      { key: 'by', label: 'Split by', type: 'select', def: 'count', options: [['count', 'Number of subnets'], ['prefix', 'New prefix length']] },
      { key: 'n', label: 'Number of subnets or new prefix', type: 'number', def: 8, min: 1, max: 32 },
    ],
    run: (v) => {
      const { ip, prefix } = parseCidr(str(v, 'cidr'));
      const base = (ip & maskOf(prefix)) >>> 0;
      const n = num(v, 'n');
      if (!Number.isInteger(n) || n < 1) return { error: 'Enter a whole number.' };
      const newPrefix = str(v, 'by') === 'prefix' ? n : prefix + Math.ceil(Math.log2(n));
      if (newPrefix > 32 || newPrefix < prefix) return { error: `A /${prefix} network cannot be split into /${newPrefix} subnets.` };
      const count = 2 ** (newPrefix - prefix);
      if (count > 4096) return { error: 'That would make more than 4096 subnets. Pick a shorter split.' };
      const size = 2 ** (32 - newPrefix);
      const table = [['#', 'Network', 'First host', 'Last host', 'Broadcast', 'Hosts']];
      for (let k = 0; k < count; k++) {
        const s = subnetInfo(base + k * size, newPrefix);
        table.push([String(k + 1), `${intToIpv4(s.net)}/${newPrefix}`, intToIpv4(s.first), intToIpv4(s.last), intToIpv4(s.bcast), fmt(s.usable, 0)]);
      }
      return { table, note: `${fmt(count, 0)} subnets of /${newPrefix}, each with ${fmt(size, 0)} addresses.` };
    },
  },
  'ip-range-cidr': {
    fields: [
      { key: 'a', label: 'First address', type: 'text', def: '192.168.1.10' },
      { key: 'b', label: 'Last address', type: 'text', def: '192.168.1.200' },
    ],
    run: (v) => {
      const a = ipv4ToInt(str(v, 'a'));
      const b = ipv4ToInt(str(v, 'b'));
      if (a > b) return { error: 'The first address must not be higher than the last.' };
      const list = rangeToCidrs(a, b);
      return { code: list.join('\n'), codeLabel: `${list.length} CIDR block${list.length === 1 ? '' : 's'}`, rows: [{ label: 'Addresses in range', value: fmt(b - a + 1, 0) }] };
    },
  },
  'ipv6-calculator': {
    fields: [{ key: 'ip', label: 'IPv6 address with optional prefix', type: 'text', def: '2001:db8:abcd:12::1/64' }],
    run: (v) => {
      const [addr, p] = str(v, 'ip').trim().split('/');
      const prefix = p === undefined ? 128 : Number(p);
      if (!Number.isInteger(prefix) || prefix < 0 || prefix > 128) return { error: 'The prefix must be between 0 and 128.' };
      const n = parseIpv6(addr);
      const host = (1n << BigInt(128 - prefix)) - 1n;
      const net = n & ~host & ((1n << 128n) - 1n);
      const last = net | host;
      return {
        rows: [
          { label: 'Compressed', value: ipv6Short(n), big: true },
          { label: 'Expanded', value: ipv6Full(n) },
          { label: 'Network', value: `${ipv6Short(net)}/${prefix}` },
          { label: 'First address', value: ipv6Short(net) },
          { label: 'Last address', value: ipv6Short(last) },
          { label: 'Addresses in the block', value: (1n << BigInt(128 - prefix)).toLocaleString('en-US') },
          { label: 'Reverse DNS (first 16 nibbles)', value: ipv6Full(n).replace(/:/g, '').split('').reverse().join('.').slice(0, 31) + '.ip6.arpa' },
        ],
      };
    },
  },
  'ip-converter': {
    fields: [{ key: 'ip', label: 'IPv4 address, or a number', type: 'text', def: '192.168.1.1' }],
    run: (v) => {
      const raw = str(v, 'ip').trim();
      let n: number;
      if (/^\d+\.\d+\.\d+\.\d+$/.test(raw)) n = ipv4ToInt(raw);
      else if (/^0x[0-9a-f]+$/i.test(raw)) n = parseInt(raw, 16);
      else if (/^0b[01]+$/i.test(raw)) n = parseInt(raw.slice(2), 2);
      else if (/^\d+$/.test(raw)) n = Number(raw);
      else return { error: 'Enter a dotted IPv4 address, a decimal number, 0x hex or 0b binary.' };
      if (!Number.isInteger(n) || n < 0 || n > 0xffffffff) return { error: 'The value must fit in 32 bits (0 to 4294967295).' };
      return {
        rows: [
          { label: 'Dotted decimal', value: intToIpv4(n), big: true },
          { label: 'Decimal', value: String(n) },
          { label: 'Hexadecimal', value: '0x' + n.toString(16).padStart(8, '0') },
          { label: 'Octal', value: '0' + n.toString(8) },
          { label: 'Binary', value: n.toString(2).padStart(32, '0').replace(/(.{8})(?=.)/g, '$1.') },
          { label: 'IPv4-mapped IPv6', value: `::ffff:${intToIpv4(n)}` },
          { label: '6to4 prefix', value: `2002:${(n >>> 16).toString(16).padStart(4, '0')}:${(n & 0xffff).toString(16).padStart(4, '0')}::/48` },
          { label: 'Reverse DNS', value: intToIpv4(n).split('.').reverse().join('.') + '.in-addr.arpa' },
        ],
      };
    },
  },
};
