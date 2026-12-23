# ADR-333 breakdown — Figma import

> 본문: [333-figma-import-catalog-conversion.md](../333-figma-import-catalog-conversion.md). 이 문서는 구현 상세 · 대응표 · Phase · 조사 결론을 둔다. 실측 기준 HEAD `f796b932a` (2026-12-04), contract 96.

## 1. 전제 점검 (fork 4 질문)

이 ADR 은 기존 ADR 의 분리가 아니라 새 기능이다 (ADR-038 은 Deprecated 이고 본문을 승계하지 않는다). 그래도 가까운 ADR 과의 방향을 적어 둔다.

1. **base / 응용**: 이 ADR 은 응용이다 — 문서 모델 (ADR-248) · 사용자 컴포넌트 (ADR-279 · 261) · theme · token (ADR-298) · Layout 정의 위에 저작 입구 하나를 더한다. base 를 바꾸지 않는다.
2. **schema 직교성**: 새 schema 0. ADR-329 (Blocks) 와는 직교다 — 329 는 「저장소가 정한 조합」 을 넣고 이 ADR 은 「외부 디자인」 을 변환해 넣는다. 공유하는 것은 노드를 만드는 함수뿐이고 329 의 recipe 문법은 쓰지 않는다 (recipe 는 색 · 글자 값을 못 쓰는데 frame · Text 변환에는 필요하다).
3. **선행 전제 역방향 확인**: ADR-304 (Layout preset, Proposed) 가 구현되지 않아도 9번 (페이지 틀) 은 지금의 `createLayout` · `applyLayout` 으로 선다. ADR-329 · 311 · 332 도 선행이 아니다. 반대로 이 ADR 이 그 넷의 선행도 아니다.
4. **판독에 미루지 않은 전제**: 「대응된 컴포넌트는 Figma 모양을 재현하지 않는다」 (결정 2) 와 「import 는 사본이다」 는 사용자 답으로 확정했다 (2026-12-04).

## 2. 코드 사실 → 바꿀 자리

| 사실                                                                                                            | 근거                                                                                              | import 가 하는 것                                                                    |
| --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| F1 노드의 종류는 `definitionId` 다 (`type` 필드 없음) · 팔레트는 원본이 있으면 원본을 고른다                    | `catalogRuntime/paletteInsert.ts:52`                                                              | 대응 결과 = definition id. 팔레트와 같은 함수로 고른다                               |
| F2 `insertNodes`는 삽입 부모와 root의 중첩을 검사한다. entries 내부의 간선은 이 검사를 거치지 않는다.           | `commands/structure.ts:269` · `commands/context.ts:223`                                           | root와 내부 자식의 조상 체인을 먼저 검사한다. `createPage`에는 page와 body만 넣는다. |
| F3 `composeCommands` 는 앞 명령의 결과 위에서 다음 명령을 계획한다 → transaction 하나 · History 하나            | `commands/compose.ts:27`                                                                          | 대상 page·body → token → 정의 → layout → 내용·적용 순으로 묶는다                     |
| F4 합성 원본을 놓으면 slot 기본 내용이 소유 노드가 된다 · 받는 자식은 정의가 정한다                             | `commands/materialize.ts:829` · `commands/context.ts:211`                                         | instance 의 자식은 slot 이름으로만 넣는다 · 못 받으면 넣지 않고 보고                 |
| F5 CSS 묶음 → 필드 변환기가 있다 (px 는 `sizing`, `100%` · `fit-content` 는 `visual`, gap · line-height 처리)   | `catalogRuntime/styleFields.ts:207` `catalogStyleWrites`                                          | layout 대응은 CSS 묶음을 만들고 이 함수로 필드에 쓴다 (필드를 직접 짓지 않음)        |
| F6 사용자 컴포넌트 = `createComponent` (그 자리에 instance) · 속성 text · boolean · instance · event · variable | `commands/components.ts:452` · `types.ts:1272` · `properties.ts:317`                              | 대응 안 되는 component → 넣은 뒤 `createComponent` + `addComponentProperty`          |
| F7 Layout 정의 = `usage: "layout"` · `createLayout` · `applyLayout`                                             | `types.ts:1257` · `commands/project.ts:393` · `:522`                                              | 틀 반복 → Layout 정의 1 + page 마다 적용                                             |
| F8 사용자 토큰은 ID마다 scalar 하나를 갖는다. `TokenUse`는 이 ID를 읽는다.                                      | `commands/project.ts:791` · `document/themedToken.ts:36`                                          | 선택한 mode의 값을 토큰으로 저장하고 노드에 그 ID를 연결한다.                        |
| F9 asset = `storeUploadedFile` → `asset:sha256-…` (문서 밖 저장소)                                              | `apps/builder/src/lib/assets/assetWriter.ts:11`                                                   | 이미지 · SVG 는 실행 전에 저장하고 참조만 명령에 싣는다                              |
| F10 Canvas ⌘V는 `readText()`로 자체 형식을 읽는다. 단축키 registry는 기본적으로 keydown을 취소한다.             | `catalogRuntime/shortcuts.ts:465` · `clipboardText.ts:82` · `useKeyboardShortcutsRegistry.ts:396` | Canvas scope의 native paste로 자체 형식·Figma HTML을 한 번 분기한다.                 |
| F11 프로젝트 파일 메뉴                                                                                          | `builder/main/useCatalogProjectFiles.tsx`                                                         | 「Import from Figma…」 항목 (남은 결정 2)                                            |
| F12 특수 키는 `__proto__` 만 막는다                                                                             | `transactions/transaction.ts:549`                                                                 | 중간 표현을 허용 키 목록으로 읽는다 (R3)                                             |

