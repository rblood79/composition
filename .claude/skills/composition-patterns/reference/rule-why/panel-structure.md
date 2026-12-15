# panel-structure.md — 사건 · 실측 기록 (Why)

> [panel-structure.md](../../../../rules/panel-structure.md) 의 규칙 항목에서 옮긴 사건 기록 (2026-12-03, 경로별 rule 자동 로드 크기 축소). 규칙 문장은 rule 에 그대로 있고, 각 항목 앞의 인용이 그 규칙의 첫머리다. 같은 증상을 디버깅할 때 · 규칙을 바꾸거나 예외를 판단할 때 읽는다. 2026-12-15 부터 「칸은 그 대상이 읽는 prop 만」 의 규칙 문장은 [panel-structure-design-panel.md](../../../../rules/panel-structure-design-panel.md) 에 있다.

## 1. DOM 계층 규칙

- 「**아이콘 탭 줄은 `PanelIconTabList` 하나** (`components/panel/`, 2026-11-10 사용자 결정 「Design 쪽 기준」) — 선택된 탭만 라벨을 달고 폭은 내용 (아이콘 + 라벨) 이 정한다 (남는 폭으로 늘이지 않는다 — 탭 수가 적은 패널만 넓 …」 — **Why**: Navigator 는 폭 320 이상이면 모든 탭에 라벨 (container query) · 같은 폭 · medium, Design 은 늘 선택 탭만 · 선택 탭이 늘어남 · regular 로 같은 모양을 두 벌로 구현해 넓은 폭에서 두 탭 줄이 달랐다.
- 「**칸은 그 대상이 읽는 prop 만 — 「전 종류 공통」 이라 조건을 빼지 않는다**: 한 binding 이 여러 종류를 받으면 (Chart 36 종) 모든 종류가 읽는 칸만 조건 없이 두고 나머지는 `visibleWhen` 을 단다 — 종류 판정은 그리는 쪽의 소비 목록 (Chart …」 — **Why (2026-11-16 /fix)**: 범례 · 값 이름표 · 범례 자리를 「공통」 으로 두어 family 21 · 12 · 6 종에서 패널에만 있는 칸이 됐고, 검사가 조건 없는 칸을 건너뛰어 잡지 못했다.
- 「라벨 있는 필드 그룹은 `fieldset.properties-aria.{고유클래스}` + `legend.fieldset-legend`」 — **Why (2026-07-24 사용자 지적)**: ComponentSemanticsSection 의 Overrides 블록만 `div` + `aria-label` + `span` 이라 패널 전체 패턴 (TypographySection · LayoutSection · TransformSection · FillSection · ThemesPanel · PropertySelect · PropertySlider 등 20곳 넘게 fieldset + legend) 에서 벗어나 있었다. 라벨을 `span` 으로 두고 접근 이름을 `aria-label` 로 따로 주면 시각 라벨과 접근 이름이 두 소스로 갈린다. 시험은 `getByLabelText` 가 아니라 `getByRole("group", { name })` 으로 찾는다 — @testing-library/dom 10.4.1 의 `getByLabelText` 는 fieldset > legend 라벨링을 인식하지 못했다 (실측). fieldset 은 기본 `min-width: min-content` 라 긴 글자가 패널 폭을 밀어내므로 고유 클래스에 `min-width: 0` 을 준다.
- 같은 규칙의 「고유클래스」 병기 — **Why (2026-07-24 live 실측 → `6c8079829` 2026-07-25 삭제)**: 당시 `panel-system.css` 의 `.properties-aria` · `.fieldset-legend` 규칙은 `.section` 안에 `.panel-wrapper[data-panel="properties"] .section-content` 를 중첩해, 계산된 선택자가 `.section .panel-wrapper … .properties-aria` 였다. 실제 DOM 은 `.panel-wrapper` 가 `.section` 의 조상이라 한 번도 매칭되지 않았다 — 패널의 fieldset 전부 `display: block` · `gap: normal`, legend 는 10px 가 아니라 12px 였다. 「`properties-aria` 와 중복이니 고유 클래스의 flex · gap 을 지운다」 는 판단이 회귀를 만들었다 (computed style 로 발견해 복원). 그 죽은 블록은 ADR-163 Phase 1 에서 삭제됐고 레이아웃은 컴포넌트 고유 클래스가 직접 갖는다.

## 아이콘 — 여러 화면에 나오는 액션은 정본에서 고른다 (2026-08-16)

> 2026-12-15 부터 이 절의 규칙 문장은 [panel-structure-ts.md](../../../../rules/panel-structure-ts.md) 에 있다.

- 「**"추가" 어포던스는 `Plus` 하나** — 아이콘 단독 버튼이든 텍스트 동반 버튼이든 같다. 예외는 **같은 화면에서 두 종류를 더할 때의 구분 변종**뿐 (묶음 추가 `FolderPlus` ↔ 항목 추가 `Plus` — 2026-11-12 `ItemsManager` 의 묶음 추가 …」 — **Why (기각한 대안)**: 실측상 "아이콘 단독 = `CirclePlus` / 텍스트 동반 = `Plus`" 라는 잠재 규칙이 있었고 `CirclePlus` 6/6 이 일치했다. 채택하지 않은 이유 — ① 이미 새고 있었다(FillSection 2건은 아이콘 단독인데 `Plus`) ② **기계 집행이 불가능하다** (JSX 형제에 텍스트 노드가 있는지로 판정해야 해 정적 스캔이 취약) ③ `PanelHeader actions` 자리의 다른 아이콘(gear/trash)이 전부 선화 단독이라 거기서 원형 변종만 튄다.
