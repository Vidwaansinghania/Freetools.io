import{r as n,j as e}from"./index-qGB72ggy.js";import{C as $}from"./CopyButton-Bhtwg0ds.js";import{u as T,a as B,z as P,e as C}from"./pdf-uRixFsQI.js";import{B as E,E as k,I as b,D as M}from"./ui-o6WvHcv6.js";import{a as y}from"./format-BVALM6IY.js";import"./vendor-react-BpaniaUk.js";import"./copy-DkWeHVef.js";import"./FileDropZone-DMmiU9Ng.js";import"./vendor-pdf-CNr9_Fdq.js";import"./imageio-DLNE5s6Q.js";import"./jszip.min-D43bS5z5.js";import"./vendor-zip-B_pQA5Hj.js";import"./download-BkNCe4qW.js";const w=r=>r.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");function D(r,o){const c=o.map((l,d)=>`<section id="page-${d+1}">
${l.split(/\n{2,}/).map(a=>`<p>${w(a).replace(/\n/g,"<br>")}</p>`).join(`
`)}
</section>`).join(`
<hr>
`);return`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${w(r)}</title>
<style>body{max-width:46rem;margin:2rem auto;padding:0 1rem;font-family:system-ui,sans-serif;line-height:1.5}</style>
</head>
<body>
${c}
</body>
</html>
`}const S=r=>(r.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu)??[]).length;function Q({mode:r}){const{pdf:o,zone:c}=T(),{doc:l,error:d}=B(o?.bytes),[a,h]=n.useState(null),[x,u]=n.useState(""),[N,f]=n.useState("");n.useEffect(()=>{if(h(null),f(""),!l)return;let t=!0;return P(l,s=>t&&u(`Reading page ${s} of ${l.numPages}…`)).then(s=>t&&h(s)).catch(s=>t&&f(C(s))).finally(()=>t&&u("")),()=>{t=!1}},[l]);const i=n.useMemo(()=>a?a.map((t,s)=>`--- Page ${s+1} ---
${t}`).join(`

`):"",[a]),m=n.useMemo(()=>a&&o?D(o.name,a):"",[a,o]),p=a!==null&&a.every(t=>!t.trim()),g=a?.map(S)??[],j=g.reduce((t,s)=>t+s,0),v=a?.reduce((t,s)=>t+s.length,0)??0;return e.jsxs("div",{className:"space-y-5",children:[c,e.jsx(E,{on:!!x,label:x}),e.jsx(k,{message:N||d}),p&&e.jsx(b,{children:"No selectable text was found. The pages are probably scans or pictures, which would need OCR. This tool does not do OCR."}),a&&!p&&r==="words"&&e.jsxs(e.Fragment,{children:[e.jsx("div",{className:"grid gap-3 sm:grid-cols-4",children:[["Words",j],["Characters",v],["Pages",a.length],["Minutes to read",Math.max(1,Math.round(j/230))]].map(([t,s])=>e.jsxs("div",{className:"jk-card-flat p-3 text-center",children:[e.jsx("div",{className:"font-mono text-2xl font-bold",children:Number(s).toLocaleString()}),e.jsx("div",{className:"jk-label",children:t})]},t))}),e.jsx("div",{className:"max-h-72 overflow-auto border border-[var(--line-soft)]",children:e.jsx("table",{className:"w-full text-xs",children:e.jsx("tbody",{children:g.map((t,s)=>e.jsxs("tr",{className:"border-b border-[var(--line-soft)] last:border-0",children:[e.jsxs("td",{className:"px-2 py-1 font-bold",children:["Page ",s+1]}),e.jsxs("td",{className:"px-2 py-1 font-mono",children:[t," words"]})]},s))})})})]}),a&&!p&&r!=="words"&&e.jsxs(e.Fragment,{children:[e.jsx("textarea",{readOnly:!0,className:"jk-textarea h-80 w-full",value:r==="html"?m:i}),e.jsxs("div",{className:"flex flex-wrap gap-3",children:[e.jsx($,{text:r==="html"?m:i,label:"Copy"}),e.jsx(M,{onClick:()=>r==="html"?y(m,`${o?.name}.html`,"text/html;charset=utf-8"):y(i,`${o?.name}.txt`),label:r==="html"?"Download .html":"Download .txt"})]}),r==="html"&&e.jsx(b,{children:"The HTML keeps the text and paragraph breaks. Images, columns, fonts and exact positions are not carried over."})]})]})}export{Q as default};
