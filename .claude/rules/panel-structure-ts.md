---
description: 빌더 패널 규칙 중 `.ts` 에도 걸리는 항목 — 패널 id · 지연 로드 import · 아이콘 정본
paths:
  - "apps/builder/src/builder/components/panel/**/*.ts*"
  - "apps/builder/src/builder/panels/**/*.ts*"
  - "apps/builder/src/builder/layout/**/*.ts*"
---

# 빌더 패널 표준 구조 규칙 — `.ts` 공통 항목

> [panel-structure.md](panel-structure.md) §1 · §2 · §아이콘 · §금지에서 가른 항목이다.

- **패널 id 는 저장 키다 — 패널을 합쳐도 id 는 남긴다** (Events → Interactions · Properties + Styles → Design, ADR-252). 합친 패널의 id 에 묶인 CSS 는 그 패널이 원래 그리던 본문 (탭) 으로 범위를 좁힌다 (`.panel-wrapper[data-panel="properties"] .design-property-contents …`) — 그대로 두면 새로 들어온 탭의 섹션 배치를 덮는다. **반대 경우 — 패널을 없앨 때는 id 를 지워도 된다** (ADR-288, 2026-10-28: `datatableEditor` · `datatableField` 가 `datatable` 하나로): 저장 레이아웃의 V4 정규화 (`normalizePanelWorkspaceLayoutV4`) 가 등록에 없는 id 를 rail · visibility · row 에서 버리므로 무시 경로가 따로 없다 (`panelWorkspaceLayoutV4.unknownPanel.test.ts`). 레이아웃 fixture 가 그 id 를 generic 패널로 쓰고 있었으면 다른 id 로 바꾼다.
- **지연 로드하는 패널 컨트롤은 첫 화면 모듈을 import 하지 않는다** — 그 모듈의 함수는 props 로 받는다 (`ChartLayerControls` 의 `moveItem` · `evaluateVisibility`), 이미 따로 나뉜 chunk (공용 위젯 · i18n · 아이콘) 만 import 한다. **Why (2026-12-03, ADR-328 Phase 5)**: 지연 chunk 가 첫 화면 모듈 둘 (`chartPresentationPatch` · `generic/evaluateVisibility`) 을 import 하자 번들러가 그 모듈을 공유 chunk 로 떼어 Builder initial 이 gzip +930 B (상한 초과) 였다 — 옮긴 코드가 아니라 chunk 경계의 압축 손실이다. 값 계산을 지연 쪽으로 옮겨도 그 계산이 첫 화면 모듈을 부르면 같다. 확인은 `adr209-bundle-closure.mjs --compare`.
- 신규 `data-panel` id 는 kebab-case (기존 id 는 persist key 라 rename 안 함).

## 아이콘 — 여러 화면에 나오는 액션은 정본에서 고른다 (2026-08-16)

빌더 크롬 아이콘은 106개 파일이 `lucide-react` 를 각자 import 한다 (고유 220심볼 / import 지점 537). **대부분은 그대로 두는 것이 맞다** — 1회성 아이콘을 모으면 조회 비용만 늘고 막아 주는 것이 없다. 정본이 필요한 것은 **같은 액션이 여러 화면에 나오는 항목**뿐이고, 거기서만 한쪽을 바꿔도 아무것도 안 막히는 문제가 생긴다 (실측 발산 3건: 삭제 `Trash2`↔`Trash`, 눈금자 `RulerDimensionLine`↔`Ruler`, 추가 `Plus`↔`CirclePlus`).

