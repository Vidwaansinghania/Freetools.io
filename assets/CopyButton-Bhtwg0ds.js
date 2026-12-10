import{c as p,u as m,r as u,j as s}from"./index-qGB72ggy.js";import{c as d}from"./format-BVALM6IY.js";import{C as l}from"./copy-DkWeHVef.js";/**
 * @license lucide-react v0.475.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const C=[["path",{d:"M20 6 9 17l-5-5",key:"1gmf2c"}]],f=p("Check",C);function h({text:o,label:a,className:n="",disabled:i}){const{t:e}=m(),[t,c]=u.useState(!1),r=async()=>{if(!o)return;await d(o)&&(c(!0),setTimeout(()=>c(!1),1600))};return s.jsxs("button",{type:"button",onClick:r,disabled:i||!o,className:`jk-btn ${n}`,children:[t?s.jsx(f,{className:"size-4 text-[var(--success)]"}):s.jsx(l,{className:"size-4"}),s.jsx("span",{children:t?e.common.copied:a??e.common.copy})]})}export{h as C};
