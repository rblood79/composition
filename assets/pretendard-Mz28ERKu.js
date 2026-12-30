import{a as e,p as t}from"./codeFont-BNNcY_wN.js";(function(){let e=document.createElement(`link`).relList;if(e&&e.supports&&e.supports(`modulepreload`))return;for(let e of document.querySelectorAll(`link[rel="modulepreload"]`))n(e);new MutationObserver(e=>{for(let t of e)if(t.type===`childList`)for(let e of t.addedNodes)e.tagName===`LINK`&&e.rel===`modulepreload`&&n(e)}).observe(document,{childList:!0,subtree:!0});function t(e){let t={};return e.integrity&&(t.integrity=e.integrity),e.referrerPolicy&&(t.referrerPolicy=e.referrerPolicy),t.credentials=e.crossOrigin===`use-credentials`?`include`:e.crossOrigin===`anonymous`?`omit`:`same-origin`,t}function n(e){if(e.ep)return;e.ep=!0;let n=t(e);fetch(e.href,n)}})();var n=`composition-builtin-fonts`;function r(e){let t=`/composition/`;return`${t.endsWith(`/`)?t:`${t}/`}${e.replace(/^\/+/,``)}`}function i(){let n=r(`fonts/PretendardVariable.woff2`),i=r(`fonts/InterVariable.woff2`);return`
    ${t}
    ${e(r(``))}
    @font-face {
      font-family: "Pretendard";
      src: url("${n}") format("woff2");
      font-style: normal;
      font-weight: 100 900;
      font-display: swap;
    }

    @font-face {
      font-family: "Inter";
      src: url("${i}") format("woff2");
      font-style: normal;
      font-weight: 100 900;
      font-display: swap;
    }

    @font-face {
      font-family: "Inter Variable";
      src: url("${i}") format("woff2");
      font-style: normal;
      font-weight: 100 900;
      font-display: swap;
    }
  `}function a(e=document){let t=e.getElementById(n),r=i();if(t){t.textContent=r;return}let a=e.createElement(`style`);a.id=n,a.textContent=r,e.head.appendChild(a)}export{a as t};