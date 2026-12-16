import { fmt, money, num, str, type CalcResult, type CalcSpec } from './types';

const bad = (...xs: number[]) => xs.some((x) => !Number.isFinite(x));
const err = (error: string): CalcResult => ({ error });
const NUM = 'Fill in every number field.';
const pct = (n: number, d = 2) => `${fmt(n, d)}%`;

/** Tiered commission: lines like "0-10000: 5" and "10000+: 8" (rate in percent). Each tier pays on the slice of sales inside it. */
export function tieredCommission(sales: number, tiers: string): { total: number; rows: { label: string; value: string }[] } {
  const rows: { label: string; value: string }[] = [];
  let total = 0;
  for (const raw of tiers.split('\n').map((l) => l.trim()).filter(Boolean)) {
    const m = /^(\d+(?:\.\d+)?)\s*(?:(?:-|to)\s*(\d+(?:\.\d+)?)?)?\s*(\+)?\s*:\s*(\d+(?:\.\d+)?)\s*%?$/i.exec(raw);
    if (!m) throw new Error(`Cannot read the tier "${raw}". Use the form 0-10000: 5 or 10000+: 8.`);
    const lo = Number(m[1]);
    const hi = m[2] === undefined ? Infinity : Number(m[2]);
    const rate = Number(m[4]);
    const slice = Math.max(0, Math.min(sales, hi) - lo);
    if (slice > 0) {
      const c = (slice * rate) / 100;
      total += c;
      rows.push({ label: `${fmt(lo, 0)} to ${Number.isFinite(hi) ? fmt(hi, 0) : 'and above'} at ${rate}%`, value: `${money(c)} on ${money(slice)}` });
    }
  }
  return { total, rows };
}

