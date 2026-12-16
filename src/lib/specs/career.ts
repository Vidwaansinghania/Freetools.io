import { fmt, str, type TransformSpec } from './types';

const STOP = new Set(
  'a about above after again all also am an and any are as at be because been before being below between both but by can could did do does doing down during each few for from further had has have having he her here hers him his how i if in into is it its just me more most my no nor not of off on once only or other our out over own same she should so some such than that the their them then there these they this those through to too under until up us very was we were what when where which while who whom why will with would you your yours ability able across including include includes etc via per plus within without well new strong highly role position job candidate candidates company looking join apply applicants applicant responsibilities requirements qualifications preferred required must may us work working works worked team teams years year experience experienced opportunity opportunities benefits salary paid equal employer employees employee ideal successful'.split(' '),
);

/** Terms worth weighting: these decide screens more than common words do */
const SKILLS = [
  'excel', 'powerpoint', 'word', 'sql', 'python', 'r', 'tableau', 'power bi', 'vba', 'bloomberg', 'capital iq', 'factset', 'refinitiv', 'financial modelling', 'financial modeling', 'valuation', 'dcf', 'lbo', 'm&a', 'comps', 'financial statements', 'forecasting', 'budgeting', 'variance analysis', 'accounting', 'gaap', 'ifrs', 'audit', 'tax', 'due diligence', 'equity research', 'investment banking', 'private equity', 'portfolio', 'risk', 'compliance', 'aml', 'kyc', 'consulting', 'strategy', 'market research', 'data analysis', 'data visualization', 'stakeholder', 'presentation', 'communication', 'leadership', 'project management', 'agile', 'scrum', 'crm', 'salesforce', 'marketing', 'seo', 'google analytics', 'javascript', 'typescript', 'react', 'java', 'c++', 'git', 'aws', 'azure', 'machine learning', 'statistics', 'research', 'writing', 'bilingual', 'french', 'cfa', 'cpa', 'case competition', 'client', 'pitch', 'cross-functional', 'automation', 'process improvement', 'kpi', 'dashboard', 'budget', 'analytics', 'reporting', 'treasury', 'credit', 'derivatives', 'fixed income', 'esg', 'sustainability',
];

const tokenize = (s: string): string[] => (s.toLowerCase().match(/[a-z][a-z0-9+#&.'-]*[a-z0-9+#]|[a-z]/g) ?? []).map((t) => t.replace(/^[.'-]+|[.'-]+$/g, '')).filter(Boolean);
const stem = (w: string) => (w.length > 4 && w.endsWith('ies') ? w.slice(0, -3) + 'y' : w.length > 3 && w.endsWith('s') && !/(ss|is|us)$/.test(w) ? w.slice(0, -1) : w);

export interface Keyword {
  term: string;
  inJob: number;
  inResume: number;
  weight: number;
}

function countPhrase(tokens: string[], phrase: string[]): number {
  let n = 0;
  for (let i = 0; i + phrase.length <= tokens.length; i++) if (phrase.every((p, k) => tokens[i + k] === p)) n++;
  return n;
}

export function matchKeywords(job: string, resume: string, limit = 40): Keyword[] {
  const jOrig = tokenize(job);
  const jt = jOrig.map(stem);
  const surface = (words: string[]): string => {
    for (let i = 0; i + words.length <= jt.length; i++) if (words.every((w, k) => jt[i + k] === w)) return jOrig.slice(i, i + words.length).join(' ');
    return words.join(' ');
  };
  const rt = tokenize(resume).map(stem);
  const scores = new Map<string, { inJob: number; weight: number }>();
  const add = (term: string, n: number, boost: number) => {
    if (!n) return;
    const cur = scores.get(term);
    scores.set(term, { inJob: n, weight: (cur?.weight ?? 0) + n * boost });
  };
  const uni = new Map<string, number>();
  for (const w of jt) if (!STOP.has(w) && w.length > 2) uni.set(w, (uni.get(w) ?? 0) + 1);
  for (const [w, n] of uni) add(w, n, 1);
  for (let i = 0; i + 1 < jt.length; i++) {
    const [a, b] = [jt[i], jt[i + 1]];
    if (STOP.has(a) || STOP.has(b) || a.length < 3 || b.length < 3) continue;
    const key = `${a} ${b}`;
    if (!scores.has(key)) {
      const n = countPhrase(jt, [a, b]);
      if (n >= 2) add(key, n, 2.5);
    }
  }
  for (const s of SKILLS) {
    const p = tokenize(s).map(stem);
    const n = countPhrase(jt, p);
    if (n) scores.set(p.join(' '), { inJob: n, weight: n * 4 + 3 });
  }
  const phrases = Array.from(scores.keys()).filter((k) => k.includes(' '));
  const out: Keyword[] = [];
  for (const [term, s] of scores) {
    // drop a single word when a longer phrase it belongs to is already listed with the same count
    if (!term.includes(' ') && phrases.some((p) => p.split(' ').includes(term) && (scores.get(p)?.inJob ?? 0) >= s.inJob)) continue;
    const p = term.split(' ');
    out.push({ term: surface(p), inJob: s.inJob, inResume: countPhrase(rt, p), weight: s.weight });
  }
  return out.sort((a, b) => b.weight - a.weight || a.term.localeCompare(b.term)).slice(0, limit);
}

export const CAREER_T: Record<string, TransformSpec> = {
  'job-keywords': {
    inputLabel: 'Job posting',
    rows: 9,
    sample:
      'Financial Analyst Co-op\n\nYou will build financial models in Excel, support valuation work including DCF analysis, and prepare client presentations. Strong communication skills and attention to detail are required. Experience with SQL or Python and Bloomberg is an asset. You will work with stakeholders across the team on budgeting and forecasting, and help with variance analysis each month.',
    outputLabel: 'Keywords',
    fields: [
      {
        key: 'resume',
        label: 'Your résumé text',
        type: 'area',
        def: 'Built a three-statement financial model in Excel for a university case competition. Presented valuation findings to a panel of judges. Completed coursework in statistics and accounting. Managed a student club budget of $4,000.',
        rows: 6,
      },
      { key: 'limit', label: 'Keywords to show', type: 'number', def: 30, min: 5, max: 80 },
    ],
    run: (i, v) => {
      const resume = str(v, 'resume');
      if (!i.trim()) return { text: '', note: 'Paste a job posting.' };
      const limit = Math.min(80, Math.max(5, Number(v.limit) || 30));
      const list = matchKeywords(i, resume, limit);
      if (!list.length) return { text: '', note: 'No keywords found. Paste more of the posting.' };
      const hit = list.filter((k) => k.inResume > 0);
      const top = list.slice(0, Math.min(15, list.length));
      const topHit = top.filter((k) => k.inResume > 0).length;
      const missing = list.filter((k) => !k.inResume).slice(0, 12).map((k) => k.term);
      return {
        table: [['Keyword', 'In the posting', 'In your résumé', 'Status'], ...list.map((k) => [k.term, String(k.inJob), String(k.inResume), k.inResume ? 'Found' : 'Missing'])],
        note: `${hit.length} of ${list.length} keywords appear in your résumé (${fmt((hit.length / list.length) * 100, 0)}%), and ${topHit} of the top ${top.length}. ${missing.length ? `Worth adding if they are true for you: ${missing.join(', ')}.` : 'You cover all of them.'} Only add terms for skills you really have. This is a word match, not a prediction of any employer's screening software.`,
      };
    },
  },
};
