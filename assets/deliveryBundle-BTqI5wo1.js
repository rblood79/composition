import{a as e,i as t}from"./assetBytes-BujCp_ya.js";import{o as n}from"./graph-Cwk3RXEb.js";import{u as r}from"./exchange-BOLnHfyV.js";import{n as i}from"./assetDb-CJgZTn2w.js";import{a,l as o,n as s,r as c}from"./formatV2-C0jA5BhW.js";import{o as l}from"./collectionSave-CiBbAPGi.js";import{i as u}from"./apiServerAddress-CrkarFKW.js";import{n as d,r as f,t as p}from"./plaintextTokenGate-CXxWJtYK.js";import{o as m}from"./fontRegistry-Dx1H0sp6.js";import{n as h}from"./vaultAuth-CrN_fwLc.js";import{t as g}from"./sha256-ChJhUAqD.js";import{r as _,t as v}from"./publishedContent-CFGHZv0p.js";var y=`bundle.json`,b=`config.json`,x=`config.example.json`;function S(e){return typeof e==`string`&&/^[\w@+~-][\w@+~.-]*(?:\/[\w@+~-][\w@+~.-]*)*$/.test(e)&&e!==`bundle.json`&&e!==`config.json`}var C=e=>{let t=e;return S(t?.path)&&typeof t.bytes==`number`&&typeof t.sha256==`string`&&/^[0-9a-f]{64}$/.test(t.sha256)};function w(e){try{let t=JSON.parse(new TextDecoder().decode(e));return t?.formatVersion===1&&typeof t.project?.id==`string`&&Array.isArray(t.files)&&t.files.every(C)&&(t.pending===void 0||Array.isArray(t.pending)&&t.pending.every(C))?t:null}catch{return null}}var T=e=>new TextEncoder().encode(`${JSON.stringify(e,null,2)}\n`);async function E(e,t){return{path:e,bytes:t.byteLength,sha256:await g(t)}}var D=class extends Error{reason;paths;constructor(e,t){super(`BUNDLE_CONFLICT_${e}:${t.join(`, `)}`),this.reason=e,this.paths=t,this.name=`BundleConflictError`}},O=class extends Error{path;done;total;constructor(e,t,n,r){super(`BUNDLE_WRITE:${e}`,r),this.path=e,this.done=t,this.total=n,this.name=`BundleWriteError`}},k=[`project/manifest.json`,`index.html`];async function A(e,t,n){let r=new Map(t.record.files.map(e=>[e.path,e])),i=async t=>{let n=await e.read(t);return n?.byteLength?n:null},a=await i(y),o=a&&w(a);if(a&&!o)throw new D(`record`,[y]);if(o&&o.project.id!==t.record.project.id)throw new D(`project`,[y]);let s=new Map;for(let e of[...o?.files??[],...o?.pending??[]])s.set(e.path,(s.get(e.path)??new Set).add(e.sha256));let c=(e,t,n)=>t.byteLength===0||s.get(e)?.has(n)||r.get(e)?.sha256===n,l=[],u=new Set,d=[];for(let t of new Set([...s.keys(),...r.keys()])){let n;try{n=await e.read(t)}catch{d.push(t);continue}if(!n)continue;let i=await g(n);c(t,n,i)?r.get(t)?.sha256===i?u.add(t):l.push({path:t,bytes:n.byteLength,sha256:i}):d.push(t)}if(d.length)throw new D(`files`,d.sort());let f=await i(b),p=[...t.files.keys()].filter(e=>!u.has(e)).sort((e,t)=>k.indexOf(e)-k.indexOf(t)),m=l.filter(({path:e})=>!r.has(e)),h=p.length+m.length+ +!f+1,_=0,v=async(e,t)=>{try{await t()}catch(t){throw new O(e,_,h,{cause:t})}n?.(++_,h)},x=async(t,n)=>{await e.write(t,n);let r=await e.read(t);if(!r||await g(r)!==await g(n))throw Error(`the file is not what was written`)},S=async t=>{let n=await e.read(t);if(n&&!c(t,n,await g(n)))throw new D(`files`,[t]);return n!==null},C=T({...t.record,...l.length?{pending:l}:{}});try{await x(y,C)}catch(e){throw new O(y,0,h,{cause:e})}f||await v(b,()=>x(b,t.config));for(let e of p)await v(e,async()=>{await S(e),await x(e,t.files.get(e))});for(let{path:t}of m)await v(t,async()=>{if(await S(t)&&await e.remove(t),await e.read(t))throw Error(`the file is still there`)});return await v(y,async()=>{l.length&&await x(y,T(t.record))}),{written:p.length,removed:m.length,configKept:f!==null,configMissing:f?j(f,t.serverKeys):[]}}function j(e,t){try{let{apiServers:n}=JSON.parse(new TextDecoder().decode(e));return t.filter(e=>!Object.hasOwn(n??{},e))}catch{return t}}function M(e){let t=async(t,n)=>{let r=e;for(let e of t.split(`/`).slice(0,-1))r=await r.getDirectoryHandle(e,{create:n});return{at:r,name:t.slice(t.lastIndexOf(`/`)+1)}},n=e=>e instanceof DOMException&&e.name===`NotFoundError`;return{async read(e){try{let{at:n,name:r}=await t(e,!1),i=await(await n.getFileHandle(r)).getFile();return new Uint8Array(await i.arrayBuffer())}catch(e){if(n(e))return null;throw e}},async write(e,n){let{at:r,name:i}=await t(e,!0),a=await(await r.getFileHandle(i,{create:!0})).createWritable();try{await a.write(n)}catch(e){throw await a.abort().catch(()=>{}),e}await a.close()},async remove(e){let{at:n,name:r}=await t(e,!1);await n.removeEntry(r)}}}var N=class extends Error{problem;path;constructor(e,t=``){super(`BUNDLE_RUNTIME_${e}${t&&`:${t}`}`),this.problem=e,this.path=t,this.name=`BundleRuntimeError`}},P=8;async function F(e,t){let n;try{let t=await fetch(new URL(`runtime.json`,e).href,{cache:`no-store`});if(!t.ok)throw Error();n=await t.json()}catch{throw new N(`absent`)}let r=n?.files;if(n?.formatVersion!==1||typeof n.buildId!=`string`||!Array.isArray(r)||!r.every(e=>S(e?.path))||!r.some(e=>e.path===`index.html`))throw new N(`absent`);let i=new Map,a=[...r],o=0,s=!1;return await Promise.all(Array.from({length:P},async()=>{for(let n=a.shift();n;n=a.shift()){let c=await fetch(new URL(n.path,e).href,{cache:n.path.startsWith(`assets/`)?`default`:`no-store`}).catch(()=>null),l=c?.ok?new Uint8Array(await c.arrayBuffer()):null;if(!l||await g(l)!==n.sha256)throw s=!0,a.length=0,new N(`changed`,n.path);if(s)return;i.set(n.path,l),t?.(++o,r.length)}})),{buildId:n.buildId,files:new Map(r.map(({path:e})=>[e,i.get(e)]))}}var I=/^(?:src|srcset|url|image|poster|background|icon|avatar|thumbnail|ping|action|formaction)$|(?:src|url|image)$/i,L=/^\s*(?:https?:)?\/\//i,R=/url\(\s*["']?((?:https?:)?\/\/[^"')\s]+)/gi,z=/^\s*(?:https?:)?\/\/\S+\.(?:png|jpe?g|gif|webp|avif|svg)(?:[?#]\S*)?\s*$/i;function B(e){try{let t=new URL(e.trim(),`https://x`);return`${t.host}${t.pathname}`}catch{return e.trim().split(/[?#]/)[0]}}function V(e){let t=new Set,n=(e,r)=>{if(typeof e==`string`){r&&L.test(e)&&t.add(B(e));for(let n of e.matchAll(R))t.add(B(n[1]))}else if(Array.isArray(e))for(let t of e)n(t,r);else if(e&&typeof e==`object`)for(let[t,i]of Object.entries(e))n(i,I.test(t)||r&&t===`value`)};return n(e,!1),[...t]}var H=e=>e.includes(`{{`);function U(e){let{content:n}=e,r=n.document,i=Object.values(r.entries),a=new Map,o=new Map,s=(e,t,n,r)=>{let i=e.get(t)??[];i.some(e=>e.label===n&&e.target?.id===r?.id)||i.push({label:n,...r?{target:r}:{}}),e.set(t,i)},c=e=>{if(e.name)return e.name;let t=r.entries[e.definitionId];return t?.kind===`definition`?t.name:e.definitionId.replace(/^.*[:-]/,``)},g=e=>e.kind===`node`?{label:c(e),target:{kind:`node`,id:e.id}}:e.kind===`endpoint`?{label:e.name,target:{kind:`endpoint`,id:e.id}}:{label:`name`in e&&e.name?e.name:e.kind};if(e.documentError!==void 0&&s(a,`document`,e.documentError),e.missingAssets.size){let r=n=>[...t(n)].some(t=>e.missingAssets.has(t));for(let e of i)if(r(e)){let{label:t,target:n}=g(e);s(a,`missingAsset`,t,n)}for(let e of n.fontRegistry?.faces??[])r(e)&&s(a,`missingAsset`,e.family)}let _=new Map(i.filter(e=>e.kind===`apiServer`).map(e=>[e.id,e]));for(let e of _.values())u(e.baseUrl)?s(a,`serverAddress`,`${e.name} (${e.key})`):s(o,`servers`,`${e.key} — ${e.baseUrl||`/`} · ${e.credentials}`);let v=i.filter(e=>e.kind===`endpoint`);for(let e of v){let t={kind:`endpoint`,id:e.id},n=t=>t?`${e.name} · ${t}`:e.name;e.executionMode===`server`&&s(a,`serverRun`,e.name,t);let r=h({path:e.path,headers:[...e.headers],queryParams:[...e.queryParams],bodyType:e.bodyType,bodyTemplate:e.bodyTemplate});for(let i of[...r.credentials,...W(e.bodyTemplate??``),...W(JSON.stringify(e.serverConfig??{}))])s(a,`credential`,n(i),t);for(let e of r.suspects)s(o,`suspect`,n(e),t);(f(e.path)||e.bodyType!==`none`&&f(e.bodyTemplate??``))&&s(a,`vaultBody`,e.name,t);let i=[...e.headers,...e.queryParams];i.some(e=>f(e.value))&&s(o,`vault`,e.name,t);let c=new Set([...r.credentials,...r.suspects]),l=i.filter(({key:e,value:t})=>e.trim()&&t.trim()&&!c.has(e)&&!H(t)).map(({key:e})=>e);l.length&&s(o,`plain`,n(l.join(`, `)),t)}let y=new Map(v.map(e=>[e.id,e]));for(let e of i){if(e.kind===`interaction`)for(let t of l(e.actions)){if(t.opcode!==`callEndpoint`||typeof t.body!=`string`)continue;let n=y.get(t.endpointId),r=n?.name??e.kind,i=n&&{kind:`endpoint`,id:n.id};for(let e of W(t.body))s(a,`credential`,e?`${r} · ${e}`:r,i);f(t.body)&&s(a,`vaultBody`,r,i)}else if(e.kind===`projectVariable`||e.kind===`stateVariable`){let t=e.defaultValue;t!=null&&(typeof t==`object`?d(t).length>0:p(e.name,String(t)))&&s(o,`variables`,e.name)}else if(e.kind===`collection`){let t=new Set;for(let n of e.mockData)for(let e of Object.values(n))typeof e==`string`&&z.test(e)&&t.add(B(e).split(`/`)[0]);t.size&&s(o,`outsideAddress`,`${e.name} — ${[...t].join(`, `)}`)}else e.kind===`project`&&e.site&&(e.site.access&&e.site.access.kind!==`none`&&s(o,`siteSettings`,`access`),e.site.redirects?.length&&s(o,`siteSettings`,`redirects`));if(e.kind===`node`){let{label:t,target:n}=g(e);for(let r of V(e))s(o,`outsideAddress`,`${t} — ${r}`,n);let r=y.get(`data:endpoint:${e.props.endpoint?.value}`),i=r&&_.get(r.serverId);i?.credentials===`same-origin`&&/^https?:/i.test(i.baseUrl)&&s(o,`uploadCookies`,`${t} · ${r.name}`,n)}if(m({version:2,faces:[]},e).removed>0){let{label:t,target:n}=g(e);s(o,`removedFont`,t,n)}}let b=n.fontRegistry?.faces??[];for(let e of b)s(o,`ownFonts`,[e.family,e.weight,e.style].filter(Boolean).join(` `));for(let t of e.outsideFonts)s(o,`outsideFonts`,t);e.unsetRules>0&&s(o,`unsetRules`,String(e.unsetRules));let x=(e,t)=>t.flatMap(t=>{let n=e.get(t);return n?[{id:t,items:n}]:[]});return{blocked:x(a,G),notices:x(o,K)}}function W(e){return p(``,e)===`credential`?[``]:h({path:``,headers:[],queryParams:[],bodyType:`json`,bodyTemplate:e}).credentials}var G=[`document`,`credential`,`serverRun`,`vaultBody`,`serverAddress`,`missingAsset`],K=[`servers`,`vault`,`suspect`,`plain`,`variables`,`uploadCookies`,`outsideAddress`,`ownFonts`,`outsideFonts`,`removedFont`,`unsetRules`,`siteSettings`],q=e=>e.reduce((e,t)=>e+t.items.length,0),J=e=>e.replace(/[&<>"']/g,e=>({"&":`&amp;`,"<":`&lt;`,">":`&gt;`,'"':`&quot;`,"'":`&#39;`})[e]);function Y(e,t,n){if(!t.test(e))throw Error(`BUNDLE_ENTRY:${t.source}`);return e.replace(t,()=>n)}function X(t,n){let{site:r}=n,i=r?.lang&&/^[A-Za-z0-9-]+$/.test(r.lang)?r.lang:``,a=(t,r)=>{let i=t&&n.assetPath(e(t)??``);return i?`<link rel="icon" href="${J(i)}"${r&&` media="(prefers-color-scheme: ${r})"`} data-catalog-head="">`:``},{light:o,dark:s}=r?.favicon??{},c=o&&s?[a(o,`light`),a(s,`dark`)]:[a(o??s,``)],l=[r?.description?`<meta name="description" content="${J(r.description)}" data-catalog-head="">`:``,...c.some(Boolean)?c:[`<link rel="icon" href="data:,">`]].filter(Boolean),u=Y(t,/<head>/,`<head>
    <meta name="composition-bundle" content="1">`);return u=Y(u,/<title>[^<]*<\/title>/,`<title>${J(n.title)}</title>`),i&&(u=Y(u,/<html lang="[^"]*">/,`<html lang="${i}">`)),Y(u,/<\/head>/,`${l.map(e=>`  ${e}\n  `).join(``)}</head>`)}function Z(e){return`${e}

