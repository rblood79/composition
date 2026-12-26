# ADR-224: 의도 기반 크기 편집 — Fill 한 번으로 채우기, 가중치는 선택 조정

> **현행 구현** 스타일 편집은 [입력 처리](../../../apps/builder/src/builder/catalogRuntime/styleFields.ts)와 [문서 명령](../../../packages/shared/src/catalog/commands/setFields.ts)을 거친다. 현재 저장 형태와 화면에서 읽는 순서는 [스타일 규칙](../../../.claude/rules/style-ssot.md)을 따른다. 아래 기록의 경로와 수치는 결정 당시 기준이다.

## Status

Implemented — 2026-09-19 (G5 소유자 확인 완료 — 2026-09-18 Accepted: Fill 차단 수리 · Ratio 엔진 경계 · Ratio 복합 명령 UI · Flow→Absolute 복합 명령 · 캔버스 핸들 resize · 다중 선택 · absolute 핸들 · G2 왕복 · wrap hypothetical size · Min/Max 입력 제약 · G6 A/B)

사용자 요청: 기존 Fill/fr 선택 방식의 불편을 해소하고, 기존 스타일 패널의 Size 디자인 패턴을 유지하는 ADR 설계. Round 1 HIGH 4·MEDIUM 3·LOW 1을 반영해 범위를 개정했다. Round 3에서 8건 해결을 독립 검증했다. 2026-09-18 사용자가 ADR-224 완료까지 구현·검증을 명시 승인했다. 크리티컬 오류 발견 시 중단·보고하고 작은 오류는 수리 후 재개한다.

## Context

**문제**: 사용자는 Fill을 선택하고 같은 입력에서 배분값을 조정하기를 기대한다. `fr`를 다시 선택해야 가중치를 편집할 수 있고 숫자 입력이 Fixed로 바뀌는 동작은 이 과업을 방해한다. 개선 대상은 선택·입력의 의미이며 Size 섹션 격자는 보존한다.

**증거 경계**: 현행 `resolveFill`은 이미 grow1을 설정한다. 사용자 보고를 “Fill 코드가 없다”로 해석하지 않는다. `commitAxisValue`의 숫자→Fixed 분기와 `sizeModeUnits`의 Fill/fr 중복은 코드에서 확인했다. 실제 증상이 메뉴·입력·저장·렌더 중 어디에서 발생하는지는 G0에서 재현한다.

**Domain**: D1 RAC 입력·접근성과 D3 크기·레이아웃 계약. D2 컴포넌트 XS–XL은 범위 밖이다. catalog/theme가 시각 기본값, CompositionDocument가 authored 정본, Rust/브라우저가 배치 결과를 소유한다.

### Hard constraints

| ID  | 계약                                                                                                                                                          |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| HC1 | 유효한 Fill 항목 활성화1회로 적용 완료, 이후 단위 선택·숫자 입력·확인0회. 신규 Fill 가중치1.                                                                  |
| HC2 | Width와 Height가 나란한 기존 한 상자 입력, 상자 안 트리거, legend, 28px action cell, Min/Max 펼침·Ratio·Overflow 위치 유지. 추가 상시 행0, 별도 mode Select0. |
| HC3 | 기본 선택 고정/채우기/내용 맞춤, 같은 메뉴의 보조 선택 부모 비율/화면 기준. fr 재선택 제거. Flex 주축 Fill에서만 숫자는 가중치.                               |
| HC4 | 1회 명시 편집/구조 전환은 canonical transaction1개·Undo1회. 측정·viewport/breakpoint 전환의 authored 쓰기0.                                                   |
| HC5 | 선택한 소유 범위만 편집한다. Ratio 잠금은 Height를 종속시키는 명시 복합 동작이다. 무효 Fill geometry 보존 외 부모·형제 자동 모드 변경은 없다.                 |
| HC6 | semantic 저장은 Fill의 축별 가중치만 추가한다. Fixed/%/viewport/fit-content, Min/Max, aspectRatio는 기존 CSS 정본 유지. 이전 mode 자동 복원 기록0.            |
| HC7 | 동일 viewport 수치 fixture에서 Canvas rect와 Preview/publish DOM rect 차이 축별≤1 CSS px. 무관한 기존 CSS 데이터·Fixed shrink 정책 변경0.                     |
| HC8 | authored 가중치와 계산 px를 구별한다. 계산값은 기존 placeholder/tooltip/접근 설명에 제공한다. 잠긴 종속 축은 자동(비율) 읽기 전용이다.                        |

### 선행 계약과 개정 범위

- [ADR-026](026-responsive-constraint-ui.md)의 Fill/fr 입력 방식만 대체한다. 기존 CSS 크기·단위 편집과 패널 격자는 재사용한다. 전체 ADR 상태는 바꾸지 않는다.
- [ADR-116](116-canonical-document-ssot-transition.md)은 기반, 이 ADR은 응용이다. [ADR-154](154-responsive-breakpoint-authoring.md)의 base/tier 명시 opt-in과 [ADR-187](187-editor-presentation-transaction-and-typed-invalidation.md)의 transaction을 소비한다.
- Fill은 부모 문맥에 따라 CSS 표현이 바뀌므로 축별 factor를 보존한다. 나머지 모드의 크기값은 기존 CSS로 충분하다. **Fill 전용 의미 보강**이며 다섯 모드의 전면 schema 전환이 아니다. Fill 해제 시 속성 정리는 여전히 부모 문맥을 고려한다.
- `x-composition.sizingRestore` 신설과 Absolute→Flow 자동 복원은 제외한다. Undo가 이전 상태 전체를 복원한다. 이번 개정은 같은 ADR 안의 범위 축소다.

