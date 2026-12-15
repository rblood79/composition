---
description: catalog-subparts.md 「오버레이 · 컬렉션 · 감싸개」 — 오버레이 본체 slot · 컬렉션 빈 상태 · 감싸개 frame · ActionBar · Image
paths:
  - "packages/shared/src/catalog/**/generated/**"
  - "packages/shared/src/catalog/document/*[Pp]art*.ts"
  - "packages/shared/src/catalog/resolution/resolver.ts"
  - "packages/shared/src/catalog/runtime/presence.ts"
  - "packages/shared/src/catalog/runtime/compositionRoot.ts"
  - "packages/shared/src/catalog/runtime/partTree.ts"
  - "packages/shared/src/catalog/runtime/domBinding*.ts*"
  - "packages/shared/src/catalog/runtime/delegatedDom*.ts*"
  - "packages/shared/src/catalog/nesting/*.ts*"
  - "packages/shared/src/catalog/document/*[Oo]rigin*.ts"
  - "packages/shared/src/catalog/commands/structure.ts"
  - "packages/shared/src/catalog/commands/materialize.ts"
  - "packages/shared/src/catalog/runtime/actionBar*.ts*"
  - "packages/shared/src/catalog/runtime/image*.ts*"
  - "apps/builder/src/builder/catalogRuntime/slots.ts"
  - "apps/builder/src/builder/workspace/canvas/catalog/CatalogActionBar.tsx"
---

# 오버레이 · 컬렉션 · 감싸개

> [catalog-subparts.md](catalog-subparts.md) 에서 분리한 절 (2026-12-15) — 머리말 · Why · 상세 링크는 원래 파일.

- **오버레이 본체 = slot (ADR-278)**: Dialog `content` (`__content-region`) · `actions` (`__actions-region`), Popover · Tooltip 은 OverlayArrow 뒤 region frame (`__content-region`) 에 `content`, ContextualHelp `content` · `footer`, Menu `Items`. 놓은 instance 는 본체 기본 내용 (제목 · 설명 · 항목) 을 소유 노드로 갖고 (`ownSlotContents`), 커스터마이징은 Local 컴포넌트 instance 를 slot 에 (Design 패널 slot 절 · Layers drop) — Preview 의 RAC Modal · Popover · Tooltip · Menu 가 그 내용을 띄운다. 컬렉션 slot 의 채움 목록 (`catalogSlotInsertOptions` `items` 분기) 도 project 정의를 후보에 넣고 `assertNestable` 이 루트 type 으로 거른다 (MenuItem 루트만 Menu `Items` 에).
  - Canvas 는 오버레이를 열지 않는다 — Components page 샘플만 patch `displayState: "open"` (`DescendantPatchFields.displayState`, resolver 가 instance root 층 → patch → template 순으로 읽음) 으로 본체를 ◆ trigger 오른쪽에 그린다 (`presence.ts` 닫힌 오버레이 분기가 `open` record 는 숨기지 않음).
  - Local page 카드의 ◆ 도 같다: record 의 source 가 project 컴포넌트의 template root 인 trigger (`compositionRoot.ts` `originBodyOpen` → `componentOriginOf`) 의 본체 (`presence.ts` `OPEN_BODY_TRIGGERS`) 는 patch 없이 열린다 — page 의 instance 는 source 가 instance 노드라 닫힌 채. picker 의 Popover 는 본체가 부품이라 slot 이 아니다 (Local 카드에서도 닫힌 채).
