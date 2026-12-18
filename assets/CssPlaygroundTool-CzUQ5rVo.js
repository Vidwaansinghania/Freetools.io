import{r,j as e}from"./index-DgEI5ZC2.js";import{C as l}from"./CopyButton-BZTyM-uV.js";import{I as d}from"./ui-CyMMYSyG.js";import"./vendor-react-BpaniaUk.js";import"./format-BVALM6IY.js";import"./FileDropZone-B-P6EcMH.js";import"./imageio-DLNE5s6Q.js";import"./jszip.min-D43bS5z5.js";import"./vendor-pdf-CNr9_Fdq.js";import"./vendor-zip-B_pQA5Hj.js";import"./download-euMQm34l.js";const m=`<main class="card">
  <h1>Hello, CSS</h1>
  <p>Edit the HTML and CSS and the preview updates.</p>
  <button>Click me</button>
</main>`,p=`body {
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
button:hover { transform: translateY(-1px); }`;function w(){const[t,i]=r.useState(m),[a,o]=r.useState(p),[c,n]=r.useState("");return r.useEffect(()=>{const s=setTimeout(()=>n(`<!doctype html><html><head><meta charset="utf-8"><style>${a.replace(/<\/style/gi,"<\\/style")}</style></head><body>${t}</body></html>`),200);return()=>clearTimeout(s)},[t,a]),e.jsxs("div",{className:"space-y-4",children:[e.jsxs("div",{className:"grid gap-4 lg:grid-cols-2",children:[e.jsxs("div",{className:"space-y-1.5",children:[e.jsxs("div",{className:"flex items-center justify-between",children:[e.jsx("label",{className:"jk-label",children:"HTML"}),e.jsx(l,{text:t,className:"px-2.5 py-1 text-xs"})]}),e.jsx("textarea",{rows:11,value:t,onChange:s=>i(s.target.value),className:"jk-textarea font-mono text-sm",spellCheck:!1})]}),e.jsxs("div",{className:"space-y-1.5",children:[e.jsxs("div",{className:"flex items-center justify-between",children:[e.jsx("label",{className:"jk-label",children:"CSS"}),e.jsx(l,{text:a,className:"px-2.5 py-1 text-xs"})]}),e.jsx("textarea",{rows:11,value:a,onChange:s=>o(s.target.value),className:"jk-textarea font-mono text-sm",spellCheck:!1})]})]}),e.jsxs("div",{className:"space-y-1.5",children:[e.jsx("div",{className:"jk-label",children:"Preview"}),e.jsx("iframe",{title:"Live preview",sandbox:"",srcDoc:c,className:"h-[420px] w-full border border-[var(--line-soft)] bg-white"})]}),e.jsx(d,{children:"The preview runs HTML and CSS only. Scripts are switched off, because this site blocks inline JavaScript to keep your data local."})]})}export{w as default};
