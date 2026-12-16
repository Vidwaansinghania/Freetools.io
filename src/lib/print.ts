/**
 * Print a piece of the page through a hidden same-origin iframe, so only that piece lands on paper
 * and "Save as PDF" in the print dialog gives a clean file. No scripts run in the frame.
 */
export function printHtml(bodyHtml: string, css: string, title = 'Document'): void {
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
  frame.srcdoc = `<!doctype html><html><head><meta charset="utf-8"><title>${title.replace(/</g, '&lt;')}</title><style>@page{size:auto;margin:14mm}html,body{margin:0;background:#fff}${css}</style></head><body>${bodyHtml}</body></html>`;
  frame.onload = () => {
    const w = frame.contentWindow;
    if (!w) return;
    w.focus();
    w.print();
    setTimeout(() => frame.remove(), 60_000);
  };
  document.body.appendChild(frame);
}

export function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
