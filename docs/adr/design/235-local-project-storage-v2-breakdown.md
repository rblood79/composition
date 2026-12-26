# ADR-235 구현 상세 — 로컬 프로젝트 저장 v2

> 본문: [ADR-235](../completed/235-local-project-storage-v2-asset-store-directory-format.md)
>
> 개정 2026-09-26 — [review round 1](../reviews/235.md) 반영: §2 레이아웃·쓰기 순서 (h1 세대 전환 · m2 `currentPageId`) · §3 Phase 재배치 (h3 reader 먼저 · h2 GC root · m1 캐시 보장 범위) · §4 · §5. §1 전제 기록은 무변경 (scope 무변경 — 순서·쓰기 방식만 바뀜).

## 1. 전제 확정 기록 (fork 4 질문 · 사용자 confirm)

사용자 confirm 2026-09-23 (AskUserQuestion — "저장만 1개 ADR"):

1. **base / 응용**: 235 는 저장 형식 · 자산 저장소 · IndexedDB 역할 (base) 을 정한다. Electron standalone 외피 (사용자 정의 프로토콜 · platform 어댑터 · 서명/업데이트) 는 이 형식을 원본으로 쓰는 응용이며 후속 ADR 로 분리한다.
2. **schema 직교성**: 새 저장 스키마는 (a) IndexedDB `assets` store (해시 키 Blob) + `asset_gc` store (pin·참조 epoch·후보 메타데이터) (b) 파일 형식 v2 (`manifest.json` `formatVersion: "2.0.0"`) 두 가지. canonical document 스키마는 이미지·폰트 참조 문자열의 **값 규약**만 바뀐다 (`asset:sha256-<hex>`) — 노드 필드 추가 없음.
3. **선행 전제 역전 검증**: `lib/db/index.ts` 주석의 "Electron = PGlite" 전제는 승계하지 않는다 (ADR 본문 대안 D 기각). 기존 v1 JSON (`export.utils.ts` `CURRENT_VERSION = "1.0.0"`) 은 가져오기 전용으로 남고 v2 가 내보내기 기본이 된다.
4. **범위**: 자산 저장소 · 형식 v2 · IndexedDB 작업본 · 웹 보호. Electron · 클라우드 동기화 · 이미지 변환 파이프라인 (WebP 파생본 등) 은 범위 밖.

## 2. 형식 v2 레이아웃

```
<name>.composition/            ← 디렉토리 (작업) 또는 같은 구조의 zip (교환)
├── manifest.json              현재 세대 — manifests/<revision>.json 과 같은 내용
├── manifests/<revision>.json  불변 세대 기록 (디렉토리만 · zip 은 현재 세대 1개)
├── parts/<hex>.json           불변 part — document · collections · api-endpoints · variables · fonts
├── assets/<hex>.<ext>         원본 바이트 그대로 (불변)
└── thumbnail.png              앱 생성 (선택, 캐시 취급)
```

manifest 필드:

| 필드                                        | 내용                                                                                                                                                              |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `formatVersion`                             | `"2.0.0"` — 호환 판정 기준                                                                                                                                        |
| `project`                                   | `{ id, name }`                                                                                                                                                    |
| `revision` · `previousRevision` · `savedAt` | 세대 번호 (단조 증가) · 직전 세대 · 저장 시각                                                                                                                     |
| `parts`                                     | `{ document, collections, apiEndpoints, variables, fonts }` → 각각 `parts/<hex>.json` 경로 + bytes + sha256. 바뀌지 않은 part 는 이전 세대 파일을 그대로 가리킨다 |
| `assets[]`                                  | `{ hash, mime, bytes, ext, name? }`                                                                                                                               |
| `editor`                                    | `{ currentPageId }` — v1 `ProjectExportData.currentPageId` (`export.utils.ts:108` 인터페이스) 대응                                                                |
| `metadata`                                  | v1 `ProjectMetadata` (`packages/shared/src/types/export.types.ts:75`) 그대로                                                                                      |

- **자산 참조 문자열**: `asset:sha256-<64 hex>`. CSS `url()` 에 그대로 들어가도 네트워크 요청이 나가지 않는 스킴을 쓴다 (해석 함수를 거치지 않은 누락이 조용히 외부 요청이 되지 않도록 — G1 검사 항목).
- **part 파일 이름 = 내용 SHA-256**: 같은 내용이면 이미 있는 파일을 재사용하고, 기존 파일은 절대 덮어쓰지 않는다.
- **쓰기 순서 (디렉토리 — 세대 전환)**:
  1. manifest 에 없는 새 자산 파일 → 없는 part 파일 (각각 `createWritable()` → `close()`, 불변 경로라 중단돼도 어느 세대도 가리키지 않는 고아 파일만 남는다)
  2. 쓴 파일 크기·해시 재확인 (읽어서 대조)
  3. `manifests/<revision+1>.json` 쓰기 (불변)
  4. `manifest.json` 교체 — 이 한 번이 세대 전환 지점. 파일 단위 `close()` 반영은 단일 파일에 대해서만 기대하고, 손상·중단 시 3 의 기록으로 복구한다
  5. 정리: 현재 + 직전 1세대 (보존 세대 수는 Phase 6 에서 확정, 최소 1) 가 가리키지 않는 part · 자산 · `manifests/` 파일 삭제. 정리 중단은 고아 파일만 남긴다
- **읽기 (디렉토리)**: `manifest.json` 을 읽고, 파싱 실패 · 가리키는 part 누락 · 해시 불일치면 `manifests/` 를 revision 내림차순으로 훑어 part 가 전부 있는 첫 세대를 쓴다 (복구 사실을 사용자에게 알림). manifest 가 가리키지 않는 파일은 무시한다.
- **zip**: 단일 파일로 한 번에 쓰므로 현재 세대 1개만 담는다 (`manifests/` 없음). 읽기 규칙은 같다.
- **`currentPageId` 검증**: 읽을 때 문서 페이지 목록에 없으면 `null` 로 버리고 경고 1건 — 이후 기존 fallback (첫 페이지, `deriveProjectEditorPageModelFromDocument` `export.utils.ts:821`) 을 탄다.
- **v1 가져오기**: `parseProjectData` 결과를 받아 인라인 dataURL 을 Phase 2 이관 함수로 자산화한 뒤 적용 (writer 활성 후에만. 그 전에는 지금처럼 인라인 그대로).
- **v1 내보내기 (자립 — HC7)**: `serializeProjectData` (`export.utils.ts:843`) 경계에서 `asset:` 참조를 자산 바이트의 dataURL 로 되살려 넣는다. 문서 · 폰트 레지스트리 모두. 자산을 찾지 못하면 내보내기를 실패로 알리고 참조만 든 파일을 만들지 않는다.

## 3. Phase

**활성화 경계**: reader (dual-read) · 자립 내보내기가 Phase 1 에서 먼저 켜지고, `asset:` 을 새로 쓰는 코드 (업로드 · 폰트 · 이관) 는 G1 통과 후 Phase 2 에서만 켜진다. writer 활성화는 설정 한 곳 (flag) 으로 묶어 G2 실패 시 끌 수 있게 하고, 꺼도 이미 쓴 `asset:` 은 Phase 1 reader 가 계속 읽는다.