**새 코드의 자리 (추정)** — `apps/builder/src/builder/figmaImport/`:

| 묶음      | 내용                                                                                                   | 파일 수 (추정) |
| --------- | ------------------------------------------------------------------------------------------------------ | :------------: |
| 해독      | `.fig` 껍질 (ZIP · 머리 · chunk) · Kiwi 해독 → 중간 표현 · 클립보드 껍질 · 플러그인 파일 읽기 · worker |       6        |
| 중간 표현 | 형 (`@figma/rest-api-spec` 의 부분집합 + 변수 · 이미지 · SVG 묶음) · 허용 키 읽기 · 상한 검사          |       3        |
| 대응      | 별칭 사전 · 속성 대응 · 구조 추정 · 대응 표 저장                                                       |       5        |
| 변환      | layout · 노드 · 글자 · 그림 · flex 추론 · 틀 뽑기 · 반응형 맞춤 · 명령 조립 · 보고서                   |       9        |
| UI        | 대화상자 (대응 표 · page · 짝 · theme · 보고서) · 메뉴 · 끌어 놓기 · paste 판별                        |       6        |
| 테스트    | 표본 fixture (JSON) · 대조표 · 정적 검사                                                               |       —        |

변경 지점은 `useCatalogGlobalShortcuts.ts`의 Canvas paste 등록, `catalogRuntime/shortcuts.ts`·`clipboardText.ts`, 프로젝트 메뉴, Canvas 끌어 놓기 진입, pre-push 및 패키지 스크립트다. 플러그인은 Builder 번들 밖의 `tools/figma-plugin/`에 둔다.

## 3. 흐름과 중간 표현

```
.fig 파일 ─┐
붙여넣기 ──┼─ 해독 (worker) ─→ 중간 표현 ─→ 분류 ─→ 대응 계획 ─→ 대화상자 ─→ 명령 한 step ─→ 보고서
플러그인 ──┘                                    ↑ 대응 표 (브라우저 저장소)
```

**중간 표현** = `{ document, components, componentSets, variables, images, vectors, source }`.

- `document` · `components` · `componentSets` 는 REST `GET /v1/files/:key` 응답과 같은 모양이다 (`@figma/rest-api-spec` 타입의 부분집합 — 읽는 필드만 형에 둔다). component·set의 공개 `key`, 제공된 파일 식별자와 원본 노드 ID는 계획과 대응 표에서만 쓴다.
- `variables` = collection · mode · 변수 (이름 · 종류 · mode 별 값 · 별칭). REST 로는 Enterprise 만 주지만 `.fig` · 플러그인에는 있다.
- `images` = `imageRef` → 바이트 (`.fig` 의 `images/` · 플러그인 묶음). 클립보드는 비어 있다.
- `vectors` = 노드 id → SVG 글자. 해독기가 vector · boolean 노드를 SVG 로 미리 바꾼다 (`.fig` 는 `fillGeometry` path 로 조립, 플러그인은 `exportAsync`). SVG로 배치할 타원은 원본 path 또는 타원의 bounds와 paint로 SVG를 만든다.
- `source` = 입력 종류 · 형식 판 · 추론값 유무 (`inferredAutoLayout` 은 플러그인만).

**해독기별 할 일**

| 입력     | 껍질                                                                                                             | 본문                                                        | 빠지는 것              |
| -------- | ---------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- | ---------------------- |
| `.fig`   | ZIP (`jszip`) → `canvas.fig` 머리 `fig-kiwi` + 판 + chunk (schema deflate · 본문 zstd/deflate — magic 으로 판별) | `NodeChange[]` → 부모 · 순서로 트리 조립 → REST 형으로 옮김 | `inferredAutoLayout`   |
| 붙여넣기 | `text/html` 의 `data-metadata` · `data-buffer` (base64)                                                          | 내장 schema 우선. 없으면 G0에서 호환을 확인한 고정본 사용   | 이미지 바이트 · 추론값 |
| 플러그인 | zip (`manifest.json` + `document.json` + `variables.json` + `images/` + `vectors/`)                              | 이미 REST 형                                                | 없음                   |

**상한 (시작 전 검사 — 값은 G0 가 표본으로 정하고 여기 적는다)**: 파일 크기 · 해제 뒤 총 크기 · 노드 수 · 이미지 수 · 이미지 하나의 크기 · SVG 하나의 크기. 넘으면 「page 를 골라 가져오세요」 (노드 수) 또는 거부 (나머지).

**한 번의 실행** — asset을 준비한 뒤 사용자 선택과 대상 프로젝트 revision을 고정한다. 페이지·body(예시를 담을 page 포함)를 먼저 계획하고 token·theme, 의존 순서별 컴포넌트, Layout, 사이트 내용, `applyLayout`을 차례로 계획한다. `createComponent`가 예시 위치를 instance로 교체하면 그 instance를 그대로 쓴다. 사이트 의존성만 만들기 위해 임시로 놓은 instance는 같은 명령 묶음 안에서 정리한다. `composeCommands`와 `workspace.execute`의 한 transaction에 모두 포함한다.

**중첩 검사** — 계획한 소유 트리를 위에서 아래로 순회한다. 삽입 부모에서 시작해 현재 부모와 모든 조상의 유효 catalog type을 유지하고, 각 root·내부 자식에 팔레트와 같은 `resolveNestingViolation`을 적용한다. slot은 `fillSlot`이 가리키는 실제 template 부모까지 경로를 확장한 뒤 검사한다. 거부된 가지는 명령의 자식 목록과 entries에서 함께 빼고 해당 layer와 부모를 보고한다. 같은 부모의 유효한 형제는 계속 처리한다. 사용자 template·Layout·예시 page에도 이 규칙을 적용한다.

