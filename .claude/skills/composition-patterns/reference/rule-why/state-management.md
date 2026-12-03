# state-management.md — 사건 · 실측 기록 (Why)

> [state-management.md](../../../../rules/state-management.md) 의 규칙 항목에서 옮긴 사건 기록 (2026-12-03, 경로별 rule 자동 로드 크기 축소). 규칙 문장은 rule 에 그대로 있고, 각 항목 앞의 인용이 그 규칙의 첫머리다. 같은 증상을 디버깅할 때 · 규칙을 바꾸거나 예외를 판단할 때 읽는다.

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
