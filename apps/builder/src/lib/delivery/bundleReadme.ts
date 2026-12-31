/** ADR-356 §10 — `README.txt`: what the customer's server administrator reads. Korean, then English. */
export function bundleReadme(name: string): string {
  return `${name}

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
   기존 config.json 이 비었거나 형식이 잘못되면 같은 폴더에 다시 내보내기 전에 운영 설정을 복구하세요.
   이 폴더의 다른 파일을 직접 고쳐 두면 같은 폴더에 다시 내보낼 때 멈춥니다.

6. 파일 확인
   bundle.json 에 파일마다 크기와 SHA-256 이 있습니다. bundle.json 자신과 config.json 은 목록에 없습니다.
   bundle.json 에 pending 또는 pendingConfig 가 있으면 내보내기가 끝나지 않은 폴더입니다. 다시 내보내세요.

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
   config.example.json. If config.json is empty or invalid, restore the production settings before
   exporting to this folder again. Editing other files in this folder also stops the export.

6. Checking the files
   bundle.json lists the size and SHA-256 of every file, except bundle.json itself and config.json.
   If bundle.json has "pending" or "pendingConfig", the export did not finish. Export again.

7. Licenses
   licenses/ holds the documents of the bundled fonts and open source software. The right to use fonts
   uploaded by the site's author is the author's to confirm.

8. Example security header (optional)
   Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline';
     img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' https://<API address>
   If the site shows images from another address, add it to img-src.
`;
}
