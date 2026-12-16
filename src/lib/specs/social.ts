import { bool, fmt, num, str, type CalcSpec, type TransformSpec } from './types';
import { lines } from './util';

export function graphemes(s: string): string[] {
  const Seg = (Intl as unknown as { Segmenter?: new (l?: string, o?: { granularity: string }) => { segment: (s: string) => Iterable<{ segment: string }> } }).Segmenter;
  if (Seg) return Array.from(new Seg(undefined, { granularity: 'grapheme' }).segment(s), (x) => x.segment);
  return Array.from(s);
}

/** Approximate X weighting: links count as 23, wide characters and emoji count as 2 */
export function xLength(s: string): number {
  let t = s.replace(/https?:\/\/\S+/g, 'x'.repeat(23));
  let n = 0;
  for (const g of graphemes(t)) {
    const cp = g.codePointAt(0)!;
    n += (cp >= 0x1100 && cp <= 0x11ff) || (cp >= 0x2e80 && cp <= 0xd7ff) || (cp >= 0xf900 && cp <= 0xfaff) || (cp >= 0xff00 && cp <= 0xff60) || cp >= 0x1f000 ? 2 : 1;
  }
  t = '';
  return n;
}

const LIMITS: [string, number][] = [
  ['X (standard post)', 280], ['Threads post', 500], ['Bluesky post', 300], ['Mastodon post (default)', 500], ['Instagram caption', 2200], ['Instagram bio', 150],
  ['LinkedIn post', 3000], ['LinkedIn headline', 220], ['Facebook post', 63206], ['TikTok caption', 2200], ['YouTube title', 100], ['YouTube description', 5000],
  ['Pinterest description', 500], ['Reddit title', 300], ['SMS (one segment)', 160], ['Meta description (SEO)', 160], ['Page title (SEO)', 60],
];