| Phase | 내용                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Gate    |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| 0     | inventory freeze — (a) 이미지·폰트 URL consumer 전수 grep (`ImageFillItem.url` · Image 컴포넌트 `src` · `fillAdapter` · `imageCache` · `generateStaticHtml` · publish 로더 · 폰트 로더 · AI `fillContract.ts`) (b) 자산 참조 보유처 전수 — GC root 후보: 전 프로젝트 문서 · 백업 ring · 스냅샷 store · `history-entries` payload (`historyIndexedDB.ts:211`, 삭제 node · `prevProps` / `nextProps`) · 메모리 `HistoryManager.pageHistories` (`stores/history.ts:251`) · transaction buffer (`:264`) · 폰트 레지스트리 · 그 밖에 grep 으로 나오는 보유처 (c) Preview 실행 문맥에서 해석 함수가 자산 바이트에 닿는 경로 (같은 origin IndexedDB 직접 읽기 또는 builder 가 `blob:` URL 전달) 확정 (d) 폰트 4MB 저장 실패 재현 (RED) (e) 샘플 프로젝트 (이미지 5 · 폰트 2) 의 문서/백업/스냅샷/history bytes 기준선 | G0      |
| 1     | 자산 저장소 + reader — IndexedDB `assets` · `asset_gc` store (DB_VERSION 23) · 참조 공개 전 pin 준비 (§3.1) · `crypto.subtle` SHA-256 · 해석 함수 (`asset:` → `blob:` URL, 참조 카운트 기반 revoke) · **consumer 전부 dual-read 전환** (Canvas `imageCache` · Preview `fillAdapter` · 정적 HTML · publish 로더 · 폰트 로더 — `asset:` 과 dataURL/http 모두) · **자립 v1 내보내기** (§2) · 업로드 경로는 여전히 dataURL (writer 꺼짐)                                                                                                                                                                                                                                                                                                                                                                           | G1      |
| 2     | writer 활성화 · 이관 — 업로드 (ImageFillEditor · customFonts) 가 자산 저장 · 폰트 레지스트리 localStorage → IndexedDB (localStorage 원본 1 릴리스 보존) · 기존 문서 인라인 dataURL → 자산 (로드 시 lazy, 멱등, 치환 전 백업 강제) · v1 가져오기 자산화                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | G2      |
| 3     | GC — Phase 0 (b) root 전부에서 참조 수집 (mark) · 미참조 자산에 후보 시각 기록 · 다음 GC 에서도 미참조이고 유예 기간이 지난 후보만 삭제 (sweep). history entry 는 `cleanupOldEntries` (`historyIndexedDB.ts:508`) · `clearPageHistory` (`:360`) 로 정리될 때까지 root 로 남는다. 새 저장분 제외와 별개로 모든 참조 공개·pin 해제·sweep은 §3.1의 pin·epoch 계약을 따른다. 두 번의 mark와 유예만으로 삭제하지 않는다                                                                                                                                                                                                                                                                                                                                                                                             | G3      |
| 4     | 형식 v2 — `packages/shared/src/utils/` 에 v2 reader/writer (디렉토리 · zip 공용 추상, §2 세대 규칙) · 내보내기 기본 v2 zip · 가져오기 v1/v2 판정 · `editor.currentPageId` · `metadata` 왕복 · publish 로더 v2 디렉토리 · 정적 HTML 자산 상대 경로                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | G4 · G5 |
| 5     | 웹 보호 — 첫 저장 시 `persist()` · 허용/거부 상태 · 사용량 표시 · `QuotaExceededError` 알림 · 캐시 (`collection_runtime` · QueryPersister) 저장 위치: Storage Buckets 지원 시 `persisted: false` named bucket, 미지원 시 현 위치 유지 + 용량 상한 · `estimate()` 사용률 기준 선제 정리 · 원본 쓰기 quota 실패 시 캐시 비우고 1회 재시도 · persist 거부 상태 상시 표시 · 히스토리 스냅샷 용량 상한                                                                                                                                                                                                                                                                                                                                                                                                              | —       |
| 6     | 디렉토리 연결 (Chromium FSA) — 프로젝트별 opt-in · handle 보관 · 권한 재요청 버튼 · 저장 파이프라인 DB 단계 뒤 백그라운드 파일 쓰기 (§2 세대 전환) · 보존 세대 수 확정 · 충돌 감지 (manifest revision + `lastModified`) · 오래 닫힌 연결 프로젝트 내용 비우기                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | G6      |
| 7     | live exercise — builder 에서 이미지·폰트 업로드 → 새로고침 → 이미지 삭제 → GC → undo → 내보내기 → 새 프로젝트로 가져오기 (현재 페이지 유지) → publish 렌더, Chromium 디렉토리 연결 편집 · Safari 또는 Firefox 1종 zip 왕복                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | —       |

Phase 5 는 1~4 와 독립이라 먼저 착수해도 된다 (가장 작은 작업으로 퇴거 확률을 낮춘다). Phase 3 (GC) 이 끝나기 전에는 자산이 지워지지 않을 뿐 데이터 손실 경로는 없다.

### 3.1. GC 참조 공개와 삭제의 순서 (round 2 h2 수리)

두 번의 mark와 유예 기간은 삭제 후보를 고르는 조건이다. 최종 삭제에는 다음 계약을 추가한다. GC 메타데이터는 문서의 쓰기 원본이 아니며 실제 root는 기존 canonical document·history·백업·폰트에서 수집한다.