## 4. 컴포넌트 대응

**대응 순서**

1. **확인된 저장 항목** — set에 속하면 set `key`, 독립 component면 component `key`를 사용하고 종류를 구분한다. 공개 키가 없는 입력은 안정적인 파일 식별자와 원본 노드 ID가 모두 있을 때만 그 조합으로 재사용한다. 이름은 표시·후보 제안에 쓴다. 식별 정보가 부족하거나 저장한 대상 정의·prop이 현재 라이브러리에 없으면 사용자 확인으로 돌린다. 브라우저와 내보낸 파일에 같은 식별 규칙을 적용한다. 이름만 담긴 대응 파일도 후보로 열어 사용자가 확인할 수 있다.
2. **별칭 사전** — 이름을 정규화 (소문자 · 구분자 제거 · `/` 앞 묶음 이름 분리) 해 catalog 정의와 맞춘다. 사전은 세 겹이다: catalog type 이름 그대로 · S2 Figma kit 이름 (G0 가 kit 에서 뽑는다) · 흔한 표기 (`Input` → TextField · `Dropdown` → Select · `Toggle` → Switch · `Chip` → Tag · `Modal` → Dialog …).
3. **구조 추정** — 이름이 안 맞을 때만. 신호: 자식 구성 (글자 1 + 선택 아이콘) · variant 속성 이름 (`State` 에 Hover · Pressed) · 크기. 추정은 후보 하나와 「확인 필요」 표시를 낸다. 신호가 약하면 후보를 내지 않는다 (대응 안 됨).
4. **대응 안 됨** → 사용자 컴포넌트 (본문 Decision 6).

오른쪽 후보 목록 · 각 정의가 받는 prop · 값 목록은 라이브러리에서 읽는다 (`accepts` · `propChoices` · binding `options`). 팔레트에 없는 정의 (`libraryOnly` 부품) 는 후보에서 뺀다.

**속성 대응표**

| Figma 속성                                                                                   | 대응                                                                                           | 실패 시                    |
| -------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | -------------------------- |
| VARIANT, 이름이 prop 과 같거나 별칭 (`Type` · `Style` · `Kind` → `variant`, `Size` → `size`) | 값 별칭으로 `propChoices` 중 하나 (`Medium` · `Md` · `Default` → `M`, `Primary` → `primary`)   | 보고 (값 이름 · 후보 목록) |
| VARIANT `State` · `Status` 의 Hover · Pressed · Focus · Active                               | 버린다 — 기본 상태의 instance 만 쓴다                                                          | —                          |
| VARIANT 값 `Disabled` · `Error` · `Invalid` · `Selected` · `Checked` · `Loading`             | `isDisabled` · `isInvalid` · `isSelected` · `isPending` (정의가 받을 때)                       | 보고                       |
| TEXT                                                                                         | 글자 prop — 이름 일치 (`Label` → `label`) 후 정의의 첫 글자 prop                               | 보고                       |
| BOOLEAN (`Has icon` · `Show label` …)                                                        | 그 prop 의 유무 · boolean prop                                                                 | 보고                       |
| INSTANCE_SWAP                                                                                | 아이콘 component 면 아이콘 이름 일치 → `icon` · 다른 component 면 그 대응 결과를 slot 내용으로 | 보고                       |
| SLOT · layer 이름 `[slot: 이름]`                                                             | 원본의 같은 이름 slot (없으면 기본 slot)                                                       | 보고                       |
| instance 안쪽 override (글자 · 표시)                                                         | 위 TEXT · BOOLEAN 과 같은 길 — 속성으로 노출되지 않은 override 는 글자만 옮긴다                | 보고                       |

**대응된 instance의 필드** — 허용된 `props`와 배치에 필요한 `sizing`, `fillSizing`, `layout`의 자기 정렬·flex·grid 자식 배치·absolute 위치를 쓴다. `catalogStyleWrites`가 크기 표현을 옮길 때 쓰는 `visual.width`·`visual.height`의 `fit-content`(HUG), `100%`(교차축 FILL)와 대응하는 remove를 허용한다. G3는 필드와 값 단위로 검사한다. 색·글꼴·radius·shadow·padding은 rule/theme이 소유한다.

**컴포넌트 예시 page** — 사용자가 컴포넌트 디자인으로 선택한 set·독립 component가 있으면 일반 page `컴포넌트 예시` 하나를 만든다. 기존 page와 이름·route가 겹치면 새 이름·route에 순번을 붙인다. body에는 원본 순서대로 set당 기본 variant의 instance 1개, 독립 component당 instance 1개를 둔다. set의 자식 variant를 다시 세지 않는다. 대응된 예시는 팔레트가 고른 정의와 변환된 기본 prop을 사용한다. 혼합 입력에서 사이트 안의 INSTANCE는 각 원래 위치와 override를 유지한다. 외부 의존성만으로 읽은 정의는 별도 예시를 만들지 않는다.

**theme 제안** (컴포넌트 디자인에서): 대응된 Button 의 기본 variant 채움색 → `tint` 후보 · 가장 흔한 모서리 → `radius` 후보 · 배경 · 글자의 무채색 → `neutral` 후보. preset 값 중 가장 가까운 것을 고르고 대화상자에 Figma 색 옆에 보여 준다. 기본은 꺼짐 (남은 결정 3).