────────────────────────────────────────────────────────────
설치 안내
────────────────────────────────────────────────────────────

1. 올리기
   이 폴더를 웹서버의 원하는 경로에 그대로 올립니다. 서버에서 실행하는 프로그램은 없습니다.
   index.html 을 파일로 직접 여는 방식은 되지 않습니다. HTTPS 가 아닌 HTTP 주소에서도 열립니다.
   지원 브라우저: Chrome, Safari. 압축 (gzip) 을 켜면 더 빨리 열립니다.

2. API 주소 (config.json)
   apiServers 의 baseUrl 을 운영 환경의 주소로 고칩니다.
   - 주소는 http:// 나 https:// 로 시작하거나, / 로 시작하는 같은 서버의 경로입니다.
   - credentials 는 "same-origin" (같은 주소에만 쿠키) 또는 "include" (다른 주소에도 쿠키) 입니다.
   - 비밀번호와 API 키는 적지 마세요. 이 폴더의 파일은 누구나 받을 수 있습니다.
   config.json 이 없거나 형식이 틀리면 화면이 열리지 않고 이유가 나옵니다.
   config.example.json 은 내보낼 때의 값입니다.

3. API 서버의 조건
   - 요청은 적은 주소 아래로만 나갑니다. API 가 다른 주소로 넘기면 (redirect) 오류가 되므로 최종 주소를 적습니다.
   - 다음 페이지를 전체 주소로 주는 API 는 그 주소가 적은 주소 아래여야 합니다. 역방향 프록시 뒤라면 API 가 바깥 주소를 쓰게 합니다.
   - 파일 업로드도 같습니다. 업로드 서버가 redirect 하거나 Location 을 안쪽 주소로 주면 오류가 됩니다.
   - 로그인은 API 의 세션 쿠키로 확인합니다. 비밀 값이 필요한 요청 항목은 이 화면에서 나가지 않습니다.
   - 화면과 API 의 주소가 다르면 API 서버가 교차 출처 요청 (CORS) 과 자격 증명을 허용해야 합니다.
     역방향 프록시로 같은 주소에 두는 편이 간단합니다.
   - HTTP 주소의 화면에서는 브라우저가 다른 사이트로 쿠키를 보내지 않습니다. 이때는 같은 주소에 두세요.
     화면이 HTTPS 면 API 도 HTTPS 여야 합니다.

