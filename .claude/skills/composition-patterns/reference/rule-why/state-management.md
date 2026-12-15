# state-management.md — 사건 · 실측 기록 (Why)

> [state-management.md](../../../../rules/state-management.md) 의 규칙 항목에서 옮긴 사건 기록 (2026-12-03, 경로별 rule 자동 로드 크기 축소). 규칙 문장은 rule 에 그대로 있고 (2026-12-15 부터 Components 탭 · 원본 항목은 `state-management-components.md`, 글자 편집 · 패널 입력 항목은 `state-management-panel-input.md`), 각 항목 앞의 인용이 그 규칙의 첫머리다. 같은 증상을 디버깅할 때 · 규칙을 바꾸거나 예외를 판단할 때 읽는다.

## 1. 무엇이 어디에 있나

- 「**Collection 보기 캐시 (2026-11-03)**: 평가기가 실제 읽은 참조 대상의 행·schema와 미존재 대상까지 의존성으로 기록하고, 참조도 `resolveCollectionSnapshot` 정책을 따른다.」 — **Why**: 직접 참조만 추적하면 Users → Teams → Organizations의 마지막 행 변경 후 필터가 이전 결과를 재사용했고, 참조의 별도 데이터 선택은 mock fallback·loading 상태를 직접 바인딩과 다르게 읽었다.
- 「**Home = 프로젝트 첫 페이지 (`catalogHomePageId` — `commands/project.ts`, 사용자 결정 2026-11-11)**: Navigator 트리 · Canvas 페이지 격자 · 페이지 설정이 이 함수 하나를 읽는다. Home 은 다른 페이지 아래로 들 …」 — **Why**: Navigator (「부모 없는 route `/`, 없으면 첫 root」) 와 Canvas (첫 페이지) 의 판정이 달라, Home 에 부모를 주면 Navigator 의 Home 표시만 다른 페이지로 옮겨 갔다.

## 3. 핵심 규칙

