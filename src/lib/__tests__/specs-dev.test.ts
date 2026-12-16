import { describe, expect, it } from 'vitest';
import { base32Decode, base32Encode, binaryToText, fromMorse, hexDecode, hexEncode, rot, slugify, textToBinary, toMorse, toUnicodeEscapes, fromUnicodeEscapes } from '../specs/dev1';
import { bumpSemver, compareSemver, formatSql, genCurl, genFetch, minifyCss, minifySql, parseCurl, parseSemver, shellSplit } from '../specs/dev2';
import { intToIpv4, ipv4ToInt, ipv6Full, ipv6Short, parseCidr, parseIpv6, rangeToCidrs, subnetInfo } from '../specs/dev3';
import { signJwt, totp } from '../specs/dev3b';
import { CALCS, REFS, TRANSFORMS } from '../specs';
import { utf8 } from '../specs/util';

describe('encoders', () => {
  it('hex, binary, base32, rot13 and morse round trip', () => {
    expect(hexEncode('Hi!', 'space', false, '')).toBe('48 69 21');
    expect(hexDecode('48 69 21')).toBe('Hi!');
    expect(hexDecode('0x48,0x69')).toBe('Hi');
    expect(textToBinary('A', 2, 'space')).toBe('01000001');
    expect(binaryToText('01001000 01101001', 2)).toBe('Hi');
    expect(base32Encode(utf8('Hello'))).toBe('JBSWY3DP');
    expect(new TextDecoder().decode(base32Decode('JBSWY3DP'))).toBe('Hello');
    expect(base32Encode(utf8('f'))).toBe('MY======');
    expect(rot('Hello', 13, false)).toBe('Uryyb');
    expect(rot(rot('Hello, World', 13, false), 13, false)).toBe('Hello, World');
    expect(toMorse('SOS')).toBe('... --- ...');
    expect(fromMorse('... --- ... / .-')).toBe('SOS A');
  });

  it('escapes and unescapes Unicode', () => {
    expect(toUnicodeEscapes('é😀', false, 'js')).toBe('\\u00e9\\ud83d\\ude00');
    expect(fromUnicodeEscapes('\\u00e9\\ud83d\\ude00')).toBe('é😀');
    expect(fromUnicodeEscapes('\\u{1f600}')).toBe('😀');
    expect(fromUnicodeEscapes('&#x1f600;')).toBe('😀');
  });

  it('makes slugs', () => {
    expect(slugify('Hello, World! A Café', '-', 0, false)).toBe('hello-world-a-cafe');
    expect(slugify('Fish & Chips', '_', 0, false)).toBe('fish_and_chips');
  });
});

describe('formatters', () => {
  it('formats and minifies SQL', () => {
    const out = formatSql('select a,b from t where x=1 and y=2 order by a', true, 2);
    expect(out).toContain('SELECT a,\n  b');
    expect(out).toContain('\nFROM t');
    expect(out).toContain('\n  AND y = 2');
    expect(minifySql('SELECT a ,\n b -- c\n FROM t WHERE x = 1;')).toBe('SELECT a,b FROM t WHERE x=1;');
  });

  it('minifies CSS', () => {
    expect(minifyCss('a {\n color : red ;\n /* x */ margin: 0 auto;\n}')).toBe('a{color:red;margin:0 auto}');
  });
});

describe('request code', () => {
  it('parses curl and generates fetch', () => {
    const r = parseCurl(`curl -X POST 'https://x.io/a?b=1' -H 'Content-Type: application/json' -d '{"a":1}'`);
    expect(r.method).toBe('POST');
    expect(r.url).toBe('https://x.io/a?b=1');
    expect(r.headers).toEqual([['Content-Type', 'application/json']]);
    expect(genFetch(r)).toContain('JSON.stringify');
    expect(genCurl(r)).toContain("-H 'Content-Type: application/json'");
    expect(shellSplit(`a 'b c' "d e" f\\ g`)).toEqual(['a', 'b c', 'd e', 'f g']);
    expect(parseCurl('curl https://x.io').method).toBe('GET');
    expect(() => parseCurl('wget x')).toThrow();
  });
});

describe('semver', () => {
  it('orders versions as the spec says', () => {
    const order = ['1.0.0-alpha', '1.0.0-alpha.1', '1.0.0-beta', '1.0.0-beta.2', '1.0.0-beta.11', '1.0.0-rc.1', '1.0.0'];
    for (let i = 0; i < order.length - 1; i++) expect(compareSemver(parseSemver(order[i])!, parseSemver(order[i + 1])!)).toBe(-1);
    expect(parseSemver('1.2')).toBeNull();
    expect(parseSemver('01.2.3')).toBeNull();
  });
  it('bumps versions', () => {
    const v = parseSemver('1.4.2')!;
    expect(bumpSemver(v, 'major').major).toBe(2);
    expect(bumpSemver(v, 'minor')).toMatchObject({ minor: 5, patch: 0 });
    expect(bumpSemver(v, 'patch').patch).toBe(3);
    expect(bumpSemver(parseSemver('1.4.3-rc.1')!, 'patch')).toMatchObject({ patch: 3, pre: [] });
    expect(bumpSemver(parseSemver('1.4.3-rc.1')!, 'prerelease', 'rc').pre).toEqual(['rc', '2']);
  });
});

