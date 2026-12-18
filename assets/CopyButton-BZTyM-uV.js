import{c as p,u as m,r as u,j as s,C as d}from"./index-DgEI5ZC2.js";import{c as l}from"./format-BVALM6IY.js";/**
 * @license lucide-react v0.475.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const C=[["path",{d:"M20 6 9 17l-5-5",key:"1gmf2c"}]],f=p("Check",C);function x({text:o,label:a,className:n="",disabled:i}){const{t:e}=m(),[c,t]=u.useState(!1),r=async()=>{if(!o)return;await l(o)&&(t(!0),setTimeout(()=>t(!1),1600))};return s.jsxs("button",{type:"button",onClick:r,disabled:i||!o,className:`jk-btn ${n}`,children:[c?s.jsx(f,{className:"size-4 text-[var(--success)]"}):s.jsx(d,{className:"size-4"}),s.jsx("span",{children:c?e.common.copied:a??e.common.copy})]})}export{x as C};