**변수 mode 선택** — collection마다 기본 mode를 제시하고 사용자가 한 mode를 선택한다. 변수 이름이 같은 두 collection을 구별해 새 import theme 안에 고유한 토큰 이름을 만든다. `createTheme`는 기존 활성 theme를 보존하고 `setThemeToken`은 새 theme에만 쓴다. 지원하는 frame·Text 필드는 선택한 mode의 typed scalar를 담은 사용자 토큰 ID를 참조한다. 별칭은 대상 collection의 선택 mode를 따라 해석하고 별칭 관계의 평탄화를 보고한다. 해석할 수 없는 참조, 생략한 mode, 선택과 다른 명시적 mode를 상속한 layer를 미리보기·결과 양쪽에 표시한다. 프로젝트 theme 전환은 이 참조를 다른 ID에 연결하지 않는다.

**사용자 컴포넌트** — 기본 variant의 subtree를 §6으로 변환하기 전에 `componentPropertyReferences`와 속성 정의에서 TEXT·BOOLEAN·INSTANCE_SWAP의 대상을 수집한다. 숨은 대상과 그 조상, 표시될 때 필요한 자손도 template에 보존한다. Figma의 초기 visible 값은 원본 노드의 `enabled`로, instance별 속성 값은 해당 instance의 prop으로 옮긴다. `insertNodes`와 `createComponent` 후 원본 layer ID를 실제 template 노드 ID로 매핑해 속성을 등록한다. 같은 속성이 여러 대상을 제어하면 기존 속성의 대상 목록에 연결한다. 형식상 대상이 될 수 없는 위치는 속성·layer 이름과 함께 보고한다. 중첩 정의는 안쪽부터 만든다.

## 5. layout 대응

값은 CSS 묶음으로 만든 뒤 `catalogStyleWrites` 로 필드에 쓴다.

| Figma                                                                                   | CSS 묶음                                                                                                                                                            |
| --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `layoutMode: HORIZONTAL` / `VERTICAL`                                                   | `display: flex` · `flex-direction: row` / `column`                                                                                                                  |
| `layoutMode: GRID`                                                                      | `display: grid` · `grid-template-columns/rows` (`gridColumnsSizing` · `gridRowsSizing`) · gap                                                                       |
| 자식 `gridColumnSpan` · `gridRowSpan` · anchor                                          | anchor가 있으면 0-based index + 1을 `gridColumnStart`·`gridRowStart`에 쓴다. span은 `gridColumnEnd`·`gridRowEnd`의 `span N`으로 쓰며 auto 배치는 start를 비워 둔다. |
| `layoutSizingHorizontal/Vertical: FIXED`                                                | px 폭 · 높이                                                                                                                                                        |
| `HUG`                                                                                   | 축별 `width`·`height`에 `fit-content` → `visual` 길이. 기존 고정 `sizing`은 writer가 해제한다.                                                                      |
| `FILL`                                                                                  | 부모 주축이면 `flex-grow: 1` (Fill), 교차축이면 `align-self: stretch` / `100%`                                                                                      |
| `itemSpacing` · `counterAxisSpacing`                                                    | `gap` · wrap 일 때 `row-gap` / `column-gap`                                                                                                                         |
| `paddingLeft/Right/Top/Bottom`                                                          | `padding-*`                                                                                                                                                         |
| `primaryAxisAlignItems`: MIN · CENTER · MAX · SPACE_BETWEEN                             | `justify-content`: flex-start · center · flex-end · space-between                                                                                                   |
| `counterAxisAlignItems`: MIN · CENTER · MAX · BASELINE                                  | `align-items`: flex-start · center · flex-end · baseline                                                                                                            |
| `layoutWrap: WRAP`                                                                      | `flex-wrap: wrap`                                                                                                                                                   |
| `minWidth` · `maxWidth` · `minHeight` · `maxHeight`                                     | 같은 이름                                                                                                                                                           |
| `layoutPositioning: ABSOLUTE` + `constraints`                                           | `position: absolute` + inset (LEFT → left, RIGHT → right, LEFT_RIGHT → 둘 다, CENTER → left + 폭, SCALE → % )                                                       |
| `clipsContent`                                                                          | `overflow: hidden`                                                                                                                                                  |
| `opacity` · `cornerRadius` (개별 포함) · solid fill · stroke · drop shadow · layer blur | frame 의 `opacity` · radius · 배경 · border · `box-shadow` · `filter` (대응된 기본 컴포넌트에는 쓰지 않음)                                                          |

**flex 추론 (auto layout 아닌 frame)** — 플러그인 입력이면 `inferredAutoLayout` 을 쓴다. 아니면:

1. 자식 상자가 서로 겹치면 absolute.
2. 자식을 y 로 정렬해 세로 겹침이 없으면 열, x 로 정렬해 가로 겹침이 없으면 행. 둘 다 아니면 행 묶음 (y 가 겹치는 자식끼리 한 행) 으로 나눠 「열 > 행들」 을 만든다 — 묶음마다 다시 검사한다.
3. 간격이 한도 안에서 같으면 `gap`, 아니면 absolute.
4. padding = 자식 묶음의 바깥 여백. 교차축 정렬은 자식 위치가 시작 · 가운데 · 끝 중 하나에 한도 안으로 모일 때만.
5. 한 frame 이 실패하면 그 frame 의 자식만 absolute 다 (조상 · 자손은 따로 판정).

한도 (간격 편차 · 정렬 편차 px) 는 G0 가 표본으로 정한다.