describe('network math', () => {
  it('computes subnets', () => {
    const { ip, prefix } = parseCidr('192.168.10.77/26');
    const s = subnetInfo(ip, prefix);
    expect(intToIpv4(s.net)).toBe('192.168.10.64');
    expect(intToIpv4(s.bcast)).toBe('192.168.10.127');
    expect(intToIpv4(s.first)).toBe('192.168.10.65');
    expect(intToIpv4(s.last)).toBe('192.168.10.126');
    expect(s.usable).toBe(62);
    expect(intToIpv4(s.mask)).toBe('255.255.255.192');
    expect(subnetInfo(ipv4ToInt('10.0.0.0'), 0).total).toBe(2 ** 32);
    expect(subnetInfo(ipv4ToInt('10.0.0.1'), 31).usable).toBe(2);
    expect(() => ipv4ToInt('300.1.1.1')).toThrow();
  });

  it('covers an IP range with the fewest CIDRs', () => {
    expect(rangeToCidrs(ipv4ToInt('192.168.1.10'), ipv4ToInt('192.168.1.200'))).toEqual([
      '192.168.1.10/31', '192.168.1.12/30', '192.168.1.16/28', '192.168.1.32/27', '192.168.1.64/26', '192.168.1.128/26', '192.168.1.192/29', '192.168.1.200/32',
    ]);
    expect(rangeToCidrs(ipv4ToInt('10.0.0.0'), ipv4ToInt('10.0.255.255'))).toEqual(['10.0.0.0/16']);
    expect(rangeToCidrs(0, 0xffffffff)).toEqual(['0.0.0.0/0']);
    expect(rangeToCidrs(ipv4ToInt('128.0.0.0'), ipv4ToInt('255.255.255.255'))).toEqual(['128.0.0.0/1']);
  });

  it('handles IPv6', () => {
    const n = parseIpv6('2001:db8::1');
    expect(ipv6Full(n)).toBe('2001:0db8:0000:0000:0000:0000:0000:0001');
    expect(ipv6Short(n)).toBe('2001:db8::1');
    expect(ipv6Short(parseIpv6('::'))).toBe('::');
    expect(ipv6Short(parseIpv6('::1'))).toBe('::1');
    expect(ipv6Short(parseIpv6('::ffff:192.0.2.1'))).toBe('::ffff:c000:201');
    expect(() => parseIpv6('1::2::3')).toThrow();
    expect(() => parseIpv6('1:2:3')).toThrow();
  });
});

describe('crypto helpers', () => {
  const seed1 = base32Encode(utf8('12345678901234567890'));
  const seed256 = base32Encode(utf8('12345678901234567890123456789012'));
  const seed512 = base32Encode(utf8('1234567890123456789012345678901234567890123456789012345678901234'));
  it('matches the RFC 6238 test vectors', async () => {
    expect(await totp(seed1, 59, 30, 8, 'SHA1')).toBe('94287082');
    expect(await totp(seed1, 1111111109, 30, 8, 'SHA1')).toBe('07081804');
    expect(await totp(seed1, 1234567890, 30, 8, 'SHA1')).toBe('89005924');
    expect(await totp(seed1, 20000000000, 30, 8, 'SHA1')).toBe('65353130');
    expect(await totp(seed256, 59, 30, 8, 'SHA256')).toBe('46119246');
    expect(await totp(seed512, 59, 30, 8, 'SHA512')).toBe('90693936');
  });
  it('signs the classic jwt.io example', async () => {
    const token = await signJwt({ alg: 'HS256', typ: 'JWT' }, { sub: '1234567890', name: 'John Doe', iat: 1516239022 }, 'your-256-bit-secret', 'HS256');
    expect(token).toBe(
      'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c',
    );
  });
});

const SKIP_IN_NODE = new Set(['xml-formatter', 'xml-validator', 'svg-inspector', 'svg-optimizer', 'html-to-markdown']);

describe('spec registry', () => {
  it('runs every transform and calc on its own defaults without throwing', async () => {
    for (const [id, spec] of Object.entries(TRANSFORMS)) {
      if (SKIP_IN_NODE.has(id)) continue; // needs a real DOM; covered in the browser pass
      const defaults = Object.fromEntries((spec.fields ?? []).map((f) => [f.key, f.type === 'number' ? Number(f.def) : f.def]));
      const r = await spec.run(spec.sample ?? '', defaults as never);
      const res = typeof r === 'string' ? { text: r } : r;
      if (res.error && !/XML|DOM/i.test(res.error)) throw new Error(`${id}: ${res.error}`);
    }
    for (const [id, spec] of Object.entries(CALCS)) {
      if (['browser-info'].includes(id)) continue;
      const defaults = Object.fromEntries(spec.fields.map((f) => [f.key, f.type === 'number' ? Number(f.def) : f.def]));
      const res = await spec.run(defaults as never);
      if (res.error) throw new Error(`${id}: ${res.error}`);
    }
    expect(Object.keys(REFS).length).toBeGreaterThan(5);
  }, 60000);
});