export const BIZ_C: Record<string, CalcSpec> = {
  'discount-calculator': {
    fields: [
      { key: 'mode', label: 'Find', type: 'select', def: 'price', options: [['price', 'Sale price from a percent off'], ['percent', 'Percent off from two prices']] },
      { key: 'a', label: 'Original price', type: 'number', def: 120 },
      { key: 'b', label: 'Percent off, or sale price', type: 'number', def: 25 },
      { key: 'tax', label: 'Sales tax to add (%)', type: 'number', def: 0, min: 0 },
    ],
    run: (v) => {
      const [a, b, tax] = [num(v, 'a'), num(v, 'b'), num(v, 'tax') || 0];
      if (bad(a, b)) return err(NUM);
      if (a <= 0) return err('The original price must be above zero.');
      const off = str(v, 'mode') === 'price' ? b : ((a - b) / a) * 100;
      const sale = str(v, 'mode') === 'price' ? a * (1 - b / 100) : b;
      if (off > 100 || sale < 0) return err('The discount cannot be more than 100%.');
      const rows = [{ label: 'Sale price', value: money(sale), big: true }, { label: 'You save', value: `${money(a - sale)} (${pct(off)})` }];
      if (tax > 0) rows.push({ label: `Total with ${tax}% tax`, value: money(sale * (1 + tax / 100)) });
      rows.push({ label: 'Stacking a second 10% off', value: money(sale * 0.9) });
      return { rows };
    },
  },
  'margin-calculator': {
    fields: [
      { key: 'mode', label: 'Find', type: 'select', def: 'margin', options: [['margin', 'Margin from cost and price'], ['price', 'Price from cost and margin'], ['cost', 'Cost from price and margin']] },
      { key: 'cost', label: 'Cost', type: 'number', def: 60 },
      { key: 'price', label: 'Selling price', type: 'number', def: 100 },
      { key: 'm', label: 'Margin (%)', type: 'number', def: 40 },
    ],
    run: (v) => {
      let [cost, price] = [num(v, 'cost'), num(v, 'price')];
      const m = num(v, 'm');
      const mode = str(v, 'mode');
      if (mode === 'price') {
        if (bad(cost, m) || m >= 100) return err('Enter a cost and a margin below 100%.');
        price = cost / (1 - m / 100);
      } else if (mode === 'cost') {
        if (bad(price, m) || m >= 100) return err('Enter a price and a margin below 100%.');
        cost = price * (1 - m / 100);
      } else if (bad(cost, price) || price <= 0) return err('Enter a cost and a selling price above zero.');
      const profit = price - cost;
      return { rows: [{ label: 'Gross margin', value: pct((profit / price) * 100), big: true }, { label: 'Selling price', value: money(price) }, { label: 'Cost', value: money(cost) }, { label: 'Profit', value: money(profit) }, { label: 'Markup on cost', value: cost > 0 ? pct((profit / cost) * 100) : '-' }], note: 'Margin is profit as a share of the price. Markup is profit as a share of the cost, so a 40% margin is a 66.7% markup.' };
    },
  },
  'profit-margin': {
    fields: [
      { key: 'rev', label: 'Revenue', type: 'number', def: 250000 },
      { key: 'cogs', label: 'Cost of goods sold', type: 'number', def: 130000 },
      { key: 'opex', label: 'Operating expenses', type: 'number', def: 70000 },
      { key: 'other', label: 'Interest and other costs', type: 'number', def: 5000 },
      { key: 'tax', label: 'Tax rate on profit (%)', type: 'number', def: 15 },
    ],
    run: (v) => {
      const [rev, cogs, opex, other, tax] = ['rev', 'cogs', 'opex', 'other', 'tax'].map((k) => num(v, k));
      if (bad(rev, cogs, opex, other, tax) || rev <= 0) return err('Enter revenue above zero and fill in the other fields.');
      const gross = rev - cogs;
      const op = gross - opex;
      const pre = op - other;
      const net = pre - Math.max(0, (pre * tax) / 100);
      return { rows: [{ label: 'Net profit margin', value: pct((net / rev) * 100), big: true }, { label: 'Gross profit', value: `${money(gross)} (${pct((gross / rev) * 100)})` }, { label: 'Operating profit', value: `${money(op)} (${pct((op / rev) * 100)})` }, { label: 'Profit before tax', value: money(pre) }, { label: 'Net profit', value: money(net) }] };
    },
  },
  'markup-calculator': {
    fields: [
      { key: 'mode', label: 'Find', type: 'select', def: 'price', options: [['price', 'Price from cost and markup'], ['markup', 'Markup from cost and price']] },
      { key: 'cost', label: 'Cost', type: 'number', def: 40 },
      { key: 'x', label: 'Markup (%) or price', type: 'number', def: 50 },
    ],
    run: (v) => {
      const [cost, x] = [num(v, 'cost'), num(v, 'x')];
      if (bad(cost, x) || cost <= 0) return err('Enter a cost above zero and a number.');
      const price = str(v, 'mode') === 'price' ? cost * (1 + x / 100) : x;
      return { rows: [{ label: 'Selling price', value: money(price), big: true }, { label: 'Markup', value: pct(((price - cost) / cost) * 100) }, { label: 'Profit per item', value: money(price - cost) }, { label: 'Gross margin', value: pct(((price - cost) / price) * 100) }] };
    },
  },
  'break-even': {
    fields: [
      { key: 'fixed', label: 'Fixed costs per period', type: 'number', def: 12000 },
      { key: 'price', label: 'Price per unit', type: 'number', def: 40 },
      { key: 'var', label: 'Variable cost per unit', type: 'number', def: 22 },
      { key: 'target', label: 'Profit target (optional)', type: 'number', def: 6000, min: 0 },
    ],
    run: (v) => {
      const [fixed, price, vc, target] = [num(v, 'fixed'), num(v, 'price'), num(v, 'var'), num(v, 'target') || 0];
      if (bad(fixed, price, vc)) return err(NUM);
      const cm = price - vc;
      if (cm <= 0) return err('The price must be higher than the variable cost, or each sale loses money and you never break even.');
      const units = fixed / cm;
      const rows = [{ label: 'Break-even units', value: fmt(Math.ceil(units), 0), big: true }, { label: 'Break-even revenue', value: money(Math.ceil(units) * price) }, { label: 'Contribution per unit', value: `${money(cm)} (${pct((cm / price) * 100)} of price)` }];
      if (target > 0) rows.push({ label: `Units for a ${money(target)} profit`, value: fmt(Math.ceil((fixed + target) / cm), 0) });
      return { rows, table: [['Units sold', 'Revenue', 'Total cost', 'Profit or loss'], ...[0, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 2].map((k) => { const u = Math.ceil(units * k); return [fmt(u, 0), money(u * price), money(fixed + u * vc), money(u * cm - fixed)]; })] };
    },
  },
  'revenue-calculator': {
    fields: [
      { key: 'units', label: 'Units sold per month', type: 'number', def: 400 },
      { key: 'price', label: 'Price per unit', type: 'number', def: 29 },
      { key: 'growth', label: 'Monthly growth in units (%)', type: 'number', def: 3 },
      { key: 'churn', label: 'Monthly lost customers (%) if subscriptions', type: 'number', def: 0, min: 0 },
    ],
    run: (v) => {
      const [u, p, g, c] = [num(v, 'units'), num(v, 'price'), num(v, 'growth') || 0, num(v, 'churn') || 0];
      if (bad(u, p)) return err(NUM);
      const rate = 1 + (g - c) / 100;
      const table = [['Month', 'Units', 'Revenue']];
      let total = 0;
      for (let m = 1; m <= 12; m++) {
        const un = u * rate ** (m - 1);
        total += un * p;
        if ([1, 3, 6, 9, 12].includes(m)) table.push([String(m), fmt(un, 1), money(un * p)]);
      }
      return { rows: [{ label: 'Revenue this month', value: money(u * p), big: true }, { label: 'Annual run rate (this month x 12)', value: money(u * p * 12) }, { label: 'Revenue over the next 12 months with growth', value: money(total) }], table };
    },
  },
  'commission-calculator': {
    fields: [
      { key: 'sales', label: 'Sales amount', type: 'number', def: 42000 },
      { key: 'mode', label: 'Commission type', type: 'select', def: 'flat', options: [['flat', 'One flat rate'], ['tiered', 'Tiered rates']] },
      { key: 'rate', label: 'Flat rate (%)', type: 'number', def: 6 },
      { key: 'tiers', label: 'Tiers, one per line (0-10000: 4, 10000-30000: 6, 30000+: 9)', type: 'area', def: '0-10000: 4\n10000-30000: 6\n30000+: 9', rows: 3 },
      { key: 'base', label: 'Base pay for the period', type: 'number', def: 0 },
    ],
    run: (v) => {
      const sales = num(v, 'sales');
      if (bad(sales)) return err('Enter the sales amount.');
      const base = num(v, 'base') || 0;
      if (str(v, 'mode') === 'flat') {
        const r = num(v, 'rate');
        if (bad(r)) return err('Enter a rate.');
        const c = (sales * r) / 100;
        return { rows: [{ label: 'Commission', value: money(c), big: true }, { label: 'Total pay with base', value: money(c + base) }] };
      }
      const t = tieredCommission(sales, str(v, 'tiers'));
      return { rows: [{ label: 'Commission', value: money(t.total), big: true }, ...t.rows, { label: 'Effective rate', value: pct(sales ? (t.total / sales) * 100 : 0) }, { label: 'Total pay with base', value: money(t.total + base) }] };
    },
  },
  'roas-calculator': {
    fields: [
      { key: 'rev', label: 'Revenue from ads', type: 'number', def: 18000 },
      { key: 'spend', label: 'Ad spend', type: 'number', def: 4500 },
      { key: 'margin', label: 'Your gross margin (%) for break-even', type: 'number', def: 40, min: 1, max: 100 },
    ],
    run: (v) => {
      const [rev, spend, margin] = [num(v, 'rev'), num(v, 'spend'), num(v, 'margin')];
      if (bad(rev, spend) || spend <= 0) return err('Enter revenue and an ad spend above zero.');
      const rows = [{ label: 'ROAS', value: `${fmt(rev / spend, 2)}x`, big: true }, { label: 'Revenue per $1 of ads', value: money(rev / spend) }, { label: 'Ad spend as a share of revenue', value: pct((spend / rev) * 100) }];
      if (!bad(margin) && margin > 0) rows.push({ label: 'Break-even ROAS at your margin', value: `${fmt(100 / margin, 2)}x` }, { label: 'Profit after ad spend', value: money((rev * margin) / 100 - spend) });
      return { rows };
    },
  },
  'conversion-rate': {
    fields: [
      { key: 'visits', label: 'Visitors or leads', type: 'number', def: 12500 },
      { key: 'conv', label: 'Conversions', type: 'number', def: 310 },
      { key: 'rev', label: 'Revenue (optional)', type: 'number', def: 15500, min: 0 },
      { key: 'cost', label: 'Marketing cost (optional)', type: 'number', def: 3000, min: 0 },
    ],
    run: (v) => {
      const [visits, conv, rev, cost] = [num(v, 'visits'), num(v, 'conv'), num(v, 'rev') || 0, num(v, 'cost') || 0];
      if (bad(visits, conv) || visits <= 0) return err('Enter visitors above zero and the conversions.');
      if (conv > visits) return err('Conversions cannot be higher than visitors.');
      const rows = [{ label: 'Conversion rate', value: pct((conv / visits) * 100, 3), big: true }, { label: 'Visitors per conversion', value: fmt(visits / Math.max(conv, 1e-9), 1) }];
      if (rev > 0) rows.push({ label: 'Revenue per visitor', value: money(rev / visits) }, { label: 'Average order value', value: money(rev / Math.max(conv, 1)) });
      if (cost > 0 && conv > 0) rows.push({ label: 'Cost per conversion', value: money(cost / conv) });
      return { rows };
    },
  },
  'ctr-calculator': {
    fields: [{ key: 'imp', label: 'Impressions', type: 'number', def: 84000 }, { key: 'clicks', label: 'Clicks', type: 'number', def: 1260 }],
    run: (v) => {
      const [imp, clicks] = [num(v, 'imp'), num(v, 'clicks')];
      if (bad(imp, clicks) || imp <= 0) return err('Enter impressions above zero and the clicks.');
      if (clicks > imp) return err('Clicks cannot be higher than impressions.');
      return { rows: [{ label: 'Click-through rate', value: pct((clicks / imp) * 100, 3), big: true }, { label: 'Impressions per click', value: fmt(imp / Math.max(clicks, 1e-9), 1) }, { label: 'Clicks per 1,000 impressions', value: fmt((clicks / imp) * 1000, 2) }] };
    },
  },
  'cpm-calculator': {
    fields: [
      { key: 'mode', label: 'Find', type: 'select', def: 'cpm', options: [['cpm', 'CPM from cost and impressions'], ['cost', 'Cost from CPM and impressions'], ['imp', 'Impressions from cost and CPM']] },
      { key: 'cost', label: 'Cost', type: 'number', def: 1500 },
      { key: 'imp', label: 'Impressions', type: 'number', def: 250000 },
      { key: 'cpm', label: 'CPM (cost per 1,000 impressions)', type: 'number', def: 6 },
    ],
    run: (v) => {
      let [cost, imp, cpm] = [num(v, 'cost'), num(v, 'imp'), num(v, 'cpm')];
      const mode = str(v, 'mode');
      if (mode === 'cpm') { if (bad(cost, imp) || imp <= 0) return err('Enter the cost and impressions.'); cpm = (cost / imp) * 1000; }
      else if (mode === 'cost') { if (bad(imp, cpm)) return err('Enter impressions and a CPM.'); cost = (imp / 1000) * cpm; }
      else { if (bad(cost, cpm) || cpm <= 0) return err('Enter the cost and a CPM above zero.'); imp = (cost / cpm) * 1000; }
      return { rows: [{ label: 'CPM', value: money(cpm), big: true }, { label: 'Cost', value: money(cost) }, { label: 'Impressions', value: fmt(imp, 0) }] };
    },
  },
  'cpc-calculator': {
    fields: [
      { key: 'cost', label: 'Ad cost', type: 'number', def: 1800 },
      { key: 'clicks', label: 'Clicks', type: 'number', def: 1260 },
      { key: 'conv', label: 'Conversions (optional)', type: 'number', def: 65, min: 0 },
    ],
    run: (v) => {
      const [cost, clicks, conv] = [num(v, 'cost'), num(v, 'clicks'), num(v, 'conv') || 0];
      if (bad(cost, clicks) || clicks <= 0) return err('Enter the cost and clicks above zero.');
      const rows = [{ label: 'Cost per click (CPC)', value: money(cost / clicks, 3), big: true }, { label: 'Clicks per $1', value: fmt(clicks / Math.max(cost, 1e-9), 2) }];
      if (conv > 0) rows.push({ label: 'Cost per acquisition (CPA)', value: money(cost / conv) }, { label: 'Conversion rate from clicks', value: pct((conv / clicks) * 100, 2) });
      return { rows };
    },
  },
};