**반응형 병합** — 사용자가 짝을 확정하면 같은 부모 아래 유일한 이름 경로에서 정의·콘텐츠(문구·rich text·이미지)·prop 및 배치 층으로 표현할 수 없는 값이 같은지 확인한다. 호환되는 노드의 배치 차이만 `responsive.tablet/mobile`에 쓴다. 중복 이름·문구 차이·구조 차이는 구별 가능한 최소 subtree에서 분리한다. 자식 순서가 다르면 순서를 소유한 부모 단위로 분리한다. 노드가 한쪽에만 있는 경우도 같은 방식이다. 각 사본에 desktop/tablet/mobile 표시값을 명시해 tablet 값이 mobile로 새지 않게 하고, 짝이 없는 폭은 기존 desktop-first 상속을 따른다. 보고서에 분리 사유와 원본 경로를 남긴다.

## 6. 노드 대응과 보고서

| Figma 노드                                          | 결과                                                                                                                                                                                                                                                                           |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| FRAME · GROUP · SECTION                             | frame (GROUP 은 자식 좌표로 추론)                                                                                                                                                                                                                                              |
| INSTANCE                                            | 4절 — 대응된 정의의 instance / 사용자 컴포넌트의 instance                                                                                                                                                                                                                      |
| COMPONENT · COMPONENT_SET (페이지에 놓인 것)        | 명시적으로 선택한 set·독립 component는 §4의 `컴포넌트 예시` page에 1개씩 배치한다. 사이트에 나타나는 instance는 해당 사이트에 배치한다.                                                                                                                                        |
| TEXT                                                | Text — Figma text style 이름이나 크기가 제목 단계에 들면 Heading. `textAutoResize`: WIDTH_AND_HEIGHT → Fit content · HEIGHT → 폭 고정 · NONE → 폭 · 높이 고정. `textTruncation` + `maxLines` → 줄 수 제한                                                                      |
| TEXT 의 혼합 스타일                                 | run 으로 나눠 굵기 · 기울임 · 장식 · 색 · 크기 mark. 자간 · 행간 · 서체가 run 마다 다르면 첫 run 값 + 보고                                                                                                                                                                     |
| RECTANGLE · ELLIPSE (solid · gradient)              | RECTANGLE은 frame. 고정 크기의 원은 frame에 지름/2 px 반지름을 쓴다. 비정사각형·가변 크기 타원은 SVG asset의 Image로 윤곽을 보존하고 도형 편집성 손실을 보고한다. 유지해야 할 token 바인딩이 있으면 frame·TokenUse와 짧은 축 절반의 px 반지름으로 근사해 윤곽 차이를 보고한다. |
| 이미지 fill 을 가진 노드                            | 자식이 없으면 Image, 있으면 frame 의 image fill (`scaleMode` FILL → fill · FIT → fit · STRETCH → stretch · TILE 은 보고)                                                                                                                                                       |
| VECTOR · BOOLEAN_OPERATION · STAR · LINE · POLYGON  | 이름이 아이콘 집합과 맞으면 Icon, 아니면 SVG asset 의 Image                                                                                                                                                                                                                    |
| mask (`isMask`) · blend mode · noise · 여러 겹 fill | 가장 가까운 근사 (mask 는 `overflow: hidden` + radius 가 될 때만) + 보고                                                                                                                                                                                                       |
| prototype 연결 · 주석 · 숨긴 layer                  | prototype·주석은 범위 밖으로 보고한다. 숨은 layer는 §4의 속성 대상·조상·필요 자손을 우선 보존한 뒤 나머지 생략을 보고한다.                                                                                                                                                     |

**보고서 종류 (닫힌 목록 — 변환기의 버림 지점과 1:1, G2 정적 대조)**: 대응 안 된 component · 추정 대응 · 버린 variant 값 · 버린 속성 · 들어오지 않은 variant (사용자 컴포넌트) · 상태 variant 수 · 받지 못한 자식 · 절대 배치 frame · 근사한 효과 · 버린 글자 축 · 없는 서체 · 없는 이미지 (붙여넣기) · 생략된 mode와 영향받는 layer · 별칭 평탄화·미해결 변수 참조 · 맞지 않은 반응형 노드 · 생략한 숨은 layer · 도형 편집성 손실 · 범위 밖 prototype·주석 · 상한으로 뺀 page. 줄마다 Figma layer 이름 · page 를 싣고, 결과 노드가 있으면 그 노드를, 생략한 항목은 남은 가장 가까운 부모를 선택한다. 문서 위치가 없는 collection 항목은 collection·mode로 표시한다.

## 7. 대화상자

한 화면, 위에서 아래로 (비개발자 기준 — 표와 스위치만):

1. **가져올 것** — Figma page 목록 (체크) · 종류 (컴포넌트 / 사이트 — 자동 분류, 바꿀 수 있음) · 노드 수.
2. **컴포넌트 대응** — 줄 = Figma component (작은 그림 · 이름 · instance 수) → 우리 컴포넌트 (Select — 후보 먼저, 「새 컴포넌트로」 · 「frame 으로 풀기」 포함) · 「확인 필요」 표시 · 속성 대응 펼침.
3. **page** — 사이트 frame의 page 이름·breakpoint 짝과 호환되지 않아 분리할 subtree를 보여 준다. 명시적으로 고른 컴포넌트는 예시 page의 이름과 생성할 instance 수를 따로 보여 준다.
4. **theme** — collection별 mode 선택, 토큰 값 미리보기, 생략한 mode와 영향받는 layer를 보여 준다. 프로젝트 theme를 전환해도 가져온 값은 선택한 mode를 유지한다는 점을 표시한다. preset 제안은 별도 스위치다.
5. **요약** — 미리 계산한 보고서의 종류별 수. 「Import」 · 「Cancel」.