보호 단위의 근거는 [IndexedDB transaction 계약](https://w3c.github.io/IndexedDB/#transaction-concept)이다. 같은 object store를 포함하는 readwrite 트랜잭션이 서로의 변경 중간에 끼어들지 않는 성질을 사용한다.

1. **공유 메타데이터**: 같은 IndexedDB의 `asset_gc`에 자산별 단조 증가 `referenceEpoch`, 세션별 pin, 후보 `{ epoch, since }`를 둔다. 모든 탭의 참조 준비·pin 해제·최종 삭제는 `assets`와 `asset_gc`를 함께 포함하는 하나의 readwrite 트랜잭션을 사용하며, 성공은 request 성공이 아닌 **transaction complete**로 판정한다. 탭 안의 mutex나 시각 비교만으로 대체하지 않는다.
2. **참조 공개 전 보호**: 새 hash를 문서·history·폰트 등 root에 넣기 전에 해당 트랜잭션에서 바이트 존재를 확인하고 세션 pin 확보·epoch 증가·후보 해제를 함께 확정한다. 동일 바이트 중복 업로드, URL/src 직접 편집, 붙여넣기·복제, undo/redo, 가져오기·hydration도 포함한다. 원본 바이트가 없는 기존 `asset:`의 준비가 실패하면 참조를 공개하지 않고 오류를 알린다. 업로드처럼 원본 바이트가 있으면 바이트 저장과 pin을 함께 확정할 수 있다. 이미 유효한 세션 pin을 보유한 hash는 동기 편집에서 재사용한다.
3. **상태 파이프라인 유지**: 최초 자산 해석·참조 준비 경계에서 pin 확보를 기다린 뒤 기존 `Memory → Index → History → DB → Preview`를 실행한다. canonical mutation 중간에 DB 대기를 삽입하지 않는다. pin은 메모리 전용 참조·진행 중 history transaction·미완료 영속화가 남아 있는 동안 유지한다. 참조를 durable root에 넘겨 pin을 해제할 때는 관련 document·history 등 저장 트랜잭션의 complete를 먼저 확인하고, 보호 트랜잭션에서 epoch 증가·후보 해제와 함께 pin을 푼다. 중단·실패·탭 종료만으로 시간 만료를 적용해 pin을 지우지 않으며, 소유 상태가 불명확하면 유지하고 공간 회수를 미룬다.
4. **mark와 최종 sweep**: root 수집을 시작하기 전에 자산별 epoch를 읽는다. 수집 뒤 동일 epoch이고 pin이 없는 미참조 자산만 후보로 기록한다. 다음 GC도 같은 순서로 수집하고, 최종 보호 트랜잭션에서 `현재 epoch = 이번 수집 시작 epoch = 후보 epoch`, pin 없음, 이번 root 수집에서 미참조, 유예 경과를 모두 확인한 뒤 바이트 삭제·후보 해제·epoch 증가를 함께 확정한다. epoch tombstone은 남겨 같은 hash가 재등록돼도 과거 epoch를 재사용하지 않는다. 하나라도 다르면 삭제를 취소하고 다음 수집으로 넘긴다. 참조 준비가 먼저 확정되면 pin/epoch가 삭제를 막고, 삭제가 먼저 확정되면 이후 참조 준비의 존재 검사가 실패해 깨진 참조가 공개되지 않는다.
5. **활성화 조건**: Phase 0에서 자산 바이트를 다시 저장하지 않는 경로까지 참조 공개 진입점을 고정하고 Phase 1에서 준비 계약을 배선한다. pin을 우회하는 탭·writer 또는 GC 메타데이터를 읽지 못하는 상황에서는 sweep을 비활성화한다. stale pin 정리도 root 이관·소유권 종료를 증명하기 전에는 수행하지 않는다. 이 보수적 보존은 HC1을 바꾸지 않고 데이터 보존을 우선하는 비용이다.
6. **G3의 고정 반례**: 유예가 지난 기존 후보 A의 두 번째 mark 직후, 바이트를 재저장하지 않는 URL 참조 적용을 삽입한다. (a) pin 준비가 먼저면 A 바이트와 새 참조 모두 유지 (b) 삭제가 먼저면 참조 적용 실패·기존 문서 유지 (c) mark가 durable root 저장 전에 시작되고 저장 완료 뒤 pin이 해제돼도 epoch 변경으로 그 sweep은 취소된다. 서로 다른 탭에서도 같은 순서를 검증하고, 중단 시 pin 잔존이 삭제 허용으로 바뀌지 않는지 확인한다. [실행 모델](https://github.com/rblood79/composition/blob/c5481f9464b69a8e7e8bb8fde9d9ca2524f7dba0/docs/adr/design/235-gc-reference-admission-model.mjs)은 이 순서의 설계 검증용이며 실제 IndexedDB·브라우저 G3를 대신하지 않는다.

## 4. 파일 변경 예상 (Phase 0 에서 확정)

| 영역           | 파일                                                                                                                    | 변경                                                                       |
| -------------- | ----------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| IndexedDB      | `apps/builder/src/lib/db/indexedDB/adapter.ts` · `lib/db/types.ts`                                                      | `assets`·`asset_gc` store · 참조 준비·pin 해제·sweep 트랜잭션              |
| 자산 해석      | 신규 `packages/shared/src/utils/assetRef.ts` (규약 · 파싱) · 신규 `apps/builder/src/lib/assets/*` (저장 · 해석 · GC)    | 신규                                                                       |
| 업로드         | `builder/panels/styles/components/ImageFillEditor.tsx` · `builder/fonts/customFonts.ts`                                 | dataURL → 자산 저장 (Phase 2, flag 뒤)                                     |
| 폰트           | `packages/shared/src/utils/fontRegistry.ts` · `builder/fonts/loadCustomFontsToSkia.ts`                                  | dual-read (Phase 1) · localStorage → 자산 (Phase 2)                        |
| Canvas         | `builder/workspace/canvas/skia/imageCache.ts`                                                                           | 해석 함수 경유 fetch (Phase 1)                                             |
| Preview/CSS    | `packages/shared/src/utils/fillAdapter.ts`                                                                              | 해석 함수 경유 `url()` (Phase 1)                                           |
| 형식           | `packages/shared/src/utils/export.utils.ts` (+ 신규 v2 모듈)                                                            | 자립 v1 내보내기 (Phase 1) · v2 reader/writer · v1 가져오기 유지 (Phase 4) |
| builder 진입점 | `builder/main/BuilderCore.tsx:1224` · `:1257`                                                                           | 내보내기 v2 · 가져오기 v1/v2 · `currentPageId` 적용 (`:1296`)              |
| publish        | `apps/publish/src/App.tsx` 로더 (`:411`) · 초기 페이지 (`:329`)                                                         | dual-read (Phase 1) · v2 디렉토리 읽기 · `editor.currentPageId` (Phase 4)  |
| 히스토리·백업  | `builder/stores/history/historyIndexedDB.ts` · `builder/stores/history.ts` · `lib/db/indexedDB/documentPersistGuard.ts` | GC root 수집 (IndexedDB entry · 메모리 history) · 용량 상한                |
| 캐시           | `builder/utils/QueryPersister.ts` · `adapter.ts` `collection_runtime`                                                   | named bucket (지원 시) · 상한 · 선제 정리                                  |

## 5. 검증 매핑

- 원복 RED: G1 (writer 꺼짐 · 해석 누락 네트워크 0 · 자립 내보내기) · G2 (a)(b)(c) · G3 root 반증 (백업 · 스냅샷 · 다른 프로젝트 · history entry → undo/redo · 메모리 history) + §3.1 경쟁 순서 (기존 자산 재참조가 두 번째 mark 뒤 진입: pin 선행·삭제 선행, root 영속화 후 pin 해제) · G6 중단 주입 5지점 + manifest 손상 복구.
- cross-check: 이미지 채우기 (stretch/fill/fit) · 사용자 폰트 텍스트 (G1 — builder `blob:` 해석) · 정적 HTML · publish (G4 — 상대 경로 해석).
- 왕복 비교 (G5): canonical document 외에 collections 3종 · 폰트 · `currentPageId` · `metadata` — 현재 페이지가 첫 페이지가 아닌 fixture 필수.
- 브라우저 매트릭스: Chromium (디렉토리 · zip · Storage Buckets) · Firefox 또는 Safari 1종 (zip · bucket 미지원 경로).
- CHANGELOG: Phase 1 (자립 내보내기) · Phase 2 (폰트 저장 한도 해소) · Phase 4 (형식 v2) · Phase 6 (디렉토리 연결) 각각 사용자-가시 변경.

## 6. Phase 기록

### Phase 0 — inventory (G0 통과, 2026-09-26)

기준 커밋 `5ff5e167a`. 로컬 근거 사본: `docs/adr/evidence/235-phase0-inventory.md` (gitignore).

#### (a) 이미지 · 폰트 URL consumer

##### 이미지 — 요청 지점은 3 개로 모인다

| 경로        | 지점                                                                                                                                                                               | 덮는 consumer                                                                                                                                                                                                                                                                                                                 |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Skia        | `workspace/canvas/skia/imageCache.ts:384` `fetchAndDecode` (키: 원본 URL — `getSkImage` :275 · `releaseSkImage` :291)                                                              | image fill (`fillToSkia.ts:312`) · CSS `backgroundImage` (`buildBoxNodeData.ts:195` → `fillToSkia.ts:385`) · Image/Avatar `src` (`StoreRenderBridge.ts:2016` `getImageSrc`) · leading avatar (`specShapeConverter.ts:1175`) · auto 크기 (`layout/engines/utils.ts:2533`, :4581) · mask (`renderCommands.ts:2305`, producer 0) |
| DOM 배경    | `packages/shared/src/utils/fillAdapter.ts:171` `fillToCssLayer` image case                                                                                                         | Preview (`preview/App.tsx:477` · :898 · :1082 · :1176, `CanonicalNodeRenderer.tsx:597`, `itemTemplates.ts:56`, `stateLayerRender.ts:95`) · publish (`ElementRenderer.tsx:103`, `useBodyElement.ts:58`) · 패널 swatch (`fillPresentation.ts:28`) · AI 파생 style (`services/ai/styleAdapter.ts:71`)                            |
| DOM `<img>` | 흩어짐 — `LayoutRenderers.tsx:2112` (Image) · :1500 (Avatar) · `Avatar.tsx:122` · `tagLeadingSlot.tsx:57` · `Card.tsx:189` · `Field.tsx:155` · publish `ComponentRegistry.tsx:217` | 데이터 행 값 (Tag avatar · Field image · Card preview) 은 문서 자산이 아니다                                                                                                                                                                                                                                                  |

- 해석 함수 삽입 = `fetchAndDecode` (fetch 대상만 해석, 캐시 키는 원본 ref 유지) · `fillToCssLayer` · `adaptElementStyle` 확장이 아닌 Image/Avatar 렌더러 2 곳 + publish `Image` 1 곳.
- AI `fillContract.ts:63` 은 `url` 문자열 형식을 검사하지 않는다 — `asset:` 도 통과 (그대로 둔다).

##### 폰트 — 지점 2 개

- `packages/shared/src/utils/fontRegistry.ts:199` `buildRegistryFontFaceCss` — builder 문서 (`customFonts.ts:89`) · Preview iframe (`preview/index.tsx:35`, 부팅 1회) · publish (`App.tsx:293`) · 정적 HTML (`export.utils.ts:1083`).
- `builder/fonts/loadCustomFontsToSkia.ts:116` `loadSingleFontToSkia` — Skia (`fontManager.loadFontFromBuffer`) + `FontFace` 등록.

##### writer (문서 · 레지스트리에 URL 을 쓰는 곳)

- `readAsDataURL` 은 2 곳뿐 — `ImageFillEditor.tsx:87` (→ `fills[i].url`) · `customFonts.ts:270` (→ `composition.font-registry`, `data-url-temp`).
- 그 밖 URL writer — URL 직접 입력 (`ImageFillEditor.tsx:63`) · CSS ingress (`fillCssIngressParser.ts:114`) · AI (`toolFills.ts`) · Properties `src` 편집 · dev fixture (`pathHeavy117Fixture.ts:327`).

##### 발견 — 기존 결함 3

1. **Canvas 가 image fill 을 그리지 않는다.** `fillsToSkiaFillStyle` 은 image FillStyle 을 만들지만 `buildBoxNodeData.ts:176-190` · :322 와 `buildSpecNodeData.ts:1994-2022` 가 gradient · mesh 만 `box.fill` 에 싣는다 (82e00f301 이후 동일). Preview 는 `url()` 로 그린다 — D3 비대칭. G1 cross-check (image fill stretch/fill/fit) 의 선결 조건이라 Phase 1 에서 수리한다.
2. **정적 HTML 이 fills 를 적용하지 않는다** — 인라인 런타임 (`export.utils.ts:1235` · :1243) 은 `props.style` · `props.src` 만 쓴다. `exportProject` · `downloadStaticHtml` 호출처는 앱에 0 (현재 쓰이는 내보내기는 `downloadProjectAsJson` 하나).
3. **Preview iframe 폰트 CSS 는 부팅 1회만** 주입된다 (갱신 메시지 없음).

#### (b) 자산 참조 보유처 (GC root)

| 보유처                              | 위치                                                                                         | 모양                                                                     | 전수 읽기                                        |
| ----------------------------------- | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ | ------------------------------------------------ |
| 현행 문서                           | IDB `composition` `document_parts` (`[project_id,key]`) · legacy `documents`                 | node 조각 JSON 문자열                                                    | `incrementalDocuments.ts:241` (전 프로젝트 조립) |
| 백업 ring                           | `documents_backup` (index `project_id`)                                                      | 문서 전체, 프로젝트당 5 세대 · 60 초 간격 (`documentPersistGuard.ts:33`) | store `getAll()` (API 추가)                      |
| collections · variables             | `collections` · `variables`                                                                  | 행 값 · `defaultValue` 문자열                                            | `getAll()` 있음                                  |
| history entry                       | IDB `composition-history` v4 `history-entries` (index `pageId` — projectId 없음)             | insert/remove 는 node 전체, update 는 병합된 전체 prev/nextProps         | cursor 추가 필요                                 |
| 스냅샷                              | 같은 DB `snapshots` (index `projectId`)                                                      | 문서 전체 (user 10 · system 5)                                           | 프로젝트 단위 있음                               |
| 메모리 history · transaction buffer | `stores/history.ts:251` `pageHistories` · :264 `transactionBuffer`                           | HistoryEntry · node event                                                | private — 수집 API 추가                          |
| 메모리 문서 · 스냅샷                | `canonicalDocumentStore.ts:52` `documents` · `snapshots.ts:77`                               | 문서 전체                                                                | state 순회                                       |
| 폰트 레지스트리                     | localStorage `composition.font-registry` (브라우저 전역) · legacy `composition.custom-fonts` | faces[].source.url                                                       | `loadFontRegistry()`                             |
| Preview 핸드오프                    | sessionStorage `composition-preview-data` (`BuilderCore.tsx:1205`)                           | 문서 전체 + 레지스트리 (탭 세션)                                         | —                                                |

- **문서 안 참조 위치는 필드 목록이 아니라 문자열 전수 순회로 수집한다.** 실측 (e) 에서 같은 dataURL 이 `node.fills[].url` 과 `node.metadata.legacyProps.fills[].url` 두 곳에 있었다. `descendants` override · `state[].defaultValue` · `responsive` 도 참조를 품는다.
- root 아님 (파생 캐시): Skia `imageCache` · `composition-fonts` IDB · `collection_runtime` (API 응답) · `composition-query-cache` (import 0 — 실행되지 않는 모듈).
- 삭제된 프로젝트의 백업 · 스냅샷 · history entry 가 남는다 (`dashboard/index.tsx:510-538` 이 지우지 않는다). GC root 는 "살아 있는 프로젝트" 의 보유처만이다 — 고아 사본은 root 가 아니다.
- history IDB 는 메모리 상한 50 을 따르지 않는다 (`history.ts:650` · :661 이 IDB 를 지우지 않음) — 90 일 정리까지 root.
- 폰트 레지스트리가 전역이라 폰트 자산 root 는 레지스트리 자체다 (문서가 아니다).

#### (c) Preview · publish 실행 문맥의 자산 바이트 경로

- Preview iframe (`preview.html`, fallback) · publish 새 탭 (`/publish/*`, builder 번들 lazy route) 모두 **같은 origin · sandbox 없음** → 같은 IndexedDB 를 직접 읽는다. builder 의 `blob:` URL 은 builder 탭 수명에 묶여 publish 탭 새로고침 시 죽으므로 쓰지 않는다.
- 해석기 계약: 동기 조회 (`resolveSync`) · 비동기 준비 (`ensure`) · 재렌더 알림 (`subscribe`). 소비 지점 (`fillToCssLayer` · `buildRegistryFontFaceCss`) 이 동기 함수라서다. 미해석 `asset:` 은 문자열 그대로 두어 요청 0 (CSS `url(asset:…)` 은 네트워크로 나가지 않는다 — G1 에서 확인).
- 설치 지점: builder `main.tsx` (builder + 같은 탭 publish route) · preview `index.tsx` · standalone publish `apps/publish/src/main.tsx` (Phase 4 — project 파일 base 기준 상대 경로). 정적 HTML 은 내보내기 시점 치환.
- reader 는 lazy 소형 모듈 (adapter 전체 import 금지 — HC2) · `objectStoreNames.contains("assets")` 가 거짓이면 미해석 · `onversionchange` 에서 `close()`. **기존 adapter 에도 `onversionchange` 가 없어** 다른 탭이 열려 있으면 v23 업그레이드가 막힌다 → Phase 1 에서 함께 추가.
- `loadProjectFromUrl` 은 base URL 을 들고 있지 않다 — Phase 4 에서 v2 해석기가 base 를 받는다.

#### (d) 폰트 localStorage 한도 초과 재현 (RED)

- unit: `apps/builder/src/builder/fonts/__tests__/fontRegistryQuota.test.ts` — 4MB 폰트 레지스트리 `saveFontRegistry` throw (현재 결함 재현, Phase 2 에서 성공으로 뒤집는다).
- live: Chrome 153 · localhost:5173 · `persisted=false` — 4MB 폰트 base64 레지스트리 `setItem` → `QuotaExceededError`.

#### (e) 저장 용량 기준선

하니스 `apps/builder/scripts/adr235-storage-baseline.mjs` — 격리 프로젝트 (headless Chrome, `visibility=visible`, `persisted=false`) 에 frame 5 + 결정적 노이즈 PNG 5 장 (각 ≈ 89.5 KB, 합 447 KB) image fill (`updateSelectedFills`) · 사용자 폰트 2 개 (InterVariable woff2 352 KB · ttf 880 KB, `createFontFaceFromFile` + `saveRegistryAndNotify`) · user 스냅샷 1 개.

| 항목                           | count |         bytes |
| ------------------------------ | ----: | ------------: |
| 원본 문서 (`document_parts`)   |     – |     1,332,005 |
| 백업 ring                      |     1 |        76,318 |
| 스냅샷                         |     1 |     1,273,951 |
| history entry                  |     6 |     1,206,152 |
| 폰트 레지스트리 (localStorage) |     – |     1,643,291 |
| 자산 store                     |     0 |             0 |
| **합계**                       |       | **5,531,717** |

- 이미지 447 KB 가 원본 문서에서 1.33 MB (2.98 배 — base64 1.33 × 이중 보관 2), 스냅샷 1 개 · history 6 entry 에서 각각 한 벌 더.
- 백업은 60 초 간격이라 짧은 시나리오에서 1 세대 (이미지 반영 전 문서). 상한 시나리오 = 문서 × (1 + 백업 5 + 스냅샷 15) + history.
- G2 는 같은 하니스를 writer 활성 뒤에 돌려 비교한다.

#### 측정 조건 · 한계

- (e) 는 사람이 만든 문서가 아니라 **규모 전용** 합성 fixture (measurement-validity Q1) — 복제 배수 (문서 · 스냅샷 · history 마다 한 벌) 만 인용한다.
- Chrome MCP 창이 최소화 (hidden, RAF 정지) 라 캔버스 시각 확인은 이 단계에서 하지 않았다. Canvas image fill 미렌더는 코드 경로 확정 (위 (a) 발견 1) — Phase 1 RED 테스트로 고정한다.

### Phase 1 — 자산 저장소 + reader + 자립 v1 내보내기 (G1 통과, 2026-09-26)

**구현**

- 참조 규약 · 해석기 registry — `packages/shared/src/utils/assetRef.ts`. `resolveAssetUrl` (동기 · 비참조 통과 · 준비 전 `null`) · `resolveAssetUrlAsync` · `ensureAssetRefs` · `collectAssetRefs` (문자열 전수 순회) · `mapAssetRefs` (부분 문자열 `url(asset:…)` 포함) · `sha256Hex` (`crypto.subtle`) · dataURL 변환.
- 저장소 — `apps/builder/src/lib/assets/` (`assetSchema` · `assetDb` · `assetStore` · `assetUrlResolver` · `assetExport` · `useResolvedAssetUrl`). adapter DB_VERSION 23 이 `assets` (keyPath `hash`) · `asset_gc` store 를 만든다. `assetDb` 는 버전 없이 열고 DB 가 없으면 만들지 않는다 (upgrade abort) · store 없으면 미해석 · 다른 탭 업그레이드 시 즉시 닫는다.
- 참조 준비 계약 (§3.1-1·2) — `storeAssetBytes` (바이트 저장 + 세션 pin + epoch 증가 + 후보 해제 = `assets`·`asset_gc` readwrite 트랜잭션 하나, 성공 = complete) · `prepareAssetReferences` (바이트 없으면 트랜잭션 abort + `AssetMissingError`). **진입점 배선 (URL 편집 · 붙여넣기 · undo/redo · 가져오기 · hydration) 은 Phase 3 에서 GC 와 함께** — sweep 은 배선 전 비활성이라 (§3.1-5) 보호 효과가 같고, 배선의 반증 (G3) 을 sweep 과 같은 phase 에서 돌린다.
- consumer dual-read — Skia `imageCache.fetchAndDecode` (fetch 대상만 해석 · 캐시 키 원본 ref) · DOM `fillToCssLayer` · Image/Avatar 렌더러 (`LayoutRenderers` · `Avatar`) · publish `Image` · `buildRegistryFontFaceCss` · `loadSingleFontToSkia` · 패널 미리보기 (`ImageFillEditor` · `FillLayerRow`).
- 실행 문맥 설치 — builder `main.tsx` (같은 탭 `/publish/*` 포함) · Preview `index.tsx` (문서 수신 시 `ensureAssetRefs` → 준비 알림에 resolve memo 재계산 · 폰트 CSS 재주입) · publish `setProject` (준비 후 렌더). `blob:` URL 은 자산 삭제 시 (`revoke`) 해제 — CSS `url()` · `<img>` 는 해제 시점을 알리지 않아 참조 카운트 대신 자산 수명에 묶는다.
- 자립 v1 내보내기 — `BuilderCore.handleExportProject` 가 `inlineAssetRefs` 로 문서 · 폰트 레지스트리 · collections · API · 변수의 참조를 dataURL 로 되살린다. 바이트 없는 참조가 하나라도 있으면 실패.
- writer flag — `utils/featureFlags.ts` `isAssetWriterEnabled()` (`VITE_ASSET_WRITER`, Phase 1 기본 꺼짐). 업로드 경로는 무변경 (dataURL).
- **G0 발견 수리 (G1 선결)**: Canvas image fill — `fillsToSkiaImageTopLayers` 를 box · spec 두 빌더가 쓴다 (맨 위가 image 면 그 층이 `box.fill`, 아래 비-image 층은 underlay). 기하 대칭 — DOM 단층/다층 image 층에 `background-position: center` · `no-repeat`, Skia image shader 는 Decal (종전 Clamp · DOM 좌상단 repeat 로 fit 이 갈렸다).
- adapter `onversionchange` — 편집 중 탭은 닫지 않고 경고 (닫으면 이후 백그라운드 저장이 조용히 실패), 업그레이드하는 탭은 `onblocked` 경고.

**G1 증거**

| 항목                                         | 결과                                                                                                                                      |
| -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| writer 꺼짐                                  | 업로드 경로 코드 무변경 (`ImageFillEditor` `readAsDataURL`) · flag 기본 false                                                             |
| Canvas image fill (live)                     | `asset:` fit → 마젠타 bbox 198×98 (2:1 중앙), 수리 전 코드로 unit RED 4/5 → GREEN 5/5 (`buildBoxNodeData.imageFill.test.ts`)              |
| Preview DOM leg (unit)                       | `CanonicalNodeRenderer.fills.test.tsx` — fill/fit/stretch 모두 `blob:` · center · no-repeat, 준비 전 참조 배경 없음 · `asset:` DOM 누수 0 |
| 사용자 폰트 (live)                           | builder document.fonts · Skia `hasFont` · CSS `src: url("blob:…")` · publish route document.fonts                                         |
| 해석 누락 참조 (live)                        | `asset:`/`sha256-` 요청 0 · 그리지 않음                                                                                                   |
| v1 내보내기 → 빈 프로필 가져오기 (live, HC7) | 파일에 참조 0 · PNG · woff2 dataURL 인라인 · 새 프로필 Canvas bbox 198×98 동일 · 바이트 없는 참조가 있으면 내보내기 실패                  |
| 같은 바이트 2회 = 자산 1 (live + unit)       | 참조 동일 · `assets` 1 건                                                                                                                 |

- 하니스: `apps/builder/scripts/adr235-g1-live.mjs` (Playwright Chrome headless · `visibility=visible` · `persisted=false`). Chrome MCP 창이 최소화 상태라 실제 builder 는 Playwright 로 부팅했다.
- **범위 밖 기록**: publish 런타임 (`collectRuntimeElements`) 은 요소에 `fills` 를 싣지 않아 fill 을 전혀 그리지 않는다 — publish 는 기능 링크만 방침이라 이 ADR 에서 고치지 않는다 (fills DOM leg 은 Preview 렌더러 unit). builder 전체 테스트 실패 3 (`componentCatalog` Modal placeable · `originChildRefs` · `useTransformAuxiliary`) 은 HEAD `54acac192` worktree 에서도 같은 실패 — 이 변경과 무관.

**번들 (HC2)** — 별도 worktree clean 빌드 · `adr209-bundle-closure.mjs` · `adr201-bundle-gate.mjs` PASS.

| 측정                                 | Builder   | Preview | 비고                                                                                    |
| ------------------------------------ | --------- | ------- | --------------------------------------------------------------------------------------- |
| 기준 `54acac192`                     | 1,413,248 | 621,691 | 09-25 상한 1,415,000 / 622,000 — Preview 여유 309                                       |
| 첫 구현 `b63d4b9a5`                  | 1,415,673 | 623,533 | 두 상한 초과                                                                            |
| 축소 `e9342df40`                     | 1,414,765 | 622,352 | Δ +1,517 / +661                                                                         |
| 상한 재승인 (2026-09-26 사용자 판정) | 1,421,000 | 623,000 | 만료 2026-10-25 유지 — ADR-235 이후 phase 몫 포함, ADR-201 §initial 번들 상한 재승인 절 |

- 축소에서 확인한 함정: lazy chunk 가 shared barrel (`@composition/shared` · `/utils`) 을 값으로 import 하면 rolldown 이 barrel 이 닿는 initial 공용 chunk 를 쪼개 gzip 이 커진다 (Preview +1 파일 · 공용 코드 재배치). lazy 모듈은 shared 값 import 0 또는 barrel 아닌 서브경로 (`@composition/shared/assets`) 만 쓴다. builder · Preview 공용 chunk 에는 두 entry 가 쓰는 export 합집합이 실리므로 builder 전용 함수는 별도 파일 (`assetRefAsync.ts`) 로 둔다. sourcemap 빌드는 파일마다 `sourceMappingURL` 주석이 붙어 gzip 이 부풀어 측정에 쓰지 않는다 (모듈 귀속 분석 전용).

### Phase 2 — writer 활성화 · 이관 (G2 통과, 2026-09-26)

**구현**

- writer — `lib/assets/assetWriter.ts` `storeUploadedFile` (원본 바이트 저장 + 세션 pin + 해석기 즉시 등록). 이미지 채우기 업로드 (`ImageFillEditor`) · 폰트 업로드 (`createFontFaceFromFile` — 메타데이터는 버퍼에서 추출) 가 `isAssetWriterEnabled()` (기본 true, `VITE_ASSET_WRITER=false` 로 끔) 일 때 lazy import 로 부른다. 저장 실패 시 종전 dataURL.
- 이관 — `lib/assets/assetMigration.ts`. 대상 = 이미지 · 폰트 dataURL (문자열 전체 값 + CSS `url(data:…)`). 저장 성공분만 치환 · 실패분 인라인 유지 · 치환 전 `documents.backupNow` (새 adapter API — 저장된 현재 문서를 시간 버킷과 무관하게 백업 ring 에 기록) 가 true 일 때만 · 저장이 끝난 시점의 최신 문서에 치환 (저장 중 편집 보존). 적용은 `setDocument` (history 밖 — 되돌림 = 백업) → `hydrateProjectSnapshot` (boot 와 같은 mirror 경로) → 기존 영속 구독.
- 진입점 — boot (`usePageManager.initializeProject` 끝, requestIdleCallback) · JSON 가져오기 (`BuilderCore.handleImportProject`, 적용 전 envelope 자산화) · 폰트 레지스트리 (`initCustomFonts`, localStorage 에 `data:` 가 있을 때).
- 폰트 레지스트리는 localStorage 에 남는다 (동기 소비처 다수 — 참조만 들면 수백 바이트, 실측 383 B). 바이트만 자산 저장소로, 원본 레지스트리 문자열은 자산으로 백업하고 참조를 `composition.font-registry.backup-ref` 에 둔다 (R7 — GC root, Phase 3). breakdown 표의 "localStorage → IndexedDB" 는 바이트 이동으로 구현했다 (한도 해소 목적 동일).
- lazy 모듈의 builder store · DB 는 호출부가 주입 (DI) — lazy chunk 가 builder/shared 공용 모듈을 값으로 import 하지 않게 (Phase 1 번들 함정).
- shared `loadAssetUrlResolver` 가 설치 시 구독자에게 한 번 알린다 — writer 가 설치 전에 등록한 참조를 다시 그리게.

**G2 증거**

| 항목                                          | 결과                                                                                                                                             |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| 원복 RED (a) 저장 강제 실패 → 인라인 유지     | 실패 처리 제거 시 2 테스트 실패 (`assetMigration.test.ts`)                                                                                       |
| 원복 RED (b) 2회 결과 동일 · (최신 문서 치환) | 처음 문서에 치환하도록 바꾸면 "저장 중 편집 보존" 실패 · 멱등 테스트 + live M2                                                                   |
| 원복 RED (c) 이관 전 백업                     | 백업 확인 제거 시 실패 · adapter `backupNow` 테스트 (이관 전 문서가 ring 에 남음) · live M1 백업에 dataURL 문서                                  |
| 이관 전후 시각 동일 (live M1)                 | 새로고침 이관 전후 Canvas 마젠타 bbox 198×98 동일 · 요소 mirror 도 참조로 동기                                                                   |
| 4MB 폰트 저장 (live W2 + unit)                | 오류 0 · 레지스트리 383 B · 참조 · unit (localStorage 한도 대역) 저장 성공 · 원본 백업                                                           |
| 용량 (같은 하니스, G0 대비)                   | 백업+스냅샷+history 2,556,421 → 171,535 · 문서 1,332,005 → 139,563 · 레지스트리 1,643,291 → 801 · 합 5,531,717 → 1,991,213 (자산 1,679,314 포함) |
| 그 밖의 live                                  | W1 실제 UI (Styles → 채우기 탭 → 이미지 파일 입력) 업로드 → 참조 · Canvas · M3 레지스트리 base64 이관 · M4 v1 가져오기 자산화 (7/7)              |

- 하니스: `apps/builder/scripts/adr235-g2-live.mjs` (7 시나리오) · `adr235-storage-baseline.mjs` (writer 경로 자동 사용).
- 번들 (`9bc4b4bc2`, clean worktree): Builder 1,416,174 (Phase 2 Δ +1,409) · Preview 622,363 (+11) — 재승인 상한 안, `adr201-bundle-gate` PASS.
- **미확정 1건**: live M1 의 한 실행에서 이관 후 Canvas 픽셀 0 (10 초) — 이후 11 회 PASS. 가설 "image fill 로드 완료가 노드 재빌드를 못 부른다" 는 반증 R1 (후속 store 변경 0 으로 로드 완료만 대기) 이 fix 없이 GREEN 이라 기각, 시도한 `StoreRenderBridge` 변경은 되돌렸다. R1 · M1 을 하니스에 유지 (review-loop-closure §2 — LOW deferred).

### Phase 3 — GC (G3 통과, 2026-09-26)

**구현**

- `lib/assets/assetGc.ts` `runAssetGc` — §3.1 순서 그대로: (0) pin 해제 → (1) root 수집 **전** epoch 읽기 → (2) root 수집 (영속 + 이 탭 메모리) → (3) 미참조 · epoch 불변 · pin 없음이면 후보 `{ epoch, since }`, 참조되면 후보 해제 → (4) 이미 같은 epoch 후보였던 것만 최종 보호 트랜잭션 (`assets` · `asset_gc` readwrite) 에서 `현재 epoch = 시작 epoch = 후보 epoch` · pin 0 · 유예 경과를 확인하고 바이트 삭제 · epoch 증가 · tombstone (`deletedAt`) 을 함께 확정. 삭제 시 해석기 `blob:` revoke. 유예 기본 7 일 (`ASSET_GC_GRACE_MS`).
- pin 해제 — 이 세션 pin 은 참조가 영속 root 에서 읽힐 때 (저장 complete 증거), 다른 세션 pin 은 Web Locks 로 그 세션 lock 이 잡혀 있지 않음을 확인할 때만 (소유권 종료 증명). 조회 불가면 풀지 않는다. 해제는 epoch 증가 · 후보 해제와 한 트랜잭션. 세션 lock (`holdAssetSessionLock`) 은 첫 pin 을 쓰기 전에 잡아 탭 수명 동안 유지.
- 영속 root (`assetGcRoots.ts`) — 살아 있는 프로젝트의 문서 (`document_parts` · legacy) · 백업 ring · 스냅샷, `collections` · `variables`, `history-entries` 전부, localStorage 폰트 레지스트리 · 백업 참조 · legacy 폰트, sessionStorage Preview 핸드오프. 지운 프로젝트의 백업 · 스냅샷은 root 아님.
- 메모리 root (`stores/assetGcScheduler.ts` 주입) — canonical 문서 map · `historyManager.getAssetRootPayloads()` (페이지 entry · transaction buffer) · `snapshotManager.getAssetRootPayloads()`.
- 참조 공개 전 준비 (§3.1-2) 배선 — 새 바이트 경로 (업로드 · 이관 · 가져오기) 는 `storeAssetBytes` 가 pin. 바이트 없이 기존 참조를 공개하는 경로: 붙여넣기 (`useCopyPaste.paste` — 요소 · 스타일 · props 공용 choke point) · fill URL 직접 입력 (`ImageFillEditor`) 이 `prepareAssetReferences` 후 적용, 실패하면 공개 거부. undo/redo · hydration · 복제는 참조가 이미 영속 root (history entry · 문서) 또는 이 탭 메모리 root 에 있어 준비가 필요 없다. 그 밖의 prop 편집기에 `asset:` 을 손으로 입력하는 경로는 이 탭 메모리 root 로만 보호된다 (다른 탭 GC 는 두 번 mark + 7 일 유예 안에 영속된다) — LOW 로 기록.
- 실행 — builder 부팅 idle 에 하루 한 번 (`composition.asset-gc.last-run`). DEV 훅 `window.__composition_ASSET_GC__({ graceMs })`.

**G3 증거**

| 항목                                                                                             | 결과                                                                                                                                                                      |
| ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| root 반증 — 백업 · 스냅샷 · 다른 프로젝트 · history entry · 메모리 history · 폰트 레지스트리에만 | 두 번 GC 뒤 유지 (`assetGc.test.ts`, 6 케이스) · 영속 root 수집이 살아 있는 프로젝트 문서 · history 를 모으고 지운 프로젝트 백업을 뺌                                     |
| history entry 에만 → GC → undo 복원 (live)                                                       | H1 요소 삭제 뒤 GC 2 회 유지 · H2 undo 로 요소 · 이미지 복원 (Canvas 19,404 px)                                                                                           |
| §3.1 경쟁 (a) pin 선행 / (b) 삭제 선행 / (c) 영속 뒤 pin 해제                                    | (a) 두 번째 mark 와 삭제 사이 재참조 → 삭제 취소 · (b) 삭제 뒤 준비 → `AssetMissingError`, 재업로드는 새 epoch · (c) 재참조 → 해제까지 끝나도 취소 · 해제가 epoch 를 올림 |
| 원복 RED                                                                                         | 삭제 tx epoch 확인 · pin 확인 · pin 해제 epoch 증가 · 끝난 세션 판정 — 각각 제거 시 실패 (조건별 단독 반례: epoch 만 오른 후보 · epoch 없이 쓴 pin)                       |
| 실제 삭제 (live)                                                                                 | H3 history 비움 · 요소 삭제 → GC 2 회 → 바이트 0 · tombstone · H4 지워진 참조 준비 거부                                                                                   |

- 하니스: `apps/builder/scripts/adr235-g3-live.mjs` (4/4). 다른 탭 경쟁은 unit 의 세션 id 둘로 재현 (같은 트랜잭션 계약) — 실제 두 탭 live 는 Phase 7.

### Phase 4 — 형식 v2 (G4 · G5 통과, 2026-09-26)

**구현**

- `packages/shared/src/assets/formatV2.ts` (`@composition/shared/assets`, lazy) — `buildV2Generation` (내용 → 불변 part `parts/<sha256>.json` × 5 · 자산 `assets/<hash>.<ext>` · manifest; 자산 바이트가 없으면 `V2AssetMissingError`) · `readV2Generation` (manifest.json → 실패 · part 누락 · 해시 불일치면 `manifests/` 를 revision 내림차순으로 훑어 첫 유효 세대, 없으면 `V2FormatError`; part · 자산 해시 전부 검증) · `packV2Zip` / `openV2Zip` (최상위 폴더로 묶인 zip 도 읽음, JSON part 만 DEFLATE) · `mapV2Source` · `v2AssetPathMap`. manifest = `formatVersion` · `project` · `revision` / `previousRevision` / `savedAt` · `parts` · `assets[]` · `editor.currentPageId` · `metadata`.
- builder — 메뉴 "내보내기" = v2 zip (`<name>.composition.zip`), "JSON 으로 내보내기 (v1)" = 자산 인라인 v1. 가져오기는 zip 매직이면 v2 (자산 → 자산 저장소, pin) · 아니면 v1 (Phase 2 자산화). 두 경로가 같은 적용 함수 (`applyImportedProject`) 를 탄다. 저장된 현재 페이지가 없으면 runtime 모델의 첫 페이지 (Components 제외) + 경고, manifest 복구 시 경고. `lib/assets/assetProjectFile.ts`.
- publish — `?project=` 가 zip · `manifest.json` · 폴더 URL 이면 v2 (`apps/publish/src/loadProjectV2.ts`, lazy): 디렉토리는 **manifest 위치 기준 상대 경로**로 part · 자산을 읽고 자산 참조를 그 절대 URL 로, zip 은 `blob:` 로 해석하는 정적 해석기를 설치. 기본 경로 `/project.json` 이 없으면 `/manifest.json` (v2 디렉토리 배포). 파일 드롭도 zip.
- 정적 HTML — `exportProject` 의 `assetFiles` 로 문서 · 폰트의 참조를 `assets/<hash>.<ext>` 로 바꾸고 파일을 함께 쓴다 (디렉토리 · zip 모두, 하위 폴더 생성). 호출처는 여전히 앱 UI 에 없다 (기존) — 하니스가 직접 부른다.
- currentPageId 검증은 reader 가 아니라 적용 쪽 (builder 가져오기 · publish `deriveProjectRenderModelFromDocument`) 이 한다 — 페이지 판정 함수를 lazy 모듈에 복제하지 않기 위해.

**G4 · G5 증거** (`apps/builder/scripts/adr235-g4-live.mjs` 8/8 · `formatV2.test.ts` 6)

| 항목                                         | 결과                                                                                                               |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| v2 zip 왕복 (unit)                           | 문서 · 자산 바이트 · collections · apiEndpoints · variables · 폰트 · currentPageId · metadata 동일 (현재 페이지 B) |
| 세대 복구 (unit)                             | manifest.json 손상 → manifests/ 최신 · 최신 세대 part 누락 → 직전 세대 · 자산 해시 불일치 거부                     |
| 내보내기 → 빈 프로필 가져오기 (live V2)      | 문서 동일 (키 순서 무관) · 현재 페이지 B · 폰트 로드 · Canvas 이미지                                               |
| publish ← v2 디렉토리 (live V3, 상대 경로)   | 페이지 B · `<img>` 가 `…/dir/assets/<hash>.png` 로드 · 사용자 폰트 · `asset:` 누수 0 · Canvas 와 비율 2:1 동일     |
| publish ← v2 zip · v1 JSON (live V4 · V5)    | 페이지 B · 이미지 (`blob:` · dataURL) · 폰트                                                                       |
| 정적 HTML (live V6)                          | `<img src="assets/<hash>.png">` 로드 · `@font-face` 상대 경로 · 폰트 로드                                          |
| 없는 currentPageId · 손상 zip (live V7 · V8) | 첫 페이지 + 경고 · 가져오기 실패 알림                                                                              |
| v1 가져오기 기존 fixture                     | shared · builder · publish 스위트 통과 (기존 실패 3 은 무관 — Phase 1 기록)                                        |

- G4 의 이미지는 Image 컴포넌트 (`src`) 로 쟀다 — publish 런타임은 fills 를 싣지 않아 (기존 결함, publish 기능 링크만 방침) 이미지 채우기는 publish 에서 그려지지 않는다. Canvas ↔ DOM 이미지 채우기 대칭은 Phase 1 (Preview 렌더러 unit + Canvas live) 이 확인했다.

**번들 (Phase 4)** — 첫 커밋 `4554f1be7` 에서 Preview 623,236 (재승인 상한 623,000 초과 236 B, 같은 명령에서 push 가 먼저 실행됨). 원인: publish lazy `loadProjectV2.ts` 가 `@composition/shared/utils` barrel 에서 `setAssetUrlResolver` 를 값으로 import → 공용 `src` chunk 에서 `utils` 29.6 KB chunk 가 갈라지고 runtime +199 (Phase 1 과 같은 함정 재발). 해석기 설치 함수를 호출부 주입으로 바꿔 Preview 622,551 · Builder 1,417,676 (둘 다 상한 안). 재발 가드 `lib/assets/__tests__/lazyBarrelImport.static.test.ts` (lazy 자산 모듈 11 개 + publish 로더 — barrel 값 import 를 넣으면 실패함을 확인). `adr201-bundle-gate` 의 `builderDelta` (ADR-201 등록 Δ ≤ 4,096 — 201 자기 기준선 조건) 는 ADR-235 누적 Δ +4,428 에 걸리지만 HC2 판정은 절대 상한 (Builder ≤ 1,421,000 · Preview ≤ 623,000) 이다.

### Phase 5 — 웹 보호 (2026-09-26)

- `lib/storage/storageProtection.ts` — 첫 성공 저장 (`adapter.documents.put`) 에서 `persist()` 1회 (이미 persisted 면 묻지 않음) · `estimate()` · 상태 이벤트. 헤더 `StorageStatusButton` — 보호됨 / 위험 (거부 · 미지원) 을 상시 표시, 위험이면 누르면 v2 내보내기.
- quota — `documents.put` 을 `withQuotaRetry` 로 감싸 `QuotaExceededError` 면 캐시 (`clearCaches`) 를 비우고 1회 재시도, 그래도 실패하면 `composition:storage-quota-exceeded` → BuilderCore 토스트 (내보내기 권유). 모든 문서 저장 호출처가 이 관문을 지난다.
- 캐시 — `collection_runtime` 은 Storage Buckets 지원 시 `persisted: false` · `durability: "relaxed"` bucket (`composition-cache`) 의 DB, 미지원이면 원본 DB 의 같은 store. 둘 다 25 MB 상한 (오래된 행부터 삭제). bucket 으로 처음 옮길 때 원본 DB 의 옛 캐시는 비운다. **bucket 연결은 연산마다 새로 열고 닫는다** — Chrome 153 실측: 유지한 bucket IndexedDB 연결은 수 초 유휴 뒤 트랜잭션이 complete · error 없이 멈췄다 (새 연결 정상, close 이벤트 없음 — 트랜잭션 계측으로 확인).
- 부팅 시 사용률 ≥ 80% 면 캐시 선제 정리. 스냅샷 총량 상한 50 MB (`SNAPSHOT_BYTES_LIMIT` — user 는 생성 차단, system 은 오래된 system 부터).
- `QueryPersister` (`composition-query-cache`) 는 import 0 인 모듈이라 (G0 (b)) 옮기지 않았다.
- i18n — 인자 있는 키는 `formattedMessages` 함수로 등록해야 치환된다: 새 `header.storageUsage` 와 함께, 같은 누락이던 기존 `header.importProjectFailed` · `exportProjectFailed` (`{message}` 원문 노출) 를 등록했다.

**증거** — live (`apps/builder/scripts/adr235-p5-live.mjs` 2/2, headless Chrome — persist 거부 환경): 첫 저장 뒤 헤더 라벨 "브라우저가 이 프로젝트를 지울 수 있습니다 … · 사용량 436 KB / 4.0 GB" (위험 표시) · 캐시 행이 `composition-cache` bucket (`persisted() === false`) 에 있고 원본 DB 캐시 0. unit: quota 1회 재시도 성공 · 재시도 실패 시 이벤트 · quota 아닌 오류는 재시도 안 함 · persist 1회만 · 사용률 판정 · adapter 저장 재시도 (캐시 비워짐) · 캐시 상한 · 스냅샷 상한 (user 차단 · system 순환). 번들 (`e60761f35`): Builder 1,419,751 · Preview 622,551 (상한 안).

### Phase 6 — 디렉토리 연결 (G6 통과, 2026-09-26)

**구현**

- shared `writeV2Directory(target, generation, { keepPrevious: 1 })` — §2 순서 그대로 (없는 자산 → part, 각 파일 크기 · 해시 재확인 → `manifests/<rev>.json` → `manifest.json` → 보존 세대 밖 정리). 대상 추상 `V2DirectoryTarget` (FSA · 메모리). `nextV2Revision` — manifest.json · manifests/ 기록 · 마지막으로 쓴 값의 최댓값 + 1. `directoryV2Source` 로 읽기 · 복구.
- `lib/assets/projectDirectoryLink.ts` (lazy) — 프로젝트별 opt-in (헤더 메뉴 "폴더에 연결…", `showDirectoryPicker` 가 있을 때만), 핸들은 별도 DB `composition-links` (원본 DB 버전 무관), 연결 표식 `composition.dir-link.<id>`. 쓰기 계기 = 커밋된 문서 저장 (`incrementalDocuments.put` 성공 뒤 `composition:document-persisted` — 급감 가드로 막힌 저장은 알리지 않아 폴더도 보호) · 폰트 변경, 1.5 초 debounce, 쓰기 중 변경은 다음 쓰기로.
- 권한 — `queryPermission` 이 granted 가 아니면 쓰지 않고 `needs-permission` (헤더 폴더 버튼 → "폴더 권한 허용" 클릭이 `requestPermission`). 편집은 IndexedDB 에 남는다.
- 충돌 — 쓰기 전 `manifest.json` revision · `lastModified` 가 마지막으로 쓴 값과 다르면 `conflict` 로 멈춘다 ("폴더 내용으로 열기" = v2 읽기 → 자산 저장 → 가져오기 적용 / "덮어쓰기" = 강제 쓰기). 다른 프로젝트의 세대가 이미 든 폴더에 연결해도 충돌로 시작한다 (덮어쓰지 않음).
- 부팅 복원 + crash sentinel — 핸들을 읽기 전에 표식, 표식이 남은 채 다시 부팅하면 복원을 건너뛰고 연결 해제 (`error: relink`). Chrome 153 실측: Playwright 의 비영속 컨텍스트에서 OPFS 디렉토리 핸들을 IndexedDB 에서 읽으면 브라우저가 종료됐다 (raw IndexedDB 로 재현; 영속 프로필은 정상 복원).
- 보존 세대 수 = 현재 + 직전 1 (확정).
- ~~보류~~ → **후속 완료 2026-09-26** (사용자 판정 "삭제해도 된다"): "오래 닫힌 연결 프로젝트의 IndexedDB 내용 비우기" — 아래 §후속.

**G6 증거**

| 항목                                        | 결과                                                                                                                                                                |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 중단 주입 5지점 (unit, 메모리 대상)         | 자산 뒤 · part 뒤 · manifests/ 뒤 · manifest.json 뒤 · 정리 중 — 읽기 결과가 직전 또는 새 세대 전체 (문서 · 자산 같은 세대), manifest.json 교체 전 = 직전 · 뒤 = 새 |
| manifest.json 손상 (unit + live F4)         | 부분 쓰기 · 손상 → manifests/ 최신 유효 세대로 복구 (live: revision 100, 복구 표시)                                                                                 |
| 원복 RED                                    | 불변 경로 재사용 · 보존 세대 · 세대 기록 — 각각 제거 시 실패                                                                                                        |
| 편집 → 파일 반영 (live F1 · F2)             | 연결 → 1세대, 요소 추가 → DB 저장 뒤 2세대 · 직전 세대 보존 · 문서에 새 요소                                                                                        |
| 외부 수정 충돌 (live F3)                    | 폴더 revision 을 99 로 바꾸면 편집해도 쓰지 않고 conflict · 덮어쓰기 → 100                                                                                          |
| 권한 없음 (live F5)                         | 쓰지 않고 needs-permission · 허용 → 101 (**발견 · 수리**: manifest.json 손상 뒤 revision 이 1 로 되돌아가던 결함 → `nextV2Revision`)                                |
| 브라우저 재시작 복원 (live F6, 영속 프로필) | 연결 표식 유지 · 헤더 폴더 버튼 `synced` · sentinel 비어 있음                                                                                                       |

- 하니스 `apps/builder/scripts/adr235-g6-live.mjs` (6/6) — 폴더 선택창은 자동화할 수 없어 OPFS 디렉토리 핸들 (같은 File System Access API) 을 DEV 훅 `__composition_CONNECT_FOLDER__` 로 같은 연결 경로에 넣었다. 실제 폴더 선택 · 새로고침 뒤 권한 창은 Phase 7 사용자 확인 대상.
- 번들 — lazy 폴더 버튼이 공용 모듈 (RAC Menu · i18n) 을 import 해 chunk 가 쪼개졌고 (Builder 1,421,654 · Preview 623,236), 정적으로 바꾸자 버튼이 lazy 모듈 상수를 값으로 import 해 모듈 전체가 initial 로 끌려왔다 (Builder 1,428,747). 버튼은 정적 · 타입만 import, 선택창 · 동작 분기는 lazy 모듈로 옮겨 Builder 1,420,877 · Preview 622,551 (상한 안, Builder 여유 123 B). 가드 확장: builder 코드의 lazy 자산 모듈 정적 값 import 금지 (`lazyBarrelImport.static.test.ts`).

### 후속 — 오래 닫힌 연결 프로젝트 비우기 (Decision 4, 2026-09-26)

사용자 판정 2026-09-26 "오랫동안 열지 않은 폴더 연결 프로젝트의 IndexedDB 내용 삭제해도 된다".

**비우는 조건 (전부)** — `projectDirectoryLink.evictStaleDirectoryProjects`

1. 마지막으로 열거나 폴더에 쓴 뒤 30일 (`PROJECT_EVICT_AFTER_MS`) · 아직 비우지 않음
2. IndexedDB 내용이 마지막 폴더 세대에 다 들어 있다 — 폴더 세대를 쓸 때 IndexedDB 도장 (`document_heads.revision` + collections · API · 변수 행 해시) 을 쓰기 전후로 읽어 같고, DB 문서가 이 탭의 저장 (`composition:document-persisted` 의 `revision`) 이거나 직전 확인 뒤 그대로일 때만 연결 기록에 남긴다. 비울 때 지금 도장이 기록과 같아야 한다
3. 어느 탭에서도 열려 있지 않다 — 연결이 살아 있는 탭이 Web Lock `composition-project-open:<id>` 를 shared 로 잡고, 비우기는 exclusive `ifAvailable` 로 확인한다
4. 폴더 읽기 권한이 이미 있다 (권한 창을 띄우지 않는다 — 브라우저가 기억하는 폴더만) · 폴더의 `manifest.json` revision · 수정 시각이 기록과 같다 · 현재 세대가 part · 자산 해시까지 읽힌다 (복구 세대 아님)

**판독 수리 (2026-09-26, 판독 HIGH 2 · MEDIUM 4 — 첫 커밋 `9c55fa477` 뒤)**

- HIGH-1 — 폴더 세대는 export 투영이라 API endpoint (`targetCollectionId` · `serverConfig` · `retryCount` …) · collection (`description` · 복원 시 `executionPolicy`) · page 소유 변수 필드를 버린다. 행 도장은 "DB 가 안 바뀜" 만 증명하므로, **collections · API · 변수 행이 하나라도 있는 프로젝트는 비우지 않는다** (`has-data`, fail-closed). 무손실 데이터 형식은 별도 작업.
- HIGH-2 — 연결이 SPA 이동 뒤에도 남아 활성 store (다른 프로젝트) 내용을 이 폴더에 쓰던 **Phase 6 부터의 결함** (live V6 원복 RED: C 폴더에 D 내용이 3세대로 써짐). `collectExportContent` 가 canonical · data store 의 활성 프로젝트가 자기이고 데이터 로드가 끝났을 때만 내용을 준다. 도장은 이 탭의 성공 저장 revision 과 같을 때만 (직전 도장 이월 제거 · 급감 가드 차단 이벤트면 무효).
- MEDIUM-3 — 복원 적용이 성공한 뒤에만 `clearedAt` 을 푼다 (실패하면 cleared 유지 + 오류 표시).
- MEDIUM-4 — resume 이 열림 잠금을 **잡은 뒤** 기록을 읽는다 (비우기가 도는 중이면 끝난 뒤의 표식을 본다) · 비우기 표식은 같은 트랜잭션에서 기록이 시작 때와 같을 때만 쓴다 · `write` 는 쓰기 전에 기록의 `clearedAt` 을 다시 읽는다.
- MEDIUM-5 — 표식만 남고 삭제가 없었으면 (DB 문서가 도장 그대로) resume 이 표식을 푼다.
- MEDIUM-6 — sweep sentinel 은 `pagehide` 에서 지운다 (탭 닫기 ≠ 끝나지 못한 실행).
- 원복 RED: has-data · 표식 비교 후 쓰기 · resume 표식 해제 각 1 실패 (unit 17) · live V6. 번들 Builder 1,420,999 (상한까지 1 B) · Preview 622,556 — lazy 모듈이 store 를 import 하면 청크가 갈라져 +278 / +411 B 라 검사는 BuilderCore 의 `collectExportContent` 에 두었다.
- LOW deferred: 비운 프로젝트에서 연결 해제 → 다시 연결하면 conflict 메뉴에 "덮어쓰기" 가 뜬다 (사용자 명시 선택) · 복원 시 endpoint 가 새 id 로 만들어질 때 문서 참조 (가설, 미확인).

**지우는 것** — `projectLocalEviction.clearProjectLocalContent`: 한 readwrite 트랜잭션 안에서 도장을 다시 대조한 뒤 `documents` · `document_heads` · `document_parts` · `documents_backup` · `collections` · `collection_runtime` · `api_endpoints` · `variables` · `events` · `actions` (문서 root mirror) 의 그 프로젝트 행, 이어서 history DB 의 스냅샷 (projectId) · entry · page meta (문서 node id). **남기는 것**: `projects` 행 (이름 — 목록 요약) · 연결 기록 (`clearedAt`). 자산 바이트는 root 가 사라져 이후 GC 가 (유예 7일) 회수한다.

**순서 · 중단** — 연결 기록에 `clearedAt` 을 먼저 쓰고 지운다 (삭제 직후 중단돼도 열 때 빈 문서로 폴더를 덮지 않는다). 대조가 어긋나면 DB 에 문서가 남아 있을 때만 표식을 되돌린다. sweep 도 핸들을 읽으므로 복원과 같은 crash sentinel (`composition.dir-link.evicting` = 시작 시각 — 5분 안이면 다른 탭 실행, 넘으면 끝나지 못한 실행 → `evict-disabled`).

**비운 프로젝트 열기** — 연결 복원이 `cleared` 상태 (헤더 폴더 버튼 경고 · "연결 폴더에만 있음") 로 시작하고 폴더에 쓰지 않는다. 메뉴 "폴더 내용으로 열기" = 권한 (클릭 안) → 폴더 세대 읽기 → 가져오기 적용 → `clearedAt` 해제 → 이후 평소처럼 폴더에 쓴다. 불러오기 전 편집은 불러오기가 대체한다.

**실행 시점** — 자산 GC (부팅 뒤 idle, 하루 1회) 앞. 연결 표식이 없으면 연결 DB 를 열지 않는다. lazy 경계: `assetGcRoots` 안의 중첩 dynamic import — scheduler (initial) 에 import 지점을 더하면 preload 목록이 initial 에 붙었다 (실측 +108 B).

**증거**

- unit `projectLocalEviction.test.ts` 14: 도장 같으면 그 프로젝트만 비움 (다른 프로젝트 · history 유지, `projects` 행 유지) · 문서/collection 변경 뒤 "changed" · sweep 조건별 (recent · unsynced · folder-changed · no-permission · open · folder-unreadable · changed) 비우지 않음 · 비운 프로젝트 resume = cleared · 폴더 쓰기 없음 · sentinel 3. 원복 RED 5/5 (트랜잭션 안 도장 재대조 · write 의 clearedAt 가드 · 폴더 revision 대조 · 기간 조건 · 폴더 세대 읽기 검증 — 각각 끄면 1 실패).
- live `adr235-evict-live.mjs` **7/7** (Chrome 153 영속 프로필 · OPFS 폴더, V6 = 판독 수리 뒤 추가 — SPA 이동 뒤 쓰기 계기에도 이전 연결이 폴더에 쓰지 않음): V1 편집 → 폴더 세대 + 도장 (= DB head) · V2 A 가 다른 탭에서 열려 있으면 비우지 않음 · V3 닫힌 뒤 기간 경과 → 문서 · 백업 비움 · `projects` 행 유지 · `clearedAt` · V4 열면 cleared · 편집해도 폴더 revision 그대로 → "폴더 내용으로 열기" → 요소 복원 · 다시 폴더에 씀 (revision 3) · V5 폴더에 없는 DB 변경 (도장 불일치) → 비우지 않음 · page error 0. 회귀: G6 6/6.
- 번들: Builder 1,420,983 · Preview 622,556 (상한 1,421,000 / 623,000 안 — Builder 여유 17 B). 줄인 과정: BuilderCore 트리거 → GC 스케줄러 (중첩 dynamic import) · 열림 잠금을 lazy 연결 모듈로 · 새 i18n 키 1 (메뉴는 기존 "폴더 내용으로 열기" 재사용) · 열 때 토스트 없음 (버튼 경고로 대체).
- 한계: 권한을 기억하지 않는 브라우저 설정이면 (Chrome 기본은 탭을 닫으면 권한 초기화 — "방문할 때마다 허용" 을 고른 폴더만) 조건 4 에서 비우지 않는다 — 폴더를 확인할 수 없으면 지우지 않는 쪽을 택했다.