- 정본: `apps/builder/src/builder/config/actionIcons.ts` 의 `ACTION_ICONS` (+ 파생 `ALIGNMENT_ICONS` / `DISTRIBUTION_ICONS`).
- 등재 기준 — ① 같은 사용자 액션이 **2개 이상 surface** 에 노출 ② 그 액션이 **한 벌로 읽히는 묶음**이면 묶음 전체 (정렬 8종처럼 낱개만 등재하면 나머지가 다시 갈린다). 기준 미달이면 등재하지 않는다.
- **치수·색은 정본이 소유하지 않는다**: 같은 삭제라도 컨텍스트 메뉴 14px / 툴바 16px 이고 그게 맞다 (surface 밀도). registry 는 "무엇을" 만, 호출부가 "얼마나 크게 / 무슨 색".
- **"추가" 어포던스는 `Plus` 하나** — 아이콘 단독 버튼이든 텍스트 동반 버튼이든 같다. 예외는 **같은 화면에서 두 종류를 더할 때의 구분 변종**뿐 (묶음 추가 `FolderPlus` ↔ 항목 추가 `Plus` — 2026-11-12 `ItemsManager` 의 묶음 추가를 걷어내 지금 쓰는 곳은 없다). 구분할 상대가 없으면 변종을 쓰지 않는다.
- **같은 화면 그룹 안에서 두 항목이 같은 그림이면 그 열은 정보가 0이다** — 한 토글 그룹 / 한 탭 줄 / 한 섹션의 필드들은 서로 다른 그림이어야 한다. 뜻이 맞아도 변별이 없으면 부적합이다 (2026-08-30 전수조사 실측: Typography 4필드 전부 `Type`, justify 3옵션 중 2개가 `AlignHorizontalSpaceAround`, API 탭 body/response 둘 다 `FileJson`, radial gradient 4필드가 `MoveHorizontal`/`MoveVertical` 2개). 반대로 **상호 배타적인 분기**(linear/radial gradient, 접힘/펼침 모드)나 **같은 뜻의 반복**(메모리 지표 4장)은 같은 그림이 맞다.
- **패널 정체 아이콘은 rail ↔ 패널 헤더가 같아야 하고, 그 패널 안의 행 아이콘과 달라야 한다** — 옆 패널의 모든 행에 깔린 그림을 rail 에 쓰면 식별 장치가 아니다 (같은 실측: Navigator rail `File` = LayerTree 잎 노드, Components rail `Box` = LayerTree 요소 노드). 다른 패널의 정체 아이콘을 빌려 쓰는 것도 같은 이유로 금지 — 삭제된 Monitor 패널 시절 헤더 메뉴의 Monitor 항목이 `Monitor`(같은 헤더의 desktop breakpoint), Monitor 패널의 History 카드가 `Activity`(패널 자신) 였다.

- 판정 기준은 **"같은 그림" 이 아니라 "같은 액션"**. 심볼만 겹치는 것은 `INTENTIONAL_DIVERGENCE` 에 사유와 함께 등재한다 — TypographySection 의 정렬 6종은 `textAlign` **스타일 값**, `PropertyNumberInput` 의 `Plus` 는 `Minus` 와 짝인 **스테퍼 증가**, 랜딩(`App.tsx`)의 아이콘은 액션 없는 장식.

집행: `actionIcons.static.test.ts` 3조항 — ① 등재 심볼의 registry 밖 직접 import 0건 ② 등재 항목별 소비처 ≥1 ③ **금지 변종 0건** (`Trash`/`Ruler`/`CirclePlus`/`PlusCircle` — 정본이 다른 그림을 쓰는 액션의 대체 심볼. ①은 registry 가 import 하는 심볼만 보므로 고쳐 놓은 발산의 **재도입**은 ③이 맡는다).

## 금지 패턴 요약 — 아이콘

- ❌ `ACTION_ICONS` 등재 액션의 아이콘을 `lucide-react` 에서 직접 import (`actionIcons.static.test.ts` FAIL)
- ❌ 금지 변종 사용 — `Trash`(→`delete`) / `Ruler`(→`toggleRulers`) / `CirclePlus`·`PlusCircle`(→`add`)
- ❌ "추가" 버튼이 아이콘 단독이라고 원형 변종 사용 — 구분할 상대가 있을 때만 변종
- ❌ 1회성 아이콘을 `ACTION_ICONS` 에 등재 (소비처 ≥1 조항은 통과해도 등재 기준 미달)
- ❌ `ACTION_ICONS` 에 치수·색 필드 추가 — surface 밀도 분기를 registry 가 흡수하게 된다
