# ADR-337 breakdown — Pages 시스템 collection · 내비게이션 연결

> 본문: [ADR-337](../337-pages-system-collection-navigation-binding.md). 이 문서는 Phase · 파일 · 시험의 구현 상세다. 결정은 본문이 정본이다.

## 1. 전제 점검 (fork 4 질문)

새 ADR 분리가 아니다. 선행 ADR (248 · 286 · 291 · 284 · 310 · 304) 의 결정 위에 행 원본 하나를 더한다.

- **base / 응용**: base = 문서 데이터 층 (Pages 시스템 collection), 응용 = 내비게이션 컴포넌트의 연결과 ADR-304 preset 기본값. 같은 ADR 안에서 base 를 먼저 (Phase 1 · 2), 응용을 나중에 (Phase 3 · 4) 한다.
- **schema 직교성**: 새 entry kind 없음. `CollectionEntry` 에 표식 하나 (`system: "pages"`) 뿐이다. 페이지 schema 는 무변경이다.
- **의존 방향**: 시스템 collection → `PageEntry` (읽기 전용). 반대 방향 (페이지가 collection 을 읽음) 은 없다.
- **판독**: 전제는 사용자 대화로 확정했다 (본문 Status). 판독은 phase 당 1 + 수리 검증 1.

## 2. Phase 0 — 진입 목록 실측 (G0)

변경 전에 아래 두 목록을 코드에서 다시 세고 이 절에 기록한다.

### 2.1 행을 읽는 진입 (투영이 지나야 할 곳)

| 진입                   | 파일 (추정)                                                               |
| ---------------------- | ------------------------------------------------------------------------- |
| Canvas 행 원본         | `apps/builder/src/builder/catalogRuntime/catalogDataRead.ts`              |
| Preview · Publish 세션 | `packages/shared/src/catalog/runtime/` 세션 `boundRows`                   |
| Preview 데이터 정의    | `packages/shared/src/catalog/runtime/catalogData.ts` `catalogRuntimeData` |
| Data 패널 격자         | `apps/builder/src/builder/panels/datatable/`                              |
| Code 보기              | `packages/shared/src/codeView/generate.ts`                                |
| AI 데이터 읽기 도구    | (Phase 0 에서 grep)                                                       |

### 2.2 행 · 셀을 쓰는 진입 (시스템 열 쓰기를 거절할 곳)

`collections/intake/__tests__/adr313Wiring.static.test.ts` 의 진입 목록과 `reduceDataOps` op 목록에서 시작한다 — 붙여넣기 · 파일 · 가져오기 · 격자 입력 · 행 양식 · Form 값 · AI · Builder API 실행 · Preview 세션 편집 (`edit` · `insert` · `remove`).

### 2.3 기준선

100 페이지 문서 (손으로 만든 페이지 — 부하 복제 아님). 변경 전에는 SideNav · Nav 가 바인딩 반복을 받지 못하므로 (F5) 대조군은 같은 소비 부하로 맞춘다: Breadcrumbs 1 + Tree 1 (SideNav 대신 — 같은 `parentId` 트리) + ListBox 1 (Nav 대신) 을 100 행 mock collection 에 연결하고 mock 행 이름 편집의 frame p95 를 잰다 (리뷰 Round 1 LOW). 대조군 렌더 비용이 SideNav · Nav 와 같다는 근거는 없다 — G0 에서 두 arm 의 항목 수 · record 수를 같이 기록한다 (Round 2 LOW deferred). 측정 조건 (visibilityState · CPU throttle) 을 기록한다.

## 3. Phase 1 — 시스템 collection 과 투영 (G1 a · b)

- `CollectionEntry.system?: "pages"` · 문서 검증: 시스템 collection 은 프로젝트당 하나 · 삭제 거절 · `mockData` 행 key 는 페이지 id 만.
- 투영 함수 `pagesSystemRows(graph | reader)` — `packages/shared/src/catalog/runtime/pagesSystemRows.ts`. 본문 Decision 2 의 8 열, `pageIds` 순서, 부품 page 제외, 사용자 열 left join.
- 표식 entry 가 없을 때의 가상 collection (읽기 쪽) 과 첫 쓰기 명령의 entry 생성 (같은 step).
- 다섯 규칙의 거절 코드: `PAGES_ROW_ADD` · `PAGES_ROW_REMOVE` · `PAGES_COLUMN_RESERVED` · `PAGES_SYSTEM_CELL` — 시험마다 원복 RED.
- 페이지 삭제 명령이 그 행의 사용자 값도 지운다 (`removePage` 의 같은 transaction).