4. 캐시 헤더
   - index.html, config.json, bundle.json, project/manifest.json : Cache-Control: no-cache
   - assets/, project/parts/, project/assets/ : Cache-Control: public, max-age=31536000, immutable

5. 새 버전으로 바꾸기
   새 폴더의 파일을 덮어쓰고 config.json 은 그대로 둡니다. config.example.json 에 새 항목이 있으면 옮겨 적습니다.
   이 폴더의 다른 파일을 직접 고쳐 두면 같은 폴더에 다시 내보낼 때 멈춥니다.

6. 파일 확인
   bundle.json 에 파일마다 크기와 SHA-256 이 있습니다. bundle.json 자신과 config.json 은 목록에 없습니다.
   bundle.json 에 pending 이 있으면 내보내기가 끝나지 않은 폴더입니다. 다시 내보내세요.

7. 라이선스
   licenses/ 에 함께 실은 서체와 오픈소스의 문서가 있습니다. 화면을 만든 쪽이 올린 서체의 사용 권한은 만든 쪽이 확인합니다.

8. 보안 헤더의 예 (선택)
   Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline';
     img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' https://<API 주소>
   화면이 다른 주소의 이미지를 쓰면 img-src 에 그 주소를 더합니다.


────────────────────────────────────────────────────────────
Installation
────────────────────────────────────────────────────────────

