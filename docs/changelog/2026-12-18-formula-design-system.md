## [글자 크기에서 계산하는 컨트롤 치수 한 벌 「X」 — ADR-345 내장 한 벌 추가] - 2026-12-18

### Added

- **Theme 패널 「Style」에서 고를 수 있는 한 벌 「X」** — 컨트롤의 padding · 간격 · 아이콘 · 높이를 크기마다 적어 두지 않고 글자 크기 하나에서 계산한다
  - 식 (모두 1px 반올림): `py = fs/2` · `px = 11/14·fs` · `gap = py` · 아이콘 `1lh` · `높이 = lh + 2·py` (M 은 32px). `py` · `px` 는 테두리 바깥 면까지의 거리라 `padding = 값 − border` — 테두리 두께가 달라도 높이가 같다
  - 적용: Button · LinkButton · ActionButton · ToggleButton · Badge (가로 padding · 간격), 필드 상자 `Input` · `DateInput` (가로 padding), 필드 안 버튼 · 증감 (`1lh`)
  - 확인: Builder 에서 XS ~ XL 5개 크기로 Canvas · Preview DOM 치수가 같다 (Badge · Button · TextField · NumberField · ComboBox · Select)
  - 위치: `packages/shared/src/catalog/designSystem/formula/` (`ladder.ts` 식 · `rules.ts` 규칙 · `index.ts` 한 벌)
- **한 벌 토큰 `fieldButtonSize`** — 필드 안 버튼 · 증감 버튼의 정사각 크기 (`{size.field-button.<S>}`). 선택 항목이라 쓰지 않은 한 벌 (기본 · shadcn · 저장된 한 벌) 은 S2 값 그대로다
  - 위치: `designSystem/types.ts` · `validate.ts` · `tokenDependencies.ts` · `runtime/resolveThemeSnapshot.ts` · `rendering/primitives/device.ts`

### Changed

- **한 벌 X 의 Button · LinkButton 은 fill 과 outline 의 폭이 같다** — 가로 padding 을 "바깥 면까지의 거리"로 적고 (크기 칸 `paddingXEdge: "outer"`) 그 variant 의 테두리를 뺀다. 기본 한 벌 (S2) 은 그대로 (outline 이 fill 보다 4px 넓음)

- **Tag · TagGroup · TagList · Select 의 수동 시트 선언을 rule 로 이관** — 한 벌이 이 type 들을 교체할 수 있다. `TagGroup.css` 의 선언은 TagGroup rule 의 `partStateStyles` (`catalog/rule/tagGroupDom.ts`) 로 옮겼고 Spectrum 2 의 DOM 은 20개 시나리오 모두 이전과 같다. 지우기 버튼이 있는 Tag 의 끝 여백이 Canvas 에서 크기와 무관하게 M 값이던 것을 크기별 값으로 고쳤다
- X 는 Tag · 목록 · Select 까지 같은 식이다 (칩 padding `(py, px) − 1`, 칩 사이 간격 `py`, 지우기 버튼 끝 `py − 1`, 앞 아이콘 · 아바타 `1lh`, 지우기 버튼 `1lh` 정사각 · 그 안 X `lh − 4`, Select 트리거 시작 `px` · 끝 `py`)

- 필드 상자의 **끝 padding · Input ↔ 끝 컨트롤 간격** 을 코드 상수 (`fieldPrefix.ts`) 에서 필드 rule 의 크기 칸 `boxEnd` · `boxGap` 으로 옮겼다 (NumberField · ComboBox · DatePicker · DateRangePicker · SearchField · TextField). 기본 한 벌의 값은 S2 그대로 (6 필드 × 5 크기 대조 동일), X 는 모든 필드가 `끝 = py − 2 · 간격 = py` 한 규칙

- 식으로 풀리지 않는 곳은 기본 값이 남는다 — 필드 끝 padding 은 이제 각 필드 rule 의 `boxEnd` · `boxGap` 이다 (X 는 `py − 2` · `py`)

- Tag 의 앞 아이콘 · 아바타 크기와 라벨과의 간격을 **크기 칸 `leadingIconSize` · `leadingAvatarSize` · `leadingGap`** 으로 옮겼다 (Canvas 의 data-driven 칩 `resolveLeadingSlot` 과 Preview 시트의 `.tag-leading-*` 가 같은 값을 읽는다). 기본 한 벌은 S2 그대로 (아이콘 14 · 아바타 16 · 간격 4), X 는 아이콘 · 아바타 `1lh`, 간격 `py`