실행 뒤 보고서는 닫을 수 있는 패널로 남는다 (다시 여는 자리 = History 의 그 항목). 문구는 `messages/` (en · ko).

## 8. Phase

### Phase 0 — 표본 · 판정 · 기준선 (G0)

- 표본 `.fig` ≥ 6 을 구하고 출처 · 라이선스를 적는다 (공개 Community 파일 · 직접 만든 최소 파일). 저장소에는 해독한 JSON fixture 만 넣는다 (바이너리와 남의 디자인 자산을 커밋하지 않는다 — fixture 는 구조와 값만 남기고 이미지 바이트는 1×1 로 바꾼다).
- 해독기 판정: `@open-pencil/kiwi` 0.17.0 을 lazy chunk 로 넣었을 때의 크기 · 표본 해독 성공 · `fig` 패키지 없이 껍질을 직접 쓸 수 있는지 → 남은 결정 1.
- 클립보드 payload 실측 (Figma 데스크톱 · 웹에서 복사 — schema 포함 여부 · 머리).
- `Image` 정의가 받는 prop · 아이콘 집합의 이름 목록 · Heading 단계 판정 기준.
- 대응표 (4 · 5 · 6절) 를 표본과 대조해 고친다. 상한 값 · 추론 한도를 정해 3 · 5절에 적는다.
- 번들 기준선 (일반 `vite build`, HEAD).

### Phase 1 — 해독 · 중간 표현 (G1)

- `.fig` 껍질 · Kiwi → 중간 표현 · worker · 상한 · 오류 종류. vector → SVG.
- 테스트: 표본 해독 = fixture · 손상 입력 · 폭탄 · 상한.

### Phase 2 — 사이트 변환 (G2)

- layout · 노드 · 글자 · 그림 · flex 추론 · 명령 조립 · 보고서. 이 Phase 의 INSTANCE 는 전부 「frame 으로 풀기」 (대응은 Phase 3).
- 최소 대화상자 (page 선택 + Import) · 메뉴 항목 · 끌어 놓기.
- G2에서 동일한 `ListBox → Text`를 단건·중첩 subtree로 각각 계획한다. 두 경우 모두 위반한 Text가 entries와 자식 목록에서 빠지고 보고서에 남아야 한다. 정상 ListBoxItem은 보존한다. fixture 검사에서 `insertNodes` 자체만 쓰면 중첩 입력이 커밋되는 기존 동작과 구별한다. grid의 두 번째 열에서 두 칸 span, 고정 원, 80×40 타원의 윤곽을 Canvas·Preview에서 대조한다. 그 밖의 사이트 표본은 명령 거부 0, Undo 복원, 상자 오차와 보고서를 확인한다.

### Phase 3 — 컴포넌트 대응 (G3)

- 별칭 사전 · 속성 대응 · 구조 추정 · 대응 표 저장 · 대화상자의 대응 절.
- G3에서 Button set만 있는 표본을 변수·preset 없이 가져온다. 예시 page 1개, 그 body 아래 팔레트 Button 정의의 instance 1개, 기본 variant의 prop과 HUG `visual.width`를 확인한다. 금지된 색·radius 쓰기는 0건이고 Undo 한 번으로 기존 entries를 복원해야 한다. 서로 다른 `key`를 가진 동명 Card 두 개에 다른 정의를 지정하고 닫기·재열기 후 각각 복원되는지 검사한다. 키도 파일 범위도 없는 동명 입력의 자동 확정은 0건이어야 한다. 분류 대조표와 라이브러리 후보 추가 검사도 실행한다.

### Phase 4 — theme · 사용자 컴포넌트 · 틀 · 반응형 (G4)

- G4 변수 표본은 같은 `brand`의 Light `#112233`·Dark `#ddeeff`다. 각 mode를 선택한 별도 import에서 frame·Text가 올바른 tokenId와 값을 갖고, 프로젝트 theme 전환 후에도 각각의 선택값을 유지해야 한다. 토큰 값을 편집하면 해당 참조의 출력이 바뀌는지, 생략된 mode가 실행 전후 보이는지도 검사한다.
- 기본 `Show icon=false`인 Card의 template에 아이콘과 자손이 남는지 확인한다. instance는 처음 숨김 → true에서 표시 → false에서 다시 숨김 순으로 Canvas·Preview에서 확인한다. text 편집과 instance 교체도 검증한다.
- 틀 뽑기 → `createLayout` · `applyLayout` · HTML 태그.
- 동일한 CTA 경로의 `Start free trial`·`Start`와 같은 이름의 형제가 있는 짝을 가져온다. Desktop·Mobile 각각의 문구·순서·표시 개수를 Canvas·Preview에서 확인한다. 배치만 다른 형제는 한 노드에 tablet/mobile 층을 가지며 중복 이름은 임의로 짝짓지 않아야 한다.

### Phase 5 — 붙여넣기 · 종결 준비 (G5)

