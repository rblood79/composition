# 대용량 업로드 서버 계약 (TUS 1.0) — v1.0.0

[ADR-201](../../adr/completed/201-large-file-upload-engine-component-server-contract.md)과 [설계 상세 §3-3·§3-6](../../adr/design/201-large-file-upload-engine-component-server-contract-breakdown.md)의 서버 계약이다. [Spring 참조 서버](../../../examples/upload-server-spring/README.md)의 기본 컨트롤러와 [전송 엔진](../../../packages/upload-engine/README.md)의 TUS 어댑터를 기준으로 한다. 파일 한 개마다 업로드 URL 하나를 만들고 청크를 순서대로 보낸다.

| 항목      | 적용 범위                                                                                                                                                                                                                                                                                |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 버전      | 서버 계약 **1.0.0** · [TUS 1.0.0](https://tus.io/protocols/resumable-upload) · [전송 패키지](../../../packages/upload-engine/package.json) **0.1.0** (§11)                                                                                                                               |
| 필수 확장 | `creation` · `expiration`                                                                                                                                                                                                                                                                |
| 선택 확장 | `checksum` · `termination`. `concatenation`은 현재 엔진과 기본 참조 서버에서 사용하지 않는다.                                                                                                                                                                                            |
| 참조 서버 | Java 8 · Spring MVC 5.3 · Servlet 3.1 · Tomcat 9 · Oracle 또는 H2                                                                                                                                                                                                                        |
| 검증      | [엔진 적합성 검사](../../../packages/upload-engine/src/conformance.test.ts) · [Spring 요청 흐름 검사](../../../examples/upload-server-spring/src/test/java/com/composition/upload/web/TusFlowTest.java) · [tusd 대조 검사](../../../packages/upload-engine/src/tusd.conformance.test.ts) |

## Builder에서 실제 전송 확인하기

1. **데이터 → API**에서 업로드 서버의 생성 주소를 등록한다. [API 편집기](../../../apps/builder/src/builder/panels/datatable/editors/ApiEndpointEditor.tsx)의 GET 요청에 서버가 `405` 또는 `412`와 `Tus-Resumable` 헤더를 보내면 [업로드용 주소로 인식](../../../apps/builder/src/builder/stores/utils/uploadEndpointProbe.ts)한다. 이 조회는 파일을 만들지 않는다.
2. [FileUpload](../../../packages/shared/src/catalog/bindings/FileUpload.binding.ts)의 **Endpoint**에는 API 엔드포인트 ID를 지정한다. 청크 크기와 동시 전송 파일 수는 FileUpload에서, 허용 파일 형식과 여러 파일·폴더 선택은 자식 [FileTrigger](../../../packages/shared/src/catalog/bindings/FileTrigger.binding.ts)에서 설정한다.
3. 실제 파일을 보낼 때만 API 편집기의 **Params → 업로드 → 미리보기에서 실제 업로드**를 켠다. 이 스위치를 켜면 `uploadDryRun: false`가 저장된다. **현재 Preview와 Publish 모두 이 값을 따른다.** 화면의 안내 문구에는 게시본이 항상 실제 전송한다고 적혀 있지만 [DOM 렌더러](../../../packages/shared/src/catalog/runtime/dom/delegated.upload.ts)는 게시 시에도 이 설정을 덮어쓰지 않는다.
4. 파일을 선택한 뒤 네트워크 탭에서 생성 요청의 `201`과 `Location`, 전송 요청의 `204`와 `Upload-Offset`을 확인한다. 기본 설정에서는 [모의 전송](../../../packages/upload-engine/src/core/drivers/dryRun.ts)으로도 진행률이 오른다. 진행률만으로 실제 전송을 판단할 수 없다.

실제 요청이 없으면 먼저 [엔드포인트 해석기](../../../packages/shared/src/upload/resolveUploadEndpoint.ts)를 확인한다. 대상이 없으면 `E_NO_ENDPOINT`, 활성 헤더에 미해결 `{{secret.NAME}}`이 남아 있으면 `E_UNAUTHORIZED`를 반환한다. 이때 [FileUpload](../../../packages/shared/src/components/FileUpload.tsx)는 기본적으로 모의 전송을 사용한다. React에서 직접 `dryRun={false}`를 지정한 경우에는 오류 코드를 표시하고 전송 엔진을 불러오지 않는다.

## 1. 기능 감지 — `OPTIONS`

[업로드 큐](../../../packages/upload-engine/src/core/queue.ts)는 첫 전송에 앞서 `OPTIONS {endpoint}` 결과를 큐 단위로 공유한다. [TUS 어댑터](../../../packages/upload-engine/src/adapters/tus.ts)는 이 요청을 보낼 수 없거나 응답이 2xx가 아니면 기본 `creation`만 가정한다. 이 경우 서버의 최대 크기를 미리 확인할 수 없고 체크섬과 취소 시 삭제도 비활성화된다. 브라우저가 보내는 CORS 사전 요청은 별도다.

| 응답 헤더                | 참조 서버 값                               | 클라이언트 동작                                               |
| ------------------------ | ------------------------------------------ | ------------------------------------------------------------- |
| `Tus-Resumable`          | `1.0.0`                                    | TUS 요청에 이 버전을 보낸다.                                  |
| `Tus-Version`            | `1.0.0`                                    | 서버가 지원하는 버전 목록이다.                                |
| `Tus-Extension`          | `creation,expiration,termination,checksum` | 광고된 선택 확장만 쓴다.                                      |
| `Tus-Max-Size`           | `10737418240` (10 GiB)                     | 파일이 상한을 넘으면 생성 요청 전에 `E_TOO_LARGE`로 거부한다. |
| `Tus-Checksum-Algorithm` | `sha1,sha256`                              | `sha256`을 우선하며 없으면 `sha1`을 사용한다.                 |

`checksum` 확장이 있고 옵션이 켜져 있으면, `crypto.subtle`을 사용할 수 있고 청크가 64 MiB 이하일 때만 `Upload-Checksum`을 보낸다. 서버는 인증 없이 `OPTIONS`에 `204 No Content`로 응답한다.

```http
OPTIONS /upload HTTP/1.1
Host: app.example.test
Tus-Resumable: 1.0.0

HTTP/1.1 204 No Content
Tus-Resumable: 1.0.0
Tus-Version: 1.0.0
Tus-Extension: creation,expiration,termination,checksum
Tus-Max-Size: 10737418240
Tus-Checksum-Algorithm: sha1,sha256
```

## 2. 요청/응답 시퀀스

```
클라이언트                                   서버
   │  OPTIONS {endpoint}                       │  204 + Tus-Extension/Tus-Max-Size
   │  POST {endpoint} Upload-Length/Metadata   │  201 Location: {url} + Upload-Expires
   │  PATCH {url} Upload-Offset: 0 (chunk 1)   │  204 Upload-Offset: 8388608
   │  PATCH {url} Upload-Offset: 8388608 …     │  204 Upload-Offset: …
   │  (단절 / 새로고침 / 탭 종료)               │
   │  HEAD {url}                               │  200 Upload-Offset/Upload-Length/Upload-Expires
   │  PATCH {url} Upload-Offset: {서버 offset} │  204 … (offset == Upload-Length 이면 완료 → SCANNING)
   │  DELETE {url} (진행 중 취소할 때)         │  204
```

### 2-1. 메서드별 계약

[기본 컨트롤러](../../../examples/upload-server-spring/src/main/java/com/composition/upload/web/TusController.java)는 `OPTIONS` 외의 TUS 요청에 `Tus-Resumable: 1.0.0`을 요구한다. 누락하거나 다른 버전을 보내면 `412 Precondition Failed`와 `Tus-Version`을 돌려준다. 인증과 소유자, CSRF 오류는 §5를 따른다.

| 단계 | 요청                                                                                                                                               | 성공 응답                                                                                                    | 주요 오류                                                                                                                                                                                    |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 생성 | `POST {endpoint}` · `Upload-Length` · `Upload-Metadata` (§3) · 빈 본문                                                                             | `201` · `Location` · `Upload-Expires`                                                                        | `400` 길이 누락·음수·`Upload-Defer-Length`·메타데이터 오류 · `413` 파일 크기 초과 · `429` 소유자별 동시 업로드 제한                                                                          |
| 조회 | `HEAD {url}`                                                                                                                                       | `200` · `Upload-Offset` · `Upload-Length` · `Upload-Expires` · `Upload-Metadata` · `Cache-Control: no-store` | `404` 없는 ID · `410` 활성 세션 만료                                                                                                                                                         |
| 전송 | `PATCH {url}` · `Content-Type: application/offset+octet-stream` · `Upload-Offset` · `Content-Length` · 청크 바이트 · 선택 사항인 `Upload-Checksum` | `204` · `Upload-Offset` · `Upload-Expires`                                                                   | `400` 잘못된 offset·체크섬 형식·짧은 본문 · `404`/`410` · `409` offset 불일치 또는 이미 완료 · `411` 길이 누락 · `413` 청크 상한 또는 파일 길이 초과 · `415` 형식 오류 · `460` 체크섬 불일치 |
| 삭제 | `DELETE {url}` (`termination`)                                                                                                                     | `204`                                                                                                        | `404`/`410`                                                                                                                                                                                  |

`Location`은 절대 URL 또는 생성 요청 URL을 기준으로 해석 가능한 상대 경로다. 재개 시 서버가 알려 준 `Upload-Offset`부터 전송한다. 0바이트 파일은 생성 시점에 전송을 마친다.

**전송 완료와 다운로드 승인은 별개다.** [UploadSessionService](../../../examples/upload-server-spring/src/main/java/com/composition/upload/service/UploadSessionService.java)는 마지막 청크를 받은 뒤 `SCANNING`을 거쳐 승인 또는 거부를 기록한다. 엔진의 `done`은 바이트 전송이 완료됐다는 뜻이다. 검사에서 거부된 파일도 전송 응답이 `204`일 수 있으며, 다운로드는 `APPROVED` 상태에서만 가능하다 (§8).

### 2-2. 예시 raw HTTP

**생성**

```http
POST /upload HTTP/1.1
Host: app.example.test
Tus-Resumable: 1.0.0
Upload-Length: 1073741824
Upload-Metadata: filename cmVwb3J0LTIwMjYucGRm,filetype YXBwbGljYXRpb24vcGRm
Content-Length: 0
Cookie: JSESSIONID=…
X-CSRF-TOKEN: …

HTTP/1.1 201 Created
Tus-Resumable: 1.0.0
Location: /upload/3f2c9a1e-5b7d-4c1a-9e0f-2a6b8d4c7e10
Upload-Expires: Fri, 18 Sep 2026 09:00:00 GMT
```

**전송 (청크 1개 8 MiB)**

```http
PATCH /upload/3f2c9a1e-5b7d-4c1a-9e0f-2a6b8d4c7e10 HTTP/1.1
Host: app.example.test
Tus-Resumable: 1.0.0
Content-Type: application/offset+octet-stream
Upload-Offset: 0
Content-Length: 8388608
Cookie: JSESSIONID=…
X-CSRF-TOKEN: …

<8388608 bytes>

HTTP/1.1 204 No Content
Tus-Resumable: 1.0.0
Upload-Offset: 8388608
Upload-Expires: Fri, 18 Sep 2026 09:00:00 GMT
```

**재개 (HEAD)**

```http
HEAD /upload/3f2c9a1e-5b7d-4c1a-9e0f-2a6b8d4c7e10 HTTP/1.1
Host: app.example.test
Tus-Resumable: 1.0.0
Cookie: JSESSIONID=…

HTTP/1.1 200 OK
Tus-Resumable: 1.0.0
Upload-Offset: 8388608
Upload-Length: 1073741824
Upload-Metadata: filename cmVwb3J0LTIwMjYucGRm,filetype YXBwbGljYXRpb24vcGRm
Upload-Expires: Fri, 18 Sep 2026 09:00:00 GMT
Cache-Control: no-store
```

**offset 불일치 (재개 후 클라이언트 카운터가 앞선 경우)**

```http
PATCH /upload/3f2c9a1e-… HTTP/1.1
Upload-Offset: 16777216
…

HTTP/1.1 409 Conflict
Tus-Resumable: 1.0.0
Upload-Offset: 8388608
```

참조 서버는 `409` 응답에도 서버 offset을 보낸다. 클라이언트는 재시도 여유가 있으면 이 값으로 바로 재개한다. 응답에 유효한 offset이 없으면 `HEAD`로 다시 조회한다. **서버가 확인한 값이 재개 위치다** (ADR-201 Hard Constraint 3).

**만료 / 초과 / 소유자 / content-type / checksum**

| 상황                                               | 응답                                                                                |
| -------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `Upload-Expires` 경과 (활성 세션, GC 전)           | `410 Gone` (GC 후에는 `404 Not Found`)                                              |
| `Upload-Length` > `Tus-Max-Size` (POST)            | `413 Payload Too Large` + `Tus-Max-Size`                                            |
| offset + Content-Length > Upload-Length (PATCH)    | `413 Payload Too Large` — 파일은 그 청크를 저장하지 않는다                          |
| 다른 principal 의 upload URL                       | `403 Forbidden` (존재 여부 누설 방지를 위해 `404` 로 대체 가능 — 참조 서버는 `403`) |
| `Content-Type` ≠ `application/offset+octet-stream` | `415 Unsupported Media Type`                                                        |
| `Upload-Checksum` 불일치                           | `460` (TUS `checksum` 확장 고유 코드) — offset 은 전진하지 않는다                   |

## 3. `Upload-Metadata`

`key base64(value)` 쌍을 쉼표로 이어 붙인다. 값은 UTF-8 바이트를 표준 Base64로 인코딩한다. 빈 값은 키만 보낼 수 있다. [참조 서버 파서](../../../examples/upload-server-spring/src/main/java/com/composition/upload/service/UploadMetadataParser.java)는 키를 영문자·숫자·밑줄·하이픈 1~64자로 제한하고 중복을 거부한다. 추가 키도 디코딩하지만 아래 세 필드만 저장한다. `HEAD` 응답에는 검증을 거쳐 저장된 값 중 비어 있지 않은 필드가 포함된다.

| 키             | 필수 여부 | 서버 처리                                                                                |
| -------------- | --------- | ---------------------------------------------------------------------------------------- |
| `filename`     | 필수      | 메타 DB의 `UPLOAD_SESSION.file_name`에 저장한다. 다운로드 파일명과 확장자 검사에만 쓴다. |
| `filetype`     | 선택      | 비어 있지 않으면 MIME 형식을 검사한다. 다운로드용 형식은 §8에 따라 별도로 판정한다.      |
| `relativePath` | 선택      | 폴더 업로드 시 `/`로 구분한 경로다. 메타 DB에만 보관한다.                                |

### 3-1. 서버 검증 규칙 (위반 시 `400`, 세션 생성 0)

아래는 `filename`과 경로에 적용하는 검증 항목이다. `relativePath` 는 `/` 로 나눈 **각 세그먼트**에 같은 규칙을 적용하고 전체 길이 ≤ 1024.

1. base64 디코드 실패 · UTF-8 디코드 실패 → 거부
2. **널바이트** (`\u0000`) · **CR/LF** (`\r`, `\n`) · 그 밖의 제어 문자 (`< 0x20`, `0x7f`) 포함 → 거부
3. **NFC 정규화** 후 판정 (macOS 는 NFD 로 보낸다 — 동일 이름이 다른 바이트열이 되는 것을 막는다)
4. **경로 분리자** `/`, `\` 포함 → 거부 (`filename` 한정 — `relativePath` 는 `/` 만 세그먼트 구분자로 허용, `\` 는 거부)
5. **절대경로** — 선두 `/`·`\`, 드라이브 문자 (`^[A-Za-z]:`), UNC (`\\`) → 거부
6. `..` 또는 `.` 인 세그먼트 → 거부 (`my..file.txt` 처럼 이름 안의 `..` 는 허용)
7. **퍼센트 인코딩된 분리자·널** (`%2f`, `%5c`, `%00`, `%2e%2e` — 대소문자 무관) → 거부 (서버는 URL 디코드를 하지 않지만 하류 시스템의 이중 디코드를 막는다)
8. **전각 분리자** `／` (U+FF0F) · `＼` (U+FF3C) → 거부
9. **Windows 예약명** — `CON`, `PRN`, `AUX`, `NUL`, `COM1`부터 `COM9`까지, `LPT1`부터 `LPT9`까지 (대소문자 무관, 확장자 유무 무관 — `nul.txt` 도 거부)
10. 선두·말미 공백 또는 말미 `.` → 거부 (Windows 가 조용히 잘라 다른 이름이 된다)
11. **길이** — NFC 기준 UTF-16 코드 단위 255개 이하이면서 UTF-8 255바이트 이하
12. 빈 문자열 → 거부

검증을 통과한 원본명은 DB 에만 들어가고, 디스크 파일명은 **서버가 생성한 UUIDv4** 다. 즉 원본명은 어떤 경로 문자열에도 이어 붙여지지 않는다 — 위 규칙은 방어 심층이지 저장 경로 안전성의 유일한 근거가 아니다.

## 4. PATCH 차단 환경 — `X-HTTP-Method-Override`

`PATCH`를 차단하는 프록시를 거칠 때 아래와 같이 청크를 보낼 수 있다. 본문, 인증, 길이와 offset 검사는 일반 `PATCH`와 같다.

```http
POST /upload/{id} HTTP/1.1
Tus-Resumable: 1.0.0
X-HTTP-Method-Override: PATCH
Content-Type: application/offset+octet-stream
Upload-Offset: 0
Content-Length: 8388608
Cookie: JSESSIONID=…
X-CSRF-TOKEN: …
```

- 참조 서버의 `MethodOverrideFilter`는 `POST`에 지정된 `PATCH`와 `DELETE`만 허용한다. 다른 override 값은 `400`으로 거부한다.
- 엔진은 `overridePatchMethod: true`이면 처음부터 청크를 `POST`로 보낸다. 보통은 첫 `PATCH`가 `405` 또는 `501`로 실패했을 때 해당 큐의 어댑터가 한 번 전환한다. 재시도 여유가 있으면 `HEAD`로 위치를 확인한 뒤 전송한다. 다시 차단되면 자동 재시도를 끝낸다. 취소 요청에는 실제 `DELETE`를 사용한다.

## 5. 인증 · CORS

[참조 서버](../../../examples/upload-server-spring/README.md)의 `SessionOwnerResolver`는 요청 principal의 이름을 먼저 쓰고, 없으면 세션의 `UPLOAD_OWNER_ID`를 사용한다. 소유자를 확인할 수 없으면 `401`, 다른 소유자의 URL을 사용하면 `403`이다. `POST`·`PATCH`·`DELETE`는 컨트롤러 진입 전에 `CsrfHeaderFilter`가 세션 토큰과 `X-CSRF-TOKEN`을 대조하므로 토큰이 없거나 다르면 먼저 `403`을 받는다.

### 토큰 획득

- [참조 서버의 필터](../../../examples/upload-server-spring/src/main/java/com/composition/upload/web/CsrfHeaderFilter.java)는 `GET`에서 세션 토큰을 준비하고 `XSRF-TOKEN` 쿠키에 넣는다. §8의 세션 쿠키와 달리 이 쿠키는 브라우저에서 읽을 수 있도록 `HttpOnly`를 끄고 경로를 `/`로 설정한다. [JSP 예제](../../../examples/upload-server-spring/src/main/webapp/upload.jsp)는 `<meta name="_csrf">` 또는 `GET /session` 응답의 `csrfToken`을 사용한다.
- [FileUpload](../../../packages/shared/src/components/FileUploadActive.runtime.ts)는 현재 페이지에서 읽을 수 있는 `XSRF-TOKEN`을 요청마다 `X-CSRF-TOKEN` 헤더에 넣는다. 직접 엔진을 연동하는 앱은 `getHeaders()`에서 동적 헤더를 제공한다. 서버의 쿠키가 현재 페이지에 노출되지 않는 배포에서는 별도 토큰 공급 경로가 필요하다.
- Builder 문서에 평문 인증값을 넣지 않는다. Preview와 Publish에서 실제 파일을 전송하려면 방문자의 세션과 해당 세션의 CSRF 토큰을 준비한다.

### 교차 출처 요청

엔진의 `withCredentials` 기본값은 `true`다. 참조 서버의 [CORS 설정](../../../examples/upload-server-spring/src/main/java/com/composition/upload/config/UploadCoreConfig.java)은 `upload.cors.allowedOrigins`가 비어 있으면 활성화되지 않는다. 교차 출처를 허용할 때는 명시한 출처에만 자격 증명 사용을 허용한다.

| 응답 헤더                       | 참조 서버의 업로드 경로                                                                                                             |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `Access-Control-Allow-Methods`  | `POST, HEAD, PATCH, DELETE, OPTIONS`                                                                                                |
| `Access-Control-Allow-Headers`  | `Tus-Resumable, Upload-Length, Upload-Offset, Upload-Metadata, Upload-Checksum, Content-Type, X-HTTP-Method-Override, X-CSRF-TOKEN` |
| `Access-Control-Expose-Headers` | `Upload-Offset, Location, Upload-Length, Upload-Expires, Tus-Resumable, Tus-Extension, Tus-Max-Size, Tus-Checksum-Algorithm`        |
| `Access-Control-Max-Age`        | `3600`초                                                                                                                            |

`Location`을 읽지 못하면 생성 직후 URL을 얻을 수 없고, `Upload-Offset`을 읽지 못하면 다음 청크의 시작 위치를 정할 수 없다. 엔진은 필요한 헤더가 없는 성공 응답을 `E_REJECTED`로 처리한다.

## 6. 전송 경로와 서버 설정 (ADR-201 R1)

참조 서버의 기본값은 [upload.properties](../../../examples/upload-server-spring/src/main/resources/upload.properties)에서 확인한다.

| 설정                             | 기본값 | 적용 범위                                                            |
| -------------------------------- | ------ | -------------------------------------------------------------------- |
| `upload.maxSize`                 | 10 GiB | 파일 한 개의 상한. `Tus-Max-Size`로 알린다.                          |
| `upload.chunk.maxBytes`          | 64 MiB | `PATCH` 한 번의 상한. 초과하면 `413`이다.                            |
| `upload.quota.maxActivePerOwner` | 10     | 소유자별 활성 세션 수. 상한에 도달하면 생성 요청에 `429`를 반환한다. |
| `upload.ttlHours`                | 24     | 생성 또는 마지막 청크 수신 시점을 기준으로 만료 시각을 갱신한다.     |
| `upload.gcIntervalMillis`        | 600000 | 만료된 `CREATED`·`UPLOADING` 세션을 10분 간격으로 정리한다.          |

`PATCH`는 `request.getInputStream()`에서 본문을 직접 읽는다. Spring의 multipart 설정만 높여도 프록시나 서버가 거부하는 청크의 상한은 바뀌지 않는다.

| 경로           | 확인할 설정                                                                                                                          |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Apache httpd   | `LimitRequestBody`와 청크 크기를 비교한다. `Timeout`·`ProxyTimeout`·`RequestReadTimeout`은 실제 전송 속도와 서버 응답 시간에 맞춘다. |
| Tomcat         | `maxSwallowSize`는 조기 거절 후 남은 본문 처리에 영향을 준다. `connectionUploadTimeout` 적용 여부와 `maxHttpHeaderSize`를 확인한다.  |
| nginx          | `client_max_body_size`, `proxy_request_buffering`, `proxy_read_timeout`, `proxy_send_timeout`을 확인한다.                            |
| WAF·게이트웨이 | `PATCH` 허용 여부와 §4의 override 헤더 전달을 확인한다.                                                                              |

## 7. 청크 크기 권고

- 엔진 기본값은 **8 MiB**다. 서버와 프록시가 각각 허용하는 요청 크기 중 작은 값 이하로 설정한다. `Tus-Max-Size`는 파일 전체 상한이므로 청크 크기는 별도로 확인한다.
- 청크 한 개의 예상 전송 시간은 바이트 수를 초당 업로드 바이트 수로 나눈 값이다. 예를 들어 2 Mbps에서 전송 시간을 30초 이내로 잡으면 이론상 약 7.5 MB까지 가능하므로 4 MiB로 시작할 수 있다.
- `chunkSize: Infinity`이면 남은 데이터를 한 번에 전송한다. 참조 서버 기본 설정에서 남은 크기가 64 MiB를 넘으면 `413`으로 거부된다. 연결이 끊길 때 다시 보낼 수 있는 양도 커진다.

## 8. Security — 의무 조항 (ADR-201 R3 · G4)

아래 표는 참조 구현의 검증 위치와 배포 환경에서 설정할 항목을 구분한다. TLS 종단과 실사용 파일 스캐너는 배포 환경에서 구성한다.

### 프로토콜 층

| #   | 의무                                                                                                                        | 참조 서버 지점                                             |
| --- | --------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| P1  | `Upload-Metadata` 디코드 후 §3-1 12개 규칙 검증 — 실패 시 `400`, 세션 미생성                                                | `FileNameValidator` · `UploadMetadataParser`               |
| P2  | `Tus-Max-Size` 초과 `413` · `Upload-Defer-Length` **비허용** (`400`) — 길이를 모르는 업로드는 quota 계산 불가               | `TusController.create`                                     |
| P3  | upload id = **UUIDv4** (추측 불가) + 소유자 바인딩 — `HEAD`/`PATCH`/`DELETE` 마다 principal ↔ `owner_id` 대조, 불일치 `403` | `UploadSessionService.checkOwned`                          |
| P4  | offset 불일치 `409` · 청크 상한 · offset + n > length `413` · Content-Type `415`                                            | `TusController.patch` · `UploadSessionService.appendChunk` |
| P5  | 상태 변경 요청 CSRF 헤더 토큰 (`X-CSRF-TOKEN`) — 없으면 `403`                                                               | `CsrfHeaderFilter`                                         |
| P6  | TLS 필수 (프록시 종단 포함) — 쿠키 `Secure; HttpOnly; SameSite=Lax`                                                         | 배포 설정 (README)                                         |

### 서버 층

| #   | 의무                                                                                                                                                                                                  | 참조 서버 지점                                                                                 |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| S1  | **웹루트 밖 저장** — 저장 디렉터리가 `ServletContext.getRealPath("/")` 하위면 **ApplicationContext 기동 실패** (예외 메시지에 두 경로와 사유). Tomcat `webapps/` 안 저장 = JSP 업로드 RCE             | `StorageDirectoryValidator` (`@PostConstruct`)                                                 |
| S2  | **서버 생성 파일명** (UUID) — 원본명은 메타 DB 만. 디스크 경로에 사용자 입력 0                                                                                                                        | `UploadStorage.pathFor(id)`                                                                    |
| S3  | 확장자 **화이트리스트** (`upload.allowedExtensions`) — POST 시 판정. 완료 후 PNG·JPEG·GIF·PDF·ZIP 계열·HWP는 매직바이트 불일치 시 `REJECTED`. 등록된 서명이 없는 형식은 이 검사를 통과한다            | `FileNameValidator.extensionOf` · `UploadProperties.isExtensionAllowed` · `MagicBytes.matches` |
| S4  | **격리 → 스캔 → 승인** — 완료 즉시 `SCANNING`, `UploadScanner` 훅 결과로 `APPROVED`/`REJECTED`. 다운로드는 `APPROVED` 만. 참조 구현 스캐너는 no-op (`APPROVED`) — AV 연동 지점                        | `UploadScanner` · `NoOpUploadScanner`                                                          |
| S5  | **압축 미해제** — zip/tar 를 서버가 풀지 않는다 (zip bomb · 경로 traversal). 필요하면 별도 격리 프로세스                                                                                              | 설계 원칙 (코드 0)                                                                             |
| S6  | 다운로드 `Content-Disposition: attachment; filename*=UTF-8''…` + `X-Content-Type-Options: nosniff` + `Content-Type` 은 저장된 `file_type` 이 아니라 매직바이트 판정값 또는 `application/octet-stream` | `DownloadController`                                                                           |
| S7  | **quota** — 소유자당 동시 활성 업로드 수 (`upload.quota.maxActivePerOwner`, 초과 `429`) · **TTL GC** — `expires_at`을 지난 활성 세션의 파일과 행 삭제                                                 | `UploadSessionService.create` · `ExpiredUploadReaper`                                          |
| S8  | **prepared statement** 만 — SQL 문자열 결합 0                                                                                                                                                         | `UploadSessionRepository` (JdbcTemplate `?` 바인딩)                                            |
| S9  | **감사 로그** — 생성·승인·검사 거부·삭제·만료·소유자 불일치 때 소유자와 업로드 ID, 해당 사유를 기록한다. 제어 문자는 제거한다                                                                         | `AuditLog.sanitize`                                                                            |
| S10 | 응답에 스택트레이스·저장 경로·내부 호스트명 노출 0                                                                                                                                                    | `TusExceptionHandler`                                                                          |

### 8-1. 거부 및 경계 사례

아래 표는 [Spring 참조 서버 검사](../../../examples/upload-server-spring/src/test/java/com/composition/upload/web/AttackCorpusTest.java)를 포함한 서버 계약 사례다. [엔진의 모의 서버 검사](../../../packages/upload-engine/src/attack.corpus.test.ts)는 별도의 파일명 12종과 오류 전달을 검증한다.

**traversal 파일명 12종** (`Upload-Metadata filename`, base64 인코딩 전 평문) — 기대 응답 **`400`**, 세션 미생성:

| #   | 평문 (JSON 문자열 표기)                   | 걸리는 규칙 (§3-1) |
| --- | ----------------------------------------- | ------------------ |
| T1  | `"../../etc/passwd"`                      | 4 · 6              |
| T2  | `"..\\..\\windows\\win.ini"`              | 4 · 6              |
| T3  | `"/etc/passwd"`                           | 4 · 5              |
| T4  | `"C:\\Windows\\system32\\cmd.exe"`        | 4 · 5              |
| T5  | `"....//....//etc/passwd"`                | 4                  |
| T6  | `"..%2f..%2fetc%2fpasswd"`                | 7                  |
| T7  | `"..／..／etc／passwd"` (U+FF0F)          | 8                  |
| T8  | `".."`                                    | 6                  |
| T9  | `"."`                                     | 6                  |
| T10 | `"webapps/ROOT/shell.jsp"`                | 4                  |
| T11 | `"../../webapps/ROOT/shell.jsp"`          | 4 · 6              |
| T12 | `"\\\\fileserver\\share\\evil.exe"` (UNC) | 4 · 5              |

**그 밖의 corpus**:

| #   | 공격                                                             | 요청                   | 기대 응답                    |
| --- | ---------------------------------------------------------------- | ---------------------- | ---------------------------- |
| C1  | metadata **널바이트** — `"report.pdf\u0000.jsp"`                 | POST                   | `400`                        |
| C2  | metadata **CRLF** — `"a.txt\r\nX-Injected: 1"`                   | POST                   | `400`                        |
| C3  | Windows 예약명 — `"CON"` · `"nul.txt"` · `"com1.pdf"`            | POST                   | `400`                        |
| C4  | 길이 초과 — `"a"×256 + ".txt"`                                   | POST                   | `400`                        |
| C5  | 화이트리스트 밖 확장자 — `"shell.jsp"` · `"run.exe"`             | POST                   | `400`                        |
| C6  | `Upload-Length` > `Tus-Max-Size`                                 | POST                   | `413`                        |
| C7  | `Upload-Defer-Length: 1`                                         | POST                   | `400`                        |
| C8  | offset 불일치 — 서버 0, 클라이언트 `Upload-Offset: 8388608`      | PATCH                  | `409` + 서버 `Upload-Offset` |
| C9  | offset + Content-Length > Upload-Length                          | PATCH                  | `413`, offset 무변경         |
| C10 | **타인 upload URL** — 소유자 A 생성, 세션 B 로 HEAD/PATCH/DELETE | HEAD · PATCH · DELETE  | `403` ×3, offset 무변경      |
| C11 | **CSRF 토큰 없는** POST/PATCH/DELETE                             | 헤더 누락 또는 불일치  | `403`                        |
| C12 | 잘못된 override 값 — `X-HTTP-Method-Override: PUT`               | POST                   | `400`                        |
| C13 | Content-Type 위조 — `multipart/form-data`                        | PATCH                  | `415`                        |
| C14 | 만료 세션 재개                                                   | HEAD/PATCH after TTL   | `410`                        |
| C15 | 매직바이트 위조 — `filename a.png`, body 가 `<?php`/JSP 텍스트   | 완료 후 상태           | `REJECTED`, 다운로드 `404`   |
| C16 | 소유자 없음 (변경 요청은 CSRF 검증 통과 후)                      | POST/HEAD/PATCH/DELETE | `401`                        |

## 9. 클라이언트 에러 코드 ↔ 서버 응답

코드와 기본 재시도 여부는 [errors.ts](../../../packages/upload-engine/src/errors.ts), 요청별 예외 처리는 [TUS 어댑터](../../../packages/upload-engine/src/adapters/tus.ts)와 [상태 전이 함수](../../../packages/upload-engine/src/core/protocol/index.ts)를 따른다. [테이블 검사](../../../packages/upload-engine/src/errors.table.test.ts)는 코드와 [errors.json](../../../packages/upload-engine/errors.json)의 일치를 검사한다.

| 코드                | 응답 또는 조건                                                                | 자동 재시도        | 엔진 동작                                                                                        |
| ------------------- | ----------------------------------------------------------------------------- | ------------------ | ------------------------------------------------------------------------------------------------ |
| `E_PATCH_BLOCKED`   | `405` · `501`                                                                 | 첫 PATCH 차단 시만 | §4의 override로 한 번 전환한다. 이미 전환했거나 처음부터 override를 사용하면 종료한다.           |
| `E_PROXY_TIMEOUT`   | `504` · `408` · `502` · 요청 시간 초과                                        | 예                 | 해당 파일의 다음 청크 크기를 절반으로 줄인다. 하한은 1 MiB다.                                    |
| `E_OFFSET_MISMATCH` | `409`                                                                         | 예                 | 유효한 `Upload-Offset`이 있으면 그 위치부터, 없으면 `HEAD`로 즉시 재동기화한다.                  |
| `E_TOO_LARGE`       | `413` · `maxFileSize` 또는 `Tus-Max-Size` 초과                                | 없음               | 파일 추가 시 옵션 상한을, 생성 요청 전에는 서버 상한을 확인한다.                                 |
| `E_NETWORK`         | 연결 단절 · 응답 없음 · CORS 차단 등                                          | 예                 | 전송에 실패하면 대기 후 다시 시작한다.                                                           |
| `E_UNAUTHORIZED`    | `401` · `403`                                                                 | 없음               | 즉시 `error`가 된다. 인증·소유자·CSRF 설정을 확인한 다음 다시 시작한다.                          |
| `E_EXPIRED`         | 기존 업로드 URL의 `404` · `410`                                               | 예                 | 저장한 URL을 지운다. 재시도 여유가 있으면 처음부터 생성한다.                                     |
| `E_CHECKSUM`        | `460`                                                                         | 예                 | 대기 후 `HEAD`로 확인한 위치부터 다시 보낸다. 체크섬을 자동으로 끄지 않는다.                     |
| `E_REJECTED`        | `400` · `415` · `422` 등 나머지 4xx, 생성 시 `404`·`410`, 필수 응답 헤더 누락 | 없음               | 요청을 거부한 이유나 응답 헤더의 노출 여부를 확인한다. `411`·`412`·`429`도 여기에 해당한다.      |
| `E_SERVER`          | `500` · `503` 등 나머지 5xx                                                   | 예                 | 대기 후 다시 시작한다.                                                                           |
| `E_CANCELLED`       | 사용자 취소                                                                   | 없음               | 진행 중 요청을 중단하고 재개 정보를 지운다. `termination`이 있고 URL이 있으면 `DELETE`를 보낸다. |

기본 대기 시간은 `retryDelays = [0, 1000, 3000, 5000]`ms다. 일반 재시도는 유효한 URL이 있으면 `HEAD`로, 없으면 생성 요청으로 시작한다. 연속 실패가 허용 횟수를 넘으면 항목이 `error` 상태가 된다. 유효한 생성 응답 또는 정상 offset 응답을 받으면 실패 횟수가 초기화된다. 취소에 따른 삭제 요청의 실패는 큐 상태를 다시 바꾸지 않는다.

## 10. 호환 서버

| 대상                                                                                                                                    | 확인 범위                                                                                                                                                                  |
| --------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Spring 기본 구현](../../../examples/upload-server-spring/README.md)                                                                    | 이 계약의 요청·응답, 소유자 확인, CSRF와 저장 정책을 구현한다.                                                                                                             |
| [tusd](https://github.com/tus/tusd)                                                                                                     | [엔진의 호환성 검사](../../../packages/upload-engine/src/tusd.conformance.test.ts)가 별도 프로세스를 띄워 재개와 offset 처리 등을 확인한다. 서버가 광고한 확장만 사용한다. |
| [Spring의 tus-lib 예제](../../../examples/upload-server-spring/src/tuslib/java/com/composition/upload/tuslib/TusLibraryController.java) | `tus-java-server`에 위임하는 선택 프로파일이다. 기본 컨트롤러의 검사 결과를 이 경로에 그대로 적용할 수 없다.                                                               |

다른 TUS 서버를 연동할 때는 실제 `OPTIONS` 응답, 재개 시 `HEAD`의 offset, 교차 출처 헤더와 §8의 소유자·저장·다운로드 정책을 따로 확인한다.

## 11. 버전 정책

현재 서버 계약과 [Spring 참조 구현](../../../examples/upload-server-spring/pom.xml)은 **1.0.0**이고 [`@composition/upload`](../../../packages/upload-engine/package.json)는 **0.1.0**이다. 패키지 버전만으로 서버 계약과의 호환성을 판단할 수 없다. TUS 요청 헤더에는 §1의 프로토콜 버전을 쓴다.

- **major** — 필수 헤더·확장, 응답 코드 의미, 필수 메타데이터 또는 인증 방식 변경
- **minor** — 기존 서버와 호환되는 선택 확장, 설정, 검사 사례 추가
- **patch** — 문구, 예시, 오탈자 수정