- **Cascader 도 한 벌 X 의 식을 따른다** — 닫힌 필드가 Select rule 의 사본이라 트리거 시작 `px` · 끝 `py` · 간격 `py` 를 같은 함수로 쓴다 (`SELECT("Cascader", "cascader")`). 상자가 없는 Autocomplete · FileTrigger 는 식이 닿을 곳이 없다
- **SegmentedControl 항목은 Button 상자의 식을 따른다** — 크기가 M 하나라 그 한 단의 높이 `H` · 가로 padding `px` · 간격 `py` 를 쓴다 (X M: 높이 32 · padding 11 · 간격 7, Canvas 와 DOM 이 같다). 항목의 Canvas 상자 규칙을 `followsRule` 로 바꿔 한 벌이 교체할 수 있게 했다
- **Tab 은 M 단의 식을 따른다** (탭 글자는 `text-sm` 한 단) — compact 높이 `H`, regular 높이 `H + 2·py` (세로 목록의 min-height 도 같다), 아이콘 ↔ 라벨 간격 `py`, 라벨을 숨긴 탭의 좌우 padding `py` (X: 32 · 46 · 7 · 7, Canvas 와 DOM 이 같다). 밀도 · 방향 블록의 길이는 기본 rule 과 같은 길이 토큰 (`scaledLengthRef`) 으로 적는다
- **OtpInput 의 칸 높이 · 간격을 rule 로 옮기고 X 에서 식으로 계산** — 칸 크기 (높이 · 간격 · 테두리 · 반경 · 글자) 가 코드 상수 (`OTP_CELL`) 였고 원본 템플릿이 컨트롤 높이 32 를 직접 적었다. 이제 원본은 높이를 적지 않고, 컨트롤 높이와 칸 간격은 rule 의 `staticSelectors` (`[data-otp-control]` · `[data-otp-cells]`) 가 정하며 Canvas (`runtime/otpCell.ts`) 와 DOM 시트가 같은 값을 읽는다. 기본 한 벌은 그대로 (32 · 간격 4), X 는 글자 16 의 한 단 (L) 으로 높이 36 · 간격 8
- **Token 칩 (TokenField 안) 높이를 필드 끝 컨트롤과 같은 `1lh` 로** — 칩의 바깥 높이가 한 줄 (`fieldButtonSize`, X: 16 · 18 · 20 · 22) 이라 필드 상자 바깥 면에서 `py` 떨어져 앉는다 (X XL: 칩 22 · 필드 40). 가로 padding 은 `px − 테두리`, 칩 안 글자 줄 높이는 테두리 두 개만큼 짧다. 한 벌이 `display: inline-block` 을 쓸 수 있게 기본 Token rule 에 `width: fit-content` 를 더했다 (inline 칩은 폭을 쓰지 않아 Spectrum 2 는 그대로 — 칩 4크기 대조 동일)
- **Menu 수동 시트의 선택 표시 열을 MenuItem rule 로 옮기고 한 벌이 MenuItem · CascaderItem 을 교체할 수 있게 했다** — `Menu.css` 의 열 (`::before` — 선택 여부와 무관하게 `1em` 을 비워 두고, 작성한 선택 표시 노드가 있으면 비킴) 이 이제 MenuItem rule 의 `partStateStyles` 다 (Cascader 행은 그 사본). Spectrum 2 의 DOM 은 이전과 같다. X 는 항목 `paddingX = px` · 선 가운데 · 선택 표시 · 아이콘과 라벨 간격 `py` (M: 높이 32 · padding 11 / 7)
- **ListBox 수동 시트 (`ListBox.css`) 를 rule 로 옮겼다 — 한 벌이 ListBox · ListBoxItem · Header 를 교체할 수 있다** — 카탈로그 목록 · 항목이 닿는 선언 (항목의 전환 · 링크 · 라벨 · 설명 · 아이콘 칸과 아이콘 격자, 목록의 `--lb-*` 변수 · 섹션 제목 · 끌어 놓기 표시 · forced colors) 은 두 rule 의 `rootSelectors` · 상태 트리 (`rule/listBoxDom.ts` — 선택자와 우선순위는 시트 그대로) 로, 카탈로그 노드가 닿지 않는 것 (가로 · 격자 배치, 색 변형, 가상 목록, 선택 체크 칸) 은 `builder-listbox.css` 의 비카탈로그 한정 선택자로 옮겼다. Spectrum 2 의 DOM 은 계산 스타일 10개 시나리오 + 합성 아이콘 · 설명 항목에서 이전과 같다 (차이 0). 끌어 놓기 표시는 GridList 와 같은 S2 focus ring 색을 쓴다
- X 는 목록 항목 (Select · ComboBox 의 행) 도 같은 식이다 — 가로 padding `px` · 선 가운데 · 선택 표시 · 아이콘 한 줄 (`1lh`) · 아이콘과 라벨 간격 `py` (M: 높이 49 · padding 11 / 7 · 아이콘 18 · 간격 7, Canvas 와 DOM 이 같다)
- **GridList 수동 시트 (`GridList.css`) 를 rule 로 옮겼다 — 한 벌이 GridListItem 을 교체할 수 있다** — 목록의 색 · box model · 섹션 열 · 머리 · 끌어 놓기 표시 · forced colors 는 GridList rule 의 `partStateStyles` (`default` 잎), 행의 격자 · 아래 선 · 이미지 · 글자 · 끌기 버튼은 GridListItem rule 의 `rootSelectors` (`rule/gridListDom.ts`), 앞 칸의 margin 은 크기 블록의 `sizeSelectors`, 행 padding 은 크기 블록의 간격 단 (`{spacing.md}` · `{spacing.sm}` — 시트가 `var(--spacing-*)` 로 쓰던 그대로라 테마의 간격 축이 행에 닿는다). 최소 높이 40 도 크기 블록의 `minHeight` 로 옮겼고 Canvas 행 상자 (`manualBoxRules` GridListItem) 가 이 값들을 활성 rule 에서 읽는다 (`followsRule`). 시트에 남은 규칙이 없어 `GridList` · `GridListItem` · `GridListSection` · `Image` 가 수동 시트 type 목록에서 빠졌다. Spectrum 2 · X 의 계산 스타일은 6 시나리오 (기본 · grid · quiet · 다중 선택 · 비활성 행) · 13 요소에서 이전과 차이 0, Canvas 와 DOM 상자가 같다.
- CSS 생성기: `skipCSSGeneration` rule 도 `composition.rootSelectors` 는 낸다 (상자 · 크기 블록은 시트의 몫 그대로), 크기 블록의 padding 은 간격 단 (`{spacing.*}`) 을 변수로 쓴다.
- 비워진 `GridList.css` 를 지우고 `index.css` 의 import 도 뺐다.
- X 는 목록 행 (GridListItem) 도 식이다 — 가로 padding `px` · 세로 `py` · 최소 높이 `H` · 앞 칸 (이미지 · 아이콘 · 선택 체크박스) 과 글자 사이 `py` (M: padding 7 / 11 · 최소 높이 32, Canvas 와 DOM 이 같다). 행 아래 1px 선은 구분선이라 식 밖이고, 라벨과 설명 사이 2 · 이미지 32 는 S2 값 그대로.
- **Tree 수동 시트 (`Tree.css`) 를 rule 로 옮겼다 — 한 벌이 Tree · TreeItem 을 교체할 수 있다** — 목록의 색 · 테두리 · box model · 끌어 놓기 표시, 행의 상자 (gap · padding · 최소 높이) · 글자 · hover · 선택 · 끌기, 펼침 단추 (`all: unset` · 단계 들여쓰기 · 펼침 회전) · 행 끝 단추 · 끌기 손잡이 · 선택 체크박스 · 드롭 표시를 Tree rule 의 `partStateStyles` 에 상태 잎 앞의 `default` 잎으로 옮겼다 (`rule/treeDom.ts`). Canvas 의 행 상자 (`manualBoxRules` TreeItem) 는 gap · padding · 최소 높이를 이 잎에서 읽는다 (`followsRule` — 간격 단 `var(--spacing-*)` 그대로라 테마의 간격 축이 행에 닿는다). 시트에 남은 규칙이 없어 `Tree` · `TreeItem` 이 수동 시트 type 목록에서 빠졌다. 카탈로그 Tree 가 받을 수 없는 `.primary · .secondary · .tertiary` / `.sm · .md · .lg` 클래스 블록과 `color-mix` 미지원 브라우저 (Safari < 16.2) 폴백은 시트와 함께 지웠다. Spectrum 2 · X 의 계산 스타일은 6 시나리오 (기본 · 펼침 · 다중 · 단일 선택 · emphasized · 비활성 행) · 15 ~ 43 요소에서 이전과 차이 0.
- CSS 생성기: `skipCSSGeneration` rule 의 상태 잎 안의 길이 ref (`scaledLengthRef(n)`) 도 기기 식으로 푼다 (생성 시트 끝의 길이 치환이 이 길에는 없었다).
- 비워진 `Tree.css` 를 지우고 `index.css` 의 import 도 뺐다.
- X 는 트리 행 (TreeItem) 도 식이다 — padding `(py, px)` · 최소 높이 `H` · gap `py` (M: padding 7 / 11 · 최소 높이 32 · gap 7, Canvas 와 DOM 이 같다). 행 상자는 Tree rule 의 행 잎이라 한 벌이 그 세 값을 쓰면 두 consumer 가 같이 움직인다 (`stateConsumers` 에 소비자로 등록). 펼침 단추 열 40 과 단계 들여쓰기 16 은 S2 값 그대로.
- **Breadcrumbs · Link 수동 시트 (`Breadcrumbs.css` · `Link.css`) 를 rule 로 옮겼다 — 한 벌이 Breadcrumbs · Breadcrumb · Link 를 교체할 수 있다** — 크럼 줄 (목록 기호 · 여백 · 크럼의 flex · 구분 아이콘 박스 · 링크 · 현재 크럼 · 글자 상속) 은 Breadcrumbs rule 의 `rootSelectors` (`rule/breadcrumbsDom.ts`), 링크의 hover 밑줄 · 비활성 · focus 는 `partStateStyles` (작성자 Link 노드가 든 크럼도 같은 값). Link 는 루트의 `position` · `gap` · 평소 `outline: none`, 단독 링크의 medium 굵기 (`fontWeight.isStandalone` — 현재 항목의 700 이 뒤에 와서 이긴다), forced colors 의 비활성 회색을 rule 로 옮겼고, 생성 시트가 뒤에 로드돼 이미 지던 선언 (전환 · 모서리 · 평소 밑줄 · 표시 · 굵기 400) 은 버렸다. Canvas 의 크럼 상자 (`manualBoxRules` Breadcrumbs · Breadcrumb) 는 이미 rule 값을 읽어 `followsRule` 로 표시했다. `Breadcrumb` · `Breadcrumbs` · `Link` 가 수동 시트 type 목록에서 빠졌다. 계산 스타일은 Spectrum 2 · X 모두 이전과 같다 (크럼 링크 · 작성자 Link · 현재 크럼의 평소 · hover · 비활성 · focus, 크기 S · M · L, 루트 비활성, Link 변형 16 조합) — 한 가지만 다르다: **크럼 안 작성자 Link 의 키보드 focus** 는 전에 시트의 `outline: none · text-decoration: none` 이 focus 표시를 지워 아무것도 안 보였고, 지금은 크럼 링크와 같이 focus ring 과 밑줄이 보인다 (시트 주석 「작성자 Link 노드가 든 조각은 그 Link 가 조각의 링크다 — 같은 값」 의 의도).
- 앞선 이관 (Menu · ListBox · Tree) 에서 지운 시트를 읽던 테스트 (`menuSelectionIndicator` · `Tree.styleScope` · `s2ListBoxItemDetails` · `phase4e11PreviewFollow` · `adr256Phase8Review`) 를 생성 시트를 읽도록 고쳤다 — `test:design-system` 묶음 밖이라 그때 놓쳤다.
- 비워진 `Breadcrumbs.css` · `Link.css` 를 지우고 `index.css` 의 import 도 뺐다.
- **GridList 비활성 행이 두 겹 흐리던 것을 고쳤다** — Preview 의 비활성 행은 `opacity: .38` 에 글자색 `--fg-disabled` 까지 걸려 Canvas (opacity 만) 보다 두 겹 흐렸다. S2 `ListView` 행은 `color.isDisabled: 'disabled'` 뿐이고 행을 흐리게 하지 않으므로 (ListBoxItem · TreeItem 이 이미 그렇게 한다) GridListItem 도 글자의 비활성 색 (`{color.disabled-content}`) 만 칠 조건 트리에 두고 opacity 를 뺐다 — 라벨 · 설명이 같은 색이 되고, 행의 선 · 배경은 그대로다. Canvas 와 DOM 이 한 트리를 읽는다 (`gridListItemDisabled.test.ts`).