1. Upload
   Put this folder on a web server, at any path. Nothing runs on the server.
   Opening index.html as a local file does not work. Plain HTTP addresses work as well as HTTPS.
   Supported browsers: Chrome and Safari. Turn on compression (gzip) for a faster first load.

2. API addresses (config.json)
   Set each baseUrl under apiServers to the address in your environment.
   - An address starts with http:// or https://, or is a path on the same server starting with /.
   - credentials is "same-origin" (cookies to the same address only) or "include" (to other addresses too).
   - Do not write passwords or API keys. Anyone can download the files in this folder.
   If config.json is missing or not valid, the site does not open and says why.
   config.example.json holds the values at the time of export.

3. What the API server must do
   - Requests only go under the address you wrote. A redirect is an error, so write the final address.
   - If the API gives the next page as a full address, it must be under the address you wrote. Behind a
     reverse proxy, have the API use its public address.
   - File uploads follow the same rules, including the Location an upload server returns.
   - Sign-in is your API's session cookie. Request values that need a secret are not sent from this site.
   - If the site and the API are at different addresses, the API must allow cross-origin requests (CORS)
     with credentials. Serving both at one address through a reverse proxy is simpler.
   - From a plain HTTP page, browsers do not send cookies to another site: use one address.
     If the site is HTTPS, the API must be HTTPS too.