- Canvas scope에서 ⌘V/Ctrl+V keydown은 native paste를 허용하고 문서 변경을 실행하지 않는다. native `paste`에서 `clipboardData`의 `text/plain`·`text/html`을 동기적으로 확보한다. 유효한 자체 payload는 기존 catalog 붙여넣기(선택·grid cell 포함), Figma 표식이 있는 HTML은 lazy import 대화상자, 그 밖의 읽을 수 있는 데이터는 무동작으로 처리한다. clipboard 데이터에 접근할 수 없는 경우에만 기존 시스템 읽기·앱 내 복사 fallback을 사용한다. 입력 필드·contenteditable·텍스트 편집과 패널의 기존 단축키는 해당 scope에서 처리한다.
- G5에서 Figma HTML을 담은 clipboard로 실제 Canvas ⌘V/Ctrl+V → 대화상자 1개 → 확인 후 History 1건을 검증한다. 취소 시 0건, 두 형식 공존 시 자체 붙여넣기 1회, 일반 텍스트·손상된 Figma 형식·입력 필드 paste·접근 거부 fallback도 각각 확인한다.
- 큰 표본 계측 · 번들 Δ · 보안 판독 · pre-push 게이트 단계 (`pnpm test:figma-import` — 변환 fixture 스위트).
- 대응 표를 파일로 내보낸 뒤 다른 브라우저 저장소로 가져와 동명 Card 두 kit의 서로 다른 선택이 유지되는지 확인한다. 대상 정의가 사라졌거나 키 없는 항목은 확인 후보로 표시한다.

### Phase 6 — 전용 플러그인 · 종결 (G6)

- `tools/figma-plugin/` — 선택 범위를 중간 표현 zip 으로 (`JSON_REST_V1` · 변수 · 이미지 · SVG · `inferredAutoLayout`). 남은 결정 4.
- 사용자 Builder 확인 → `### Live Exercise` · README · CHANGELOG.

## 9. 조사 (2026-12-04)

### 9.1 Figma 의 입력 경로

| 경로     | 계정 · 토큰       | 충실도                         | 변수               | 안정성 · 위험                           |
| -------- | ----------------- | ------------------------------ | ------------------ | --------------------------------------- |
| `.fig`   | 불필요            | 최고 (이미지 포함) · 해독 부담 | 있음 (비공식 구조) | 비공식 · 약관 미확인                    |
| REST     | 개인 토큰 · OAuth | 높음 · 문서화                  | Enterprise 만      | 공식 · 무료 / View seat 파일은 월 수 회 |
| 플러그인 | Figma 계정 + 설치 | 최고 + SVG · 추론 layout       | 있음               | 공식 · Community 심사                   |
| 클립보드 | 불필요            | 선택 범위 · 이미지 없음        | 일부 (미확인)      | schema 포함 여부는 G0 실측              |

- `.fig`: ZIP (`canvas.fig` · `meta.json` · `thumbnail.png` · `images/`) · `canvas.fig` = 머리 `fig-kiwi` (FigJam `fig-jam.` · Slides `fig-deck`) + u32 판 + 길이 접두 chunk · chunk 0 = Kiwi schema (deflate-raw) · chunk 1 = `NodeChange[]` (zstd magic `28 B5 2F FD`, 옛 파일 deflate). 공식 문서 없음 — Evan Wallace 의 파서 페이지가 「불안정한 내부 구현」 이라 적는다.
- REST: CORS `access-control-allow-origin: *` (preflight 실측) · rate limit 2025-11-17 (Tier 1 = file · nodes · images, View / Collab seat 월 수 회) · 변수 endpoint 는 Enterprise Full seat · `@figma/rest-api-spec` 0.47.0 에 `layoutMode: GRID` 와 property 타입 `SLOT`.
- 플러그인: `exportAsync({format: "JSON_REST_V1"})` · `getLocalVariablesAsync` · `inferredAutoLayout` · SVG / PNG export.
- 클립보드: `text/html` 의 `<span data-metadata="<!--(figmeta)…-->">` + `<span data-buffer="<!--(figma)…-->">` (fig-kiwi).
- 미확인: OAuth PKCE · 클립보드의 schema 포함 여부 (출처가 갈림 — Phase 0 실측) · `.fig` 해독에 대한 Figma 공식 입장.

### 9.2 해독기

| 구현                                     | 라이선스   | 상태                                                                                                                             |
| ---------------------------------------- | ---------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `@open-pencil/kiwi` · `@open-pencil/fig` | MIT        | npm 0.17.0 (2026-12-04 조회) · 로컬 checkout v0.14.0: kiwi 2,363 줄 · `fzstd` (순수 JS) · `fig` 는 `fflate` + `scene-graph` peer |
| `evanw/kiwi` (`kiwi-schema`)             | MIT        | 2023-09 이후 정체 · Figma 의 비연속 field id 때문에 패치판을 쓰는 곳이 많다                                                      |
| Grida `io-figma`                         | Apache-2.0 | 저장소 내부 패키지 (npm 미공개) · `.fig` · 클립보드 · REST 를 한 표현으로                                                        |
| `@zseven-w/pen-figma`                    | MIT        | npm 0.7.6 (2026-08) · `.fig` + 클립보드                                                                                          |
| `fig-kiwi` npm                           | 없음       | 2022 이후 갱신 없음 — 쓰지 않는다                                                                                                |

### 9.3 도구별 Figma import

