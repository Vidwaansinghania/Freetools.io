import { bool, fmt, num, str, type CalcSpec } from './types';
import { fromBase64, pick, randomBytes, rnd, toBase64, toBase64Url, toHex } from './util';

/** 512 plain English words (9 bits each). Short, common and easy to type. */
export const WORDS = (
  'able acid aged also area army away baby back ball band bank barn base bath bear beat beef bell belt bend best bike bill bird blow blue boat body bold bolt bone book boot born boss both bowl brick brief bring brook brush build bulk burn bush busy cabin cable cake calm camp card care cart case cash cast cave cell chair chalk chart cheap check chef chess chest chief child chip city civil clay clean clear clerk click cliff climb clock cloth cloud club coach coal coast coat code coin cold color comb cook cool copy coral cord corn cost couch count cover craft crane crash cream crew crisp crop cross crowd crown cube cup curve daily dance dark dash data dawn deal dear deck deep deer delta desk dial diary diet dish dive dock dog door dose draft drain draw dream dress drift drink drive drop drum duck dusk dust each eagle early earth east easy echo edge egg elbow elder elf elm empty end enjoy entry equal even event ever exit extra eye fable face fact fair faith fall farm fast fault feast fern ferry field fifth film final find fire firm fish five flag flame flash flat fleet flint float flock flood floor flour flow flute foam fog fold folk food foot force forest fork form fort forum four fox frame fresh frog front frost fruit fuel full fun fur gain game gap garden gas gate gear gem ghost giant gift glass globe glove glow glue goal goat gold golf good grace grain grand grape grass gray great green grid grip group grove guard guest guide gulf gym habit hair half hall hand happy harbor hard harp hat hawk hay head heart heat hedge hello help herb hero hill hint hip hive hobby hold hole holy home honey hood hook hope horn horse hotel hour house human humor hunt hurry ice idea image inch ink inn iron island ivory jade jar jazz jelly jet jewel job join joke joy judge juice jump jungle junior keen keep kettle key kick kind king kiss kite kitten knee knife knit knob knot know lab lace lake lamb lamp land lane large laser late laugh lawn layer lazy leaf learn lease least leave lemon lens level lever light lily limb lime line link lion list little live llama load loaf lock lodge log long loop lotus loud love low luck lunch lunar magic maid main major maple march mark marsh mask match maze meal meat medal melon merit metal might mild mile milk mill mind mint mist mix model moist money moon moose moss motor mount mouse mouth movie mud music name navy near neat neck nerve nest net new nice night noble noise north nose note novel nurse nut oak oasis ocean olive onion open opera orbit orchid order otter outer oval oven owl ox oxygen paint pair palm panda paper park party pass past path pause peace peach pear pearl pen penny pepper piano pick pier pig pilot pine pink pipe pixel pizza plain plan plant plate play plaza plum plus poem point polar pond pony pool port pot pouch power press price pride print prize proud pulse pump pupil puppy pure quail queen quest quick quiet quilt quote rabbit race radio rail rain raise ranch range rapid raven razor reach ready reef relax rely rent rest rice rich ride ridge right ring river road roast robin robot rock roof room root rope rose round route royal ruby rule run rush sage sail salad salt sand satin sauce scale scarf scene scout screw sea seal seed shade shadow shape share shark sheep shelf shell shield shine ship shirt shoe shop shore short shout sight silk silver simple sing skate sketch ski skill skirt sky slate sleep slice slide slope small smart smile smoke snail snake snow soap sock soft solar solid song sound soup south space spark speak speed spice spider spin spoon sport spot spring spruce square stable staff stage stair stamp stand star state steam steel stem step stick stone stool store storm story stove straw stream street stripe strong study sugar suit summer sun super swan sweet swim swing table tail tale talk tank tape task taste teach team tent test thank theme thick thing think thorn three throw thumb tide tiger tile time tiny tip toast today tomato tone tool tooth top torch tower town toy trace track trade trail train tree trend trial tribe trick trip truck trunk trust tulip tune turn twin uncle union unit upper urban use usual valley value vase vault velvet verse vest video view village vine violin visit vital voice vote wagon wait wall walnut warm wash watch water wave wax way weave web week weigh whale wheat wheel white whole wide wild willow wind wing winter wire wise wish wolf wonder wood wool word work world worm wrap yard yarn year yellow young youth zebra zero zone zoo'
).split(' ');

function entropyBits(poolSize: number, length: number): number {
  return length * Math.log2(poolSize);
}

function strengthLabel(bits: number): string {
  return bits < 40 ? 'Weak' : bits < 60 ? 'Fair' : bits < 80 ? 'Good' : bits < 100 ? 'Strong' : 'Very strong';
}

export function passphrase(count: number, sep: string, capital: boolean, number: boolean): { text: string; bits: number } {
  const words = Array.from({ length: count }, () => {
    const w = pick(WORDS);
    return capital ? w[0].toUpperCase() + w.slice(1) : w;
  });
  let text = words.join(sep);
  let bits = entropyBits(WORDS.length, count);
  if (number) {
    const at = rnd(count);
    words[at] += String(rnd(10));
    text = words.join(sep);
    bits += Math.log2(10 * count);
  }
  return { text, bits };
}

