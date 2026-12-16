/** Money maths in whole cents, so totals never drift by a fraction of a cent. */

export const toCents = (n: number): number => (Number.isFinite(n) ? Math.round((n + Math.sign(n) * 1e-9) * 100) : 0);

export function formatMoney(cents: number, currency: string): string {
  const zeroDecimal = currency === 'JPY' || currency === 'KRW';
  const value = cents / 100;
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency, minimumFractionDigits: zeroDecimal ? 0 : 2, maximumFractionDigits: zeroDecimal ? 0 : 2 }).format(value);
  } catch {
    return value.toFixed(2);
  }
}

export interface Line {
  desc: string;
  qty: number;
  price: number;
  date?: string;
  cat?: string;
}

export interface Totals {
  lines: number[];
  subtotal: number;
  discount: number;
  taxable: number;
  tax: number;
  shipping: number;
  total: number;
  paid: number;
  due: number;
}

export function computeTotals(items: Line[], opts: { discountPct: number; discountFlat?: number; taxPct: number; shipping: number; paid: number }): Totals {
  const lines = items.map((l) => toCents((Number.isFinite(l.qty) ? l.qty : 0) * (Number.isFinite(l.price) ? l.price : 0)));
  const subtotal = lines.reduce((a, b) => a + b, 0);
  const discount = Math.min(subtotal, Math.round((subtotal * (opts.discountPct || 0)) / 100) + toCents(opts.discountFlat ?? 0));
  const taxable = subtotal - discount;
  const tax = Math.round((taxable * (opts.taxPct || 0)) / 100);
  const shipping = toCents(opts.shipping || 0);
  const total = taxable + tax + shipping;
  const paid = toCents(opts.paid || 0);
  return { lines, subtotal, discount, taxable, tax, shipping, total, paid, due: total - paid };
}