| 도구                   | 경로                          | 컴포넌트 대응                                                 | layout                | 변수                             | 한계                        |
| ---------------------- | ----------------------------- | ------------------------------------------------------------- | --------------------- | -------------------------------- | --------------------------- |
| OpenPencil             | `.fig` · 클립보드 · CLI · MCP | Figma 모델 그대로                                             | auto layout → Taffy   | binding 은 fill · stroke 만 완전 | override 보존만 · 왕복 손실 |
| pen.dev (= pencil.dev) | 데스크톱 `.fig` · 붙여넣기    | 문서로 확인 못 함                                             | flex                  | 값 복사 · AI                     | 붙여넣기 이미지 없음        |
| Penpot                 | 플러그인 → zip                | component · variant 1:1                                       | auto layout → flex    | 색 · 타이포만                    | 큰 파일 느림                |
| Grida                  | `.fig` · 클립보드 · REST      | 전부 container                                                | 기본 절대 · 옵션 flex | 버림                             | component set 미지원        |
| Plasmic                | 플러그인 → 붙여넣기           | **이름 일치 → 자체 컴포넌트** · `[slot: …]`                   | auto layout 만 깔끔   | 수동                             | 정의 미변환                 |
| Webflow                | 플러그인 동기화               | 동기화 시 component · variant 없음                            | **auto layout 필수**  | collection · mode 동기화         | variant                     |
| Framer                 | 플러그인 → 붙여넣기           | 문서에 없음                                                   | 문서에 없음           | —                                | —                           |
| Paper                  | 붙여넣기                      | 전부 detach                                                   | 미기재                | detach                           | mask · rich text            |
| Builder.io             | 플러그인 → 서버 AI            | 컴포넌트별 mapping 함수 (명시 + AI)                           | AI 추론               | —                                | 서버 의존                   |
| Code Connect           | 저장소의 대응 파일            | `figma.enum` · `boolean` · `string` · `instance` · `children` | —                     | —                                | 코드 쪽 대응 전용           |

채택한 것: 중간 표현 하나 (Grida) · 이름 일치 + slot 이름 규약 (Plasmic) · 명시 대응 표 (Code Connect · Builder.io) · 변수의 collection · mode 단위 (Webflow) · 실패분 absolute + 경고. 피한 것: 변수 조용히 버리기 · 전부 detach · override 보존만 · 경고 없는 근사 · breakpoint 자동 병합.

조사 중 Webstudio 도움말 페이지에 「특정 URL 로 요청을 보내라」 는 삽입 문구가 있었고 따르지 않았다.

### 9.4 저장소의 이전 판단

- ADR-038 Deprecated (2026-05-13 사용자 결정) — 재설계 대상.
- `PENCIL_ECOSYSTEM_ANALYSIS.md` — Figma 의 proprietary file format 을 문서 모델로 가져오지 않는다 (이 ADR 은 가져오지 않는다 — 변환해 넣는다) · open-pencil 의 Kiwi instance override 는 「별도 import/export 어댑터 영역」 (이 ADR 이 그 어댑터다).
- `PENPOT_ANALYSIS_2026-10.md` §10 — token 참조는 쓰는 자리에 유지 (Decision 5 의 `TokenUse`).
- [2026-07-16 Figma 비교 원문](https://github.com/rblood79/composition/blob/45129dcf1009aef29f60eb5940f8bb3a3ae66389/docs/reference/audits/2026-07-16-figma-benchmark-gap-analysis.md) 의 「.pen 연동 지원 · `figma.types.ts`」 는 낡았다 (둘 다 삭제됨).

## 10. 측정 조건 (measurement-validity §1)

| 질문           | 답                                                                                                                                                   |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q1 출처        | 대응률 · 추론 정확도는 **사람이 만든 표본** (Community kit · 사이트 파일) 로만 잰다. 노드 5,000 부하 표본은 합성 가능 — 규모 (시간 · long task) 전용 |
| Q2 불리한 경우 | auto layout 없는 사이트 · 이름이 catalog 와 다른 kit · 혼합 글자 · mask 를 표본에 넣는다. S2 kit 만으로 대응률을 말하지 않는다                       |
| Q3 대조군      | 번들 Δ 는 같은 revision 기준 HEAD 와 일반 `vite build` 로. 실행 시간은 같은 노드 수를 팔레트 명령으로 넣은 경우와 나란히 적는다                      |
| Q4 소비 경로   | 「대응 표가 다음 import 에 적용된다」 · 「후보가 라이브러리에서 읽힌다」 는 저장 → 다시 열기 → 결과로 확인 (함수 존재가 아니라 동작)                 |
| Q5 oracle      | 상자 위치의 기준은 Figma 의 `absoluteBoundingBox` (외부) · 컴포넌트 대응의 기준은 사람이 적은 대조표 (변환기 출력으로 다시 만들지 않는다)            |

측정 기록에 브라우저 · CPU throttle (사용자 Chrome 은 4x) · 표본 이름을 같이 적는다.

## 11. 범위 밖과 대신 쓰는 것

| 범위 밖                                    | 대신                                                         |
| ------------------------------------------ | ------------------------------------------------------------ |
| Figma 와 재동기화 · 연결                   | 다시 import (대응 표가 남아 확인이 줄어든다)                 |
| Figma 로 내보내기                          | 없음                                                         |
| variant 를 사용자 컴포넌트 속성으로        | 기본 variant + 보고. variant 종류 신설은 별도 결정           |
| prototype → interaction                    | Interactions 패널에서 직접                                   |
| REST + 개인 토큰                           | `.fig` · 플러그인                                            |
| AI 로 대응 · layout 추정                   | 대응 표 · flex 추론 규칙                                     |
| 서체 파일 내려받기                         | 보고서의 없는 서체 목록 → Site 설정에서 추가                 |
| HTML · SVG · Sketch · Penpot · `.pen` 파일 | 없음 (중간 표현은 Figma REST 형이라 다른 입력을 받지 않는다) |

## 12. 기록

- 2026-12-04 작성 (사용자 `/create-adr`). 확정된 사용자 결정 6 · 남은 결정 4.
- 2026-12-04 설계 수리. Round 1의 8건을 §3~§8의 변환 규칙과 G2~G5 반례에 반영했다.
