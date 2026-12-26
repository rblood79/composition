# catalog 문서 저장 형식 — JSON 대 Protobuf 검토

2026-12-23 · 기준 HEAD `a04f51c4e7` · 실측은 2026-12-22 커밋 `5b70dcb604` (라이브러리 계약 107).

## 판단

**catalog 문서는 JSON 을 유지한다.** Protobuf 는 저장 본문을 37% 줄이지만 압축을 거치면 이득이 사라지고, 브라우저에서는 읽기 · 쓰기가 모두 더 느리다. 문서 스키마의 열린 부분과 하루 1.3회꼴로 바뀌는 계약 번호도 Protobuf 의 강점 (닫힌 구조 · 필드 번호 호환) 과 맞지 않는다.

다시 검토할 조건: (a) 서버 저장 · 협업 API 가 다른 언어 backend 와 생긴다, (b) 계약 번호가 안정된다 (출시 단계), (c) 닫힌 구조의 대량 숫자 자료 (수십 MB 표 행) 가 문서에 들어온다. 그때도 대상은 서버 경계의 교환 계약이고 로컬 저장은 JSON 으로 둔다.

## 방법과 범위

- 실측 (2026-12-22): production 하니스 빌드 · headless Chrome 159 · Apple M4 Pro · CPU 1× / 4× (CDP 감속) · 형식을 번갈아 6쌍 · 중앙값. 22 · 66페이지 합성 문서 (`perfAppFixture.mjs` 의 seedAppPages). Protobuf 는 `protobufjs` 7.5.8 의 Reader · Writer 로 손수 짠 codec, MessagePack 은 `@msgpack/msgpack` 3.1.3.
- 압축 뒤 크기 (2026-12-23): 같은 66페이지 fixture 의 entry 를 같은 codec 으로 인코딩해 이어 붙인 뒤 Node `zlib` gzip (level 6) · brotli (q5) 길이를 비교.
- 스키마 · 소비자 · 기존 결정은 코드와 ADR 을 읽어 확인했다.
- 원자료 · 스크립트는 git 밖에 있다: worktree `20261222-protobuf-012512` 의 `.agent/runs/20261222-protobuf-012512/` (`report.md` · `reproduce.md` · `codecs.mjs` · `entry.proto` · `fixture66.json`). worktree 가 지워지면 이 문서의 표가 남은 기록이다.

**한계**: 합성 문서라 실사용 문서의 속성 분포 · 대용량 행 · 이미지 비중을 대표하지 않는다. codec 은 `NodeEntry` 만 타입으로 다루고 `slot` · `regions` 필드는 빠져 있다. codec 의 번들 크기 · 디스크 사용량 · Preview 전송 · 내보내기는 재지 않았다. protobuf-es 등 다른 구현체는 재지 않았다.

## 실측

66페이지 · entry 11,007개.

| 항목                                   | JSON           | Protobuf        | 차이                       | 출처  |
| -------------------------------------- | -------------- | --------------- | -------------------------- | ----- |
| 저장 본문 (압축 전)                    | 4,325,464 B    | 2,744,324 B     | −36.6%                     | 12-22 |
| 같은 본문 gzip                         | 398,942 B      | 416,306 B       | +4.4%                      | 12-23 |
| 같은 본문 brotli (q5)                  | 276,099 B      | 280,066 B       | +1.4%                      | 12-23 |
| 전부 동적 필드 (Struct 상당) 로 인코딩 | 4,693,226 B    | 5,299,107 B     | +12.9%                     | 12-23 |
| 직렬화 결과 보유 메모리                | 4.74 MB        | 4.24 MB         | −10%                       | 12-22 |
| 전체 인코딩 (1× / 4×)                  | 11.6 / 49.0 ms | 29.4 / 115.3 ms | 2.4 ~ 2.5배 느림           | 12-22 |
| Builder 에서 복원 · 조립 (1× / 4×)     | 12.2 / 66.3 ms | 23.2 / 118.1 ms | 12회 중 12회 JSON 이 빠름  | 12-22 |
| `loadGraph` 전체 (1× / 4×)             | 121 / 526 ms   | 128 / 597 ms    | 12회 중 11회 JSON 이 빠름  | 12-22 |
| 증분 커밋 p50 (1× / 4×)                | 0.40 / 1.15 ms | 0.60 / 1.25 ms  | 이득 없음                  | 12-22 |
| 첫 화면 (1× / 4×)                      | 802 / 3,380 ms | 764 / 3,788 ms  | 1× 우열 없음 · 4× JSON 5/6 | 12-22 |