- 「소유자 속성으로 자식 장식을 그릴 때도 derived props와 의존성 전파를 함께 선언한다.」 — **Why (2026-11-03)**: SheetOverlay의 `preventDismissal`과 `swipeDirection`을 자식 Sheet에 전달하여 Canvas·CSS handle 표시와 방향을 맞추고, 속성 편집·Undo에 따른 갱신을 검증했다.
- 「**원본 instance 인 template 자리는 자기 값을 안쪽 원본의 루트로 넘긴다** (`resolver.ts` `instanceRoot(...)` — Menu 의 Button 자리는 Button 원본의 instance 라 record 는 Button 원본의 루트다). 넘기는 v …」 — **Why (2026-10-15)**: 목록이 base `visual` 키만 들고 layout 은 patch 를 뺀 `authoredLayout` 이라, Mobile 에서 쓴 Menu Button 의 border 와 desktop margin 이 문서에만 있고 화면에 없었다 (사용자 보고).
- 「**바뀐 데이터를 Canvas 에 알리기**: 정의 (mock 행 · schema · 프로젝트 변수 시작값) 는 문서 step 이라 consume plan 이 그것을 읽는 root 를 다시 그린다 (`compositionRoot.ts` `dataReaderRoots` — ADR-286 …」 — **Why (2026-10-21)**: boot 가 data store 초기화를 await 한 뒤 root 를 만들어 행이 이미 있는데 mount 가 바인딩 page root 전부를 다시 해석했다 (22 페이지 문서 첫 프레임의 ~1/4, 4x 에서 ~~520 ms). `refreshRows` 1회는 page root 전부 재 flatten + 장면 전체 재 bind 라 (324~~370 ms · 4x 1.3 s) 호출 수가 곧 비용이다.

## 7. Styles · Properties 패널 입력

- 「항목을 추가하는 원본은 자식 Slot 선언과 `GROUP_ITEM_TYPES` 또는 `COLLECTION_FAMILIES`를 함께 등록한다. 내부 묶음의 Slot 선택창은 `GROUP_ITEMS_WRAPPER`의 그룹 항목을 읽는다.」 — **Why (2026-11-07)** SegmentedControl·SelectBoxGroup의 두 등록, Pagination·ColorSwatchPicker·ActionBar의 Slot 선언이 빠져 있었다. 전체 팔레트와 13개 그룹의 명령·Slot 계약을 대조했다.
- 「RAC 항목의 `id`는 HTML ID와 별개로 보존하며, locale 기본 행간과 상태 부품의 시각은 공통 record 투영과 DOM 스타일에서 함께 소비한다.」 — **Why (2026-11-07)** Slot 소유 SegmentedControlItem의 자동 HTML ID가 선택 key를 덮어 Preview에서 모두 미선택으로 보였다. CJK 행간은 CSS 기본값에 가려졌고 disabled 테두리는 증분 갱신에서 누락됐다. 초기 선택·사용자 편집·Undo와 설치 S2의 실제 출력을 대조했다.
- 「Avatar의 숫자·`lh` 크기는 별도 scalar 값 계약으로 검증하고, `lh` 기하는 실제 상속 font·line-height와 같은 갱신 의존성을 사용한다.」 — **Why (2026-11-07)** 상위 fontSize 20→24 편집에서 leaf를 typography 의존성에서 제외하면 Canvas 지름은 60에 남고 Preview는 72로 변했다. 상속 font의 leaf 갱신과 숫자·문자열 저장 왕복을 인접 회귀 검사로 확인했다.
- 「partRules의 `via` 적용과 변경 전파는 같은 `CATALOG_PART_RULE_PASS_HOSTS`를 읽는다.」 — **Why (2026-11-07)** Disclosure XL의 resolver는 제목을 20px·700으로 해석했으나 Heading을 통과하는 Button 자식이 증분 갱신에서 빠져 Canvas는 14px·600에 남았다. 제목·아이콘의 재해석과 Undo/Redo를 회귀 검사로 확인했다.

## 2026-12-03 둘째 정리에서 옮긴 기록

### ---

- 「복원한 필터 트리 안에서 새 규칙 ID의 고유성을 확인한다.」 — **Why** 재방문 뒤 첫 규칙이 기존 조건을 덮었다 (ADR-320 h12)
- 「일반 Property에는 RAC context `slot` 선택·해제를 노출하지 않는다. 역할 이름·미지정· …」 — **Why (2026-11-07)** 모든 컴포넌트에 적용한 사용자 결정으로 공통 본문 두 경로의 RAC slot 선택창과 Sheet의 일반 필드를 숨긴다
- 「catalog의 Slot 제공자·소비자 및 상태 수신 등록은 실제 RAC context와 함께 갱신한다.」 — **Why (2026-11-07):** SelectBox의 ListBoxItem Text와 ActionBar의 clear Button은 실제 context가 있어도 제공자 등록 누락으로 새 자식의 Slot 편집이 숨겨졌고, 새 타입의 disabled 수신 누락은 Canvas와 DOM의 활성 상태를 갈랐다 (`s2CompositionPatterns.test.tsx`)
- 「상속·Slot은 binding, 원본의 내부 controller, Property, 실제 context 소비 …」 — **Why (2026-11-07)** TextArea 수신 별칭과 Form size 키가 빠져 상태·크기가 상속되지 않았고, 13개 Canvas Label은 상위 required를 계산하지 않았다. Image의 별도 속성 계약과 trigger-root 원본의 Slot 전달도 일반 primitive 등록만으로 연결되지 않았다
- 「RAC 선택 wrapper의 자동 선택은 부모 slot까지 합쳐진 실제 그룹 상태를 읽고 시작한다.」 — **Why (2026-11-07):** SegmentedControl이 own prop만 확인해 slotted 초기 선택을 첫 항목으로 덮고 controlled context에는 마운트 변경 이벤트를 보냈다
- 「필드 `value` 편집에는 일반 Text의 개행용 `white-space` 자동 승격을 적용하지 않는다.」 — **Why (2026-11-07):** TextArea의 실제 Enter 입력이 Input에 지원되지 않는 `whiteSpace: pre-wrap`을 preview/commit하여 `CATALOG_CANVAS_VISUAL_UNSUPPORTED` 렌더 실패를 일으켰다
- 「Input의 편집 값과 표시 값은 같은 가장 가까운 field owner를 해석한다. 빈 값도 편집 채널을 …」 — **Why (2026-11-07):** TextArea·ColorField Input이 owner 값을 placeholder로만 파생해 Canvas에서 value를 편집할 수 없었다. 자식 value override를 쓰면 RAC owner context와 저장 값이 갈라지므로
- 「Collection의 RAC 선택 값은 키 배열과 `"all"` sentinel을 끝까지 구분하며, 재마운트 …」 — **Why (2026-11-07):** Preview ListBox에서 Ctrl+A 뒤 `selectedKeys`를 배열로 단정해 `keys.join is not a function`으로 렌더가 중단됐다
- 「Code에서 인접 변수의 기본값을 함께 바꿀 때 기존 이름이 남은 선언은 기존 변수 ID에 반영한다.」 — **Why (2026-11-07):** 한 편집 hunk에 포함된 두 번째 useState를 삭제·재생성하면 컴포넌트의 PropVar가 이전 ID를 가리켜 autoFocus 연결이 사라졌다
- 「선택 · 펼침은 그룹이 저장한다 (ADR-308, 2026-11-12): 그룹의 `selectedKey(s) …」 — **Why**: 선택이 항목 `isSelected` 에 있어 그룹 칸이 두 그룹에만 있었고 instance 별 선택 · 컴포넌트 속성 · 데이터 행 선택이 불가능했다. contract 64

### 2. 편집 파이프라인 (순서 필수 보존)

- 「테마 변경은 transaction consumer 안에서 새 토큰으로 root를 한 번만 만든다. 실패 시 …」 — **Why (2026-11-02)**: activeThemeId의 project `put`을 기존 root의 전체 갱신으로 소비한 뒤 `afterStep`에서 다시 root를 만들어 600요소 전환의 layout 계산이 2회 발생했다

### 3. 핵심 규칙

- 「작성된 상태가 자식의 존재 여부를 결정하면 소유자 값 해석과 증분 의존성 갱신을 함께 연결한다.」 — **Why (2026-11-03)**: Sheet의 `defaultOpen=true`가 Preview에서는 열렸지만 Canvas는 overlay를 항상 숨겼다
- 「텍스트 편집 범위의 focus 이탈은 editor DOM뿐 아니라 Typography와 portal을 포함해 …」 — **Why (2026-11-02, ADR-299)**: editor에만 붙은 focusout은 패널 input→Tab 범위 이탈을 놓쳐 Chromium·WebKit에서 커밋 0회였다
- 「RichText 편집기의 로딩 화면은 원본 runs와 동일한 mark/token 해석을 사용하며 plain …」 — **Why (2026-11-03)**: 새로고침·Dashboard 재진입 첫 편집의 textarea fallback은 64px·24px 서식을 제거해 표시했고, 로드 전에 입력하면 runs를 문자열로 덮어썼다
- 「composition root 의 되돌리기 journal (`undoLog`) 은 바뀐 원소 하나를 기록한다 …」 — **Why (2026-11-19):** 행마다 복사해 O(N²) — 가상 Table 2,000 행에서 Publish 탭이 죽었다 (`boundRowsJournalLinear.test.tsx`)
- 「컴포넌트 원본은 정의가 소유하는 template 이고 Local page 가 그것을 그린다 (ADR-279, …」 — **Why (2026-10-21)**: 기본 원본이 Library page 에 사는데 사용자 원본만 page 에 남아 비대칭 (사용자 「잘못된 선택」) — ADR-260 의 `originRef` 세 모양 · Restore · 숨은 template 은 모두 삭제, contract 46
- 「Components 탭의 Library · Local page 는 문서의 page 다 (ADR-282 Pha …」 — **Why**: 그리는 자식을 명령이 보면 칸을 걷는 명령 (해제의 주소 재작성) 이 view 표본을 쓰려 했다 (`INVALID_ID`)
- 「Components 탭의 Library · Local page 는 문서의 page 다 (ADR-282 Pha …」 — **Why (2026-10-25)**: 경로형 id (평균 99 B, 부모 `children` 이 반복) 와 Column · 줄 · 칸 frame 으로 Library page 가 867 KB 였다 (사용자 「Library 가 왜 1mb」) → 464 KB
- 「Components 탭의 Library · Local page 는 문서의 page 다 (ADR-282 Pha …」 — **Why (2026-10-25)**: Phase 3 로 page 노드가 문서 노드가 되자 잠금이 사본만 막아 「잠금해제 하지 않아도 수정 가능」 했다

### 7. Styles · Properties 패널 입력

- 「글자 편집 상자 = ProseMirror 입력 층 (ADR-299): 텍스트 선택 때 `textEditor/ …」 — **Why (2026-11-02 live)**: Properties 가 작성 값을 그대로 읽어 `[object Object]` 를 보였다
- 「놓은 원본 instance 의 slot 기본 내용은 놓는 순간 소유 노드 (`fillSlot`) 다 — `i …」 — **Why (2026-10-14, 같은 날 둘째)**: patch 가 `fillSlot`을 덮어 Card Content · TabList · Menu 의 style 한 번이`UNOWNED_NODE` 로 거부됐다
- 「놓은 원본 instance 의 slot 기본 내용은 놓는 순간 소유 노드 (`fillSlot`) 다 — `i …」 — 「TreeItem/Default」 안의 TreeItem 이 컬렉션 밖으로 보여 원본의 selected 표시 상태가 선택으로 샜다
- 「놓은 원본 instance 의 slot 기본 내용은 놓는 순간 소유 노드 (`fillSlot`) 다 — `i …」 — **Why (2026-10-14)**: 템플릿 자리 항목은 detach · create component · ID 가 없어 "+" 로 넣은 항목과 다른 객체였다 (사용자 「slot 호스트 전부」). 그전 resolver 는 `fillSlot` 이면 행을 버렸다 ("+" 로 항목을 넣은 bound ListBox 의 행이 사라짐)
- 「렌더 중 ref 를 갱신하지 않는다 — 렌더가 소비하는 입력·헤더 스냅샷은 state 또는 외부 구독으로 읽 …」 — **Why (2026-10-12 lint 수리)**: 렌더 중 ref를 갱신하면 아직 commit되지 않은 렌더의 콜백이 네이티브 이벤트 경로로 유출될 수 있다
- 「새 노드의 생성 props (`catalogCreationProps`) 는 「자기 값 없이 보이는 값」 (`…」 — **Why (2026-11-16 /fix)**: composite 원본 (Chart) 은`defaults: {}` 이고 값이 template 루트에 있어, 놓은 Chart 마다 Overrides 가 ~30 개였다
- 「구조 편집으로 template 부품이 owned node가 된 field의 Content 패널은 실제 부품 …」 — **Why (2026-10-14)**: Prefix 추가 시 고정된 Label·Input을 둔 채 부모 label/placeholder만 바꾸면 패널과 두 renderer가 달라진다

### 3. 핵심 규칙

- 「지운 대상을 읽는 구독은 마지막 값을 든다: `CatalogReadModel` 의 읽기가 대상이 사라져 다시 …」 — **Why (2026-11-16 /fix)**: 실패한 읽기를 지웠더니, 트리가 줄을 빼기 전에 한 번 더 그려지는 Layers 의 Chart 줄 아이콘 (`useCatalogPropSource(chartType)`) 이 새로 계산하다 `CatalogValidationError` 를 던져 Chart 를 Backspace 로 지우면 앱이 멈췄다 (회귀 `phase4cReadModel.test.ts`)
