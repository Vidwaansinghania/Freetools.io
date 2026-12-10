import{u as d,r as s,j as e}from"./index-qGB72ggy.js";import{C as n}from"./CopyButton-Bhtwg0ds.js";import{m as c}from"./text-diff-Cmu5YOFQ.js";import{a as i}from"./format-BVALM6IY.js";import"./vendor-react-BpaniaUk.js";import"./copy-DkWeHVef.js";const p=`# Freetools.io

A **browser-only** Markdown previewer. It supports \`inline code\` and the usual formatting.

> Everything stays in your browser memory. Nothing is uploaded.

- Live side-by-side preview
- Copy or export as HTML
- Works offline

\`\`\`ts
export const localOnly = true;
\`\`\`
`;function v(){const{t:r}=d(),[o,a]=s.useState(p),t=s.useMemo(()=>c(o),[o]);return e.jsxs("div",{className:"space-y-4",children:[e.jsxs("div",{className:"flex flex-wrap items-center justify-end gap-2",children:[e.jsx(n,{text:t,label:"Copy HTML",className:"text-xs"}),e.jsxs("button",{type:"button",onClick:()=>i(t,"document.html","text/html;charset=utf-8"),className:"jk-btn text-xs",children:[r.common.download," HTML"]})]}),e.jsxs("div",{className:"grid gap-4 lg:grid-cols-2",children:[e.jsxs("div",{className:"space-y-1.5",children:[e.jsx("label",{className:"jk-label",children:"Markdown"}),e.jsx("textarea",{rows:15,value:o,onChange:l=>a(l.target.value),className:"jk-textarea"})]}),e.jsxs("div",{className:"space-y-1.5",children:[e.jsx("label",{className:"jk-label",children:"Live Preview"}),e.jsx("div",{className:"jk-card-flat min-h-[340px] space-y-3 overflow-auto bg-[var(--field)] p-4 text-sm leading-relaxed [&_blockquote]:border-l-4 [&_blockquote]:border-[var(--ink)] [&_blockquote]:bg-[var(--paper-2)] [&_blockquote]:px-3 [&_blockquote]:py-1.5 [&_code]:rounded [&_code]:bg-[var(--surface-2)] [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-xs [&_h1]:text-2xl [&_h1]:font-bold [&_h2]:text-xl [&_h2]:font-bold [&_h3]:text-base [&_h3]:font-bold [&_ol]:list-decimal [&_ol]:pl-5 [&_pre]:overflow-x-auto [&_pre]:rounded-md [&_pre]:border-2 [&_pre]:border-[var(--ink)] [&_pre]:bg-[var(--paper-2)] [&_pre]:p-3 [&_ul]:list-disc [&_ul]:pl-5",dangerouslySetInnerHTML:{__html:t}})]})]})]})}export{v as default};