MessagePack 은 본문 −17.0% (3,589,361 B), gzip 뒤 398,799 B (JSON 과 같음), 인코딩 23.9 ms (1×) 다.

- JSON 본문의 44.6% 가 key 이름, 46.6% 가 문자열 값 (id · definitionId · 글자) 이다. Protobuf 가 줄이는 것은 key 쪽뿐이고, key 는 반복이 심해 압축기가 이미 거의 없앤다 — 압축 뒤 이득이 사라지는 이유다.
- JSON 복원은 첫 화면의 1.5% (12.2 / 802 ms) 다. 문서 열기 비용은 참조 검사 · 형식 검사 · freeze · 색인 쪽이 크고 ([문서 읽기 비용 분해](CATALOG_DOCUMENT_READ_COST_2026-11.md)), 이 단계는 형식을 바꿔도 남는다.
- 「전부 동적 필드」 행은 fixture 파일 전체를 타입 없는 key · value 메시지로만 인코딩한 값이다. 스키마가 열린 부분이 가는 경로의 크기를 보여 준다.

## 현재 형태

**문서 스키마** — `packages/shared/src/catalog/document/types.ts` (2,487줄) + 손으로 쓴 검증기 `validation.ts` (3,891줄).

- `CatalogDocument` 는 봉투 필드 6개 + `entries`. `CatalogEntry` 는 `kind` 로 가르는 15종 union 이다.
- 닫힌 부분: entry 최상위 필드, `visual` · `layout` 의 key, `WriteValue` (`set` · `remove` · `mask`), `DescendantOverride`, `InteractionAction`.
- 열린 부분: `NodeEntry.props` (자유 key — type 별 props 는 타입이 아니라 binding 약 200개의 `accepts` 표로만 정의), `AuthoredValue` (`kind` 없는 갈래가 섞인 union), `mockData` · `responseMapping` · `serverConfig` · 변수 기본값 (`unknown`), 저장형 디자인 시스템의 `rules`.
- 검증기는 모르는 필드를 `UNKNOWN_FIELD` 로 거절한다.

**직렬화 지점**

| 경계               | 형태                                                                                          |
| ------------------ | --------------------------------------------------------------------------------------------- |
| IndexedDB          | entry 마다 `{projectId, id, json}` 한 행 (`json` 은 문자열). 편집은 바뀐 entry 만 쓴다        |
| History 스냅샷     | 문서 전체를 JSON 문자열 1개 (상한 15개 · 50 MB)                                               |
| 내보내기 · Publish | `manifest.json` + `parts/<sha256>.json` (zip 은 parts 를 DEFLATE) 또는 단일 `.json`           |
| Preview iframe     | 객체 그대로 `postMessage` (structured clone) — JSON 문자열 단계 없음                          |
| 클립보드           | `composition-catalog-clipboard/1` 머리 + JSON 텍스트                                          |
| JS ↔ Rust 엔진     | 문서가 아니라 파생한 레이아웃 style 을 JSON 문자열로 (serde_json). 출력 좌표는 `Float32Array` |

서버 저장 API · 실시간 협업 · Worker 는 없다 (로컬 IndexedDB 전용).

**버전 · 호환 정책**

- 조사 당시 `LIBRARY_CONTRACT_VERSION`은 108이었다. 현행 값은 [문서 타입 선언](../../../packages/shared/src/catalog/document/types.ts)에서 확인한다. 2026-09-30 에 1 로 시작해 84일 동안 106개 커밋이 올렸다. 사유 다수는 필드 모양이 아니라 template · prop · type 의 의미 변경이다.
- 번호가 다른 문서는 변환 없이 거절한다. 마이그레이션 코드는 두지 않는다 (사용자 결정 2026-10-14).
- [ADR-248 breakdown](../../adr/design/248-unified-catalog-document-breakdown.md): "JS↔WASM 인코딩이 실제 병목으로 측정되기 전에는 binary protocol 을 도입하지 않는다". 자체 binary 인코더 `runtime/binaryProtocol.ts` 는 있지만 엔진 쪽이 stub 이라 꺼져 있다.

