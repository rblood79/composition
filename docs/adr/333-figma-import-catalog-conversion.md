# ADR-333: Figma import — 컴포넌트 디자인은 기본 컴포넌트로, 사이트 디자인은 layout 조합과 컴포넌트로 (중간 표현 하나 · 대응 표 · 기존 명령 한 step)

## Status

Proposed — 2026-12-04

- 사용자 요청: `/create-adr` (2026-12-04) — 방향 원문 「figma 에서 제작된 컴퍼넌트 디자인, 사이트 디자인 파일을 import 해서 컨버팅 하는 기능을 추가 하고싶다 이전 리서치한 빌더들과 figma 파일 포멧 체크후 컴퍼넌트 디자인은 우리의 기본 컴퍼넌트에 맞게 컨버팅 되도록 하고 사이트 디자인은 레이아웃들 조합과 컴퍼넌트 들로 구성되도록 설계 해」 · 같은 대화 「외부 유사 빌더들 openpencil, pencil, pen.dev등 리서치해」.
- 사용자가 이미 답한 것 (2026-12-04 「7.결정은 모두 권장안으로」 — 같은 대화의 설계안 7절 6건, 아래 「확정된 사용자 결정」): 입력 경로 · 대응된 컴포넌트의 모양 · 대응 안 되는 컴포넌트 · auto layout 아닌 frame · 반응형 · 대응 표 저장 자리. `/execute-adr` 는 이 6건을 다시 묻지 않는다.
- 조사 (2026-12-04, 병렬 3건 — 결론은 [breakdown §9](design/333-figma-import-catalog-conversion-breakdown.md#9-조사-2026-12-04)): Figma 의 네 입력 경로 (`.fig` · REST · Plugin API · 클립보드) 와 제한 · 도구 13 의 Figma import 방식 (OpenPencil · pen.dev · Penpot · Grida · Plasmic · Webflow · Framer · Paper · Builder.io · Code Connect …) · 현재 코드 실측.
- 선행 ADR 과의 관계: [ADR-038](https://github.com/rblood79/composition/blob/c73ed623014a2977753e6b84e460f28c21a881bb/docs/adr/completed/038-figma-import.md) (Figma 디자인 임포트 시스템) 은 2026-05-13 Deprecated 이고 사유가 「필요 시 ADR 설계 규칙에 따라 재설계」 다 — 이 ADR 이 그 재설계이며 038 의 본문 (옛 element 모델 기준 대응표) 은 승계하지 않는다. `.pen` 교환은 [ADR-248](completed/248-unified-catalog-document.md) 이 범위에서 뺐고 adapter 는 삭제됐다 — 되살리지 않는다. [ADR-329](329-component-blocks-recipe-insert.md) (Blocks, Proposed) 와는 노드를 만드는 함수 (`catalogPaletteDefinitionId` · `catalogCreationProps` · `insertNodes`) 만 같이 쓰고 서로 선행이 아니다. 전제 점검 4 질문은 [breakdown §1](design/333-figma-import-catalog-conversion-breakdown.md#1-전제-점검-fork-4-질문).

> 2026-12-04 설계 수리 · [리뷰 기록](reviews/333.md). 컴포넌트 전용 입력의 결과, subtree 검사, 변수 mode, 숨은 속성 대상, 반응형 콘텐츠, Canvas 붙여넣기, 스타일 필드, kit 대응 키를 Decision과 G2~G5에 반영했다. 구현과 실제 파일 검증은 후속 Phase에서 진행한다.

## Context

### 도메인

**D1 · D2 · D3 어느 것도 바꾸지 않는다 — 문서 저작 (authoring) 층이다.** import 는 팔레트 · 패널이 만드는 것과 같은 노드 · 정의 · token 을 기존 명령으로 만든다. DOM · ARIA (D1) 는 RAC 그대로, prop 이름 · 값 (D2) 은 binding 의 `accepts` · rule 의 `propChoices` 그대로, 기본 컴포넌트의 모양 (D3) 은 catalog rule + theme 그대로다. Figma 의 모양 값이 닿는 곳은 둘뿐이다 — theme (preset · user-defined token) 과, 자기 rule 이 모양을 정하지 않는 노드 (frame · Text · Image) 의 작성값.

### 레퍼런스가 보여 주는 것

- **입력 경로** — 빌더류 (Webflow · Framer · Plasmic · Penpot · Builder.io) 는 전부 Figma 플러그인이다. 디자인 도구류 (OpenPencil · pen.dev · Grida) 는 `.fig` 파일과 클립보드를 직접 읽는다. Grida 는 `.fig` · 클립보드 · REST JSON 세 입력을 **REST 형 중간 표현 하나** 로 모은 뒤 변환한다.
- **`.fig` 는 비공식 포맷이다** — ZIP 안의 `canvas.fig` 가 8바이트 머리 (`fig-kiwi`) + Kiwi schema (deflate) + 문서 메시지 (zstd, 옛 파일은 deflate) 이고 `images/` 에 이미지 바이트가 있다. 공식 문서가 없고 Figma 가 바꾸면 깨진다. schema 가 파일 안에 들어 있어 스스로를 기술한다. 클립보드의 schema 포함 여부는 G0에서 데스크톱·웹 표본으로 확인한다. 내장 schema가 있으면 이를 사용하고, 없으면 호환이 확인된 고정본을 쓴다.
- **REST API** — 브라우저에서 직접 부를 수 있지만 (CORS `*` 실측) 2025-11 부터 무료 · View seat 파일은 월 수 회로 제한되고, 변수 값은 Enterprise 만 읽는다. 타입은 `@figma/rest-api-spec` 로 공개돼 있다 — `layoutMode` 에 `GRID`, component property 타입에 `SLOT` 이 있다.
- **Plugin API** — 토큰 · rate limit 없이 REST 와 같은 JSON (`exportAsync({format: "JSON_REST_V1"})`), 변수 (collection · mode), SVG 평탄화, auto layout 이 아닌 frame 에 대한 Figma 의 추론값 (`inferredAutoLayout`) 을 준다.
- **컴포넌트를 자기 컴포넌트로 대응하는 방식 셋** — 이름 일치 (Plasmic: instance → 이름이 같은 컴포넌트, prop 도 이름 일치, layer 이름 `[slot: children]`) · 명시 대응 표 (Figma Code Connect: `figma.enum` · `figma.boolean` · `figma.string` · `figma.instance` · `figma.children`, Builder.io 의 Map) · AI (Locofy 등). 디자인 도구류는 대응하지 않는다 (자기 모델이 Figma 모델이다).
- **auto layout 이 아닌 frame** — 거부 (Webflow: auto layout 필수) · absolute 그대로 (Plasmic · Grida 기본) · AI 추론 (Builder.io · Locofy).
- **자주 나오는 불만** — 변수 · binding 을 조용히 버림 (Grida · Penpot · Paper) · instance 를 전부 detach (Paper) · override 를 보존만 하고 편집 불가 (OpenPencil) · mask · rich text 를 경고 없이 근사 · 형제 frame 을 반응형으로 자동 병합하는 도구는 확인되지 않음 (전부 수동).

### 현재 (실측 2026-12-04, HEAD `f796b932a`)

| 항목               | 지금                                                                                                                                                                                                                                                                            | import 에 필요한 것                                                                       |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| 외부 디자인 입구   | 0 — 프로젝트 파일 import 는 열린 문서를 **통째로 바꾼다** (`runtime/exchange.ts:270` `importCatalogProjectContent`) · 붙여넣기는 `composition-catalog-clipboard/1` 머리의 자체 형식만 받는다 (`catalogRuntime/clipboardText.ts:10`) · `.pen` adapter 삭제 · HTML · SVG import 0 | 열린 문서에 **더하는** 입구 (파일 고르기 · 끌어 놓기 · 붙여넣기)                          |
| 노드 만들기        | 팔레트와 같은 함수 — `catalogPaletteDefinitionId` (`paletteInsert.ts:52` — 원본이 있으면 원본) · `catalogCreationProps` (`:95`) · `catalogCreationStyle` (`:130`) · CSS 묶음 → 필드 `catalogStyleWrites` (`styleFields.ts:207`)                                                 | 변환기가 같은 함수로 `NodeEntry` 를 만든다                                                |
| 넣기               | `insertNodes` (`commands/structure.ts:269`)의 중첩 검사는 삽입 부모와 `rootIds` 사이에 적용된다. 제공한 subtree의 내부 간선은 그대로 생성한다. `ownSlotContents`는 slot 기본 내용을 소유 노드로 만든다.                                                                         | 변환 계획에서 내부 간선까지 검사하고 page와 body, 내용 삽입을 `composeCommands`로 묶는다. |
| 기본 컴포넌트      | `PRIMITIVE_BINDINGS` (`bindings/index.ts`) + 합성 원본 (`document/generated/reusableOriginLibrary.ts` · `*Origins.ts`) — 각 정의가 `accepts` · `propChoices` (예: Button `variant` 6 · `size` 5 · `fillStyle` · `isDisabled` · `isPending`) 를 선언                             | 대응 표의 오른쪽 = 이 선언을 **읽어서** 만든다 (하드코딩 목록 금지)                       |
| 사용자 컴포넌트    | `createComponent` (`commands/components.ts:452` — 요소가 정의의 template 이 되고 그 자리에 instance, Local page) · 속성 `ComponentPropertyKind` = text · boolean · instance · event · variable (`types.ts:1272`) · `addComponentProperty` (`commands/properties.ts:317`)        | 대응 안 되는 Figma component → 이 길. **variant 종류는 없다**                             |
| 페이지 틀          | `DefinitionEntry.usage: "layout"` (`types.ts:1257`) · `createLayout` (`commands/project.ts:393`) · `applyLayout` (`:522`) · frame 의 HTML 태그 8 (`document/frameElementType.ts:13`)                                                                                            | 반복되는 header · nav · footer → Layout 정의                                              |
| 배치               | frame 의 `layout` (display · flex · grid · position · inset) · `sizing` (px) · `fillSizing` (Fill) · `fit-content` · `responsive.{tablet,mobile}` 층 · breakpoint ≥ 1280 / 768 ~ 1279 / < 768 (`types/responsive.types.ts:5`)                                                   | Figma auto layout · grid · constraints 의 대응표                                          |
| theme · token      | `createTheme` (`commands/project.ts:643`) · `setThemeToken` (`:758` — user-defined token) · 노드는 `TokenUse {kind: "token", tokenId}` 로 참조 · preset `tint` · `neutral` · `radius` · `darkMode`                                                                              | collection별로 선택한 mode의 값을 사용자 토큰에 저장하고 frame·Text는 그 ID를 참조한다.   |
| 그림               | `storeUploadedFile` (`apps/builder/src/lib/assets/assetWriter.ts:11` → `asset:sha256-…`) · image fill (`types.ts:1196`) · `Image` 정의 · vector 노드 없음 · `Icon` 은 이름 붙은 아이콘 (`bindings/Icon.binding.ts:30`)                                                          | 이미지 → asset · vector → 아이콘 이름 일치 또는 SVG asset                                 |
| 글자               | Text · Heading · 문단 안 mark 는 굵기 · 기울임 · 장식 · 색 · 크기뿐                                                                                                                                                                                                             | Figma 혼합 스타일 중 그 밖의 축 (자간 · 행간) 은 버리고 보고                              |
| 신뢰 경계          | 저장 문서는 `validateCatalogDocument` (`document/validation.ts:2805`) · 명령은 transaction 이 검증 · 특수 키는 `__proto__` 만 막는다 (`transactions/transaction.ts:549`)                                                                                                        | 외부 파일 → 크기 · 개수 상한 → 변환기 출력은 명령만                                       |
| 문서 계약 · 번들   | `LIBRARY_CONTRACT_VERSION` 96 (`types.ts:247` — 옛 판 문서는 열지 않는다) · Builder initial 상한 1,745,000 B · Preview 327,000 B · 만료 2026-12-25 (`adr201-bundle-gate.mjs:27 ~ :30`)                                                                                          | contract +0 · 해독기 · 변환기 · 대화상자는 lazy                                           |
| 참조할 해독기      | `@open-pencil/kiwi` · `@open-pencil/fig` — MIT · npm 0.17.0 공개 · 로컬 checkout (v0.14.0) 기준 kiwi 2,363 줄 · zstd 는 `fzstd` (순수 JS) · `.fig` ZIP 은 `fflate` · 클립보드 해독은 `packages/core/src/clipboard.ts` · `fig` 는 `@open-pencil/scene-graph` 를 peer 로 요구     | 의존성으로 쓸지 · 해독 부분만 옮길지는 Phase 0 판정                                       |
| 저장소에 있는 압축 | `jszip` (`packages/shared/package.json:84` — 프로젝트 zip)                                                                                                                                                                                                                      | `.fig` ZIP 해제에 다시 쓴다                                                               |

### 제약

- **Hard — contract +0 (지금 96) · 문서에 「Figma」 가 남지 않는다**: import 가 만드는 것은 지금의 노드 · 정의 · token · theme · asset · page 뿐이다. Figma id · 출처 필드를 문서에 두지 않는다 (마이그레이션 코드 0 원칙).
- **Hard — 한 번의 import = History 한 step**: Undo 1회 뒤의 문서가 import 전과 같다. 명령이 하나라도 거부되면 문서에 아무것도 쓰지 않는다. asset 바이트는 문서 밖 저장소라 남아도 된다 (참조가 없으면 보이지 않는다).
- **Hard — 문서에는 명령으로만 쓴다**: 변환기의 출력은 `CatalogCommand` 열이다. 직렬화한 문서 조각 · store 직접 쓰기 금지 — 변환 계획은 모든 작성 간선에 팔레트의 중첩 규칙을 적용한다. `insertNodes`의 root 검사, slot 소유권 처리와 transaction 검증은 실행 시 다시 적용된다.
- **Hard — 대응된 기본 컴포넌트에 모양 값을 쓰지 않는다**: 색 · 글자 · 모서리 · 그림자 · 상태 칠은 rule 과 theme 이 정한다. 쓰는 것은 binding 이 받는 prop 과 배치 (크기 · 자기 정렬) 뿐이다 — 작성값이 rule 변경을 가리는 사고 (메모리 `feedback-origin-template-authored-value-masks-rule-change`).
- **Hard — 결정적**: 같은 문서 상태·입력·대응 표·대화상자 선택 → id 를 뺀 같은 문서. AI · 네트워크 호출을 변환 경로에 두지 않는다.
- **Hard — 버리는 것은 전부 보고한다**: 대응 실패 · 근사 · 누락은 종류와 Figma layer 이름과 함께 보고서에 남는다. 조용한 버림 0.
- **Hard — 번들**: Builder initial Δ ≤ 4,096 B (메뉴 항목 · 붙여넣기 판별 · lazy loader 만) · Preview · Publish Δ = 0. 해독기 · 변환기 · 대화상자는 lazy chunk 다.
- **Hard — 응답성**: 해독과 변환은 worker 에서 돈다. 노드 5,000 개 파일을 처리하는 동안 Builder main thread 의 long task (> 50 ms) 는 실행 명령의 transaction 하나뿐이다.
- **Hard — 신뢰 경계**: 파일 크기 · 압축 해제 뒤 크기 · 노드 수 · 이미지 수와 크기에 상한을 두고 넘으면 시작 전에 거부한다. SVG 는 asset 으로 저장해 `<img>` 로만 쓴다 (inline 금지).
- **Soft — 비공식 포맷**: `.fig` 와 클립보드는 Figma 가 예고 없이 바꿀 수 있다. Figma 약관의 reverse engineering 조항이 사용자가 내보낸 자기 파일의 해독에 닿는지는 확인하지 못했다 (사용자에게 알렸고 그 위에서 결정 1 을 골랐다).
- **Soft — 사용자의 생각 단위**: 사용자는 비개발자이고 기능 단위로 생각한다 (메모리 `user-non-developer-list-first-mental-model`) — 대화상자는 「이 Figma 컴포넌트 = 우리 Button」 표와 「이 frame = 이 page 의 Mobile」 표로 말한다. JSON · 토큰 입력을 요구하지 않는다.
- **Soft — Figma kit 은 제각각이다**: 이름 · variant 속성 이름이 팀마다 다르다. 별칭 사전은 흔한 표기만 덮고 나머지는 사용자가 대응 표에서 고친다.

## Alternatives Considered

### 대안 A: 전용 Figma 플러그인 하나 — 공식 API 만 쓴다

- 설명: 플러그인이 선택 범위를 `JSON_REST_V1` + 변수 + 이미지 · SVG 로 묶어 파일로 내보내고 Builder 가 그 파일을 읽는다. `.fig` · 클립보드는 다루지 않는다. Webflow · Plasmic · Penpot 의 방식.
- 장점: 공식 API 라 깨지지 않는다 · 변수와 `inferredAutoLayout` 을 얻는다 · 해독기가 필요 없다.
- 단점: 사용자가 플러그인을 설치해야 하고 Figma 계정 · 편집 권한이 필요하다 (받은 `.fig` 파일만 있는 사용자는 못 쓴다) · Community 심사와 별도 배포물이 생긴다.
- 위험: 기술(L) / 성능(L) / 유지보수(M — 플러그인 배포 · 버전 맞춤) / 마이그레이션(L)

### 대안 B: `.fig` · 클립보드를 자체 모델로 직접 변환 — 중간 표현 없음

- 설명: Kiwi `NodeChange` 를 바로 `NodeEntry` 로 옮긴다. OpenPencil 이 자기 scene graph 로 하는 방식.
- 장점: 단계가 하나 적다.
- 단점: 변환 규칙이 Figma 내부 필드 (약 390 개 · 비공개 · 바뀜) 에 묶인다 · 플러그인 입력을 받으려면 변환기를 한 벌 더 쓴다 · fixture 가 바이너리라 테스트가 무겁다.
- 위험: 기술(H — 비공개 필드에 변환 규칙 전체가 묶임) / 성능(L) / 유지보수(H — Figma 변경마다 변환기 수정) / 마이그레이션(L)

### 대안 C: 입력 셋 → 중간 표현 하나 → 대응 표 → 기존 명령 한 step

- 설명: `.fig` · 클립보드 · 플러그인 파일을 각자의 해독기가 **REST 형 JSON** (`@figma/rest-api-spec` 의 공개 타입) 으로 바꾼다. 그 뒤는 한 길이다 — 분류 → 대응 계획 (컴포넌트 대응 표 · layout 대응 · 반응형 짝) → 사용자가 대화상자에서 확인 · 수정 → `composeCommands` 한 step → 보고서. Grida 의 구조 + Plasmic 의 이름 일치 + Code Connect 의 대응 표.
- 장점: 비공식 포맷의 변화가 해독기 안에 갇힌다 (변환 규칙은 공개 타입 위) · 입력 경로를 늘려도 변환기는 하나 · fixture 가 JSON 이라 변환 규칙을 단위 테스트로 고정한다.
- 단점: 해독기 셋을 유지한다 · 중간 표현으로 옮길 때 REST 에 없는 `.fig` 정보 (vector network 등) 를 SVG 로 미리 바꿔야 한다.
- 위험: 기술(M — 해독기 · 추론 규칙) / 성능(M — 큰 파일, worker 로 관리) / 유지보수(M — 해독기 셋 · 별칭 사전) / 마이그레이션(L)

### 대안 D: 디자인을 그림 · 설명으로 넘겨 AI 가 페이지를 만든다

- 설명: frame 을 PNG 로 받아 AI 패널이 기존 도구 (`create_element` · `batch_design`) 로 다시 짓는다. Subframe 의 「Image to design」.
- 장점: 해독기가 없다 · auto layout 이 아닌 디자인도 받는다.
- 단점: 결과가 실행마다 다르다 · 컴포넌트 속성과 변수가 사라진다 · 사용자는 Claude API 를 쓰지 않는다 (메모리 `user-claude-pro-plan-no-api`) · 「결정적」 제약과 충돌한다.
- 위험: 기술(H — 정확도 보장 불가) / 성능(M) / 유지보수(M) / 마이그레이션(L)

### Risk Threshold Check

| 대안 | HIGH+               | 판정                                                                           |
| ---- | ------------------- | ------------------------------------------------------------------------------ |
| A    | 없음                | 통과. 다만 사용자 결정 1 (설치 없이 `.fig` · 붙여넣기 먼저) 을 만족하지 못한다 |
| B    | 기술 H · 유지보수 H | 기각 후보 — 변환 규칙이 비공개 필드에 묶인다                                   |
| C    | 없음 (M 3)          | 통과 — B 의 HIGH 를 중간 표현으로 가두고 A 를 세 번째 입력으로 품는다          |
| D    | 기술 H              | 기각 후보 — 결정적 제약 위반                                                   |

HIGH 없는 대안이 둘 (A · C) 이라 새 대안을 더하는 루프는 필요 없다. A 는 C 의 부분집합 (플러그인 파일 = C 의 입력 하나) 이다.

## Decision

**대안 C — 입력 셋을 REST 형 중간 표현 하나로 모으고, 대응 표를 거쳐, 기존 명령 한 step 으로 넣는다.** 위험 수용 근거: 세 M 은 각각 갇혀 있다 — 비공식 포맷의 변화는 해독기 (worker 안, 변환 규칙과 분리) 에, 추론 규칙의 오류는 대화상자의 미리보기와 보고서에, 큰 파일은 상한과 worker 에. 변환기는 내부 간선까지 사전 검사하고 누락을 보고한다. 확정한 계획은 기존 명령 한 transaction으로 실행한다.

1. **흐름** — 입력 해독 (worker · lazy) → 중간 표현 → 분류 (`COMPONENT_SET` · `COMPONENT` = 컴포넌트 디자인, Figma 페이지의 최상위 frame = 사이트 디자인; 둘 다 있으면 컴포넌트 먼저) → 대응 계획 → 대화상자 (대응 표 · 반응형 짝 · theme 제안 · 미리 보는 보고서) → 실행 (`composeCommands` → `workspace.execute` 한 번) → 보고서. 형과 단계는 [breakdown §3](design/333-figma-import-catalog-conversion-breakdown.md#3-흐름과-중간-표현). 명시적으로 가져오는 컴포넌트는 새 일반 page `컴포넌트 예시`의 body에 set당 기본 variant 하나, 독립 component당 하나의 편집 가능한 instance로 놓는다. 사이트에서 참조만 한 정의는 그 사이트의 instance로 사용한다.
2. **입력 경로 셋, 순서 `.fig` → 붙여넣기 → 전용 플러그인** (사용자 결정 1). Canvas의 ⌘V/Ctrl+V는 native `paste` 한 곳에서 처리한다. Canvas 범위의 keydown이 native paste를 막거나 별도 import를 실행하지 않도록 등록을 조정한다. 자체 clipboard 형식을 먼저 확인하고 Figma HTML은 한 번만 해독한다. 입력 필드·텍스트 편집은 기본 paste를 유지한다. schema 판별은 G0의 실측을 따르고 호환되지 않으면 `.fig` 가져오기를 안내한다.
3. **컴포넌트 대응 = 확인된 저장 항목 → 별칭 사전 → 구조 추정 → 사용자 확인** — 왼쪽은 Figma component (set), 오른쪽은 catalog 정의다. 별칭 사전은 catalog type 이름 · S2 Figma kit 이름 · 흔한 표기를 담고, 오른쪽 후보와 받는 prop · 값은 **정의의 `accepts` · `propChoices` 에서 읽는다**. 구조 추정으로 붙은 줄은 「확인 필요」 로 표시된다. 사용자가 고친 줄은 저장돼 다음 import 에 먼저 적용된다. 규칙은 [breakdown §4](design/333-figma-import-catalog-conversion-breakdown.md#4-컴포넌트-대응).
4. **속성 대응** — VARIANT 는 이름과 값 별칭으로 prop 에 (`Size=Medium` → `size: M`), 상태 variant (`State=Hover · Pressed · Focus`) 는 버리고 (상태 칠은 rule 의 조건 트리가 소유 — 보고서에 「상태 N 개는 theme 과 rule 이 그립니다」 한 줄), `Disabled` · `Error` 류는 boolean prop 에, TEXT 는 글자 prop 에, BOOLEAN 은 그 prop 의 유무에, INSTANCE_SWAP 은 아이콘 이름이 맞으면 `icon` 에, SLOT 과 layer 이름 `[slot: 이름]` 은 원본의 slot 에. 맞지 않는 속성은 보고서에 남는다.
5. **대응된 컴포넌트의 모양 = 우리 theme** (사용자 결정 2). 변수는 collection별로 사용자가 선택한 mode 하나의 값으로 가져온다. 새 theme에 user-defined token을 만들고 frame·Text는 그 `tokenId`를 참조한다. 참조값은 이후 프로젝트 theme 전환에도 선택한 값으로 유지된다. 대화상자는 선택·생략되는 mode를 실행 전에 보여 준다. 기본 컴포넌트에 적용할 `tint`·`neutral`·`radius` preset 제안은 별도로 선택한다.
6. **대응 안 되는 컴포넌트 = 사용자 컴포넌트** (사용자 결정 3) — frame 과 대응된 기본 컴포넌트 instance 로 조립해 `createComponent` (Local page) 한다. Figma 속성 TEXT · BOOLEAN · INSTANCE_SWAP 은 `ComponentProperty` 의 text · boolean · instance 로. 사용자 컴포넌트에는 variant 종류가 없어 **기본 variant 하나** 만 정의가 되고 나머지 variant 이름은 보고서에 남는다. 그 component 의 instance 는 정의의 instance 로 놓인다 (frame 으로 풀지 않는다). 숨은 layer를 거르기 전에 속성이 가리키는 대상·조상·표시할 subtree를 보존하고 대상의 초기 `enabled`와 instance별 속성 값을 구분한다.
7. **사이트 디자인 → page · layout · 컴포넌트** — 최상위 frame 하나 = page 하나. auto layout (HORIZONTAL · VERTICAL · GRID) · 크기 (FIXED · HUG · FILL) · 간격 · 정렬 · wrap · min/max · ABSOLUTE + constraints 를 frame 의 `layout` · `sizing` · `fillSizing` 으로 옮긴다 ([breakdown §5](design/333-figma-import-catalog-conversion-breakdown.md#5-layout-대응)). INSTANCE 는 3 · 6 의 대응, TEXT 는 Text · Heading, 이미지 fill 은 asset, 도형은 frame, VECTOR · BOOLEAN 은 아이콘 이름 일치 또는 SVG asset 의 Image 다. slot을 포함한 최종 부모·조상 체인으로 모든 작성 간선을 검사하고 허용되지 않은 subtree는 제외한 뒤 해당 layer를 보고한다.
8. **auto layout 이 아닌 frame = flex 추론, 실패분만 absolute** (사용자 결정 4) — 자식의 상자를 행 · 열로 묶어 겹침이 없고 간격 편차가 작으면 flex (방향 · gap · padding · 정렬) 로, 아니면 `position: absolute` + inset 으로 넣고 보고서에 「절대 배치 N 곳」 과 layer 이름을 남긴다. 플러그인 입력에서는 Figma 의 `inferredAutoLayout` 을 먼저 쓴다.
9. **페이지 틀 = Layout 정의** — 둘 이상의 최상위 frame 에 **같은 `componentId`** 의 instance 가 header · side nav · footer 자리에 있으면 `createLayout` 으로 틀을 만들고 각 page 에 `applyLayout` 한다. frame 의 HTML 태그 (`header` · `nav` · `main` · `footer` · `aside`) 는 이때 정한다. 반복 판정은 `componentId` 로만 한다 — 모양이 비슷하다는 추정으로 묶지 않는다.
10. **반응형 짝은 사용자가 확정한다** (사용자 결정 5). 이름과 폭으로 Desktop·Tablet·Mobile 짝을 제안한다. 양쪽 부모 아래 이름 경로가 유일하고 정의·콘텐츠·prop·자식 순서가 호환될 때만 한 노드에 배치 차이를 쓴다. 모호하거나 콘텐츠가 다르면 해당 subtree를 폭별로 분리해 `visibility`로 전환한다. 분리한 위치와 이유를 보여 주며 사용자는 별도 page로 가져올 수도 있다.
11. **대응 표는 브라우저에 저장하고 파일로 교환한다** (사용자 결정 6). component set 또는 독립 component의 안정적인 `key`와 종류를 사용한다. 키를 얻지 못하면 확인 가능한 파일 범위와 원본 노드 ID를 함께 사용한다. 두 식별 방법을 모두 쓸 수 없는 입력의 동명 항목은 매번 사용자가 확인한다. 식별자는 문서 밖 대응 표에만 둔다.
12. **범위 밖** — Figma 와의 연결 · 재동기화 (import 는 한 번의 사본이다) · Figma 로 내보내기 · prototype 연결 (interaction 으로 옮기지 않는다) · FigJam · Slides · variant 를 사용자 컴포넌트의 속성으로 (variant 종류 신설은 별도 결정) · REST 토큰 경로 · AI 보조 · `.pen` · Sketch · Penpot 파일.

기각 사유 — **A**: 받은 `.fig` 만 있는 사용자와 설치를 꺼리는 사용자가 못 쓴다 (사용자 결정 1). C 가 A 를 세 번째 입력으로 품는다. **B**: 변환 규칙이 Figma 비공개 필드에 묶여 Figma 가 바뀔 때마다 변환기 전체가 흔들리고, 플러그인 입력에 변환기를 한 벌 더 쓴다. **D**: 결과가 실행마다 다르고 컴포넌트 속성 · 변수가 사라진다. **instance 를 전부 frame 으로 풀기 (Paper · Grida)**: 고정 catalog 빌더에서 import 의 가치 — 편집 가능한 진짜 Button · Table — 가 사라진다. **Figma 모양을 노드 override 로 싣기**: rule · theme 변경이 가려지고 Canvas ↔ Preview 대칭을 노드마다 다시 검증해야 한다. **문서에 Figma id 를 남겨 재동기화**: contract 가 오르고 읽는 곳이 없다.

> 구현 상세: [333-figma-import-catalog-conversion-breakdown.md](design/333-figma-import-catalog-conversion-breakdown.md)

### 확정된 사용자 결정 (6 건 — 2026-12-04 「7.결정은 모두 권장안으로」)

1. **입력 경로** — `.fig` → 붙여넣기 → 전용 플러그인 순서로 셋 다. REST + 토큰 제외. (비공식 포맷 · 약관 미확인을 알린 뒤의 선택)
2. **대응된 컴포넌트의 모양** — 우리 theme. Figma 값은 theme · token 으로만.
3. **대응 안 되는 컴포넌트** — 사용자 컴포넌트 (Local page). variant 는 기본 하나.
4. **auto layout 아닌 frame** — flex 추론, 실패분만 absolute + 보고.
5. **반응형** — 짝을 제안하고 사용자가 확정.
6. **대응 표 저장** — 브라우저 저장소 + 파일 내보내기 (contract +0).

### 남은 사용자 결정 (4 건 — `/execute-adr` 가 닿을 때 묻는다)

어느 답이든 이 Decision 안이다 (scope 변경 아님).

1. **해독기 출처** (Phase 0 판정 뒤) — (a) `@open-pencil/kiwi` 를 의존성으로 쓰고 `.fig` ZIP · 클립보드 껍질만 직접 쓴다 **권고** (MIT · npm 공개 · 순수 JS) / (b) 해독 코드를 저장소로 옮겨 온다 (의존성 0 · Figma 변경 때 직접 고친다) / (c) `@open-pencil/fig` 까지 의존성으로 (`scene-graph` peer 가 따라온다).
2. **입구의 자리** — (a) 프로젝트 메뉴의 「Import from Figma…」 + Canvas 끌어 놓기 + 붙여넣기 **권고** / (b) 메뉴만 / (c) Components 패널 · Pages 패널에 각각 (컴포넌트 · 사이트를 입구에서 가른다).
3. **theme 제안의 기본값** — (a) 꺼 둔다 — 사용자가 켠 것만 적용 **권고** (열린 프로젝트의 theme 을 말없이 바꾸지 않는다) / (b) 새 프로젝트일 때만 켜 둔다.
4. **전용 플러그인의 배포** (Phase 6) — (a) 저장소의 `tools/figma-plugin/` 에 두고 개발 모드 설치 안내 **권고** (심사 없이 먼저 쓴다) / (b) Figma Community 에 게시 / (c) Phase 6 을 범위에서 뺀다.

## Risks

| ID  | 위험                                                                                                                                                                                                                                                                                                       | 심각도 | 대응                                                                                                                                                                                                                                                               |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----: | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| R1  | 변환된 트리가 명령 검사에서 거부된다 — 합성 원본의 안쪽 자리 (`ownSlotContents` `commands/materialize.ts:829`) · 받는 자식 (`assertNestable` `commands/context.ts:211`) · Button 의 직접 자식 금지 (`types.ts` contract 43) 가 Figma 구조와 다르다. 한 곳이 거부되면 import 전체가 실패한다 (한 step 제약) |  HIGH  | G2에서 root와 내부 간선에 같은 금지 관계를 넣고, 둘 다 생략·보고되며 유효한 형제는 남는지 확인한다. slot 내용도 최종 부모와 조상으로 검사한다.                                                                                                                     |
| R2  | Figma 형식 변화 — `.fig` 의 Kiwi schema · 압축 (`fzstd` · deflate) · 클립보드 payload (`data-buffer` · schema 구성) 가 예고 없이 바뀐다. 해독이 틀리면 빈 결과나 깨진 트리가 나온다                                                                                                                        |  HIGH  | G1 — 해독 실패는 원인을 말하는 오류 (형식 머리 · schema 판 · 압축 magic 검사) 이고 빈 결과가 아니다 · 표본 `.fig` 해독 결과를 JSON fixture 와 대조 · 클립보드는 사용한 schema 판을 기록하고 불일치 때 `.fig` 로 안내. 변환 규칙은 중간 표현 위라 영향받지 않는다   |
| R3  | 외부 파일 — 압축 폭탄 · 노드 수십만 · 수백 MB 이미지 · SVG 안의 script · `constructor` · `prototype` 같은 키 (`transactions/transaction.ts:549` 는 `__proto__` 만 막는다) · 이미지 바이트의 형식 위조                                                                                                      |  HIGH  | G1 · G5 — 상한 (파일 · 해제 뒤 크기 · 노드 · 이미지 수 · 이미지 크기) 을 시작 전에 검사 · 중간 표현은 `Map` · 허용 키 목록으로 읽는다 (임의 키를 객체 키로 쓰지 않는다) · SVG 는 `<img>` 로만 · 이미지 형식은 바이트 머리로 판정 · 보안 판독 1회 (`security` 체크) |
| R4  | 컴포넌트 대응이 틀린다 — 이름이 같은 다른 것 (Figma 「Card」 = 가격표) · variant 값 별칭 오대응 (`Type=Ghost` → ?) · 구조 추정의 오판. 틀린 대응은 겉보기에 멀쩡한 페이지를 만든다                                                                                                                         |  MED   | 대화상자가 실행 전에 대응 표를 보여 주고 추정 줄을 표시 · 대응마다 Figma 쪽 미리보기 그림 옆에 우리 컴포넌트 이름 · 값이 맞지 않는 variant 는 버리지 않고 보고 · 별칭 사전은 표본 kit 대조표 (G3) 로 고정                                                          |
| R5  | flex 추론 오류 — 겹친 장식 · 불규칙 간격 · 의도된 절대 배치를 흐름으로 바꿔 모양이 무너진다                                                                                                                                                                                                                |  MED   | 추론은 조건 (겹침 0 · 간격 편차 한도) 을 만족할 때만 · 아니면 absolute · 결과 화면의 상자를 Figma 좌표와 대조하는 게이트 (G2 — 표본 frame 의 상자 위치 차 ≤ 한도)                                                                                                  |
| R6  | 서체 — Figma 의 서체가 프로젝트에 없어 줄바꿈 · 높이가 달라진다                                                                                                                                                                                                                                            |  MED   | 보고서에 없는 서체 목록과 대체 서체 · Text 는 Figma 의 `textAutoResize` 에 따라 폭 고정 · Fit content 를 정해 넘침을 막는다 · 서체 파일 자동 내려받기는 하지 않는다                                                                                                |
| R7  | 큰 import 의 한 step — 노드 수천 개의 transaction 과 뒤따르는 Canvas 재구성이 길다 (편집 비용이 문서 크기에 비례했던 이력 — 메모리 `project-mutation-cost-scales-with-document-size`)                                                                                                                      |  MED   | G5 — 노드 5,000 표본의 실행 시간 기록 · 상한을 넘는 파일은 page 를 골라 나눠 가져오게 한다 (대화상자의 page 선택)                                                                                                                                                  |
| R8  | 번들 — Builder 여유가 작고 (상한 1,745,000 B · 만료 2026-12-25) ADR-329 · 332 가 같은 여유를 쓴다                                                                                                                                                                                                          |  MED   | G0 · G5 — 첫 화면에는 메뉴 항목 · 붙여넣기 판별 · loader 만 · 일반 `vite build` 로 HEAD 와 Δ 대조 · 넘으면 ADR-201 재승인이 그 Phase 의 종료 조건                                                                                                                  |
| R9  | 반응형 짝의 노드 맞춤 — 이름 경로가 다르거나 구조가 다른 frame 을 한 page 로 합치면 층이 엉킨다                                                                                                                                                                                                            |  MED   | 유일한 경로·정의·콘텐츠·순서가 호환될 때 병합한다. 충돌한 subtree는 폭별로 보존하고 일치율이 낮으면 별도 page를 제안한다.                                                                                                                                          |
| R10 | 약관 — Figma 약관의 reverse engineering 조항과 `.fig` · 클립보드 해독의 관계 미확인                                                                                                                                                                                                                        |  LOW   | 사용자에게 알렸고 결정 1 로 수용. 해독기는 MIT 구현을 참조하고 Figma 의 코드 · 자산을 싣지 않는다. 공식 경로 (플러그인) 를 Phase 6 으로 같이 둔다                                                                                                                  |

## Gates

| Gate | 시점         | 통과 조건                                                                                                                                                                                                                                                                                                                                                                                                                     | 실패 시 대안                                                                             |
| ---- | ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| G0   | Phase 0 종료 | 표본 확보 (`.fig` ≥ 6 — S2 kit 발췌 · 일반 UI kit 2 · auto layout 사이트 · auto layout 없는 사이트 · 변수 · mode 가 든 파일, 출처 · 라이선스 기록) · 해독기 출처 판정 (남은 결정 1) · 클립보드 payload 실측 (schema 포함 여부) · `Image` 정의가 받는 prop · 대응표 초안 (layout · 속성 · 별칭 사전) 을 표본과 대조한 결과 · 번들 기준선 (일반 `vite build`, HEAD)                                                             | 표본을 못 구하면 Figma 에서 직접 만든 최소 파일로 대신하고 그 사실을 breakdown 에 적는다 |
| G1   | Phase 1 종료 | (R2 · R3) 표본 `.fig` 전부가 worker 에서 중간 표현으로 해독되고 JSON fixture 와 일치 · 손상 파일 · 다른 형식 · 상한 초과 입력 각각이 원인을 말하는 오류로 끝난다 (빈 결과 0) · 압축 폭탄 표본이 해제 상한에서 멈춘다 · 해독 중 main thread long task 0                                                                                                                                                                        | 의존성 해독기가 표본을 못 읽으면 남은 결정 1 을 (b) 로 바꿔 직접 고친다                  |
| G2   | Phase 2 종료 | (R1 · R5) 사이트 표본의 명령 거부 0. 직접·중첩 `ListBox → Text`의 생략·보고, 정상 형제 보존, Undo 1회로 기존 entries 복원. grid span과 원·타원 사례, auto layout 상자 오차(G0 한도), 추론·absolute 분류, 누락 보고 대조, frame·Text·Image Canvas ↔ Preview 확인.                                                                                                                                                              | 거부되는 구조는 「넣지 않고 보고」 로 낮춘다 · 추론 한도는 표본 대조로 조정              |
| G3   | Phase 3 종료 | (R4) 대응·추정·실패 대조표 일치. Button set 단독 입력에서 예시 page 1개와 올바른 정의·prop의 instance 1개 생성 후 Undo 복원. HUG의 배치용 `visual.width/height` 허용 및 장식 필드 0. 동명 kit 2개 재열기·키 부재 시 확인, 라이브러리 fixture에 type을 추가하면 후보 증가.                                                                                                                                                     | 별칭 사전을 줄이고 추정 줄을 늘린다 (틀린 자동 대응보다 확인 요청이 낫다)                |
| G4   | Phase 4 종료 | 서로 다른 Light·Dark 값을 각각 선택해 import하고 theme 전환 전후의 frame·Text 값, TokenUse, 생략 보고를 검사한다. 사용자 정의와 instance, text·instance 속성과 기본 false인 BOOLEAN의 켜기·끄기를 확인한다. Layout 정의 1개와 page별 적용, 반응형 배치·visibility·폭별 CTA 문구와 중복 이름 보존을 확인한다.                                                                                                                  | 반응형 일치율이 낮은 표본은 별도 page 로 넣는 것을 기본으로 한다                         |
| G5   | Phase 5 종료 | (R3 · R7 · R8) 실제 Canvas ⌘V/Ctrl+V로 Figma 대화상자 1회, 자체 복사와 텍스트 편집 유지, 불일치 안내. 붙여넣기와 `.fig` 결과 동등(이미지 제외), 5,000노드 해독·변환 중 main thread long task 0 및 실행 시간 기록. Builder initial Δ ≤ 4,096 B, Preview·Publish Δ = 0 (`vite build`). 보안 판독 CRITICAL·HIGH 0, 해독기·변환기·원본 라이브러리·bindings 변경 시 pre-push fixture 검사. 대응표 파일 왕복 후 두 kit의 선택 보존. | 번들 초과 → ADR-201 재승인 (사용자) · 실행 시간이 길면 page 선택을 기본 흐름으로         |
| G6   | Phase 6 종료 | 전용 플러그인이 내보낸 파일이 같은 변환기로 들어가고 변수 · SVG · `inferredAutoLayout` 이 반영된다 · 사용자 Builder 확인 (자기 Figma 파일 1 개 — 컴포넌트 · 사이트 각 1) · `### Live Exercise` 기록                                                                                                                                                                                                                           | 남은 결정 4 가 (c) 면 Phase 6 없이 G5 뒤 사용자 확인으로 종결                            |

HIGH 3 (R1 · R2 · R3) ↔ G2 · G1 · G1 + G5. G5에서 `.githooks/pre-push`에 경로별 변환 fixture 검사를 연결한다. G2·G4의 Canvas ↔ Preview 확인과 G5의 실제 붙여넣기는 각 Phase의 브라우저 실행 기록으로 검증한다.

### Live Exercise

(Implemented 승격 시 기재)

## Consequences

### Positive

- Figma 로 만든 디자인 시스템과 화면이 편집 가능한 진짜 컴포넌트 (Button · TextField · Table …) 와 flex · grid frame 으로 들어온다 — 그림이 아니라 고칠 수 있는 페이지다.
- 문서 계약 · 명령 · D1 · D2 · D3 를 바꾸지 않는다. import 결과는 손으로 만든 문서와 구분되지 않는다.
- 입력 경로가 늘어도 변환기는 하나다 (중간 표현). 변환 규칙이 JSON fixture 로 고정된다.
- 변수 → theme · token 길이 생긴다 (디자인 token 을 들여오는 첫 입구).
- 대응 표가 쌓여 같은 kit 의 두 번째 import 는 확인할 것이 줄어든다.

### Negative

- 비공식 포맷 해독기 둘 (`.fig` · 클립보드) 을 유지한다. Figma 가 바꾸면 그 경로가 멈춘다 (안내는 나온다).
- 별칭 사전 · layout 대응표 · 추론 한도가 손으로 관리하는 표다 — 표본 대조표 (G0 · G3) 가 정본이고 낡으면 대응률이 떨어진다.
- 대응된 컴포넌트는 Figma 의 모양을 그대로 재현하지 않는다 (우리 theme 을 따른다). 「똑같이 보이기」 를 기대한 사용자에게는 theme 제안과 보고서로 설명해야 한다.
- variant 가 여럿인 대응 안 되는 component 는 기본 variant 만 들어온다.
- 사용자 토큰은 가져올 때 선택한 mode의 값에 묶인다. 생략한 mode와 원본의 개별 mode 지정이 영향을 받는 layer를 보고서에서 확인할 수 있다.
- 의존성 (남은 결정 1 이 (a) 면 `@open-pencil/kiwi` · `fzstd`) 과 저장소 밖 배포물 (Figma 플러그인) 이 생긴다.
- 새 파일 ≈ 30 (해독 · 변환 · 대화상자 · fixture) — Builder 저작 코드가 늘어난다.