### 코드 근거

| 경로·심볼                                                                              | 확인 사실 / 설계 영향                                                                                      |
| -------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `apps/builder/src/builder/panels/styles/sections/TransformSection.tsx:577`             | Width\|Height 한 행, 내부 단위 트리거·28px 제약 액션; 이 구조 보존                                         |
| `apps/builder/src/builder/components/property/PropertyUnitInput.tsx`                   | placeholder·unitSuffix 입력 구조 재사용; mode별 numeric 의미를 Size 소비처에서 지정                        |
| `apps/builder/src/builder/stores/utils/sizeModeResolver.ts` — resolveFixed/resolveFill | Fixed는 크기값+Fill 속성 정리. shrink0 전환은 현행 정책이 아니므로 도입하지 않음                           |
| `apps/builder/src/builder/utils/aspectRatio.ts:75`                                     | Ratio helper가 조건부 height:auto 생성. Fill의 Height marker/교차 stretch 정리까지 포함하는 복합 명령 필요 |
| `packages/shared/src/types/composition-document.types.ts:1197`                         | extension behavior 필드는 deprecated, editor는 runtime metadata. 새 복원 필드 불필요                       |
| `packages/shared/src/types/pencil-adapter.types.ts:106` — PENCIL_NODE_FIELDS           | Fill 전용 sizing도 직접 필드 등록·왕복 검증 필요                                                           |
| `packages/shared/src/utils/responsiveCss.ts:97` — buildResponsiveElementCss            | 현재 per-node 인자로 parent context 없음; Fill용 effective context 운반과 호출자 변경 필요                 |
| `apps/builder/src/builder/workspace/canvas/scene/layoutCache.ts`                       | props/style와 parent id 중심 signature; sizing 및 effective layout parent/tier 의존 추가 필요              |

### 외부 근거

2026-09-18 작성 시 확인한 공식 자료를 유지한다. 최신 제품 UI를 직접 조작한 비교 실험은 아니다.