## 바꿨을 때의 장단점

### 장점

| 항목                | 평가                                                                                                               |
| ------------------- | ------------------------------------------------------------------------------------------------------------------ |
| IndexedDB 본문 −37% | 실재한다. 다만 같은 목적이면 압축이 훨씬 크다 (gzip −91%). 가장 덕을 볼 스냅샷 (문서 전체 × 15개) 도 압축이 우위다 |
| 메모리 −10%         | 직렬화 결과를 붙들고 있는 동안만이다. 문서 runtime 객체 크기는 그대로다                                            |
| TS · Rust 공용 계약 | 지금은 쓸 곳이 없다 — 엔진은 문서가 아니라 파생 style 을 받는다                                                    |
| 서버 · 협업 대비    | 서버 저장 API 나 다른 언어 backend 가 생기면 유효하다. 지금은 로컬 전용이다                                        |
| 필드 번호 호환      | 계약 번호가 다르면 통째로 거절하는 현행 정책에서는 쓰이지 않는다                                                   |

### 단점

| 항목                  | 내용                                                                                                                                                                                        |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 속도                  | 인코딩 2.4 ~ 2.5배 · 복원 1.8 ~ 1.9배 느리고 (전 회차), 첫 화면 개선은 없다                                                                                                                 |
| 압축 뒤 크기          | zip 내보내기 (parts DEFLATE) 는 오히려 4% 커진다                                                                                                                                            |
| 스키마 불일치         | 자유 key `props` · `kind` 없는 `AuthoredValue` · `unknown` 필드는 동적 메시지로 가야 하고 그 경로는 JSON 보다 13% 크다. type 별 props 를 닫으려면 binding 약 200개를 메시지로 옮겨야 한다   |
| 스키마 세 벌          | `types.ts` + `validation.ts` 에 `.proto` 가 더해진다. 참조 · 소유 · prop 타입 검사는 Protobuf 가 대신하지 못해 검증기는 남는다 — 「같은 스키마를 별도로 복제하지 않는다」 규칙과 충돌한다   |
| 검증 방식이 반대      | 현행은 모르는 필드를 거절하고, Protobuf 는 조용히 보존한다                                                                                                                                  |
| 변경 빈도             | 계약이 하루 1.3회 바뀐다. 매번 `.proto` 수정 + codegen + 번호 관리가 붙는데, 바뀌는 것은 대부분 의미라 Protobuf 호환 규칙이 돕지 못한다                                                     |
| 「없음」 구분         | `enabled: false` 와 없음, `layout` 없음과 `{}`, `null` 허용 값 — 필드마다 `optional` 이나 감싸는 메시지가 필요하다                                                                          |
| JSON 글자에 기대는 곳 | part 파일명 = JSON byte 의 sha256 (Protobuf 는 정규형이 아니다) · 디자인 시스템 저장형 (ADR-345) · 클립보드 텍스트 · AI 패널 · 도구 입력 · 자산 GC 의 저장 문자열 정규식 · 스냅샷 크기 계산 |
| 디버깅                | DevTools 에서 IndexedDB 행과 내보낸 파일을 바로 읽지 못한다                                                                                                                                 |
| 기존 프로젝트         | 마이그레이션 코드를 두지 않으므로 전환 순간 로컬 프로젝트가 전부 거절된다 (계약 번호 인상과 같은 효과)                                                                                      |
| 빌드                  | 새 runtime 의존성 + codegen 단계 + 생성물 대조 게이트. 실험 codec 은 entry 15종 중 node 하나만 타입으로 다뤘다                                                                              |

### 경계별 판정

