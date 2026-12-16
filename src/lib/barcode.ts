/** Barcode encoders. Each returns the bars as a string of 1 (dark) and 0 (light) modules. */

const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
const G = ['0100111', '0110011', '0011011', '0100001', '0011101', '0111001', '0000101', '0010001', '0001001', '0010111'];
const R = ['1110010', '1100110', '1101100', '1000010', '1011100', '1001110', '1010000', '1000100', '1001000', '1110100'];
const PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];

/** Check digit for EAN-13, EAN-8 and UPC-A: weight 3 on the digits that sit right-to-left at odd positions, starting beside the check digit */
export function checkDigit(body: string): number {
  let sum = 0;
  for (let i = 0; i < body.length; i++) {
    const fromRight = body.length - i;
    sum += Number(body[i]) * (fromRight % 2 === 1 ? 3 : 1);
  }
  return (10 - (sum % 10)) % 10;
}

function digitsOnly(s: string, lengths: number[], name: string): string {
  const d = s.replace(/[\s-]/g, '');
  if (!/^\d+$/.test(d) || !lengths.includes(d.length)) throw new Error(`${name} needs ${lengths.join(' or ')} digits.`);
  return d;
}

export interface Encoded {
  bars: string;
  text: string;
  /** Layout hint for human-readable text: group sizes */
  groups: number[];
  note?: string;
}

function withCheck(raw: string, bodyLen: number, name: string): { full: string; note?: string } {
  const d = digitsOnly(raw, [bodyLen, bodyLen + 1], name);
  const body = d.slice(0, bodyLen);
  const cd = checkDigit(body);
  if (d.length === bodyLen + 1 && Number(d[bodyLen]) !== cd) {
    return { full: body + cd, note: `The check digit you typed (${d[bodyLen]}) was wrong. It has been corrected to ${cd}.` };
  }
  return { full: body + cd, note: d.length === bodyLen ? `Check digit ${cd} was added.` : undefined };
}

export function encodeEan13(raw: string): Encoded {
  const { full, note } = withCheck(raw, 12, 'EAN-13');
  const pat = PARITY[Number(full[0])];
  let bars = '101';
  for (let i = 0; i < 6; i++) bars += (pat[i] === 'L' ? L : G)[Number(full[i + 1])];
  bars += '01010';
  for (let i = 7; i < 13; i++) bars += R[Number(full[i])];
  bars += '101';
  return { bars, text: full, groups: [1, 6, 6], note };
}

export function encodeEan8(raw: string): Encoded {
  const { full, note } = withCheck(raw, 7, 'EAN-8');
  let bars = '101';
  for (let i = 0; i < 4; i++) bars += L[Number(full[i])];
  bars += '01010';
  for (let i = 4; i < 8; i++) bars += R[Number(full[i])];
  bars += '101';
  return { bars, text: full, groups: [4, 4], note };
}

export function encodeUpcA(raw: string): Encoded {
  const { full, note } = withCheck(raw, 11, 'UPC-A');
  let bars = '101';
  for (let i = 0; i < 6; i++) bars += L[Number(full[i])];
  bars += '01010';
  for (let i = 6; i < 12; i++) bars += R[Number(full[i])];
  bars += '101';
  return { bars, text: full, groups: [1, 5, 5, 1], note };
}

/** Code 128 bar and space widths for symbols 0 to 106 (106 is the stop pattern) */
export const C128 = [
  '212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213', '221312', '231212', '112232', '122132', '122231', '113222',
  '123122', '123221', '223211', '221132', '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211', '212123', '212321',
  '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313', '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121',
  '313121', '211331', '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111', '314111', '221411', '431111', '111224',
  '111422', '121124', '121421', '141122', '141221', '112214', '112412', '122114', '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111',
  '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141', '214121', '412121', '111143', '111341', '131141', '114113',
  '114311', '411113', '411311', '113141', '114131', '311141', '411131', '211412', '211214', '211232', '2331112',
];

export function code128Values(text: string): number[] {
  const codes: number[] = [];
  const useC = /^\d{4,}$/.test(text) && text.length % 2 === 0;
  if (useC) {
    codes.push(105);
    for (let i = 0; i < text.length; i += 2) codes.push(Number(text.slice(i, i + 2)));
  } else {
    codes.push(104);
    for (const ch of text) {
      const c = ch.charCodeAt(0);
      if (c < 32 || c > 126) throw new Error('Code 128 here supports printable ASCII characters only.');
      codes.push(c - 32);
    }
  }
  let sum = codes[0];
  for (let i = 1; i < codes.length; i++) sum += codes[i] * i;
  codes.push(sum % 103, 106);
  return codes;
}

export function encodeCode128(text: string): Encoded {
  if (!text) throw new Error('Enter some text or digits to encode.');
  const codes = code128Values(text);
  let bars = '';
  for (const c of codes) {
    const widths = C128[c];
    let dark = true;
    for (const w of widths) {
      bars += (dark ? '1' : '0').repeat(Number(w));
      dark = !dark;
    }
  }
  return { bars, text, groups: [text.length] };
}

export type BarcodeKind = 'code128' | 'ean13' | 'ean8' | 'upca';

export function encodeBarcode(kind: BarcodeKind, raw: string): Encoded {
  switch (kind) {
    case 'ean13': return encodeEan13(raw);
    case 'ean8': return encodeEan8(raw);
    case 'upca': return encodeUpcA(raw);
    default: return encodeCode128(raw);
  }
}

export function barcodeSvg(enc: Encoded, opts: { module: number; height: number; fg: string; bg: string; showText: boolean }): string {
  const quiet = 10;
  const m = opts.module;
  const textH = opts.showText ? 22 : 0;
  const w = (enc.bars.length + quiet * 2) * m;
  const h = opts.height + textH + 16;
  let rects = '';
  let i = 0;
  while (i < enc.bars.length) {
    if (enc.bars[i] === '1') {
      let j = i;
      while (j < enc.bars.length && enc.bars[j] === '1') j++;
      rects += `<rect x="${(i + quiet) * m}" y="8" width="${(j - i) * m}" height="${opts.height}"/>`;
      i = j;
    } else i++;
  }
  let label = '';
  if (opts.showText) {
    const y = opts.height + 8 + 18;
    if (enc.groups.length > 1) {
      // spread EAN/UPC digits under their bars
      let pos = 0;
      const parts: string[] = [];
      for (const g of enc.groups) {
        parts.push(enc.text.slice(pos, pos + g));
        pos += g;
      }
      label = `<text x="${w / 2}" y="${y}" text-anchor="middle" font-family="monospace" font-size="16" fill="${opts.fg}" letter-spacing="${m * 2.2}">${parts.join('  ')}</text>`;
    } else {
      label = `<text x="${w / 2}" y="${y}" text-anchor="middle" font-family="monospace" font-size="16" fill="${opts.fg}">${enc.text.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text>`;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="100%" height="100%" fill="${opts.bg}"/><g fill="${opts.fg}">${rects}</g>${label}</svg>`;
}
