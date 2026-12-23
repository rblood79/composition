# @composition/upload

TUS 1.0으로 파일을 청크 단위로 전송하고 중단한 업로드를 재개한다. 브라우저, JSP/Spring 페이지, Node/Electron에서 사용할 수 있다. [서버 계약](../../docs/reference/upload/server-contract.md) §2에 요청 흐름이, §9에 오류별 재시도 조건이 있다. 설계 배경은 [ADR-201](../../docs/adr/completed/201-large-file-upload-engine-component-server-contract.md)과 [설계 상세](../../docs/adr/design/201-large-file-upload-engine-component-server-contract-breakdown.md)를 참조한다.

## 사용법 — entry 3개

### 1. 코어 (`@composition/upload`)

```ts
import { createUploadQueue } from "@composition/upload";

const queue = createUploadQueue({
  endpoint: "https://example.com/upload/files",
  chunkSize: 8 * 1024 ** 2, // 기본 8 MiB. 서버와 프록시의 요청 상한 이하로 설정한다.
  parallelUploads: 3,
  getHeaders: () => ({
    "X-CSRF-Token": document
      .querySelector("meta[name=_csrf]")!
      .getAttribute("content")!,
  }),
});
queue.subscribe((items) => render(items)); // UploadItemState[] — offset 은 진행 힌트
queue.add(Array.from(input.files!)); // autoProceed 기본 true
queue.pause(id);
queue.resume(id);
queue.cancel(id);
queue.remove(id);
```

Node/Electron 은 `driver: createFetchDriver()` 를 주지 않아도 `XMLHttpRequest` 가 없으면 fetch driver 를 지연 로드한다 (진행률 콜백 없음 — 청크 완료 단위로만 `offset` 이 움직인다).

### 2. React (`@composition/upload/react`, react 는 optional peer)

```tsx
import { useUploadQueue, useUploadItem } from "@composition/upload/react";

function Uploader() {
  const { items, add, pause, resume, cancel, remove, queue } = useUploadQueue({
    endpoint,
    dryRun: uploadDryRun,
  });
  return (
    <>
      <input
        type="file"
        multiple
        onChange={(e) => add(Array.from(e.target.files ?? []))}
      />
      {items.map((it) => (
        <Row key={it.id} item={it} />
      ))}
    </>
  );
}
```

`endpoint` / `protocol` / `dryRun` 이 바뀌면 큐를 새로 만든다 (진행 중 항목 abort). 나머지 옵션은 최초 값 고정.

### 3. Vanilla / IIFE (`@composition/upload/vanilla`, global `CompositionUpload`) — JSP 1줄

```html
<script src="composition-upload.iife.js"></script>
<div id="upload"></div>
<script>
  CompositionUpload.create(document.getElementById("upload"), {
    endpoint: "/app/upload/files",
    protocol: "tus",
    chunkSize: 8 * 1024 * 1024,
    withCredentials: true,
    getHeaders: function () {
      return {
        "X-CSRF-Token": document.querySelector("meta[name=_csrf]").content,
      };
    },
  });
</script>
```

파일 선택 input · 행 목록 (이름 `textContent` · `<progress>` · 상태 · 일시정지/재개/취소 버튼) 을 최소 DOM 으로 그린다. `input` 옵션으로 기존 `<input type=file>` 을 넘길 수 있고 `directory: true` 면 폴더 선택 (`webkitdirectory`).

## 옵션 (`UploadQueueOptions`)

| 옵션                  | 기본값                  | 설명                                                                                                                                                         |
| --------------------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `endpoint`            | 필수                    | TUS 생성 URL. `201 Location`은 이 URL을 기준으로 해석한다.                                                                                                   |
| `protocol`            | `"tus"`                 | `"multipart"`는 FormData 단일 POST로 전송하며 이어 올리기를 지원하지 않는다.                                                                                 |
| `chunkSize`           | 8 MiB                   | PATCH 청크 크기. `Infinity`는 남은 바이트를 한 번에 보낸다. 프록시 시간 초과 시 절반으로 줄이며 하한은 1 MiB다.                                              |
| `parallelUploads`     | 3                       | 동시 전송 파일 수                                                                                                                                            |
| `retryDelays`         | `[0, 1000, 3000, 5000]` | 연속 실패 시 재시도 대기 시간(ms). 소진하면 `error`가 되며 `start(id)`로 다시 시작할 수 있다.                                                                |
| `maxFileSize`         | —                       | `add()`에서 초과 파일을 거부한다. 서버의 `Tus-Max-Size`는 생성 전에 따로 검사한다.                                                                           |
| `headers`             | —                       | 정적 헤더. 프로젝트에 비밀값을 저장하지 않는다.                                                                                                              |
| `getHeaders`          | —                       | 요청마다 동적 헤더를 공급하는 동기 또는 비동기 함수                                                                                                          |
| `withCredentials`     | `true`                  | 쿠키 세션. 교차 출처에서는 서버가 허용한 출처를 명시해야 한다.                                                                                               |
| `autoProceed`         | `true`                  | `add()` 직후 자동 시작                                                                                                                                       |
| `metadata`            | —                       | 자동으로 채우는 `filename`·`filetype`·`relativePath` 외의 추가 키                                                                                            |
| `overridePatchMethod` | `false`                 | `POST + X-HTTP-Method-Override: PATCH`로 전송한다. 일반 PATCH가 405 또는 501을 받으면 한 번 자동 전환한다.                                                   |
| `dryRun`              | `false`                 | 기본 드라이버 대신 진행률 시뮬레이션과 메모리 저장소를 쓴다. Builder의 Preview·Publish에서는 엔드포인트의 `uploadDryRun` 설정을 따르며 그 기본값은 `true`다. |
| `checksum`            | `true`                  | 서버가 광고한 알고리즘 중 sha256, sha1 순으로 선택한다. `crypto.subtle`을 사용할 수 있고 청크가 64 MiB 이하일 때만 보낸다.                                   |
| `requestTimeout`      | 미설정                  | 요청 시간 제한(ms). 초과하면 `E_PROXY_TIMEOUT`이다.                                                                                                          |
| `driver` / `storage`  | 환경에 따라 선택        | 브라우저에서는 XHR과 localStorage, 이들을 사용할 수 없는 환경에서는 fetch와 메모리 저장소를 사용한다.                                                        |