4. Cache headers
   - index.html, config.json, bundle.json, project/manifest.json : Cache-Control: no-cache
   - assets/, project/parts/, project/assets/ : Cache-Control: public, max-age=31536000, immutable

5. Updating
   Overwrite the files with the new folder's and keep config.json. Copy over any new entry in
   config.example.json. If other files in this folder were edited, exporting into it again stops.

6. Checking the files
   bundle.json lists the size and SHA-256 of every file, except bundle.json itself and config.json.
   If bundle.json has "pending", the export did not finish: export again.

7. Licenses
   licenses/ holds the documents of the bundled fonts and open source software. The right to use fonts
   uploaded by the site's author is the author's to confirm.

8. Example security header (optional)
   Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline';
     img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' https://<API address>
   If the site shows images from another address, add it to img-src.
`}var Q=`1970-01-01T00:00:00.000Z`;async function $(e){let{content:t,runtime:n,checks:r}=e;if(r.blocked.length)throw Error(`BUNDLE_BLOCKED`);let i=t.document,o=i.entries[i.projectId],l=new Map(n.files),u=(e,t)=>{if(l.has(e))throw Error(`BUNDLE_PATH_TWICE:${e}`);l.set(e,t)},d=await c({...t,currentPageId:null},e.readAsset,{revision:i.revision,previousRevision:null,savedAt:Q});for(let[e,t]of d.files)u(`project/${e}`,t);u(`project/manifest.json`,a(d.manifest));let f=new Map(d.manifest.assets.map(e=>[e.hash,`project/${s(e)}`]));l.set(`index.html`,new TextEncoder().encode(X(new TextDecoder().decode(n.files.get(`index.html`)),{title:o.site?.title||t.project.name,site:o.site,assetPath:e=>f.get(e)})));let p={};for(let e of o.apiServerIds??[]){let t=i.entries[e];t?.kind===`apiServer`&&(p[t.key]={baseUrl:t.baseUrl,credentials:t.credentials})}let m=T({formatVersion:1,apiServers:p});u(x,m),u(`README.txt`,new TextEncoder().encode(Z(t.project.name)));let h=await Promise.all([...l].map(([e,t])=>E(e,t)));return{files:l,config:m,serverKeys:Object.keys(p),record:{formatVersion:1,exportedAt:e.exportedAt??new Date().toISOString(),runtime:{buildId:n.buildId},project:{id:i.projectId,name:t.project.name,revision:i.revision},checks:{blocked:0,notices:q(r.notices)},files:h.sort((e,t)=>e.path<t.path?-1:1)}}}var ee=/\.(?:woff2?|png|jpe?g|gif|webp|avif)$/i,te=e=>o([...e.files,[b,e.config],[y,T(e.record)]],{stored:e=>ee.test(e),date:new Date(e.record.exportedAt)});async function ne(a,o){let s=await v(a,o),{content:c}=s,l=[...t(c)],u=await i(l.map(t=>e(t))),d;try{n(()=>r(c,o.runtime.graph.library))}catch(e){d=e instanceof Error?e.message:String(e)}return{content:c,checks:U({content:c,missingAssets:new Set(l.filter(t=>!u.has(e(t)))),outsideFonts:s.outsideFonts,unsetRules:s.unsetRules,...d===void 0?{}:{documentError:d}})}}async function re(e,t={}){let n=await F(_(`/composition/`,window.location.origin),(e,n)=>t.onProgress?.(`runtime`,e,n)),r=await $({...e,runtime:n,readAsset:async e=>{let t=(await i([e])).get(e);return t?{bytes:new Uint8Array(await t.blob.arrayBuffer()),mime:t.mime,ext:t.ext}:null}}),a={files:r.files.size+2,bytes:r.record.files.reduce((e,t)=>e+t.bytes,0),fonts:ae(r,e.content)};return t.folder?{...a,folder:await A(t.folder,r,(e,n)=>t.onProgress?.(`write`,e,n))}:{...a,zip:await te(r)}}var ie={InterVariable:`Inter`,"MonoplexKR-Regular":`Monoplex KR`,PretendardVariable:`Pretendard`};function ae(t,n){let r=new Map((n.fontRegistry?.faces??[]).map(t=>[e(t.source.url)??``,[t.family,t.weight].filter(Boolean).join(` `)]));return t.record.files.filter(({path:e})=>/\.(?:woff2?|ttf|otf)$/i.test(e)).map(({path:e,bytes:t})=>{let n=e.slice(e.lastIndexOf(`/`)+1),i=n.replace(/-[\w-]{8}\.\w+$/,``);return{name:r.get(n.slice(0,64))??ie[i]??i,bytes:t}})}var oe=e=>`${e.replace(/[\\/:*?"<>|\u0000-\u001f]+/g,`-`).trim()||`site`}.delivery.zip`;export{D as a,N as i,re as n,O as o,ne as r,M as s,oe as t};