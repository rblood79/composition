import{yc as e}from"./catalog-origins-DQAq4pxR.js";(function(){let e=document.createElement(`link`).relList;if(e&&e.supports&&e.supports(`modulepreload`))return;for(let e of document.querySelectorAll(`link[rel="modulepreload"]`))n(e);new MutationObserver(e=>{for(let t of e)if(t.type===`childList`)for(let e of t.addedNodes)e.tagName===`LINK`&&e.rel===`modulepreload`&&n(e)}).observe(document,{childList:!0,subtree:!0});function t(e){let t={};return e.integrity&&(t.integrity=e.integrity),e.referrerPolicy&&(t.referrerPolicy=e.referrerPolicy),t.credentials=e.crossOrigin===`use-credentials`?`include`:e.crossOrigin===`anonymous`?`omit`:`same-origin`,t}function n(e){if(e.ep)return;e.ep=!0;let n=t(e);fetch(e.href,n)}})();var t=`composition-builtin-fonts`;function n(e){let t=`/composition/`;return`${t.endsWith(`/`)?t:`${t}/`}${e.replace(/^\/+/,``)}`}function r(){let t=n(`fonts/PretendardVariable.woff2`),r=n(`fonts/InterVariable.woff2`);return`
    ${e}
    @font-face {
      font-family: "Pretendard";
      src: url("${t}") format("woff2");
      font-style: normal;
      font-weight: 100 900;
      font-display: swap;
    }

    @font-face {
      font-family: "Inter";
      src: url("${r}") format("woff2");
      font-style: normal;
      font-weight: 100 900;
      font-display: swap;
    }

    @font-face {
      font-family: "Inter Variable";
      src: url("${r}") format("woff2");
      font-style: normal;
      font-weight: 100 900;
      font-display: swap;
    }
  `}function i(e=document){let n=e.getElementById(t),i=r();if(n){n.textContent=i;return}let a=e.createElement(`style`);a.id=t,a.textContent=i,e.head.appendChild(a)}export{i as t};