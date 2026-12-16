import {
  BadgeDollarSign, BarChart3, Calculator, CircleDollarSign, ClipboardList, Clock, Copy, FileLock2, FileSignature, FileText, FileKey, FolderSearch, GitCompare, Handshake, Mail, MousePointerClick, Package,
  Percent, Receipt, ReceiptText, Scale, Tag, Target, TrendingUp, Undo2, Briefcase, HardDrive, Pencil, FileUser, Megaphone, Eye, Wallet, Ratio, ScanSearch, FilePlus2,
} from 'lucide-react';
import type { ToolMeta } from '../../types/tool';
import { maker } from './helpers';

const b = maker('business');
const f = maker('files');
const c = maker('career');

const doc = (id: string, kind: string, icon: Parameters<typeof b.e>[2], title: string, summary: string, kw: string[]) => b.e('doc', id, icon, title, summary, kw, { kind });

export const BUSINESS_META: ToolMeta[] = [
  b.c('discount-calculator', Tag, 'Discount Calculator', 'Sale price from a percent off, or the percent off from two prices', ['discount', 'sale', 'percent off', 'coupon']),
  b.c('margin-calculator', Percent, 'Margin Calculator', 'Margin, price or cost from the other two', ['margin', 'gross margin', 'pricing']),
  doc('quote-generator', 'quote', FileSignature, 'Quote Generator', 'A printable quote with line items, tax and an acceptance line', ['quote', 'estimate', 'proposal', 'pdf']),
  doc('invoice-generator', 'invoice', ReceiptText, 'Invoice Generator', 'A clean invoice with tax, discount, deposit and balance due, ready to print or save as PDF', ['invoice', 'bill client', 'pdf', 'freelance']),
  doc('receipt-generator', 'receipt', Receipt, 'Receipt Generator', 'A paid receipt with payment method and totals', ['receipt', 'proof of payment', 'paid']),
  doc('bill-generator', 'bill', ClipboardList, 'Simple Bill Generator', 'A plain bill for a service or a short job', ['bill', 'statement', 'charge']),
  doc('expense-report', 'expense', Wallet, 'Expense Report', 'Itemized expenses with category totals and approval lines', ['expense', 'reimbursement', 'claim', 'report']),
  doc('packing-slip', 'packing', Package, 'Packing Slip', 'A packing slip with ship-to details and quantities shipped', ['packing slip', 'shipping', 'delivery note']),
  b.c('profit-margin', TrendingUp, 'Profit Margin Calculator', 'Gross, operating and net margin from revenue and costs', ['profit', 'net margin', 'operating margin']),
  b.c('markup-calculator', BadgeDollarSign, 'Markup Calculator', 'Price from cost and markup, or markup from two prices', ['markup', 'pricing', 'retail']),
  b.c('break-even', Scale, 'Break-even Calculator', 'Units and revenue needed to cover your costs, plus a profit target', ['break even', 'fixed costs', 'contribution margin']),
  b.c('revenue-calculator', CircleDollarSign, 'Revenue Calculator', 'Revenue from units and price, with growth over 12 months', ['revenue', 'sales', 'mrr', 'forecast']),
  b.c('commission-calculator', Handshake, 'Commission Calculator', 'Flat or tiered sales commission', ['commission', 'sales pay', 'tiered']),
  b.c('roas-calculator', Megaphone, 'ROAS Calculator', 'Return on ad spend and your break-even ROAS', ['roas', 'ads', 'return on ad spend']),
  b.c('conversion-rate', Target, 'Conversion Rate Calculator', 'Conversion rate, revenue per visitor and cost per conversion', ['conversion', 'funnel', 'cvr']),
  b.c('ctr-calculator', MousePointerClick, 'CTR Calculator', 'Click-through rate from impressions and clicks', ['ctr', 'click through', 'ads']),
  b.c('cpm-calculator', BarChart3, 'CPM Calculator', 'Cost per thousand impressions, or the cost or reach behind it', ['cpm', 'impressions', 'ads']),
  b.c('cpc-calculator', Calculator, 'CPC Calculator', 'Cost per click, with cost per acquisition', ['cpc', 'cost per click', 'cpa']),
  doc('timesheet-invoice', 'timesheet', Clock, 'Timesheet to Invoice', 'Log hours by day and turn them into an invoice', ['timesheet', 'hours', 'hourly invoice', 'freelance']),
  doc('purchase-order', 'po', FileText, 'Purchase Order Generator', 'A purchase order with vendor, ship-to and delivery date', ['purchase order', 'po', 'procurement']),
  doc('proforma-invoice', 'proforma', FilePlus2, 'Proforma Invoice', 'An estimate of charges marked as proforma', ['proforma', 'pro forma', 'customs', 'estimate']),
  doc('credit-note', 'credit', Undo2, 'Credit Note', 'A credit note that reduces an invoice, with the original invoice reference', ['credit note', 'refund', 'adjustment']),
];

export const FILES_META: ToolMeta[] = [
  f.e('filelist', 'file-size-analyzer', HardDrive, 'File Size Analyzer', 'Which files and types take the most space', ['file size', 'disk usage', 'largest files'], { mode: 'size' }),
  f.e('filelist', 'batch-rename', Pencil, 'Batch Rename', 'Rename many files by rules and download them as a ZIP', ['rename', 'batch', 'bulk', 'files'], { mode: 'rename' }),
  f.e('filelist', 'duplicate-file-finder', Copy, 'Duplicate File Finder', 'Find files with identical content by size and SHA-256', ['duplicates', 'identical', 'clean up', 'hash'], { mode: 'dupes' }),
  f.e('filecompare', 'file-compare', GitCompare, 'File Compare', 'Check whether two files match, find the first difference and diff text', ['compare', 'diff', 'checksum', 'identical']),
  f.e('filelist', 'folder-overview', FolderSearch, 'Folder Overview', 'Counts, sizes and file types for a whole folder', ['folder', 'directory', 'summary', 'tree'], { mode: 'folder' }),
  f.e('filecrypt', 'encrypt-file', FileLock2, 'Encrypt File', 'Lock any file with a password using AES-256-GCM', ['encrypt', 'password', 'aes', 'secure file'], { mode: 'encrypt' }),
  f.e('filecrypt', 'decrypt-file', FileKey, 'Decrypt File', 'Open a file locked with Encrypt File', ['decrypt', 'unlock', 'aes'], { mode: 'decrypt' }),
];

export const CAREER_META: ToolMeta[] = [
  c.e('resume', 'resume-layout', FileUser, 'Résumé Layout', 'Three clean one-page layouts with a page-fit check, ready to print or save as PDF', ['resume', 'cv', 'one page', 'template', 'co-op']),
  c.e('letter', 'cover-letter-layout', Mail, 'Cover Letter Layout', 'A formatted cover letter with word count and page-fit check', ['cover letter', 'letter', 'application', 'format']),
  c.t('job-keyword-matcher', ScanSearch, 'Job Keyword Matcher', 'Compare a job posting with your résumé and see which keywords are missing', ['keywords', 'ats', 'job description', 'match', 'resume'], 'job-keywords'),
];

void [Briefcase, Eye, Ratio];