## 4. Phase 2 — 읽는 진입 연결 · 다시 읽기 (G1 c · G2)

- §2.1 의 진입 전부가 `pagesSystemRows` 를 지난다. 정적 게이트 `adr337PagesProjection.static.test.ts` (import 경로).
- §2.2 의 쓰는 진입 목록 게이트 — 새 진입이 시스템 열을 쓰면 실패.
- 지금 페이지 · 프로젝트 entry 변경은 `compositionRoot.ts:10448` `structureChanged` 로 root 전체를 다시 만든다 그러나 행 캐시 `fromCollectionEntry` · `catalogRuntimeData` 는 collection identity 를 봐서 투영 행이 낡을 수 있다 — 페이지 의존 (`pageIds` · 페이지 entry revision) 을 캐시 키에 늘 넣는다 (리뷰 Round 2). 그 다음 비용을 줄이려면 연결 root 의존 (`dataReaderRoots`) 으로 좁힌다.
- G1 의 import 정적 검사는 호출 · 캐시 갱신까지는 증명하지 않는다 — 그것은 G2 단위 (페이지 명령 뒤 결과) 와 G3 live 가 맡는다.
- 단위: 페이지 명령 7 종 뒤 연결 노드 record 가 같은 step 에서 바뀐다.
- 측정: §2.3 과 같은 조건에서 페이지 이름 편집 frame p95.

## 5. Phase 3 — 컴포넌트 연결 (G3 일부)

- `COLLECTION_TYPE_TABLE` 에 `SideNav` (item `SideNavItem`, `parentId` 트리) · `Nav` (item `Link`).
- SideNav 트리 바인딩: Tree 의 `nestTreeRows` 경로를 SideNav 에 연다. 페이지 행은 하위 행이 있어도 `href` = `route` (현재 표시 · `aria-current` — 본문 Decision 6, 리뷰 Round 1 M1). 묶음 행 (페이지 아님) 만 `href` 없음 (RAC 열고 닫기). 사용자 결정 5.
- Breadcrumbs: `ancestors` 를 현재 페이지 기준으로 펼친 행 — Canvas = 노드가 놓인 페이지, Preview · Publish = 세션 현재 페이지.
- 현재 페이지 표시: 세션 경로와 `route` 비교 (RAC 가 `aria-current`).
- Properties 의 Data source 에서 「Pages」 를 고를 수 있다 (사용자 결정 2 의 이름 · 위치).

## 6. Phase 4 — Data 패널 · 놓기 기본값 (G3)

- Data 패널: 시스템 열 읽기 전용 · 이름 · 경로 · 부모 칸 편집은 페이지 명령 (`updatePage`) 으로, 행 추가 · 삭제 버튼 없음, 잠금 표식.
- 사용자 결정 1 (`isDynamic` 열 · 기본 보기) · 3 (놓을 때 Pages 에 연결) 적용 — ADR-304 Dashboard preset 의 SideNavPanel · Breadcrumbs 포함.
- live G3 (본문 Gates).

## 7. Phase 5 — 여러 메뉴 (G4)

- 필드 타입 「Page」 (사용자 결정 4) — 값 = 페이지 id, 편집기 = 페이지 Select.
- 참조 열 옆 읽는 시점 열 `<열>.name` · `<열>.route`, 지워진 페이지 「대상 없음」 (`rows.view.broken` 방식).
- `pnpm codex:preflight` · `pnpm docs:stale-symbols`.
- 규칙 문서: `data-interaction.md` §4 에 「Pages 시스템 collection」 한 줄 (투영 함수 · 다섯 규칙 · 게이트 이름).

## 8. 기록

(execute-adr 가 Phase 마다 채운다.)
