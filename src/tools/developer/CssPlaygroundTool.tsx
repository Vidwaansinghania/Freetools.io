import { useEffect, useState } from 'react';
import { CopyButton } from '../../components/CopyButton';
import { InfoBox } from '../../components/ui';

const HTML0 = `<main class="card">
  <h1>Hello, CSS</h1>
  <p>Edit the HTML and CSS and the preview updates.</p>
  <button>Click me</button>
</main>`;
const CSS0 = `body {
  margin: 0;
  min-height: 100vh;
  display: grid;
  place-items: center;
  font-family: system-ui, sans-serif;
  background: linear-gradient(135deg, #1f2937, #111827);
}
.card {
  background: #fff;
  padding: 2rem 2.5rem;
  border-radius: 16px;
  box-shadow: 0 20px 40px rgb(0 0 0 / .3);
  max-width: 22rem;
}
h1 { margin: 0 0 .5rem; }
button {
  padding: .6rem 1.2rem;
  border: 0;
  border-radius: 999px;
  background: #ff4d4d;
  font-weight: 700;
  cursor: pointer;
}
button:hover { transform: translateY(-1px); }`;

export default function CssPlaygroundTool() {
  const [html, setHtml] = useState(HTML0);
  const [css, setCss] = useState(CSS0);
  const [doc, setDoc] = useState('');

  useEffect(() => {
    const id = setTimeout(() => setDoc(`<!doctype html><html><head><meta charset="utf-8"><style>${css.replace(/<\/style/gi, '<\\/style')}</style></head><body>${html}</body></html>`), 200);
    return () => clearTimeout(id);
  }, [html, css]);

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-1.5"><div className="flex items-center justify-between"><label className="jk-label">HTML</label><CopyButton text={html} className="px-2.5 py-1 text-xs" /></div><textarea rows={11} value={html} onChange={(e) => setHtml(e.target.value)} className="jk-textarea font-mono text-sm" spellCheck={false} /></div>
        <div className="space-y-1.5"><div className="flex items-center justify-between"><label className="jk-label">CSS</label><CopyButton text={css} className="px-2.5 py-1 text-xs" /></div><textarea rows={11} value={css} onChange={(e) => setCss(e.target.value)} className="jk-textarea font-mono text-sm" spellCheck={false} /></div>
      </div>
      <div className="space-y-1.5">
        <div className="jk-label">Preview</div>
        <iframe title="Live preview" sandbox="" srcDoc={doc} className="h-[420px] w-full border border-[var(--line-soft)] bg-white" />
      </div>
      <InfoBox>The preview runs HTML and CSS only. Scripts are switched off, because this site blocks inline JavaScript to keep your data local.</InfoBox>
    </div>
  );
}