| 경계               | 판정                                                                                                              |
| ------------------ | ----------------------------------------------------------------------------------------------------------------- |
| IndexedDB 저장     | 유지 — 느려지고 이득은 압축 전 크기뿐이다                                                                         |
| 내보내기 · Publish | 유지 — 압축 뒤 더 크고 content hash 와 사람이 여는 파일이라는 성질을 잃는다                                       |
| Preview            | 해당 없음 — 이미 직렬화 단계가 없다                                                                               |
| JS ↔ Rust 엔진     | 해당 없음 (catalog JSON 이 아니다). [엔진 문자열 해석은 CPU 의 1.1%](CANVAS_RUST_DECISION_2026-10.md) 로 측정됐다 |
| rules 표 (D3)      | 해당 없음 — TS 모듈이고 runtime 에 직렬화하지 않는다                                                              |

## 목적이 생겼을 때의 방향

- 저장 크기가 문제면 Protobuf 가 아니라 압축이다 (스냅샷 문자열에 `CompressionStream`) — 같은 문서에서 −91% 대 −37%.
- 열기 속도가 문제면 형식이 아니라 참조 검사 · 형식 검사 · 레이아웃 구축이다 (ADR-307 계열).

## Protobuf 일반 장단점

protobuf-es (`@bufbuild/protobuf`) 공식 문서로 확인했다 (2026-12-23).

| 장점                                                                          | 단점                                                                                                    |
| ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| key 이름 대신 필드 번호 + varint — 숫자 · enum 위주 자료는 JSON 의 1/3 ~ 1/10 | binary 라 스키마 없이 못 읽는다 — diff · 디버깅 · 손 편집에 변환 도구가 필요하다                        |
| `.proto` 한 파일에서 여러 언어 코드를 생성 (TypeScript · Rust)                | 브라우저에서는 native `JSON.parse` · `JSON.stringify` 보다 빠르지 않다                                  |
| 필드 번호만 지키면 필드 추가 · 이름 변경이 옛 판 · 새 판 양쪽에서 읽힌다      | codegen 단계 · 생성 파일 · runtime 이 추가된다                                                          |
| 모르는 필드를 버리지 않고 보존한다                                            | 임의 key · 임의 값은 `Struct` 로만 담는다 — JSON 보다 작지도 빠르지도 않다                              |
| 호환을 깨는 스키마 변경을 CI 에서 막는 도구가 있다                            | union 은 `oneof` 뿐이고 tuple · 리터럴 union 이 없다                                                    |
| int64 · bytes · enum 을 wire 수준에서 구분한다                                | proto3 scalar 는 「없음」 과 기본값을 구분하지 못한다 (`optional` 필요)                                 |
| Rust · Go · C++ 에서는 JSON 파싱보다 빠르다                                   | 필드 번호는 영구 계약이다 — 삭제한 번호는 `reserved`, 타입 변경은 대부분 불가다                         |
| gRPC · Connect 로 서버 API 와 같은 정의를 공유한다                            | 메시지 전체를 decode 해야 한다 (부분 읽기 없음) · 같은 값의 byte 열이 구현마다 다를 수 있다 (hash 불가) |

## 부록 — 실험 스키마

```proto
syntax = "proto3";
package probe;

message Entry {
  oneof content { Node node = 1; Fields other = 2; }
}
message Node {
  string id = 1;
  string definitionId = 2;
  repeated string children = 3;
  Writes props = 4;
  Writes visual = 5;
  Writes sizing = 6;
  Writes layout = 7;
  repeated Fields descendantOverrides = 8;
  optional string name = 9;
  Fields metadata = 10;
  optional string presentWhen = 11;
  Fields binding = 12;
  optional bool repeat = 13;
  optional string fixedPartOf = 14;
  optional bool enabled = 15;
}
message Writes { repeated Write items = 1; }
message Write {
  string key = 1;
  oneof content {
    string textSet = 2;
    double numericSet = 3;
    bool booleanSet = 4;
    Fields complexWrite = 5;
  }
}
message Fields { repeated Field items = 1; }
message Field { string key = 1; Value value = 2; }
message Values { repeated Value items = 1; }
message Value {
  oneof content {
    string text = 1;
    double number = 2;
    bool flag = 3;
    Fields object = 4;
    Values array = 5;
    bool nil = 6;
  }
}
```

node 가 아닌 entry 14종은 `Fields` (동적 key · value) 로 담았다.