## 에러 코드 (`UploadError.code`)

[오류 정의](src/errors.ts)와 [서버 계약 §9](../../docs/reference/upload/server-contract.md)에서 상태 코드와 재시도 조건을 확인한다. `401`·`403`은 자동 재시도 없이 `E_UNAUTHORIZED`로 종료된다. 인증 상태와 CSRF 토큰을 확인한 뒤 `start(id)`로 재개한다.

## 재개 계약

- fingerprint = `sha256(name|size|lastModified|endpoint)` (폴더 선택은 `relativePath` 가 name 대신). `crypto.subtle` 이 없는 비보안 컨텍스트는 FNV-1a 폴백.
- localStorage 키 `cu:<fingerprint>` 에 `{u: url, e?: expires}` 만 — 파일명·크기·내용 0. 완료·취소·만료 시 삭제, 만료 지난 항목은 읽는 순간 삭제.
- 재개 시 **서버 `Upload-Offset` 이 진실** — `HEAD` 로 묻고 그 offset 부터 다음 청크. 클라이언트 `offset` 은 진행 힌트일 뿐이며 실패하면 committed 로 되돌린다. 새로고침이나 탭 종료 뒤에는 같은 파일을 다시 선택하면 저장된 URL을 조회한다.
- 서버 요구: `Access-Control-Expose-Headers: Location, Upload-Offset, Upload-Length, Upload-Expires, Tus-Resumable, Tus-Extension, Tus-Max-Size, Tus-Checksum-Algorithm` (교차 출처일 때 — 없으면 `Upload-Offset` 을 못 읽어 `E_REJECTED`).

## 상태기계 (sans-I/O)

`reduce(state, event, config) → [state, commands]` (`src/core/protocol`). 브라우저 API 0 — driver/queue 가 `http` / `persist` / `forget` / `wait` / `abort` command 를 실행하고 결과를 이벤트로 되돌린다. 시나리오 corpus (`protocol.test.ts`) 가 Rust 이식 시 대조 기준.

## 검증 (G0 · G1 — 2026-09-17, Chromium 151.0.7922.34 headless, macOS arm64, localhost mock TUS 서버)

| 항목                                    | 결과                                                                                                                                                       |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| G0 first-nail (100MB, XHR)              | 진행률 15 이벤트 (단조) · 단절 2회 (소켓 reset → Chromium 자동 재시도 → 409 → HEAD 50.14MB / 서버 다운 → E_NETWORK → HEAD 75.08MB) · 재전송 합 8MB · 완료  |
| 힙 Δ (4GB × 3, parallel 3, dryRun 아님) | peak Δ 중앙값 **2.22 MB** (상한 64MB) · GC 후 Δ 1.02 MB · 12GB / 11.4s · 재전송 0 (`scripts/results/heap-*.json`)                                          |
| 재개 3경로 (256MB, chunk 8MB)           | 단절 4.06MB · 새로고침 0 · 탭 종료 0 — 전부 ≤ 8MB, creation 1회 (`scripts/results/resume-*.json`)                                                          |
| 크기                                    | core+tus 초기 청크 **5,852 B gz** (상한 6,144) · react entry 6,064 · IIFE **8,068 B gz** (상한 10,240) · 지연 청크 dry-run 666 / fetch 451 / multipart 470 |
| 적합성 스위트 (mock)                    | 31 + 공격 corpus 18 + 상태기계 22 + 표 4 + 경계 3 + 크기 1 = 79 PASS                                                                                       |
| tusd v2.10.1 대조군                     | 8/8 PASS — tusd 는 `checksum` 미광고 (헤더 미전송 확인) · 409 에 `Upload-Offset` 없음 (HEAD 경로) · metadata 검증 없음 (id 저장)                           |

재현: `node scripts/live.mjs g0` · `node scripts/live.mjs heap` · `node scripts/live.mjs resume` (sparse 파일 + Playwright Chromium) · `pnpm measure:size` · `TUSD_BIN=… pnpm test src/tusd.conformance.test.ts`.

## 비스코프

cloud 어댑터 (대상 서비스가 저장소에서 소거돼 oracle 없음 — review round 1) · `s3-multipart` / resumable.js 호환 어댑터 · 전체 파일 해시 · 압축 전송.