export function splitThread(text: string, limit: number, style: string): string[] {
  const clean = text.replace(/\r\n?/g, '\n').trim();
  if (!clean) return [];
  const units: string[] = [];
  for (const para of clean.split(/\n{2,}/)) {
    const sentences = para.replace(/\n/g, ' ').match(/[^.!?…]+(?:[.!?…]+["')\]]*|$)\s*/g) ?? [para];
    sentences.forEach((s, k) => units.push((s.trim() + (k === sentences.length - 1 ? '\u0001' : '')).trim()));
  }
  const suffixLen = (n: number) => (style === 'none' ? 0 : style === 'slash' ? ` ${n}/${n}`.length : style === 'paren' ? ` (${n}/${n})`.length : `${n}. `.length);
  const attempt = (total: number): string[] => {
    const room = Math.max(10, limit - suffixLen(total));
    const out: string[] = [];
    let cur = '';
    const push = () => {
      if (cur.trim()) out.push(cur.trim());
      cur = '';
    };
    for (const raw of units) {
      const para = raw.endsWith('\u0001');
      const u = raw.replace('\u0001', '');
      const add = (word: string) => {
        if (word.length > room) {
          push();
          for (let k = 0; k < word.length; k += room) out.push(word.slice(k, k + room));
          return;
        }
        if ((cur ? cur.length + 1 : 0) + word.length > room) push();
        cur = cur ? `${cur} ${word}` : word;
      };
      if (u.length <= room && (cur ? cur.length + 1 : 0) + u.length <= room) cur = cur ? `${cur} ${u}` : u;
      else if (u.length <= room) {
        push();
        cur = u;
      } else for (const w of u.split(/\s+/)) add(w);
      if (para && cur) {
        // keep paragraphs together when they fit, otherwise start the next post
        cur += '';
      }
    }
    push();
    return out;
  };
  let total = 1;
  let posts = attempt(total);
  for (let g = 0; g < 4 && posts.length !== total; g++) {
    total = posts.length;
    posts = attempt(total);
  }
  return posts.map((p, i) => (style === 'none' ? p : style === 'slash' ? `${p} ${i + 1}/${posts.length}` : style === 'paren' ? `${p} (${i + 1}/${posts.length})` : `${i + 1}. ${p}`));
}

function hashtagify(phrase: string, style: string): string {
  const words = phrase.normalize('NFC').replace(/[^\p{L}\p{N}\s_-]/gu, ' ').split(/[\s_-]+/).filter(Boolean);
  if (!words.length) return '';
  const body = style === 'lower' ? words.join('').toLowerCase() : style === 'camel' ? words.map((w, i) => (i ? w[0].toUpperCase() + w.slice(1).toLowerCase() : w.toLowerCase())).join('') : words.map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase()).join('');
  return '#' + body;
}

const SPACER = '⠀';

export const SOCIAL_T: Record<string, TransformSpec> = {
  'social-counter': {
    inputLabel: 'Your post or caption',
    rows: 7,
    sample: 'Launching Freetools.io today: 300+ tools that run in your browser, with no uploads. Try it: https://example.com #buildinpublic 🚀',
    outputLabel: 'Limits',
    run: (i) => {
      const chars = graphemes(i).length;
      const words = (i.match(/[\p{L}\p{N}'’-]+/gu) ?? []).length;
      const tags = (i.match(/#[\p{L}\p{N}_]+/gu) ?? []).length;
      const mentions = (i.match(/(?<![\w@])@[A-Za-z0-9_.]{1,30}/g) ?? []).length;
      const x = xLength(i);
      const table = [['Platform', 'Limit', 'Used', 'Left'], ...LIMITS.map(([n, lim]) => { const used = n.startsWith('X ') ? x : chars; return [n, fmt(lim, 0), fmt(used, 0), used > lim ? `${fmt(used - lim, 0)} over` : fmt(lim - used, 0)]; })];
      return { table, note: `${chars} characters, ${words} words, ${tags} hashtags, ${mentions} mentions. The X row counts links as 23 and emoji as 2. Platform limits change, so check the app if you are close.` };
    },
  },
  'hashtag-organizer': {
    inputLabel: 'Text containing hashtags',
    sample: '#Travel #travel #photography #Sunset #travel #food #sunset #wanderlust',
    fields: [
      { key: 'sort', label: 'Order', type: 'select', def: 'freq', options: [['freq', 'Most used first'], ['alpha', 'A to Z'], ['orig', 'As first seen'], ['len', 'Shortest first']] },
      { key: 'max', label: 'Keep at most (0 = all)', type: 'number', def: 30, min: 0, max: 200 },
      { key: 'fmt', label: 'Put them', type: 'select', def: 'space', options: [['space', 'On one line, separated by spaces'], ['line', 'One per line'], ['comma', 'Comma separated']] },
      { key: 'lower', label: 'Make lowercase', type: 'check', def: false },
    ],
    run: (i, v) => {
      const found = (i.match(/#[\p{L}\p{N}_]+/gu) ?? []).map((h) => (bool(v, 'lower') ? h.toLowerCase() : h));
      const seen = new Map<string, { tag: string; n: number; at: number }>();
      found.forEach((h, k) => {
        const key = h.toLowerCase();
        const cur = seen.get(key);
        if (cur) cur.n++;
        else seen.set(key, { tag: h, n: 1, at: k });
      });
      let list = Array.from(seen.values());
      const sort = str(v, 'sort');
      list.sort((a, b) => (sort === 'alpha' ? a.tag.toLowerCase().localeCompare(b.tag.toLowerCase()) : sort === 'len' ? a.tag.length - b.tag.length : sort === 'orig' ? a.at - b.at : b.n - a.n || a.at - b.at));
      const max = Math.floor(num(v, 'max') || 0);
      if (max > 0) list = list.slice(0, max);
      const sep = str(v, 'fmt') === 'line' ? '\n' : str(v, 'fmt') === 'comma' ? ', ' : ' ';
      return { text: list.map((x) => x.tag).join(sep), note: `${found.length} found, ${seen.size} unique${max > 0 && seen.size > max ? `, ${max} kept` : ''}. Instagram allows up to 30 per post.` };
    },
  },
  'hashtag-formatter': {
    inputLabel: 'Words or phrases, one per line or comma separated',
    sample: 'travel photography\nsunset lover\nBuild in public\ncafé-hopping',
    fields: [
      { key: 'style', label: 'Style', type: 'select', def: 'pascal', options: [['pascal', '#CamelCaseWords (easier for screen readers)'], ['camel', '#camelCase'], ['lower', '#lowercase']] },
      { key: 'dedupe', label: 'Remove repeats', type: 'check', def: true },
      { key: 'join', label: 'Put them on one line', type: 'check', def: false },
    ],
    run: (i, v) => {
      let tags = i.split(/[\n,;]+/).map((p) => hashtagify(p.trim(), str(v, 'style'))).filter(Boolean);
      if (bool(v, 'dedupe')) tags = Array.from(new Set(tags.map((t) => t)));
      return tags.join(bool(v, 'join') ? ' ' : '\n');
    },
  },
  'caption-formatter': {
    inputLabel: 'Caption',
    rows: 8,
    sample: 'New drop is live!\nThree things to know:\n- It runs in your browser\n- Nothing is uploaded\n- It is free\n\nLink in bio.\n#launch #freetools',
    fields: [
      { key: 'keep', label: 'Keep blank lines on Instagram (adds an invisible spacer)', type: 'check', def: true },
      { key: 'bullets', label: 'Change - and * list marks to •', type: 'check', def: true },
      { key: 'dots', label: 'Put hashtags in their own block after spacer dots', type: 'check', def: true },
      { key: 'trim', label: 'Trim trailing spaces', type: 'check', def: true },
    ],
    run: (i, v) => {
      let ls = lines(i);
      if (bool(v, 'trim')) ls = ls.map((l) => l.replace(/[ \t]+$/, ''));
      if (bool(v, 'bullets')) ls = ls.map((l) => l.replace(/^(\s*)[-*]\s+/, '$1• '));
      let tagLine = '';
      if (bool(v, 'dots')) {
        const idx = ls.findIndex((l, k) => k > 0 && /^(\s*#[\p{L}\p{N}_]+\s*)+$/u.test(l));
        if (idx >= 0) {
          tagLine = ls.slice(idx).join(' ');
          ls = ls.slice(0, idx);
          while (ls.length && ls[ls.length - 1].trim() === '') ls.pop();
        }
      }
      let out = ls.map((l) => (bool(v, 'keep') && l.trim() === '' ? SPACER : l)).join('\n');
      if (tagLine) out += `\n${SPACER}\n.\n.\n.\n${tagLine}`;
      return { text: out, note: bool(v, 'keep') ? 'Blank lines hold an invisible braille spacer so Instagram does not collapse them. Paste the result straight into the app.' : undefined };
    },
  },
  'line-breaks': {
    inputLabel: 'Text',
    rows: 8,
    sample: 'First line\nstill the same paragraph\n\nSecond paragraph starts here.\nIt wraps\nbadly.',
    fields: [
      { key: 'op', label: 'Action', type: 'select', def: 'join', options: [['join', 'Join broken lines into paragraphs'], ['single', 'Make every line break a blank line'], ['remove', 'Remove all line breaks'], ['sentence', 'Start each sentence on its own line'], ['wrap', 'Wrap lines at a width'], ['normalize', 'Squeeze 3 or more breaks to one blank line']] },
      { key: 'width', label: 'Wrap width (characters)', type: 'number', def: 72, min: 20, max: 200 },
    ],
    run: (i, v) => {
      const t = i.replace(/\r\n?/g, '\n');
      switch (str(v, 'op')) {
        case 'join': return t.split(/\n{2,}/).map((p) => p.replace(/\s*\n\s*/g, ' ').trim()).join('\n\n');
        case 'single': return lines(t).filter((l) => l.trim()).join('\n\n');
        case 'remove': return t.replace(/\s*\n\s*/g, ' ').trim();
        case 'sentence': return t.replace(/\s*\n\s*/g, ' ').replace(/([.!?…]["')\]]*)\s+/g, '$1\n').trim();
        case 'wrap': {
          const w = Math.max(20, Math.floor(num(v, 'width') || 72));
          return t.split(/\n{2,}/).map((p) => {
            const out: string[] = [];
            let cur = '';
            for (const word of p.replace(/\s*\n\s*/g, ' ').split(' ')) {
              if (cur && cur.length + 1 + word.length > w) { out.push(cur); cur = word; } else cur = cur ? `${cur} ${word}` : word;
            }
            if (cur) out.push(cur);
            return out.join('\n');
          }).join('\n\n');
        }
        default: return t.replace(/\n{3,}/g, '\n\n');
      }
    },
  },
  'thread-splitter': {
    inputLabel: 'Long text',
    rows: 8,
    sample: 'Freetools.io is a collection of small tools that all run inside your browser. Nothing you type or drop in is uploaded anywhere. That makes it fast, and it also means you can use it offline once the page has loaded. There are tools for PDFs, images, text, data, developers, design and everyday maths. Each one does a single job and tries to do it well. If you find a gap, tell me and I will add it.',
    outputLabel: 'Posts',
    fields: [
      { key: 'limit', label: 'Characters per post', type: 'number', def: 280, min: 50, max: 5000 },
      { key: 'style', label: 'Numbering', type: 'select', def: 'slash', options: [['slash', '1/5 at the end'], ['paren', '(1/5) at the end'], ['dot', '1. at the start'], ['none', 'No numbering']] },
    ],
    run: (i, v) => {
      const limit = Math.max(50, Math.floor(num(v, 'limit') || 280));
      const posts = splitThread(i, limit, str(v, 'style'));
      if (!posts.length) return { text: '', note: 'Add some text.' };
      return { text: posts.map((p, k) => `${p}\n[${[...p].length} characters]${k < posts.length - 1 ? '\n\n---\n' : ''}`).join('\n'), note: `${posts.length} post${posts.length === 1 ? '' : 's'}. Delete the bracketed character counts before posting.` };
    },
  },
};

export const SOCIAL_C: Record<string, CalcSpec> = {
  'share-links': {
    fields: [
      { key: 'url', label: 'Page URL', type: 'text', def: 'https://example.com/post' },
      { key: 'text', label: 'Message or title', type: 'text', def: 'Worth a read' },
      { key: 'tags', label: 'Hashtags for X (comma separated, no #)', type: 'text', def: 'tools' },
      { key: 'via', label: 'X handle to credit (optional)', type: 'text', def: '' },
    ],
    run: (v) => {
      const url = str(v, 'url').trim();
      if (!/^https?:\/\//i.test(url)) return { error: 'Enter a full URL starting with http:// or https://.' };
      const e = encodeURIComponent;
      const text = str(v, 'text');
      const tags = str(v, 'tags').split(',').map((x) => x.trim().replace(/^#/, '')).filter(Boolean).join(',');
      const via = str(v, 'via').trim().replace(/^@/, '');
      const rows: [string, string][] = [
        ['X', `https://x.com/intent/post?text=${e(text)}&url=${e(url)}${tags ? `&hashtags=${e(tags)}` : ''}${via ? `&via=${e(via)}` : ''}`],
        ['Facebook', `https://www.facebook.com/sharer/sharer.php?u=${e(url)}`],
        ['LinkedIn', `https://www.linkedin.com/sharing/share-offsite/?url=${e(url)}`],
        ['WhatsApp', `https://wa.me/?text=${e(`${text} ${url}`.trim())}`],
        ['Telegram', `https://t.me/share/url?url=${e(url)}&text=${e(text)}`],
        ['Reddit', `https://www.reddit.com/submit?url=${e(url)}&title=${e(text)}`],
        ['Pinterest', `https://pinterest.com/pin/create/button/?url=${e(url)}&description=${e(text)}`],
        ['Bluesky', `https://bsky.app/intent/compose?text=${e(`${text} ${url}`.trim())}`],
        ['Threads', `https://www.threads.net/intent/post?text=${e(`${text} ${url}`.trim())}`],
        ['Email', `mailto:?subject=${e(text)}&body=${e(`${text}\n\n${url}`)}`],
      ];
      return { table: [['Platform', 'Share link'], ...rows], code: rows.map(([n, l]) => `<a href="${l.replace(/&/g, '&amp;')}" target="_blank" rel="noopener noreferrer">Share on ${n}</a>`).join('\n'), codeLabel: 'HTML for share buttons', note: 'These links only open each site’s own share page. Nothing is sent from here.' };
    },
  },
};
