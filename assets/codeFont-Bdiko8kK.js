var e=`Pretendard`,t=`Pretendard, ui-sans-serif, system-ui, sans-serif`,n=`fonts/PretendardVariable.woff2`,r=`fonts/InterVariable.woff2`,i=[{family:e,weight:`100 900`,browserFile:n},{family:`Inter`,weight:`100 900`,browserFile:r},{family:`Inter Variable`,weight:`100 900`,browserFile:r}];function a(e){return i.map(t=>`@font-face {
  font-family: "${t.family}";
  src: url("${e}${t.browserFile}") format("woff2");
  font-style: normal;
  font-weight: ${t.weight};
  font-display: swap;
}`).join(`
`)}function o(e,t=100,n){return[{axis:`wght`,value:e},{axis:`wdth`,value:t},...n!==void 0&&n>0?[{axis:`opsz`,value:n}]:[]]}var s=`Monoplex KR`,c=`"${s}"`,l=`${c}, monospace`,u={family:s,style:`normal`,weight:`100 900`,keyWeight:`400`,browserFile:`fonts/MonoplexKR-Regular.woff2`,canvasFile:`fonts/MonoplexKR-Regular.ttf`},d=new Set([`monospace`,`ui-monospace`]),f=e=>e.trim().replace(/^["']|["']$/g,``);function p(e){let t=e.split(`,`).map(e=>e.trim()),n=t.findIndex(e=>d.has(f(e).toLowerCase()));return n<0||t.slice(0,n).some(e=>[`Monoplex KR`,`Pretendard`].includes(f(e)))?e:(t.splice(n,0,c),t.join(`, `))}function m(e){return p(e).split(`,`).some(e=>f(e)===s)}function h(e){return`@font-face {
  font-family: ${c};
  src: url("${e}${u.browserFile}") format("woff2");
  font-style: ${u.style};
  font-weight: ${u.weight};
  font-display: swap;
}`}var g=600;function _(e,t,n,r){if(n<g)return;for(let e of t){if(e===`Monoplex KR`)break;if(r.loaded(e))return}if(!t.includes(`Monoplex KR`))return;let i=[],a=!1;for(let t of e){let e=r.draws(t);a||=e;let n=i.at(-1);n?.own===e?n.text+=t:i.push({text:t,own:e})}return a?i:void 0}var v=Number(u.keyWeight);export{h as a,p as c,t as d,a as f,v as i,i as l,s as n,_ as o,o as p,l as r,m as s,u as t,e as u};