- **컬렉션 빈 상태 = 직계 자식 IllustratedMessage (사용자 결정 2026-10-23)**: ListBox · GridList · Tree · TagList · Menu · CardView · Table · Timeline (`componentTraits` `emptyStateCollection`; 빈 Timeline=`div`) 는 항목 밖에 IllustratedMessage 하나를 직계 자식으로 받고, **원본 template 이 기본으로 하나 갖는다** (`reusableOriginLibrary.ts` 의 `component-*__empty-state` — 사용자가 따로 넣게 하지 않는다). Menu 만 S2 대로 「No results」 Text 한 줄 (사용자 결정 2026-11-18, `catalogEmptyStateType` · 모양은 Menu → Text part rule `menuEmptyStatePartRules`).
  - 허용은 `nestingRules.ts` `CATALOG_EMPTY_STATE_COLLECTIONS`, 지운 뒤 다시 넣기는 `catalogSlotInsertOptions`. 끝에 붙이는 넣기 (항목 「+」 · slot fill · 팔레트) 는 빈 상태 앞에 둔다 (`appendIndex.ts` `catalogAppendIndex`). EmptyState 는 컬렉션과 함께만 지워진다 — `removeTargets` · `moveNodes` 가 `REQUIRED_PART_NOT_REMOVABLE` 로 거절 (`emptyStateCollectionOf`, 직계 자식만 — 항목 안에 직접 넣은 IllustratedMessage 는 자유). Layers 이름은 「EmptyState」 (type 은 IllustratedMessage) 이고 Layers 는 Canvas 가 그리는 것만 행으로 낸다 — 세부는 details 「컬렉션 빈 상태의 Layers 표시」.
  - DOM 은 RAC `renderEmptyState` 로 그리고 (`catalogEmptyState` — 바운드 목록 첫 로드 중엔 S2 진행 원), Canvas 는 같은 조건을 `catalogHiddenAtRest` 의 `catalogCollectionHasItems` (RAC `collection.size` 처럼 `item` 만 — section 안 항목 포함, loader · Header · Separator 제외) 로 읽는다. 수동 `[data-empty]` 규칙은 Builder 자체 목록 전용 (`:not([data-catalog-id])`).
  - CardView 의 빈 상태 노드는 두 열을 걸치는 grid item (`gridColumnStart 1 / End -1`) · 가운데. Table 의 빈 상태는 TableBody 가 아니라 **Table 의 직계 자식** (TableBody 뒤, slot 없는 원본 자리) — TableBody 의 자식은 늘 Row 라는 전제를 열 · 행 명령 · 행 표본 · 칸 정렬 검사가 읽는다. DOM 은 그것을 RAC TableBody 의 `renderEmptyState` 로 넘기고 빈 본문의 RAC `tr` · `td` 는 `display: contents` (`Table.css`), Canvas 의 항목 판정은 TableBody 의 Row (`catalogCollectionHasItems`). 좌우 margin auto · 위아래 40 (S2 빈 본문 40 inset) 이라 Table (block) 과 TableBody (flex) 두 문맥에서 같은 자리다. Code 보기는 그 자리를 구조 위치로 세지 않는다 (`codeViewEmptyStatePosition` — S2 는 `renderEmptyState` prop).
- **S2 감싸개 frame — SideNavPanel · Tag**: SideNavPanel = `frame (내용, 세로 · grow) > SideNav` + `frame (바닥, margin 4) > ActionButton[slot=collapse, quiet]`, SideNav 항목의 Icon 은 SideNavItemLink 안 (S2 `treeRowLink`). Tag = `frame (내용 — S2 TagWrapper) > Icon + Avatar + Text` + `Button[slot=remove]`. 이 frame 들은 부품 조회 (`partChildrenOf` · `catalogPartParent`) 와 owner part rule (resolver `toggleFamily` — Disclosure · SideNavPanel · Tag) 이 건너므로, 항목 글자 · 색 · 크기 · 이름 (`catalogItemLabels` · `itemTextChildren` · `tagChipText`) 은 frame 안 Text 를 읽는다. Menu · TagGroup · SideNav 의 `disabledKeys` 는 항목 파생 `isDisabled` (`catalogItemKeyDisabled`) 로 Canvas 에도 그린다.
- **ActionBar · Image = S2 구조**: ActionBar 원본 = `ActionBar > frame (S2 감싸개, margin-left auto) > ActionButtonGroup[slot=Actions]` + `frame > ActionButton[slot=clear] + Text` — DOM 순서는 S2 처럼 동작 묶음 먼저, 화면은 root `flex-direction: row-reverse` 로 지우기 · 개수가 왼쪽 (엔진에 `order` 없음). 그룹 항목 「+」 는 감싸개 frame 을 건너 ActionButtonGroup 을 찾는다 (`collections.ts` `GROUP_ITEMS_WRAPPER`). 묶음 · 지우기 이름은 `CatalogActionBar` 가 S2 intl 로 (RAC `ToolbarContext` · `ButtonContext` slot `clear`).
  - CardView · Table · Tree 의 직계 자식 ActionBar = 그 목록의 막대 (S2 `renderActionBar`): 개수 · 지우기는 목록 선택 (`actionBarContainer.ts` `catalogActionBarCount` — Canvas 숨김 · 개수 글자, DOM 실행 선택), 자리는 S2 `isInContainer` (`catalogActionBarPlacement` — Canvas 는 엔진이 목록 테두리 안 기준이라 테두리만큼 뺀다) + 목록 아래 여백 (파생 `_actionBarSpace` → `catalogBoxModel` · DOM inline). DOM 은 S2 감싸개 `div.react-aria-ActionBarContainer` (`CatalogActionBarHost` — 상자 바깥 값 (크기 · margin · 자리) 은 감싸개, 채움 · 규칙 handler 는 목록으로) — 막대는 RAC GridList · Tree · Table 안에 둘 수 없다 (ARIA · focus).
  - Image 는 어디서나 `div.react-aria-Image > img` (S2 `Image`) — local slot context 의 `alt` · `src` 는 `img` 로, ref · class 는 상자로 (`domBinding.components.tsx`). **ImageCoordinator**: Skeleton 과 같은 요소 없는 context (빈 것 = Canvas 점선 자리 `catalogEmptyDropSpot`) — 안의 Image 는 같은 `group` 이름끼리 전부 받을 때까지 `loaded` 로 기다린다 (`imageCoordinator.components.tsx`, S2 reducer). Card 는 내용을, CardView 는 완성된 요소를 감싼다 (`domBinding.components.tsx` `draw` — 규칙 handler · HTML id 가 GridList 에 닿은 뒤).