- [Framer Academy](https://www.framer.com/academy/lessons/framer-fundamentals-sizing-to-fill-and-fit-content): 가용 공간을 채우는 Fill과 콘텐츠 기준 Fit, 순환 의존의 개념을 참고한다.
- [Figma Auto Layout 설계 기록](https://www.figma.com/blog/behind-the-feature-the-making-of-the-new-auto-layout/): Fixed/Fill/Hug를 하나의 선택으로 모으는 의도 구분을 참고한다.
- [Webflow Flexbox](https://help.webflow.com/hc/en-us/articles/33961260795155-Flexbox): 직접 grow/shrink 편집은 제어력이 높지만 기본 과업에 필요한 UI가 아니다.
- [CSS Flexbox §9.7](https://www.w3.org/TR/css-flexbox-1/#resolve-flexible-lengths), [CSS Sizing §2](https://www.w3.org/TR/css-sizing-3/#terms): 제약을 포함한 분배와 intrinsic/definite 구분의 근거다.

## Alternatives Considered

| 대안                               | 설명                                                      | 기술   | 성능   | 유지보수 | 마이그레이션 |
| ---------------------------------- | --------------------------------------------------------- | ------ | ------ | -------- | ------------ |
| A. CSS만 유지                      | 기존 상자에서 Fill 숫자를 grow로 직접 편집                | LOW    | LOW    | HIGH     | LOW          |
| B. 모든 mode semantic 전환         | 5개 mode를 sizing으로 옮기고 별도 control·compiler로 관리 | HIGH   | MEDIUM | HIGH     | HIGH         |
| C. 기존 상자 + Fill 전용 의미 보강 | 숫자=가중치, 내부 트리거=그룹 메뉴; 축별 Fill만 저장      | MEDIUM | LOW    | MEDIUM   | MEDIUM       |

### Risk per Alternative

- A는 가장 작은 UX 수정이다. 그러나 width/height factor가 단일 flexGrow에 합쳐져 방향 왕복에서 이전 축 가중치를 보존하지 못한다. 해당 보존 계약을 버리는 대안으로는 유효하지만 HC6 목표를 만족하지 못한다.
- B는 모든 mode의 표현을 통일한다. 기존 CSS와 소유권·migration 경계가 중복되고 별도 control은 HC2를 위반한다. Round 1에서 지적된 과도한 범위다.
- C는 Fill에서만 문맥 의존 해석을 공유한다. schema 왕복·tier 상속·Ratio의 복합 쓰기 위험은 남지만 나머지 CSS와 컨트롤을 재사용한다.

### Risk Threshold Check

| 대안 | HIGH 이상                  | 판정                                                 |
| ---- | -------------------------- | ---------------------------------------------------- |
| A    | 유지보수                   | 방향 왕복 factor 손실 때문에 기각                    |
| B    | 기술·유지보수·마이그레이션 | 초기 제안에서 철회; 요청보다 넓은 변경               |
| C    | 비교 단계 HIGH 없음        | 선택; 저장/렌더 유실 실패의 영향은 R1~R3 gate로 관리 |

모든 대안이 HIGH인 상황은 아니므로 추가 대안 루프는 불필요하다. C도 단순 label 변경은 아니며 Fill 입력→저장→projection이 함께 닫혀야 한다. 이를 별도 ADR로 분리하면 UI만 바뀌고 factor 보존 계약이 남으므로 같은 ADR에서 검증한다.

## Decision

> 구현 상세: [224-intent-based-size-authoring-breakdown.md](../design/224-intent-based-size-authoring-breakdown.md)

**대안 C를 제안한다. 기존 Size 격자와 CSS 크기 저장을 유지하고 Fill에 필요한 의미만 추가한다.**

1. Width\|Height 한 행과 각 한 상자를 유지한다. 기존 내부 트리거를 `고정·채우기·내용 맞춤 ┃ 부모 비율·화면 기준` 그룹 메뉴로 확장한다. 별도 mode Select·계산 크기 행을 추가하지 않는다.
2. Fill을 처음 선택하면 가중치1로 즉시 적용한다. 주축 Fill의 같은 숫자 영역은 `가중치` 편집이다. `2` 입력을 Fixed2px로 전환하지 않는다. 교차축/Grid에는 가중치 편집이 없다.
3. Fill 가중치는 유한한1~1000, step1, 소수 직접 입력 허용이다. 동일 Fill 재선택은 단일/다중 모두 각 기존 값을 보존한다. 신규 진입 대상만1로 초기화한다. sibling 정규화는 도입하지 않는다.
4. `CanonicalNode.sizing`은 축별 `{ factor }`만 보유한다. 부재는 기존 CSS 소유이며 tier/ref 상속 해제를 위한 null은 Fill 해제 표지다. 나머지 모드 및 제약은 기존 CSS 그대로 저장한다.
5. Ratio는 기존 행·lock 버튼을 유지한다. 새 잠금은 Width를 기준으로 Height를 `auto`로 만들고 Height Fill을 해제한다. Height는 `자동(비율)` 읽기 전용, Fill/Fit 등 독립 mode 선택 불가다. 잠금 해제와 resize의 계약은 상세 설계에 고정한다.
6. Min/Max의 저장·배치·펼침 동작은 유지한다. catalog/origin/instance/tier의 유효한 명시 Min을 보존하고, 그 최종 값이 부재/auto인 주축 Fill만 min0으로 projection한다. Fixed의 flex-shrink 기본 정책은 변경하지 않는다.
7. direction 변경은 축별 Fill marker를 재작성하지 않고 파생 CSS를 바꾼다. Flow→Absolute 등 무효 Fill만 변경 전 geometry로 고정한다. Absolute→Flow는 Fixed를 유지하며 이전 Fill을 자동 복원하지 않는다.
8. responsive CSS는 effective layout parent의 tier별 문맥을 입력받는다. canonical/nested·flat collector, Preview·publish·static export 및 layout cache를 함께 바꾼다. CSS만 있는 문서를 열었다고 전환·재저장하지 않는다.

B의 큰 migration과 UI 변경을 수용할 이유가 없어 철회한다. A의 최소 비용은 유리하지만 축별 가중치 보존을 포기하므로 기각한다. C의 남은 통합 비용은 Fill 범위의 왕복·문맥 gate로 제한한다.

## Risks

| ID  | 위험                                                         | 심각도 | 대응                                                       |
| --- | ------------------------------------------------------------ | ------ | ---------------------------------------------------------- |
| R1  | sizing factor 또는 tier null이 DB/ref/Pencil에서 유실        | HIGH   | direct fields·schema·mutation 왕복 G2                      |
| R2  | parent tier 의존 CSS나 cache 갱신이 누락되어 Canvas/DOM 발산 | HIGH   | context 전달 호출자·signature 명시, G3/G4                  |
| R3  | Ratio/Absolute 복합 쓰기에서 반대 축이나 tier geometry 유실  | HIGH   | scope·snapshot 검증+Undo1회, G4                            |
| R4  | 가중치·Ratio·placeholder가 혼동되어 과업을 막음              | MEDIUM | 기존 배치 유지, 의미별 접근 이름, G1/G5                    |
| R5  | 모든 문서를 새로 compile하거나 legacy 크기를 변경            | MEDIUM | Fill 노드 의존 범위·무편집 no-write·Fixed 동일 동작, G2/G6 |

## Gates

2026-09-18 실행 결과: **G3 실패, G4 방향 전환 시 렌더 정합 실패**. Row 자식 높이 Canvas 30px / Preview 240px, Column Width Fill 69px / 900px를 실측해 사용자 지시에 따라 중단했다. G0 증상 재현·G1 같은 상자 가중치 편집·G2 일부 왕복은 확인했지만 각 gate의 전체 조건은 미검증이다. G5/G6는 UNVERIFIED다. 실행 중단 근거 (로컬 `evidence/224-fill-layout-blocker.md`).

같은 날 재개하여 intrinsic 측정값이 엔진 최종 입력의 고정 W/H로 들어가는 원인을 확정했다. 측정 스칼라 분리 후보는 위 Fill 크기를 일치시켰으나, Fill 없는 기본 Button의 Column 폭이 Canvas 900px / Preview 68px로 벌어지는 신규 크리티컬 회귀를 실제 Builder에서 확인했다. 사용자 지시에 따라 중단하고 이번 수리 후보만 철회했다. 기존 부분 구현과 다른 세션 변경은 보존했으며 기존 G3/G4 차단은 미해결이다.

**최신 재개 결과 (2026-09-18)**: catalog 기본 `fit-content`와 명시 `auto`를 구별하고, leaf 콘텐츠 높이를 CSS height와 분리하며, 2차 재측정의 폭 덮어쓰기를 제거했다. 기존 Row 높이·Column Width Fill·기본 Button·Column Height Fill의 실제 Builder 확인 13/13이 통과했다. 그러나 Ratio 후보 검증에서 Width Fill + 2:1의 높이가 Canvas 30px / Preview 154.328~295.664px로 발산해 새 크리티컬 차단으로 중단했다. Ratio UI·명령 후보만 복구 가능한 로컬 패치로 분리했고 검증된 Fill 수리는 유지했다. 전체 G3/G4 및 Phase 완료가 아니며 Accepted를 유지한다.

**Ratio 엔진 경계 수리 (2026-09-18)**: 위 발산의 원인은 저장·표시가 아니라 엔진 두 곳이다. ① flex 커널 (`flex.rs`) 이 preferred aspect ratio 를 전혀 받지 않아 grow 로 확정된 main 에서 cross 를 파생하지 못했다 (§9.4 step 7). ② leaf 가 aspect 로 파생한 border-box 전송값을 content 제안값으로 보고해 부모가 padding 을 한 번 더 더했다 (`width:200px + ratio 2` Button 110 / Chrome 100). 수리: flex 입력 슬롯 22 `aspect_main_per_cross` (`FLEX_FIELD_COUNT` 22→23) 로 ratio 를 논리축으로 전달하고, used main → cross 전송 (auto·fit-content cross, stretch 는 그대로 이김, §5.2.2 내용 하한), definite cross → basis 전송 (§9.2.3 B), stretch 로 definite 해진 cross → basis 전송 (§9.8, §4.5 floor 동반), column 양축 auto 는 inline 축 fit-content 폭을 먼저 정해 높이 파생 (§9.2.3 E) 을 추가했다. leaf 는 전송·승격으로 굳힌 축을 content-box 로 보고한다. 검증: Rust 425 + golden 39 PASS (신규 8 — Chrome 실측값을 기대값으로), 브라우저 fixture `fillIntrinsicSizing.browser.test.ts` 20/20 (실제 Button CSS 를 Chrome 이 그린 rect 가 oracle — ratio 6 모드 × row/column), 실제 Builder `ratio-engine-probe --ratio` **17/17** (Fill 13 + Ratio 4: fixed 200×100 / 200×100, Fill1 308.667×154.333 / 308.664×154.328, Fill2 591.333×295.667 / 591.336×295.664, pageerror 0). 전체 parity 스위트의 다른 4 파일 10건 실패는 HEAD 엔진에서도 같은 10건이라 이번 변경의 회귀가 아니다. 남은 범위는 아래와 같다.

**Ratio 복합 명령 UI 반영 (2026-09-18)**: 분리해 두었던 후보 (`applyRatioFromSelection` · `buildRatioSizingEdit` · tier 별 used geometry 발행 `sizingGeometry`) 를 재적용하고 세 가지를 고쳤다. ① geometry 발행은 렌더 시점에 캡처한 문서 버전과 일치할 때만 발행하던 가드를 빼고 발행 시점 버전을 싣는다 (재렌더 없이 stale 이면 발행 0 → 잠금이 늘 "계산되지 않음"). ② 잠금은 Height 에 자기 tier 상태 (tier CSS override 또는 tier Fill marker) 가 있는 tier 만 auto/null 로 정규화하고, 해제도 자기 상태가 있는 tier 만 used px 를 요구한다 — 자기 상태가 없는 tier 는 base px 를 상속한다 (후보는 모든 tier 에 auto 를 써서 그 tier 가 "자기 상태 보유" 가 되고, 편집 뒤엔 active tier 발행만 남아 해제가 항상 막혔다 — live 로 확인). ③ 오류는 코드 5종으로 돌려주고 패널이 ko/en 으로 바꾼다; Size 메뉴 항목·트리거·그룹 aria-label 의 한국어 리터럴도 translations 로 옮겼다 (Fill 은 칩 fillStyle 의 "채움" 과 다른 개념이라 동음이의어 등록). 저장 CSS 는 소수 2자리. 검증: 실제 Builder `adr224-size-live.mjs ratio-ui --ratio --ratio-ui` **22/22** (Fill 13 · Ratio 엔진 4 · Ratio UI 5: 실제 lock 버튼 → `aspectRatio 591.33 / 240`·height auto·sizing.height null·history +1·Canvas/Preview Δ≤1 → Ratio Select 16:9 → 332.63 양 leg → unlock → `height 332.63px`·aspectRatio 삭제·Fill factor 2 보존·tier 쓰기 0 → Undo 1회로 잠금 상태 복원 → refresh 뒤 보존), 단위 `ratioSizingEdit` 5 · `sizingGeometry` 1 · i18n 6 파일 · builder 스위트 237 파일 (HEAD 에서 이미 실패하던 ADR-224 이전 계약 테스트 4건은 새 계약으로 고쳤다). 남은 범위: Absolute/Free · 실제 resize pointer 경로 (`useCentralCanvasPointerHandlers.ts` handle hit) · 다중 선택 Ratio live · G5 소유자 확인 · G6 A/B.

**Flow→Absolute 복합 명령 (2026-09-18, §6.1)**: Position 토글 활성화는 store 명령 `applyAbsoluteFromSelection` 하나로 간다 — position/left/top (패널이 scene bounds 로 계산, 기존 write 라우팅) + 절대 위치에서 무효가 되는 Fill 축 (marker 또는 legacy CSS grow) 만 변경 전 used px 로 CSS Fixed · marker null · Fill 파생 CSS 정리 + 형제 맨 앞, 한 transaction. tier 규칙은 Ratio 와 같다 (자기 상태가 있는 tier 만 쓰고 geometry 를 요구, 나머지는 base 상속). Absolute→Flow 는 기존 `position` 해제만 — Fixed 유지, marker 가 null 이라 이전 Fill 이 되살아나지 않는다 (자동 복원 0). live 가 드러낸 엔진 결함 1: absolute leaf 의 auto 축은 leaf 가 content-box 로 보고하는데 abs 배치가 pad/border 를 더하지 않아 Button 높이 Canvas 20 / Preview 30 — leaf 는 자기 layout (border-box) 을 읽도록 수리 (`absolute_leaf_auto_axes_are_border_box`, RED 20 → 30). 검증: 실제 Builder `adr224-size-live.mjs absolute --absolute` **16/16** (Fill 13 + Absolute 3: on → `width 591.33px` · `sizing.width null` · `left/top 0px` · Canvas/Preview 591.33×30 양 leg · history +1 → off → Fixed 유지 · position 없음 · Fill 복원 0 → Undo 2회 = `sizing.width {factor 2}` · width 없음), 단위 `absoluteSizingEdit` 6 · TransformSection 16 (activation 4건을 명령 계약으로) · Rust 426 · 전체 parity 회귀 0 (기존 4파일 10건 동일). 남은 범위: 실제 resize pointer 경로 · 다중 선택 Ratio/Absolute live · G5 · G6.

**캔버스 핸들 resize (2026-09-18, breakdown §4.3 · §5)**: 2026-03 정리 이후 중앙 pointer 핸들러가 핸들 히트에서 조작 없이 return 하던 자리에 resize 세션을 붙였다 (단일 요소 선택 — 다중 선택의 combined 핸들은 종전대로 표시만). gesture owner `resize` (spacing 과 같은 원자 승격) + `ResizePresentationSession`: 드래그 중에는 프레임당 `style.patch` 하나 — 요청 크기 (숫자 px) 와 **잡은 축의 Fill 파생 CSS 제거 키** (`flexGrow/flexShrink/flexBasis` · `alignSelf` · projection 이 넣은 `minWidth/minHeight`, 값 `""`) — 를 ADR-187 layout lane 으로 publish 해 엔진이 Fixed 로 미리 놓는다 (release 키를 continuous 로 등록하고 bridge·targeted compute 가 `""` 를 제거로 읽는다). pointerup 은 runtime commit 한 번 (`RESIZE_COMMIT_INTENT` → store 명령 `applyCanvasResize`): 요청 축마다 Size 메뉴 Fixed 와 같은 경로 (`buildSizingEdit` css mode) 로 그 축의 marker null + CSS px (정수) + Fill 파생 CSS 정리, 다른 축 Fill 보존, active tier 라우팅, history 1개. 핸들이 닿는 축만 요청하고 (엣지 = 한 축, 코너 = 두 축), Ratio 잠금이면 driver 축 하나만 — 종속 축에만 닿으면 목표 종속 크기를 ratio 로 driver 로 환산한다 (세로 resize → 목표 H × ratio → Width). 임계값 (3 screen px) 미만은 클릭 = 저장 0, 시작 크기와 같으면 no-op, layout receipt rejected (grid 조상 등) 면 미리보기가 없었으므로 commit 하지 않는다. 위치는 바꾸지 않는다 (흐름은 부모가 놓고, absolute 도 이 phase 는 크기만 — left/top 핸들 이동은 후속). live 가 드러낸 결함 1: resize 뒤 `sizing {width:null,height:null}` + Ratio 잠금 요소가 Canvas 240 / Preview 210 — Canvas Fill projection 의 skip 가드가 truthiness 라 명시 null 축을 "Fill 시스템 밖" 으로 걸러 Ratio 종속 축의 stretch 보호 (`alignSelf: start`) 를 빼먹었다 (Preview 의 `createFillTreeResolver` 는 skip 없음). `=== undefined` 로 맞췄다 (`projectFillLayout.test.ts`, 원복 RED). 검증: 실제 Builder `adr224-size-live.mjs resize --resize` **18/18** (Fill 13 + resize 5: 실제 마우스로 우측 엣지 −100px → 드래그 중 scene bounds 491 (presentation) → `width 491px` · `sizing.width null` · `sizing.height {factor 1}` 보존 · 형제 b 308.67→409 · Canvas/Preview 491/409 양 leg · history +1 → Undo 1회 = Width Fill 2 → Ratio lock → 아래 엣지 −30px → `width 517px` (210 × 2.4639) · `height auto` · aspectRatio 보존 · Canvas 517×209.83 = Preview → Undo 1회 = 잠금 상태 → 핸들 1px 클릭 저장 0), 재실행 `absolute` 16/16 · `ratio-ui` 22/22 · ADR-222 spacing live 27/27 (코너 핸들 우선 유지), 단위 `canvasResizeEdit` 11 · `resizeGeometry` 5 · `projectFillLayout` 2 · builder 스위트 503 파일 · Chrome fixture 20/20 · type-check · preflight. 남은 범위: 다중 선택 Ratio/Absolute live · absolute 요소의 left/top 핸들 위치 이동 · 전체 adapter/출력/Undo · G5 · G6.

**다중 선택 · absolute left/top 핸들 (2026-09-18)**: ① 다중 선택 live (a+b 동시 선택, 실제 패널): Ratio lock 은 요소마다 own used 비율 (`591.33 / 240` · `308.67 / 240`) · history +1 · Undo 1 로 이미 맞았다. Absolute 는 **리더의 left/top 을 전부에 써서 b 가 a 위로 겹쳤다** (b `left 0px`) — 패널이 요소마다 자기 부모·자기 scene bounds 로 inset 을 계산하는 콜백 (`positionStylesFor(id)`) 을 넘기고 store 명령이 요소별로 부른다 (b `left 591.333px`). ② absolute 요소의 left/top 핸들: 잡은 변만 `left/top = 시작 + (시작 크기 − 결과 크기)` (Ratio 로 파생된 종속 축 포함) 로 반대 변 고정. presentation `style.patch` 의 `left/top` 은 CSS px 이고 bridge 의 absolute-leaf 경로가 **현재 CSS left/top 과의 차로 layout x/y 를 옮긴다** (종전은 값을 layout x 로 그대로 써 containing block 원점 ≠ 0 이면 어긋났다 — 소비처 0 이던 lane). 현재 값이 px 가 아니면 (auto) 원점을 모르므로 크기만. 저장은 기존 write 라우팅 (`shouldWriteBreakpointOverride`). 검증: 실제 Builder `multi --multi` **17/17** · `resize-abs --resize --resize-abs` **21/21** (Absolute on → 좌측 엣지 +50 → `width 541px · left 50.33px`, 우측 변 고정, 드래그 중 x 도 이동, Preview 541 → 좌상 코너 −30/−20 → `571×260 · left 20.33 · top −20`, 우하 변 고정 → Undo ×2), 재실행 `absolute` 16/16, 단위 `resizeGeometry` 7 · `canvasResizeEdit` 12 · bridge 6 (fixture 를 CSS left/top 의미로) · TransformSection 16. 남은 범위: 전체 adapter/출력/Undo · G5 · G6. 알려진 한계: absolute **컨테이너** (자식 있음) 의 핸들 resize 는 layout lane 이 targeted-unsupported 로 거부해 미리보기·commit 모두 없다 (ADR-187 lane 의 절대 위치 노드 제외 — 후속).

**G2 왕복 · G6 A/B (2026-09-18)**: G2 — 정적 export 가 Preview 와 같은 `collectResponsiveCss` 로 Fill CSS 를 낸다 (`generateStaticHtml.fillSizing.test.ts`: base Fill 2 → `flex-grow:2 · flex-basis:0px · width:auto`, tablet null + 320px → `flex-grow:0 · width:320px`, mobile 미지정은 tablet 상속, marker 없는 노드 Fill 규칙 0). 실제 Builder `roundtrip --roundtrip` **18/18**: 실제 ⌘C/⌘V 복제본이 `sizing`·`responsive` 를 그대로 (history +1) · tablet 전환에 a·복제본 320 · b Fill · mobile 상속 · refresh 뒤 factor·tier null·tier width·복제본 보존 · 선택/breakpoint 왕복에 history·노드 무변경 (무편집 저장 0). Pencil/JSON/ref descendant 는 기존 `sizingRoundTrip.test.ts` 3. G6 — `adr224-size-perf-ab.mjs`: before = ADR-224 이전 commit `e8987c394` 의 별도 worktree (그 lockfile · wasm 재빌드, 5174) / after = HEAD (5173), 같은 머신 · headless · 1440×900 · DPR 2 · CPU throttle 1, Row 900 + Fill 자식 N=100/1,000, 워밍업 5 + 30회, 부모 resize (`updateElementProps` width ±) 와 가중치 편집 (after `applySizingFromSelection` fill factor / before `updateSelectedStyle("flexGrow")` — 각 빌드의 실제 패널 경로) 의 commit + layout (공유 layout map 갱신까지) p95: parentResize N100 16.9 → 16.1 · N1000 52.4 → 52.6 · factorEdit N100 34.5 → 32.4 · N1000 68.5 → 58.6 — 전부 허용 (max(10%, 1ms)) 안 **PASS** (`docs/adr/evidence/224-g6/` before/after/verdict.json, 로컬). 신규 강제 DOM 측정 0 (resize·projection·geometry 발행은 엔진 layout 만 읽는다). 측정 함정: `updateElement({sizing})` (full-node replace) 로 재면 after 가 +12ms 로 보인다 — 사용자 경로가 아니다 (패널은 `updateAndSave`) · HEAD 에서 marker 자식의 `flexGrow` style 편집은 projection 이 덮어 layout 이 안 바뀐다 (dead 채널 = 대조군 불가). **G5 (blocking)**: 소유자가 foreground Builder 에서 "남은 공간 채우기 / 배분 2:1 / Ratio 잠금·해제 / MinMax 제한" 을 직접 관찰해야 한다 — 자동 결과 (위 live 들) 와 혼동하지 않는다. 확인되면 Implemented 승격 + `### Live Exercise` 절.

**hug 부모의 Fill (2026-09-18, 사용자 보고 "display:flex 에서 height: fill 이 왜 안되지")**: 실제 Builder 재현 — 팔레트 Frame 은 `flex-direction: column` · 높이 없음이라 자식 Height Fill 이 projection `flex-basis: 0px` 로 **pad/border 만 남기고 무너졌다** (Button 30 → 10, 부모 60 → 40). Chrome 도 같은 CSS 에서 같은 값 (10) — 엔진 결함이 아니라 "나눌 공간이 없는 부모에 basis 0" 이라는 투영 규칙의 결함. 수리: `FillParentContext.definite` — 부모가 그 축에 크기를 갖는지 (명시 길이·% · 자기 Fill marker · legacy grow/stretch · body, `hasDefiniteAxisSize`) 를 두 consumer (`createFillTreeResolver` · `projectFillLayoutNodes`) 가 같은 판정으로 넣고, fraction Fill 은 hug 부모에서 `flex-basis: auto` (콘텐츠 크기 유지 = Figma 의 hug 부모 안 fill), 정해진 부모에서 `0px` (남은 공간을 factor 로 분배). 교차축 stretch 는 무관. 검증: 실제 Builder 팔레트 Frame + Button → Height 메뉴 Fill → 30 유지 · 부모 60 유지 (종전 10/40), column 240px 부모는 210 그대로, row 240px 부모 stretch 240 그대로; 단위 `fillSizing` 9 (규칙 · 판정 · emitter) · `projectFillLayout` 3 · shared 131 파일 · Chrome fixture 20/20 · Fill 13 + resize live 18/18. 마커 없는 노드 무변경.

**wrap·Min/Max 독립 재검증과 closure 수리 (2026-09-18)**: 기록된 실행 결과를 근거로 삼지 않고 현재 설계와 코드 경로를 다시 대조했다. fresh Builder에서 `row + wrap + width Fill 1 ×2 + min-width:200px`를 300px 부모에 놓자 Preview는 300×20 두 줄인데 Canvas는 200×20 한 줄이었다. 원인은 Rust flex line collection이 CSS Flexbox §9.3의 outer hypothetical main size가 아니라 unclamped `flex_basis`를 사용한 것; 같은 오류가 §9.7 grow/shrink 방향·inflexible 판정에도 있었다. `FlexItem::hypothetical_main` 하나로 세 경로를 통일했다. 실제 Builder 결과는 Canvas/Preview 모두 300×20, y=0/20이고 Chrome parity fixture 21/21 · 전체 인접 parity 69/69 · Rust lib 427/427이다. Size 패널은 같은 단위의 신규 min>max commit을 현재 canonical active-breakpoint 값과 비교해 차단하고, 서로 다른 단위·수식·reset은 비교하지 않는다. 실제 UI에서 Min W 200 → Max W 100은 authored write/history 0 + alert 1, 이어 Max W 300은 정상 commit했다. 통합 headed Builder run은 Fill/Ratio/Absolute/resize/다중 선택/복제·tier·refresh를 한 프로젝트에서 연속 실행해 41/41, pageerror 0; reload 뒤 Compare/engine probe 복구, history 50-entry 상한, 다중→단일 선택 격리도 harness에 고정했다. G6도 이전 evidence를 재사용하지 않고 `e8987c394` baseline worktree와 현재 작업본을 새로 측정했다: p95 parent resize N100 16.5→17.3ms, factor edit N100 20.5→22.0ms, N1000 53.2→52.5ms / 62.7→63.2ms로 4/4 허용 범위 안이다. 제품·자동 gate의 잔여는 없고 G5 소유자 관찰·확인만 남는다.

**G5 handoff 크리티컬 정합 수리 (2026-09-18)**: 사용자 지정 기존 프로젝트를 foreground Compare로 직접 열어 기록과 독립 검증했다. CSS Preview는 현재 Home 기준인데 Canvas는 Components+Home 전체 scene의 document 원점을 그대로 사용해 현재 페이지가 서로 정렬되지 않았고, body Width 390→400은 canonical/Preview만 400, Canvas는 390이었다. Canvas의 기존 다중 페이지 표시는 기본값으로 보존하고 current page의 document position만 camera에서 상쇄했으며, `현재 페이지만 비교`를 명시적 헤더 필터(기본 off)로 분리했다. `fullTreeLayout`은 authored body width/height를 viewport로 덮지 않고 부재한 축에만 fallback을 주입한다. Preview에서는 canonical Page `FrameNode`/frame-bound `RefNode`가 generic renderer를 타며 `.react-aria-frame|ref` 실제 박스로 누출되던 경로도 닫았다. Page shell은 canonical 문서와 state scope에 남기되 DOM에서는 자식 body를 직접 렌더하고, 사용자·reusable Frame만 layout box로 유지한다. 이어 드러난 ButtonGroup 68/96px 높이 차이는 auto-height 부모의 `height:100%` leaf가 Canvas 측정 scalar를 받지 못한 것과 Preview prop 기본 gap 8이 Canvas projection에 없던 독립 결함이었다. percentage authored 값은 유지하되 높이 basis가 indefinite일 때 intrinsic content로 fallback하고, ButtonGroup의 size/orientation/align 기본 layout을 Preview와 같은 우선순위로 투영했다. 실제 결과는 기본 Canvas에 Components+Home이 함께 보이고 current Home이 CSS leg와 정렬되며, 필터 on에서는 Home만, off에서는 즉시 두 페이지가 복원된다. Preview DOM은 `document.body > .react-aria-body`이고 page shell box는 0개다. body 390×844, ButtonGroup 양쪽 342×96 (`x=24`, `y=374`), Button 30·gap 8이다. Width 390→400은 canonical/Preview/Canvas가 동시에 400이 되었고 reload 뒤 보존됐다. 검증 후 390으로 복원하고 재reload도 확인했다. 자동 수리는 닫혔지만 소유자 확인 전 G5와 Status는 그대로 Accepted다.

| Gate | 시점      | 통과 조건                                                                                                                                                              | 실패 시 대안                                |
| ---- | --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| G0   | 구현 전   | Fill 선택/가중치 수정의 보고 증상 재현, 현재 mode×context·Ratio·Min 우선순위 및 저장 경로 확인                                                                         | 원인/fixture 확정 후 구현                   |
| G1   | UI 구현   | Width\|Height·Min/Max·Ratio·Overflow 기존 위치 유지, 추가 행/Select0, Fill 이후 추가 commit0, 같은 상자에서 가중치2, 단일/다중 재선택 값 보존, 240/320px 패널 잘림0    | control 수정                                |
| G2   | 저장 구현 | Fill factor/null의 base/tier/ref/descendant/DB refresh/Pencil/import/export/복제/Undo 왕복; 비Fill CSS 값·Fixed shrink 동작 불변, 무편집 저장0                         | 소유권/adapter 수정                         |
| G3   | 렌더 구현 | 동일 viewport Canvas/Preview/publish Δ≤1 CSS px; 1:2·1.5:3·wrap·grid·명시 catalog Min/auto Min·max 분배 포함                                                           | 공통 projection/엔진 수정                   |
| G4   | 전이 구현 | direction 왕복 factor 유지, parent-only tier CSS 갱신, Absolute→Flow 자동 복원0·Undo 복원, Ratio lock/unlock/resize 및 legacy ratio 보존, stale snapshot commit0       | 복합 명령/cache 수정                        |
| G5   | 과업 완료 | foreground Builder에서 소유자가 Fill/가중치2/Ratio/MinMax 과업을 관찰·확인; activation 계측과 canonical+DOM read-back 일치, 키보드 동일, 의도하지 않은 부모·형제 변경0 | 관찰된 흐름 수리; 소유자 확인 전 UNVERIFIED |
| G6   | 완료 전   | 동일 조건 A/B, 100/1,000 자식의 resize/가중치 편집 각30회 layout+commit p95 증가≤max(기준선10%,1ms), 신규 강제 DOM 측정0; scoped preflight·CHANGELOG·README 정합       | 영향 범위/캐시 수리                         |

**Deferred U1**: 신규 사용자5명의 도움 없는 과업 관찰은 후속 사용성 연구다. Implemented의 필수 조건이 아니며 관찰 전 일반 사용자에게 더 쉬워졌다고 실증 주장하지 않는다. G5 소유자 과업 관찰과 조작 수 계측은 blocking으로 남긴다.

### Live Exercise

2026-09-18 headed Chromium의 foreground Builder에서 새 프로젝트를 만들고 실제 팔레트·Size 패널·Canvas handle·Preview iframe을 연속 조작했다. Fill 선택→같은 입력에서 factor2→refresh, Row/Column, Ratio lock/preset/unlock/Undo/refresh, Absolute 왕복, resize/Undo, 다중 Ratio·Absolute, 복제·tier null·breakpoint·refresh·무편집 저장, wrap+Min, Min/Max 오류·복구가 41/41 통과했고 pageerror는 0이다. wrap fixture는 Canvas/Preview가 300×20 두 줄 (y=0/20)로 일치한다. Min W 200 뒤 Max W 100은 canonical/history를 바꾸지 않고 오류를 표시하며 Max W 300은 저장된다. 자동화 결과는 소유자 관찰을 대신하지 않으므로 G5는 UNVERIFIED, Status는 Accepted로 유지한다.

같은 날 Chrome foreground에 소유자 확인용 전용 fixture를 다시 구성했다. 실제 패널에서 Button 둘에 Width Fill 2/1을 입력해 계산 크기 251/139px를 확인했고, Ratio 잠금에서 Height가 `자동(비율)` 읽기 전용으로 바뀐 뒤 Desktop·Tablet·Mobile geometry를 열어 해제하면 30px Fixed로 저장됐다. Min W 200 + Max W 100은 오류와 함께 commit되지 않았고 Max W 300은 정상 저장됐다. Compare 모드에서 Preview `frame_1/button_1/button_2`와 Canvas 두 Button을 함께 표시한 Chrome 탭을 사용자에게 handoff했다. 사용자 직접 관찰 확인과 코드 commit 전까지 G5는 UNVERIFIED이며 Status는 Accepted다.

같은 G5 handoff에서 사용자가 기존 프로젝트의 Compare 불일치와 Size 미반영을 발견해 이전 handoff 판정을 무효화했다. 위 크리티컬 수리 후 동일 프로젝트를 다시 열어 현재 Home 한 페이지만 양쪽에 표시하고 Width 입력→canonical→두 renderer→refresh 경로를 실측했다. Chrome 탭은 수리된 390×844 Compare 상태로 다시 handoff하며, 사용자 확인 전 G5는 계속 UNVERIFIED다.

**G5 소유자 확인 (2026-09-19, foreground Chrome MCP — 사용자 참관, 프로젝트 `new` Home · mobile 390)**: 소유자가 창을 앞으로 가져온 상태에서 Styles 패널의 실제 컨트롤로 네 과업을 연속 실행하고 관찰했다. ① 남은 공간 채우기 — `width: fit-content` 인 ButtonGroup 안에서는 Cancel Fill 이 콘텐츠 크기 (71) 로 남고 (hug 부모 계약, `46647c8f6`), ButtonGroup Width Fill 로 두자 342 로 body 를 채우고 Cancel 이 Save 옆까지 늘어남. ② 배분 — Save `2 fr` 입력 → Cancel 120 / Save 214 (padding 24 제외 free 286 의 1/3·2/3), Compare 의 CSS Preview 와 Canvas 모두 120/214. ③ Ratio — Chart 잠금 → `aspectRatio 320 / 240` · Height `Auto (ratio)` → 16:9 → 320×180 양 leg → 해제: 첫 시도는 "Open each screen size … once" 안내로 저장 0 (tier geometry 계약), Desktop·Tablet·Mobile 순회 뒤 해제 → `height 180px` Fixed · aspectRatio 삭제 · Ratio Auto. ④ Min/Max — Min W 350 → 양 leg 350 (320 을 min 이 밀어올림), Max W 300 → 저장 0 · 필드 auto 복귀 · `role="alert"` "Minimum size cannot exceed maximum size.". 사용자가 관찰 결과를 확인하고 Implemented 승격을 지시했다 — G5 닫힘. 테스트 편집은 사용자 요청으로 프로젝트에 그대로 둔다.

## Consequences

### Positive

- 기존 패널에 익숙한 사용자가 같은 상자에서 Fill 선택과 가중치 조정을 끝낸다.
- Ratio와 가중치의 용어·편집 역할이 구별된다.
- CSS 기반 크기 정본을 유지하면서 Fill의 방향별 의도만 보강한다.

### Negative

- Fill 전용이더라도 canonical/ref/tier 왕복과 parent-aware 출력 경계는 필요하다.
- Ratio의 복합 동작과 nullable Fill 상속 해제를 테스트해야 한다.
- 기존 문서의 모호한 CSS를 자동 Fill로 전환하지 않으므로 모든 옛 값이 신규 의미를 얻는 것은 아니다.