export const SEC_C: Record<string, CalcSpec> = {
  'passphrase-generator': {
    generate: true,
    fields: [
      { key: 'words', label: 'Words', type: 'number', def: 6, min: 3, max: 20 },
      { key: 'sep', label: 'Separator', type: 'select', def: '-', options: [['-', 'Hyphen'], [' ', 'Space'], ['.', 'Dot'], ['_', 'Underscore'], ['', 'None']] },
      { key: 'cap', label: 'Capitalize each word', type: 'check', def: false },
      { key: 'num', label: 'Add one digit', type: 'check', def: false },
      { key: 'count', label: 'How many', type: 'number', def: 5, min: 1, max: 50 },
    ],
    run: (v) => {
      const words = Math.min(20, Math.max(3, Math.floor(num(v, 'words') || 6)));
      const count = Math.min(50, Math.max(1, Math.floor(num(v, 'count') || 1)));
      const list = Array.from({ length: count }, () => passphrase(words, str(v, 'sep'), bool(v, 'cap'), bool(v, 'num')));
      const bits = list[0].bits;
      return { rows: [{ label: 'Strength', value: `${fmt(bits, 1)} bits of entropy (${strengthLabel(bits)})`, big: true }], code: list.map((x) => x.text).join('\n'), codeLabel: 'Passphrases', note: `Each word is picked at random from a list of ${WORDS.length}. Six words give about 54 bits, eight give 72. Use a different passphrase for every account and keep them in a password manager.` };
    },
  },
  'random-hex': {
    generate: true,
    fields: [
      { key: 'len', label: 'Length in characters', type: 'number', def: 32, min: 1, max: 4096 },
      { key: 'count', label: 'How many', type: 'number', def: 5, min: 1, max: 100 },
      { key: 'upper', label: 'Uppercase', type: 'check', def: false },
      { key: 'prefix', label: 'Add 0x prefix', type: 'check', def: false },
    ],
    run: (v) => {
      const len = Math.min(4096, Math.max(1, Math.floor(num(v, 'len') || 32)));
      const count = Math.min(100, Math.max(1, Math.floor(num(v, 'count') || 1)));
      const one = () => {
        let s = toHex(randomBytes(Math.ceil(len / 2))).slice(0, len);
        if (bool(v, 'upper')) s = s.toUpperCase();
        return (bool(v, 'prefix') ? '0x' : '') + s;
      };
      return { code: Array.from({ length: count }, one).join('\n'), codeLabel: 'Random hex', rows: [{ label: 'Entropy', value: `${len * 4} bits each` }] };
    },
  },
  'random-base64': {
    generate: true,
    fields: [
      { key: 'bytes', label: 'Key size', type: 'select', def: '32', options: [['16', '128 bits'], ['24', '192 bits'], ['32', '256 bits'], ['48', '384 bits'], ['64', '512 bits']] },
      { key: 'url', label: 'URL-safe alphabet (- and _)', type: 'check', def: false },
      { key: 'pad', label: 'Keep = padding', type: 'check', def: true },
      { key: 'count', label: 'How many', type: 'number', def: 3, min: 1, max: 50 },
    ],
    run: (v) => {
      const n = Number(str(v, 'bytes'));
      const count = Math.min(50, Math.max(1, Math.floor(num(v, 'count') || 1)));
      const one = () => {
        const b = randomBytes(n);
        let s = bool(v, 'url') ? toBase64Url(b) : toBase64(b);
        if (bool(v, 'url') && bool(v, 'pad')) s += '='.repeat((4 - (s.length % 4)) % 4);
        if (!bool(v, 'url') && !bool(v, 'pad')) s = s.replace(/=+$/, '');
        return s;
      };
      return { code: Array.from({ length: count }, one).join('\n'), codeLabel: 'Random Base64 keys', rows: [{ label: 'Entropy', value: `${n * 8} bits each` }] };
    },
  },
  'pin-generator': {
    generate: true,
    fields: [
      { key: 'len', label: 'Digits', type: 'number', def: 6, min: 3, max: 32 },
      { key: 'count', label: 'How many', type: 'number', def: 5, min: 1, max: 100 },
      { key: 'noSeq', label: 'Avoid easy patterns (1234, 1111, 2468)', type: 'check', def: true },
    ],
    run: (v) => {
      const len = Math.min(32, Math.max(3, Math.floor(num(v, 'len') || 6)));
      const count = Math.min(100, Math.max(1, Math.floor(num(v, 'count') || 1)));
      const easy = (p: string) => {
        const d = Array.from(p, Number);
        const step = d.map((x, i) => (i ? x - d[i - 1] : 0)).slice(1);
        return new Set(d).size <= 2 || step.every((s) => s === step[0]) || /(\d\d)\1/.test(p);
      };
      const make = () => {
        for (let tries = 0; tries < 200; tries++) {
          const p = Array.from({ length: len }, () => rnd(10)).join('');
          if (!bool(v, 'noSeq') || !easy(p)) return p;
        }
        return Array.from({ length: len }, () => rnd(10)).join('');
      };
      return { code: Array.from({ length: count }, make).join('\n'), codeLabel: 'PINs', rows: [{ label: 'Guesses to try them all', value: fmt(10 ** len, 0) }], note: 'A short PIN is only safe where the service locks you out after a few wrong tries.' };
    },
  },
  'token-inspector': {
    fields: [{ key: 'token', label: 'Token or secret to examine', type: 'area', def: 'tok_demo_Q7mK2xVb9LpR4dTz8WnC', rows: 3 }],
    run: (v) => {
      const t = str(v, 'token').trim();
      if (!t) return { error: 'Paste a token. It is analysed in your browser only.' };
      const rows: { label: string; value: string; big?: boolean }[] = [];
      let kind = 'Unknown or custom format';
      if (/^eyJ[\w-]+\.eyJ[\w-]+\.[\w-]*$/.test(t)) kind = 'JWT (JSON Web Token): three Base64URL parts';
      else if (/^(ghp|gho|ghu|ghs|ghr|github_pat)_[A-Za-z0-9_]{20,}$/.test(t)) kind = 'GitHub token';
      else if (/^(sk|pk|rk)_(live|test)_[A-Za-z0-9]{16,}$/.test(t)) kind = `Stripe-style key (${t.includes('_live_') ? 'LIVE' : 'test'} mode)`;
      else if (/^xox[abprs]-/.test(t)) kind = 'Slack token';
      else if (/^AKIA[0-9A-Z]{16}$/.test(t)) kind = 'AWS access key ID';
      else if (/^AIza[0-9A-Za-z_-]{35}$/.test(t)) kind = 'Google API key';
      else if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(t)) kind = 'UUID';
      else if (/^[0-9a-f]+$/i.test(t) && [32, 40, 56, 64, 96, 128].includes(t.length)) kind = `Hex string, the length of a ${{ 32: 'MD5', 40: 'SHA-1', 56: 'SHA-224', 64: 'SHA-256', 96: 'SHA-384', 128: 'SHA-512' }[t.length]} digest or a ${t.length * 4}-bit key`;
      else if (/^[A-Za-z0-9+/]+={0,2}$/.test(t) && t.length % 4 === 0) kind = 'Base64 string';
      else if (/^[A-Za-z0-9_-]+$/.test(t) && t.length >= 20) kind = 'Base64URL or alphanumeric token';
      rows.push({ label: 'Looks like', value: kind, big: true }, { label: 'Length', value: `${t.length} characters` });
      const freq = new Map<string, number>();
      for (const ch of t) freq.set(ch, (freq.get(ch) ?? 0) + 1);
      let h = 0;
      for (const c of freq.values()) h -= (c / t.length) * Math.log2(c / t.length);
      const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(t)).length;
      const pool = (/[a-z]/.test(t) ? 26 : 0) + (/[A-Z]/.test(t) ? 26 : 0) + (/\d/.test(t) ? 10 : 0) + (/[^A-Za-z0-9]/.test(t) ? 32 : 0);
      rows.push({ label: 'Distinct characters', value: String(freq.size) }, { label: 'Shannon entropy', value: `${fmt(h, 2)} bits per character (${fmt(h * t.length, 0)} bits total, an upper estimate)` }, { label: 'Character classes used', value: `${classes} of 4` }, { label: 'Estimated size if fully random', value: `${fmt(entropyBits(pool || 1, t.length), 0)} bits` });
      const jwt = /^(eyJ[\w-]+)\.(eyJ[\w-]+)\.([\w-]*)$/.exec(t);
      if (jwt) {
        try {
          const h = JSON.parse(new TextDecoder().decode(fromBase64(jwt[1])));
          const p = JSON.parse(new TextDecoder().decode(fromBase64(jwt[2])));
          rows.push({ label: 'JWT algorithm', value: String(h.alg ?? '?') + (h.alg === 'none' ? '  (UNSIGNED: do not trust)' : '') });
          for (const k of ['exp', 'iat', 'nbf']) if (typeof p[k] === 'number') rows.push({ label: `JWT ${k}`, value: `${new Date(p[k] * 1000).toISOString()}${k === 'exp' && p[k] * 1000 < Date.now() ? '  (EXPIRED)' : ''}` });
          if (p.iss) rows.push({ label: 'JWT issuer', value: String(p.iss) });
          if (p.sub) rows.push({ label: 'JWT subject', value: String(p.sub) });
        } catch {
          rows.push({ label: 'JWT', value: 'The header or payload did not decode as JSON.' });
        }
      }
      const warnings: string[] = [];
      if (/_live_|^AKIA|^ghp_|^xox/.test(t)) warnings.push('This looks like a real credential. If it was ever pasted into a chat, ticket or commit, treat it as exposed and rotate it.');
      if (t.length < 16) warnings.push('Shorter than 16 characters is weak for a secret.');
      if (h < 3 && t.length >= 8) warnings.push('Low variety: it is probably guessable.');
      return { rows, note: warnings.length ? warnings.join(' ') : 'Nothing here leaves your browser.' };
    },
  },
};
