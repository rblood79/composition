# ADR-348: 디자인 시스템 한 벌 검증기의 보정 규칙을 원천으로 — 글자 대비 면 · 크기 키 생략 · 파생 사본

## Status

Implemented — 2026-12-16

> **Accepted 근거 (2026-12-16)**: 사용자 `/execute-adr 348` 착수 요청 + 설계 [리뷰](../reviews/348.md) round 2 수리 검증 종결 (pending 0 · CRITICAL/HIGH 전부 fixed). 선행 전제는 종결 계약 1 로 확정이다.
>
> **Phase 0 닫힘 (2026-12-16)**: shadcn 생성 CSS 바이트 게이트 (`adr348ShadcnSheets.test.ts` — 기본 파일과 다른 9장 fixture + 나머지 145장은 기본 파일과 byte 동일 + 목록 고정) · 원복 RED 확인 · §2 실측은 코드 diff 0 이라 재사용 · `none` 후보의 `color` 소비처는 leaf 타입만 `none` (breakdown §2.1 · §6). 다음은 Phase 1 (사용자 결정 3 확인).
>
> **Phase 1 닫힘 (2026-12-16 — 결정 3 권장안 적용)**: rule 최상위 `contrastFace` (`own` · `container` · `none`) 를 기본 표 9 type 에 선언 (`container` Checkbox · Radio · Switch · StatusLight / `none` MeterFill · ProgressBarFill · SliderFill · SliderThumb · Separator — ProgressBarTrack · Image · Skeleton 은 leaf 가 아니라 `own`) · V5 짝 모델이 선언을 읽고 `TEXTLESS_FACE_TYPES` 삭제 · V6 잠금 · 활성 글자 전경이 `{color.*}` 토큰이 아니면 V5 로 거절 · 사용자 결정 3 은 권장안 (거절 유지 — 345 Decision 6 과 같은 기준) 으로 적용. G1: 반증 셋 거절 · 원복 RED 3종 · 내장 두 한 벌 거절 0 · 라벨 짝 전수 4.5 이상. 다음은 Phase 2.
>
> **Phase 2 닫힘 (2026-12-16 · live: `evaluator` 독립 확인 PASS)**: `defineRuleLengthForms` 가 기본 크기 기준으로 (1) 기본 크기 식 변환 → (2) 다른 크기 식은 자기 블록 + 기본 크기 기준 키로 변환 → (3) 빠진 키를 같은 블록 객체의 getter 로 채움 (길이 참조 승계 · 중첩 `indicator` · 공유 블록 충돌은 throw). 검증기 V12 (`checkSizeOmissions` · `SIZE_LENGTH_KEYS` · 컨트롤 `paddingY` 가지) 삭제 · V10 · V11 은 채운 블록으로 판정 · 빈 `border-radius: ;` 삭제 · 생성기 쪽 V12 는 기본 크기를 건너뜀. 사용자 결정 2: Accordion XL = `text-xl` (S2 Disclosure 제목 XL = title-xl). 기본 CSS 바이트 변경 = Accordion XL `font-size` 한 줄 + 빈 `border-radius` 5장 (shadcn 의 자기 9장은 그대로). 키 하나씩 삭제 행렬 · 채우기 단위 테스트 · 원복 RED 4종 + paddingY 1종. live: Accordion XL 제목 20px 이 Canvas · DOM 에서 같음 (S · M · L · XL 비교).
>
> **Phase 3 닫힘 (2026-12-16 · `f916d6067c`)**: 파생 사본 A ~ D 를 `rule/ruleCopies.ts` 한 곳에 정의하고 (type · 부품 선택자 · 경로), 표를 만드는 지점 (기본 표 끝 · `hydrate.ts` 의 `stateControlPadding` 뒤) 이 원천에서 같은 키 위치로 파생한다 — A toggle 부품 칠 ← variants paint, B `--catalog-button-border-width` ← `borderWidth` (forcedColors 제외), C fieldButton 모서리 · 두께 ← `containerVariants["field-button"]`, D padding 중앙 정렬 ← 크기 블록 (명시 padding 의 크기가 있으면 없음). 기본 표 · `shadcn/rules.ts` 의 사본 키를 지우고 `authoring.ts` 의 `derive` 는 저작형 (사본 제거) 에서 복사한다. 검증기의 `stateMirrorIssues` · `stateDerivedValueMatches` · `togglePaintSources` · Button padding 예외를 삭제하고, 저장형이 사본 키를 쓰면 V7 로 거절하며 지울 키를 안내한다 (사용자 결정 1) · toggle variant 칠이 서로 다르면 V3. 중앙 정렬 식은 `controlPaddingCss` · `isCenteredControlSize` (`controlPadding.ts`) 한 곳을 생성기와 파생이 부른다. 파생 전 · 후 기본 표 · shadcn 표 182 type 의 `JSON` 이 키 순서까지 같고 생성 CSS 바이트 게이트 (기본 · shadcn) 가 그대로 통과한다. 독립 평가와 G4 결과는 Live Exercise에 기록했다.

- 사용자 요청: `/create-adr` (2026-12-16). 이 요청 전에 `/simplify adr-345`의 Altitude 지적 4건 가운데 항목 1의 일부를 커밋했다 (`144662b278`). 남은 항목 2 · 3 · 4에 대해 선택지 「A. 항목 2·3·4를 별도 ADR(Proposed)로 설계합니다」를 제시했고, 사용자는 그 직후 `/create-adr`를 실행했다. 이 실행을 A안의 선택으로 기록한다. 세 항목을 한 ADR에 담는 것도 A안의 문구 그대로다.
- 방향을 정한 사용자 원문: 「보류했던 Altitude 4건도 시작해」 (항목 1 일부 진행 뒤 항목 2 · 3 · 4는 설계가 먼저라고 보고) → 「권장 안은 어떻게 되지?」 → 권장 C (항목 1 일부 커밋 · 나머지는 ADR) 커밋 → `/create-adr`.
- 사용자가 이미 답한 것 (2026-12-16, 초안 뒤 같은 대화): 「새로운 테마를 생성하더라도 없는 것은 기본테마의 것을 사용하기로 되었던것 아닌가?」 → 기본으로 돌아가는 단위는 type이라는 설명 (ADR-345 Decision 4 · `designSystem/hydrate.ts:162`) 뒤, 「교체한 type 안의 빠진 키를 기본 (S2) rule에서 이어받기」 대신 이 ADR의 2-A (빠진 크기 키 = 같은 rule의 기본 크기 값)를 유지하는 권장안을 사용자가 골랐다 (「권장으로」). ADR-345 Decision 4는 바꾸지 않는다.
- 선행 ADR과의 관계 (ADR 분리 4 질문 — [adr-writing.md](../../../.claude/rules/adr-writing.md)):
  1. **base / 응용**: [ADR-345](345-design-system-set-d3-values-and-shape.md) (Implemented 2026-12-15)가 base다. 한 벌이라는 추상, 저장형, 검증기 V1 ~ V12를 정했다. 이 ADR은 그 검증기와 생성 경로의 응용 수리다. 의존 방향은 345 → 348이다. 345는 이 ADR에 의존하지 않는다.
  2. **schema 직교성**: 345의 저장형을 좁힌다 (파생 사본 키 삭제 — 결정 3). 대비 면 선언 하나를 rule에 더한다 (결정 1). 둘 다 345 형식의 specialization이다.
  3. **선행 전제 reverse 검증**: 345 Decision 5 「생략한 속성은 두 소비자의 최종값이 같아야 한다. 출력할 수 없는 차이는 입력 단계에서 거절한다」와 Decision 6 「대비는 모든 색 모델의 최종 팔레트로 판정한다」를 그대로 이어받는다. 이 ADR은 그 계약을 지키는 수단만 바꾼다. 거절 목록 대신 한 곳의 해석 (표를 만드는 지점)으로 지키고, 대비 판정에서 빠지는 type이 없게 한다. 전제를 뒤집지 않는다.
  4. 판독에 전제 검증을 미루지 않는다. 위 세 답은 아래 실측을 근거로 한다.
- SSOT 경계: D3 안의 변경이다. 결정 지점 3에 해당하지 않는다 (아래 Context §도메인).
- 조사 (2026-12-16, HEAD `144662b278`): 코드 읽기와 스크래치 vitest · tsx probe 4건이다. 저장소 파일은 고치지 않았다. 판정 근거는 생성 CSS 텍스트와 Canvas resolver 반환값이다. 브라우저 렌더 확인은 없다. 결론과 명령은 [breakdown §2](../design/348-design-system-validator-rules-to-source-breakdown.md#2-실측-2026-12-16).
- 설계 리뷰 [round 1](../reviews/348.md) (codex, 2026-12-16 — 승인 보류, HIGH 6) 반영. 여섯 건 모두 실행자가 코드로 다시 확인했다.

  > h1 토큰 밖 라벨 색 (`transparent` · 이름 색)이 V5를 우회 → 결정 1에 「활성 글자 전경은 `{color.*}` 토큰만」 계약을 더함. h2 크기 블록 spread가 길이 식 (`LENGTH_REFS` WeakMap · getter)을 잃음 · h4 크기 블록을 직접 읽는 소비자가 약 20 파일 (StatusLight DOM · Canvas 폭 계산 포함) → 2-A를 「reader 함수」에서 「표를 만드는 지점에서 한 번 채우기」로 바꿈 (기본 표 `componentRulesTable.ts:17808` · 교체 rule `hydrate.ts:159` — 길이 식을 정의하는 같은 자리, 같은 객체에 getter · 길이 참조 승계). h3 V10 · V11을 채운 뒤의 크기 블록으로 판정. h5 공통 생성기 변경은 두 내장 한 벌에 같은 6장 diff → G2에서 둘 다 같은 diff를 검증하고 G3 기준으로 고정. h6 fieldButton 사본 C를 지우면 Canvas `boxAt`이 기본 테두리 1px로 덮음 → 3-A의 파생을 CSS 입력이 아니라 표를 만드는 같은 지점으로 옮겨 CSS와 Canvas가 같은 파생 트리를 읽게 함. 수리 검증은 round 2.

- [Round 2](../reviews/348.md) 수리 반영 (2026-12-16).

  > h1은 상대 길이의 기준 키를 변환 전에 조회하고 상속 식의 참조를 변환 후 연결하도록 수정했다. h2는 저작 도우미와 V7이 같은 사본 경로를 사용하도록 수정했다. [breakdown §2.6](../design/348-design-system-validator-rules-to-source-breakdown.md)과 G2 · G3에 판정 입력을 적었다. 구현과 정책 결정 3건은 남아 있다.

## Context

### 도메인

**D3 (시각 스타일) 만 바꾼다.** D1 (RAC DOM · ARIA)과 D2 (S2 prop)는 손대지 않는다.

- 결정 1은 rule에 「글자가 놓인 바탕」 선언을 더한다. D3 rule 데이터다. `structure.archetype`처럼 한 벌이 바꿀 수 없게 잠근다 (V6 — `designSystem/validate.ts:695`).
- 결정 2는 기본 표와 교체 rule이 같은 순서로 크기 상속과 길이 변환을 처리하도록 한다.
- 결정 3은 저작형에서 사본을 제외하고 실행형 표에서만 파생한다.

정본은 그대로 catalog rule + theme/tokens다. Canvas와 Preview · Publish는 대등한 소비자로 남는다.

### 문제 — 345의 검증기가 원천의 결함을 작성자 거절로 덮는다

345 Phase 2 ~ 4에서 검증기는 세 자리에서 원천 대신 증상을 막는다. 경로는 모두 `packages/shared/src/catalog/` 아래다.

**1. 대비 검사에서 통째로 빠지는 type (`designSystem/contrastPairs.ts:28-42`, `:103`)**

- `TEXTLESS_FACE_TYPES`는 12개 type 이름 목록이다. 해당 type이면 `ruleContrastPairs`가 `[]`를 돌려준다.
- 빼는 진짜 이유는 「글자가 없어서」가 아니다. V5의 짝 모델이 `color`를 같은 rule의 `backgroundColor`와 짝짓기 때문이다.
- Checkbox · Radio · Switch · StatusLight의 `color`는 face 옆 **라벨**의 색이다. `backgroundColor`는 indicator 상자 · 트랙 · 점이다. 그래서 짝이 맞지 않는다.
- 결과: 라벨 색이 어떤 바탕 위에 놓여도 검사되지 않는다.
- **실측 반증**: 기본 Checkbox의 라벨 색 잎을 `{color.neutral-subtle}`로 바꾼 한 벌을 만들었다.
  - hydrate `ok: true`이고 대비 지적은 0이다.
  - 그 색의 대비는 팔레트 360개 × 바탕 층 5개 전부에서 1.14 ~ 1.64다 (기준 4.5).
  - 같은 변경을 Button `color`에 하면 V5가 짝 10개 중 8개를 거절한다.
- 외부 한 벌 가져오기 (345 Decision 6)가 그대로 이 경로를 지나므로 production에서 재현된다.
- 목록을 그냥 지우면 안 된다. 새 짝 37개 중 36개가 거절된다 (라벨 × indicator 칠, 예: 1.00). 맞는 짝은 `color` × 바깥 바탕 층 (`CONTAINER_LAYERS`)이다.
- 이 짝으로 재면 지금 두 내장 한 벌은 실패 0이다.
- 토큰이 아닌 전경도 V5를 지나친다. 짝 추출이 `{color.*}` 토큰만 읽고 (`contrastPairs.ts:88` `TOKEN` · `:120-126`) 나머지는 건너뛴다. 금지 목록 `COLOR_LITERAL` (`validate.ts:184-185`)은 `#hex` · `rgb()` 같은 함수형만 막고 `transparent` · `gray` 같은 키워드는 통과시킨다. Checkbox 라벨을 `transparent`로 바꾼 한 벌은 hydrate · 출력 · 대비 지적이 모두 0이다 (리뷰 h1). 기본 표에서 토큰이 아닌 `paint.color` 잎은 `forcedColors` 가지의 시스템 색 (`ButtonText` · `HighlightText` · `GrayText` · `ButtonFace`, Button 가족 4 type)뿐이다.
- `adr302HubRules.test.ts`는 `neutral-content-hover`와 adaptive-v1 색 모델을 덮지 않는다.

**2. 크기 키 생략의 거절 목록 (`designSystem/validate.ts:414-487`, `:490-575`)**

- V12는 교체 rule의 크기 블록에서 손으로 쓴 14개 키 (`SIZE_LENGTH_KEYS`)가 빠지면 거절한다. `"write 0 to clear it"`이다. 컨트롤 모양의 빠진 `paddingY`도 거절한다.
- 주석의 근거 「Canvas는 0, CSS는 중앙 정렬」은 지금 코드와 다르다.
  - 생성기는 `height` · `paddingX` · `paddingY`를 크기 블록에 늘 쓴다 (`0px` · `auto` — `cssInputs.ts:539-556`, `rendering/src/renderers/CSSGenerator.ts:886-920`).
  - Canvas도 0 또는 content-fit이다 (`resolvers/resolveCatalogRuleCanvasBox.ts:222-237`).
  - 그래서 이 세 키의 거절은 **전부 오탐**이다. shadcn 키 하나씩 삭제 모의에서 오탐은 322건 중 177건이다.
- 실제로 갈리는 것은 생성기가 값이 있을 때만 쓰는 키다 (gap · fontSize · lineHeight · fontWeight · borderWidth · minHeight · minWidth · iconSize · iconGap · columnGap).
  - DOM은 기본 크기의 루트 블록 값을 이어받는다.
  - Canvas는 그 크기의 값만 읽는다 (`document/ruleDefinition.ts:402-436`).
- borderRadius는 빠지면 `border-radius: ;` (브라우저가 버리는 선언)이 나온다.
- 목록은 이미 어긋났다. `fontWeight`가 빠져 있다 (기본 54 블록 · shadcn 28 블록).
- 검증기 V12와 생성기 V12 (`designSystem/outputChecks.ts:136-157`)를 합치면 놓친 경우는 0이다. 결함은 비대칭이 아니라 **오탐과 목록 drift**다.
- 기본 표 자체에도 같은 모양이 하나 있다. `Accordion` XL에 `fontSize`가 없다 (`generated/componentRulesTable.ts:7047-7051`). DOM은 M의 `text-sm`을, Canvas는 상속값을 읽는다.

**3. 파생 사본의 문자열 대조 (`designSystem/stateConsumers.ts:22-66`, `:219-283`, `designSystem/conditionConsumers.ts:221-280`)**

- rule에는 다른 rule 값에서 파생되는 사본 4종이 있다.
  - A. toggle 부품 칠 = 모든 variant의 칠
  - B. `--catalog-button-border-width` = `borderWidth` 트리
  - C. fieldButton 모서리 · 두께 = `containerVariants`
  - D. Button padding 중앙 정렬 `calc(...)`
- 검증기는 사본을 다시 합성한 문자열과 `===`, 또는 `JSON.stringify`로 대조한다. 같은 식이 생성기와 `s2ControlPaddingY`에도 따로 있다.
- 실측:
  - 기본 표의 사본 잎은 Button + LinkButton 합 B 30 · C 44 · D 24, toggle 3 type A 83이다.
  - shadcn은 Switch A 21 · Button B 15 · C 22 · D 12다.
  - Canvas `boxAt`도 사본 C의 `borderWidth.fieldButton`을 읽는다. 조건이 겹칠 때 마지막 규칙이 앞선 `containerVariants` 값을 덮는다 (`document/codeCatalogLibrary.ts:469-527`, `runtime/libraryVisual.ts:356-366`).
  - CSS 입력 (`designSystem/cssInputs.ts:437-470`)과 Canvas가 같은 조건 트리를 받아야 한다.
- 공식이나 포맷이 바뀌면 모든 한 벌이 거절된다. 새 사본마다 검증기 분기가 하나씩 더해진다.

### 제약

- **Hard**:
  - G2의 공통 6장 변경을 제외하고 기본 CSS 바이트를 보존한다 (`designSystem/__tests__/adr345Css.test.ts:78`, `pnpm codex:design-system`).
  - 기본 한 벌은 hydrate를 거치지 않는다 (`designSystem/spectrum2.ts:54`, `designSystem/hydrate.ts:168-171` — 교체하지 않은 type은 원본 객체). 그래서 hydrate에 둔 정규화는 기본 한 벌에 닿지 않는다.
  - hydrate는 검증을 먼저 돌린다 (`hydrate.ts:135`).
  - 상대 길이 기준이 상속 뒤에도 없으면 V10에서 거절한다. `hydrate.ts:159`의 변환은 `outputChecks.ts:99-109`보다 먼저 실행된다. 후자의 CSS 생성 예외 처리도 유지한다.
  - 성능: 기본 한 벌 경로에 새 비용 0 (초기 로드 < 3초 · `gate:perf-ratchet` 새 실패 0).
- **Soft**:
  - shadcn 한 벌에는 생성 CSS 바이트 게이트가 없다.
  - 모든 실측 oracle은 생성 CSS 텍스트와 resolver 반환값이다. 브라우저 렌더는 확인하지 않았다.
  - 개발 단계라 저장 문서의 마이그레이션 코드는 쓰지 않는다 (사용자 결정 — 프로젝트 메모리 `feedback-no-document-migration-code-dev-stage`).

### 범위 밖

- Altitude 항목 1의 나머지: `stateValueIsConsumed`의 type 이름 · 경로 분기를 reader 옆 선언표로 바꾸는 일.
- 토큰 category 분기 세 벌 (`rendering` `resolveToken` · `candidateTokenResolver` · `tokenNameExists`) 통합.
- 크기 블록의 숫자 `paddingY` (사본 E)는 이미 `s2ControlPaddingY ?? paddingY`로 파생 중이다. 숫자 소비자를 위해 남긴다.

## Alternatives Considered

세 항목은 원천이 다르다. 그래서 항목마다 대안을 둔다. 모든 대안은 같은 Hard 제약을 받는다.

### 항목 1 — 글자 대비 면

#### 대안 1-A: rule에 「글자가 놓인 바탕」을 선언하고 V5 짝 모델이 그것을 읽는다 (근본안)

- 기본 rule에 대비 면 선언 하나를 둔다. 값은 셋이다.
  - `own` (기본값 — 지금처럼 `color` × 자기 `backgroundColor`)
  - `container` (라벨이 face 옆 — `color` × 바깥 바탕 층)
  - `none` (`color`가 글자로 그려지지 않음)
- 12개 type은 이 선언으로 옮긴다. 이름 목록은 지운다.
- 한 벌은 이 선언을 바꿀 수 없다. V6에서 `archetype`처럼 잠근다.
- `none`은 「그 type의 `color`를 읽는 글자 소비자가 없다」를 정적 검사로 대조한다.
- 전경 계약: `own` · `container` 면의 활성 상태 (disabled · `forcedColors` 가지 제외) 글자 전경 잎은 `{color.*}` 토큰이어야 한다. 그 밖의 값 (`transparent` · `currentColor` · 이름 색)은 V5로 거절한다. 지금 `own` 면에도 같은 구멍이 있어 같이 닫는다.
- 외부 사례: 디자인 토큰 대비 검사기 (Spectrum design-data `contrast` · Material color roles)는 「on-color × 그것이 놓인 surface」 쌍을 역할로 선언한다. 같은 rule의 칠끼리 짝짓지 않는다.
- 위험: 기술 L / 성능 L / 유지보수 L / 마이그레이션 L
  - 기존 한 벌의 라벨 색이 4.5 미만이면 새로 거절된다. 내장 둘은 실측 0이다. 저장된 사용자 한 벌은 미측정이다.

#### 대안 1-B: 이름 목록을 유지하고 라벨 type 4개만 「바깥 바탕 짝」으로 바꾼다

- Checkbox · Radio · Switch는 `archetype === "toggle-indicator"`로 판정한다 (기본 표에서 정확히 이 3개이고, V6로 잠겨 있다). StatusLight는 목록에서 옮긴다.
- 나머지 8개는 이름 목록으로 계속 뺀다.
- 위험: 기술 L / 성능 L / 유지보수 M / 마이그레이션 L
  - 유지보수 M: 목록과 대조 장치 없음이 남는다. 새 type을 목록에 넣는 것을 잊으면 오탐이 난다.

#### 대안 1-C: 그대로 두고 hub 규칙 테스트만 넓힌다

- `adr302HubRules.test.ts`에 `neutral-content-hover`와 adaptive-v1을 더한다.
- 위험: 기술 L / 성능 L / 유지보수 M / 마이그레이션 L
  - **기능 H**: 한 벌이 라벨 칠을 바꾸는 경로 (`validate.ts:89` `isTreePlace`)는 계속 열려 있다. 위 반증 한 벌이 그대로 통과한다.

### 항목 2 — 크기 키 생략

#### 대안 2-A: 「빠진 크기 키 = 기본 크기의 값」을 표를 만드는 지점에서 한 번 채운다 (근본안)

- 뜻은 생성 CSS의 cascade (루트 블록 = 기본 크기)와 같다. 빠진 키는 같은 rule의 `sizes[defaultSize]` 값을 받는다.
- 자리: 길이 식을 정의하는 지점과 같은 곳이다. 기본 표는 `generated/componentRulesTable.ts:17808` `defineRuleLengthForms(COMPONENT_RULES_TABLE, …)`, 교체 rule은 `designSystem/hydrate.ts:159`다. 두 표가 같은 함수를 지나므로 기본 한 벌이 hydrate를 거치지 않는다는 제약에 걸리지 않는다.
- 방식: 새 객체로 spread하지 않는다. 빠진 키만 같은 블록 객체에 「기본 크기 블록의 그 키를 읽는 getter」로 더하고, 길이 참조 (`rendering/src/tokens/ruleLength.ts:198` `LENGTH_REFS` — 블록 객체를 키로 한 WeakMap)도 그 블록으로 승계한다. 빠진 키가 없는 블록은 손대지 않는다. 명시한 값은 기본 식을 가린다. `indicator` 같은 중첩 객체도 같은 규칙으로 채운다.
  - spread를 쓰지 않는 이유 (리뷰 h2): 기본 Button S를 `{...M, ...S}`로 바꾸면 길이 참조 3개를 잃어 paddingX가 12px · gap이 5.142857…px로 굳고 터치 분기가 사라진다.
  - reader 함수를 쓰지 않는 이유 (리뷰 h4): 크기 블록을 직접 읽는 자리가 약 20 파일이다 (`components/StatusLight.tsx:104-112` · `runtime/compositionRoot.ts:1780-1787` · `document/rulePartRules.ts` · `document/manualBoxRules.ts` …). 표 단계에서 채우면 모든 reader가 그대로 같은 값을 읽는다.
- 검증기는 저장형 (JSON)을 같은 규칙으로 채운 블록으로 V10 · V11을 판정한다 (리뷰 h3 — 지금은 채우기 전 블록으로 판정해, M에 fontSize가 있어도 `S.paddingY = "center"` + S의 fontSize 생략을 V10으로 거절한다). 채운 뒤에도 필수 값이 없으면 지금처럼 거절한다. hydrate의 중앙 정렬 판정 (`hydrate.ts:83-102`)도 채운 블록을 읽는다.
- 명시한 상대 길이는 변환 전에 해당 크기의 유효 기준 키를 조회한다. 생략한 식은 기본 크기에서 변환한 참조를 그대로 승계한다. 두 경우를 구분해야 `em`이 상속된 `fontSize`를 읽고 기본 식도 원래 기준을 유지한다.
- 그 위에서 정리한다.
  - V12 (검증기)와 `SIZE_LENGTH_KEYS`를 지운다.
  - 생성기의 `border-radius: ;` 출력을 지운다.
  - 생성 throw 가드는 남긴다.
- 위험: 기술 M / 성능 L / 유지보수 L / 마이그레이션 L
  - 기술 M: 뜻이 바뀐다. 지금 늘 쓰이는 키 (`height` · `paddingX` · `paddingY`)는 빠지면 두 소비자 모두 0 · auto인데, 2-A 뒤에는 기본 크기의 값이 된다. 실측 (breakdown §2.3): 기본 크기에 있는 키가 빠진 블록은 모든 키를 세어도 기본 표 1건 (Accordion XL fontSize) · shadcn 교체 type 0건이다. 그래서 지금 데이터에서 값이 바뀌는 자리는 Accordion XL 하나다. cross-check가 필요하다.
  - 기술 M: 한 블록 객체를 여러 type이 공유하면 (예: LinkButton은 Button을 spread) 같은 객체에 다른 기본 크기 값을 채울 수 있다. 채우기는 같은 키를 다른 원천으로 다시 채우려 하면 throw 한다.
  - 생성 CSS 바이트: Accordion XL 블록에 `font-size` 한 줄이 생긴다 (루트가 이미 같은 값이라 DOM 렌더는 같다). `border-radius: ;` 5장 (SelectBoxGroup · SideNavItemLink · SideNavSection · SideNavHeader · LabeledValue)은 줄이 빠진다. 이 6장은 shadcn 한 벌도 교체하지 않은 rule로 공유하므로 두 내장 한 벌에 같은 diff가 난다 (리뷰 h5).

#### 대안 2-B: 생성기가 크기 블록마다 기본 크기의 모든 키를 명시해 쓰고, Canvas는 그대로 둔다

- DOM 쪽에서 cascade 상속을 없애 「빠진 키 = 값 없음」으로 맞춘다.
- 위험: 기술 M / 성능 L / 유지보수 M / 마이그레이션 M
  - fontSize · lineHeight를 「값 없음」으로 두면 DOM은 부모 상속, Canvas도 상속이다. 그러나 gap · minHeight 같은 키는 DOM이 `initial`을 써야 한다. 키마다 reset 값 표가 새로 생긴다.
  - 기본 CSS 바이트가 Accordion에서 바뀐다.

#### 대안 2-C: 검증기만 고친다 (국소 수정)

- 늘 쓰이는 키 (`height` · `paddingX` · `paddingY`)를 V12에서 뺀다.
- 키 목록을 `keyof ComponentRuleSize`에서 `satisfies`로 파생해 `fontWeight`를 넣는다.
- 컨트롤 `paddingY` V12와 낡은 주석을 지운다.
- 위험: 기술 L / 성능 L / 유지보수 M / 마이그레이션 L
  - 유지보수 M: 「두 소비자가 빠진 키를 다르게 읽는다」는 원천이 남는다. 작성자는 계속 기본 크기 값을 복사해 써야 한다.
  - 기본 표 Accordion XL은 그대로 갈린다.

### 항목 3 — 파생 사본

#### 대안 3-A: 사본을 저작형에서 제외하고 실행형 표에서 파생한다 (근본안)

- 기본 표 · 한 벌 저장형에서 사본 A ~ D의 키를 지운다.
- 표를 만드는 지점 (2-A와 같은 자리 — `componentRulesTable.ts:17808` · `hydrate.ts:159`)이 원천에서 사본을 만들어 실행형 표에 둔다. 저작 면 (기본 표 소스 · 저장형)에는 없고, 실행형에는 지금과 같은 자리 · 같은 키 순서로 있다.
  - A: variant 칠 → 부품 트리
  - B: `borderWidth` 트리에서 `forcedColors` 가지를 뺀 것 → 변수
  - C: `containerVariants` → `fieldButton` 값 조건 트리
  - D: padding 식 → 한 helper
- CSS 입력 (`cssInputs.ts` `stateStylesCssFor`)과 Canvas (`codeCatalogLibrary.ts:469-527` `boxAt` · fieldButton 규칙, `runtime/libraryVisual.ts:356-366`)가 같은 파생 트리를 읽는다. 생성 CSS 입력에서만 만들면 Canvas `boxAt`이 `stateStyles.borderWidth`를 평가할 때 fieldButton 가지가 없어 기본 테두리 (1px)가 `containerVariants`의 0을 덮는다 (리뷰 h6 — 가지 삭제 전 0px · 삭제 뒤 1px).
- D의 식은 Canvas `boxAt`과 같은 helper를 부른다.
- 다음 검증기 경로가 사라진다: `stateMirrorIssues` · `stateDerivedValueMatches` · `togglePaintSources` · Button padding 예외 (`conditionConsumers.ts:221-226`).
- 「toggle의 variant 칠은 모두 같다」는 원천 쪽 V3 검사로 남긴다.
- 위험: 기술 M / 성능 L / 유지보수 L / 마이그레이션 M
  - 기술 M: 바이트를 맞추려면 부품 객체의 키 순서와 `stateStyles` 키 위치를 보존해야 한다. D를 빼면 크기 블록 식 (`- 2 * var(--border-width-none)`)이 살아나 outline Button이 2px 어긋난다. 그래서 상태 블록은 같은 바이트로 계속 내야 한다.
  - 마이그레이션 M. 저장된 사본은 V7의 전용 경로 검사로 거절한다 (사용자 결정 1). 실행형 표의 키 목록에는 사본이 있으므로 기존 모양 검사만으로는 구별할 수 없다.

#### 대안 3-B: 사본을 두고, 대조를 「원천에서 파생한 값과 같은가」 한 함수로 바꾼다

- 생성기와 검증기가 같은 파생 함수를 쓴다. 다시 합성한 문자열을 비교하지 않는다.
- 위험: 기술 L / 성능 L / 유지보수 M / 마이그레이션 L
  - 유지보수 M: 작성자가 파생 값을 계속 쓴다. 새 사본마다 분기가 늘어나는 구조도 남는다. 공식 drift만 막힌다.

#### 대안 3-C: 그대로 둔다

- 위험: 기술 L / 성능 L / 유지보수 H / 마이그레이션 L
  - 유지보수 H: 공식 · 포맷이 바뀌면 모든 한 벌이 거절된다. 대조 경로가 세 곳이다 (`stateConsumers.ts:219-283` · `conditionConsumers.ts:221-280` · `cssInputs.ts:437-470`).

### Risk Threshold Check

| 대안 | HIGH 이상                  | 판정                                                           |
| ---- | -------------------------- | -------------------------------------------------------------- |
| 1-A  | 없음                       | 통과                                                           |
| 1-B  | 없음                       | 통과 (유지보수 M)                                              |
| 1-C  | 기능 H (반증 한 벌이 통과) | 기각 후보 — 1-A · 1-B가 회피                                   |
| 2-A  | 없음                       | 통과 (기술 M — cross-check)                                    |
| 2-B  | 없음                       | 통과 (유지보수 M — reset 표)                                   |
| 2-C  | 없음                       | 통과 (유지보수 M)                                              |
| 3-A  | 없음                       | 통과 (기술 M · 마이그레이션 M — 바이트 게이트 · 사용자 결정 1) |
| 3-B  | 없음                       | 통과 (유지보수 M)                                              |
| 3-C  | 유지보수 H                 | 기각 후보 — 3-A · 3-B가 회피                                   |

모든 대안이 HIGH를 가진 항목은 없다. CRITICAL도 없다. 루프는 종료한다.

## Decision

**1-A · 2-A · 3-A를 채택한다. 세 항목 모두 증상을 막는 검증기 규칙을 지우고, 원천 한 곳에서 두 소비자와 검증기가 같은 답을 읽게 한다.**

1. **글자 대비 면은 rule 데이터다.**
   - 기본 rule이 `own` · `container` · `none` 중 하나를 선언하고, V5 짝 모델이 그것을 읽는다.
   - `container`의 바탕은 `{color.container}` 처리와 같은 층 집합이다 (`contrastPairs.ts` `CONTAINER_LAYERS`).
   - 한 벌은 이 선언을 바꿀 수 없다 (V6).
   - `TEXTLESS_FACE_TYPES`는 지운다.
   - 활성 글자 전경 잎은 `{color.*}` 토큰만 받는다 (`own` · `container` 둘 다). `transparent` · `currentColor` · 이름 색은 V5로 거절하고, 시스템 색은 `forcedColors` 가지에서만 받는다.
2. **빠진 크기 키는 기본 크기의 값이다.**
   - 표를 만드는 지점 (기본 표 `componentRulesTable.ts:17808` · 교체 rule `hydrate.ts:159`)이 빠진 키를 같은 블록 객체에 getter로 채우고 길이 참조를 승계한다. 모든 reader는 그대로 채운 블록을 읽는다.
   - V10 · V11과 복원은 같은 기준 키 조회를 사용한다. 명시한 `em` · `ofHeight` · `center`의 기준을 상속까지 조회한 뒤 길이 식을 변환한다. 그 뒤 빠진 키에 getter와 변환된 원본 참조를 연결하고 중앙 정렬을 판정한다. 원본 JSON은 변경하지 않는다.
   - 검증기 V12와 `SIZE_LENGTH_KEYS`는 지운다. 생성 throw 가드는 출력 검사에 남긴다.
   - 뜻의 변경을 받아들인다: 늘 쓰이는 키 (`height` · `paddingX` · `paddingY`)도 빠지면 0 · auto가 아니라 기본 크기의 값이다. 모든 키가 같은 규칙 하나를 따르므로 「어느 키가 조건부로 쓰이는가」 목록이 생기지 않는다. 지금 데이터에서 값이 바뀌는 자리는 Accordion XL 하나다.
   - 생성기는 빈 값 선언 (`border-radius: ;`)을 쓰지 않는다.
   - 기본 CSS 바이트 변경은 둘만 허용한다. Accordion XL 블록의 `font-size` 한 줄 추가와 빈 `border-radius` 줄 5장 삭제다. 둘 다 DOM 렌더 결과는 같다 (루트 값과 같은 값 · 브라우저가 버리던 선언). 같은 6장 diff가 두 내장 한 벌에 함께 나야 하고, 그 밖의 바이트는 둘 다 동일해야 한다. Phase 2 뒤의 두 출력을 Phase 3의 바이트 기준으로 고정한다.
   - 기각한 변형: Canvas만 「조건부로 쓰이는 키」를 기본 크기에서 이어받고 CSS 입력은 그대로 두는 안. 바이트는 그대로지만 생성기의 출력 조건을 공유 상수로 따로 두어야 하고, 키마다 다른 생략 규칙이 남는다.
3. **실행형 표를 만들 때 사본을 파생한다.**
   - 기본 표 소스와 저장형에서 A ~ D를 지운다. type과 전체 경로로 사본을 정의한다. `derive`와 V7 허용 목록은 그 경로를 제외한 저작형을 읽는다. V7은 외부 입력에 그 경로가 하나라도 있으면 트리 검사 전에 경로를 명시해 거절한다 (사용자 결정 1의 권장안).
   - 사본은 표를 만드는 지점 (결정 2와 같은 자리)이 원천에서 만들어 실행형 표에 둔다. CSS 입력과 Canvas가 같은 파생 트리를 읽는다.
   - 파생 식은 Canvas와 생성기가 같은 helper로 부른다.
   - 기본 · shadcn 생성 CSS는 Phase 2 뒤 기준과 바이트 동일해야 한다.
4. **순서**: 항목 1 → 2 → 3.
   - 1은 유일한 production 정확성 결함이다.
   - 2와 3은 같은 「표를 만드는 지점」에 채우기와 파생을 더한다. 2가 먼저 그 자리를 만든다.
   - 3은 바이트 게이트를 가장 많이 쓴다.
   - Phase 0에서 shadcn 생성 CSS 바이트 게이트를 먼저 만든다.

### 위험 수용 근거

- 2-A의 Canvas 값 변경은 기본 표에서 Accordion XL fontSize 1건이다. 이 자리는 지금 DOM과 Canvas가 이미 갈린 자리다. 바뀐 뒤 두 소비자가 같은 값을 읽는다. 「값이 바뀐다」가 아니라 「갈림이 닫힌다」다. cross-check로 확인한다 (G2).
- 3-A의 바이트 위험은 기존 게이트 (`adr345Css.test.ts` 「byte for byte」)와 Phase 0에 만드는 shadcn 게이트가 덮는다. 사본을 지운 뒤 `generate:css`를 다시 돌리지 않고 두 게이트가 통과하면 출력이 같다는 증거다.
- 3-A의 저장형 변경은 개발 단계 결정 (마이그레이션 코드 금지)과 같은 방향이다. 거절 문구가 지울 키를 알려 준다 (사용자 결정 1).

### 기각 사유

- **1-B**: 이름 목록이 8개로 줄 뿐 남는다. 새 type을 넣을 때 대조 장치가 없다. 1-A는 같은 판정을 선언 하나로 하고, `none`을 정적 검사로 대조한다.
- **1-C**: 반증 한 벌이 통과한다. 외부 한 벌 가져오기가 production 경로다.
- **2-B**: 키마다 DOM reset 값 표가 새로 생긴다. fontSize 상속과 gap `initial`처럼 뜻이 섞인다. 2-A는 생성 CSS가 이미 가진 cascade 뜻에 Canvas를 맞추므로 새 표가 없다.
- **2-C**: 원천 (두 소비자의 다른 해석)이 남는다. 기본 표의 갈림 1건도 그대로다. 「근본안이 기본」 원칙 (AGENTS.md §설계·수정 제안)에 따라 대안으로만 둔다.
- **3-B**: 작성자가 사본을 유지해야 하고 원천과 사본이 어긋날 수 있다. 3-A에서는 두 소비자가 표를 만들 때 계산한 결과를 공유한다.
- **3-C**: 유지보수 H.
- **교체한 type 안의 빠진 키를 기본 (S2) rule에서 이어받는 안 (항목 2 — 사용자 확인으로 기각, 2026-12-16)**: 한 벌 안에서 값이 섞인다 (shadcn Button XL에서 빠진 `fontSize`가 shadcn 글자 단계가 아니라 S2 값을 받음). 기본 표 자체의 생략 (Accordion XL)은 이어받을 대상이 S2 자신이라 닫히지 않는다. shadcn 교체 type은 자기 기본 크기 대비 빠진 키가 0건이라 실익도 없다. ADR-345 Decision 4 (type 단위 통째 교체)를 바꾸는 결정이기도 하다.
- **원래 지적의 「hydrate 정규화」안 (항목 2)**: 기본 한 벌이 hydrate를 거치지 않는다 (Hard 제약). hydrate는 검증을 먼저 돌린다. 2-A는 같은 채우기를 hydrate만이 아니라 표를 만드는 두 지점 (기본 표 · 교체 rule)에 두고, 검증기는 저장형을 같은 규칙으로 채워 판정한다.
- **두 소비자가 `ruleSizeAt` reader 하나로 읽는 안 (초안의 2-A — 리뷰 round 1에서 바꿈)**: spread 병합이 길이 참조 · getter를 잃고 (h2), 크기 블록을 직접 읽는 약 20 파일 (h4)을 모두 옮겨야 한다. 표 단계 채우기는 객체를 그대로 두어 두 문제가 생기지 않는다.
- **사본을 생성 CSS 입력에서만 만드는 안 (초안의 3-A — 리뷰 round 1에서 바꿈)**: Canvas `boxAt`이 원천 트리를 따로 평가해 기본 테두리로 덮는다 (h6).

> 구현 상세: [348-design-system-validator-rules-to-source-breakdown.md](../design/348-design-system-validator-rules-to-source-breakdown.md)

### 결정 3건과 적용 결과

| #   | 결정                          | 적용 결과                                   | Phase |
| --- | ----------------------------- | ------------------------------------------- | :---: |
| 1   | 저장된 사본 키 A ~ D          | V7로 거절하고 제거할 키와 원천을 안내한다.  |   3   |
| 2   | Accordion XL 글자 크기        | S2 제목 단계를 확인해 `text-xl`을 명시했다. |   2   |
| 3   | 저장된 한 벌의 라벨 대비 미달 | 기존 V5 거절 기준을 적용했다.               |   1   |

## Risks

경로는 `packages/shared/src/catalog/` 아래, `rendering/`은 `packages/rendering/` 아래다.

| ID  | 위험과 근거                                                                                                                                                                                                                                                                                                                                                                                                                                 | 심각도 | 대응                                                                                                          |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----: | ------------------------------------------------------------------------------------------------------------- |
| R1  | 사본을 지우고 다시 만들 때 기본 한 벌 생성 CSS가 바이트 단위로 달라진다. 부품 객체의 키 순서, `stateStyles` 키 위치, Button 상태 padding 블록이 걸린다 (`designSystem/cssInputs.ts:437-470` · `rendering/src/renderers/CSSGenerator.ts:855-864` · `generated/componentRulesTable.ts:3524-3562`).                                                                                                                                            |  HIGH  | G3 기본 바이트 게이트                                                                                         |
| R2  | shadcn 생성 CSS가 바뀌어도 막을 게이트가 지금 없다 (`designSystem/shadcn/rules.ts:57-79` · `designSystem/css.ts` · `designSystem/__tests__/adr345Css.test.ts`).                                                                                                                                                                                                                                                                             |  HIGH  | G0에서 shadcn 바이트 게이트를 먼저 만든다 · G3                                                                |
| R3  | 표 단계 채우기가 Canvas 값과 늘 쓰이는 키의 생략 뜻을 바꿔 새 Canvas ↔ DOM 차이를 만든다. 지금 데이터의 변경 자리는 Accordion XL 하나다. 채우기가 길이 참조 · getter를 잃거나 공유 블록에 다른 값을 채우면 기본 한 벌이 회귀한다 (`rendering/src/tokens/ruleLength.ts:198-212` · `generated/componentRulesTable.ts:17808` · `designSystem/hydrate.ts:159` · `components/StatusLight.tsx:104-112` · `runtime/compositionRoot.ts:1780-1787`). |  HIGH  | G2 길이 식 · 터치 분기 보존 대조 · 직접 reader (StatusLight) 값 대조 · Canvas 값 변경 목록 · live cross-check |
| R4  | `validate.ts:392-405`에서 상속으로 통과한 식이 `hydrate.ts:159`에서 기준을 찾지 못해 예외를 던진다 (`ruleLength.ts:105-146`).                                                                                                                                                                                                                                                                                                               |  HIGH  | G2 기준이 있는 경우와 없는 경우를 나누어 등록까지 확인                                                        |
| R5  | `authoring.ts:44-55`와 `validate.ts:129-169`가 실행형 사본을 다시 복사하거나 허용한다. 구 저장형은 거절 대상이다.                                                                                                                                                                                                                                                                                                                           |  HIGH  | G3 신규 저작과 구 입력 대조 · 사용자 결정 1                                                                   |
| R6  | `none`으로 둔 type의 `color`가 실제로 글자로 그려져 대비 공백이 다시 생긴다. MeterFill · ProgressBar* · SliderFill · SliderThumb · Image는 `color` 소비처를 확인하지 않았다.                                                                                                                                                                                                                                                                |  MED   | G1 `none` 정적 대조                                                                                           |
| R7  | 모든 실측 oracle이 생성 CSS 텍스트와 resolver 반환값이다. 브라우저 렌더 차이를 놓친다.                                                                                                                                                                                                                                                                                                                                                      |  MED   | G2 · G3 live cross-check (Button outline · toggle 라벨 · Accordion XL)                                        |
| R8  | 토큰이 아닌 전경 거절이 기존 저장된 한 벌을 새로 거절한다 (`designSystem/contrastPairs.ts:88` · `designSystem/validate.ts:184-185` · `designSystem/hydrate.ts:135`). 기본 표의 비토큰 전경은 `forcedColors` 시스템 색뿐이다.                                                                                                                                                                                                                |  MED   | G1 `transparent` · 이름 색 입력 거절 · 기본 표 · shadcn 거절 0                                                |
| R9  | 사본 파생을 한 소비자 쪽에만 두면 다른 소비자가 원천의 기본값으로 덮는다 (`document/codeCatalogLibrary.ts:470-527` · `runtime/libraryVisual.ts:356-366` · `designSystem/cssInputs.ts:437-470`).                                                                                                                                                                                                                                             |  HIGH  | G3 기본 · 필드 두께가 다른 입력으로 CSS · Canvas 대조                                                         |

## Gates

집행 수단: vitest를 명령으로 실행한다 (`pnpm -F @composition/shared exec vitest run …`). 게이트 묶음은 `pnpm codex:design-system`이고, `pnpm run codex:preflight`에 연결돼 있다. 측정 조건 (대상 · 불리한 경우 · 대조군 · oracle 독립성)은 [breakdown §5](../design/348-design-system-validator-rules-to-source-breakdown.md#5-게이트의-측정-조건)에 있다.

| Gate | 시점     | 통과 조건                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | 실패 시 대안                                                     |
| ---- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| G0   | Phase 0  | shadcn 생성 CSS 바이트 게이트가 생기고 지금 HEAD에서 통과한다. 원복 RED: 한 줄을 바꾼 출력은 막는다. 이 기준은 Phase 2의 공통 생성기 변경 때 기본 게이트와 같은 6장 diff로만 갱신한다. 실측 표 (breakdown §2)를 그 시점 HEAD에서 다시 재서 숫자가 같다 (R2).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | 숫자가 바뀌었으면 breakdown을 고친 뒤 착수한다                   |
| G1   | Phase 1  | 반증 입력 셋 (라벨 `neutral-subtle` · 라벨 `transparent` · 라벨 이름 색 `gray`)을 V5가 거절한다 (원복 RED: 수정 전 코드는 통과시킨다). 내장 두 한 벌은 대비 실패 0 · 비토큰 전경 거절 0이다. `none` type의 `color` 글자 소비자 0을 정적 검사가 대조한다. `TEXTLESS_FACE_TYPES` 참조 0이다 (R6 · R8).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | 실패한 내장 짝은 rule 값을 고친다. 결정 3에 따라 거절을 유지한다 |
| G2   | Phase 2  | 키 하나씩 삭제 행렬 (breakdown §2.2)이 회귀 테스트가 되고, 두 소비자 값이 모든 행에서 같다. 길이 식 블록 (기본 Button S에서 키 하나를 지운 입력)에서 채우기 뒤에도 길이 참조 · 터치 분기 · getter가 남는다. `S.paddingY = "center"` + S fontSize 생략 (M에 있음)은 받고, 모든 크기에서 생략하면 거절한다. StatusLight XL `indicator` 생략에서 DOM 점 크기와 Canvas 라벨 시작 위치가 M 값 (12)을 쓴다. 두 내장 한 벌의 생성 CSS diff가 같은 6장 (Accordion XL `font-size` 한 줄 추가 · 빈 `border-radius` 줄 5장 삭제)이고, 그 출력을 G3 기준으로 고정한다. Canvas 값이 바뀐 자리는 사전 목록 (Accordion XL)과 같다. shadcn Switch S의 fontSize만 빠지면 M을 기준으로 S.gap을 변환해 등록한다. S와 M 모두 빠지면 예외 없이 V10으로 거절한다. CSS 생성 예외 가드도 유지한다. live에서 Accordion XL Canvas · Preview가 같다 (R3 · R4 · R7). | 목록 밖 Canvas 변경은 원인을 수리한다                            |
| G3   | Phase 3  | 사본 키를 지운 뒤 `generate:css`를 다시 돌리지 않고 기본 · shadcn 바이트 게이트 (G2에서 고정한 기준)가 통과한다. 기본과 필드의 테두리 두께가 다른 교체 rule에서 CSS와 Canvas `boxAt`의 테두리 · 중앙 정렬 padding이 같다. 검증기의 사본 대조 함수 참조 0이다. 신규 shadcn Button · Switch의 derive 결과는 사본 없이 등록되고, A ~ D 경로를 하나씩 재삽입하면 각각 V7로 거절된다. live에서 outline Button padding과 toggle 라벨 · indicator가 Canvas · Preview에서 같다 (R1 · R2 · R5 · R7 · R9).                                                                                                                                                                                                                                                                                                                                         | 바이트 차이는 파생의 키 순서 · 위치를 고친다                     |
| G4   | 각 Phase | `pnpm gate:perf-ratchet` 새 실패 0 · 초기 로드 3초 미만 (기본 한 벌 경로에 새 비용 0).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | 원인을 수리하고 다시 잰다                                        |

### Live Exercise

- Builder와 Preview에서 Accordion 제목은 S·M·L·XL 순으로 14·16·18·20px였다. XL → L → XL 전환과 새로고침 뒤에도 XL은 20px였다.
- Button의 fill과 outline은 양쪽에서 높이가 24·32·40·48px였고 outline의 위아래 여백은 각각 2px 작았다. NumberField·ComboBox·Select의 필드 버튼은 테두리 0px와 크기별 반경이 일치했다. Checkbox·Radio·Switch의 선택 및 비활성 상태에서 라벨과 표시기 색을 비교했다.
- 독립 평가자가 Chrome에서 기본 밝은 테마와 DPR 1로 새 프로젝트에 M Switch를 넣고 켜짐과 꺼짐 각각에서 `isInvalid` 생략과 `true`를 비교했다. Preview의 라벨에 `data-invalid`, 입력에 `aria-invalid="true"`가 반영됐다. Switch는 invalid 전용 칠이 없어 두 화면 모두 꺼짐은 흰 바탕과 #292929 테두리, 켜짐은 #292929 바탕과 투명 테두리였다. 라벨은 #292929로 유지됐고 대조군 Checkbox는 #d73220으로 바뀌었다. 꺼진 Switch가 DOM에서 1px 아래에 보이는 차이는 일반 상태에서도 같았다. thumb 가장자리의 안티앨리어싱 차이가 있어 픽셀 전체 일치를 주장하지 않는다.
- 기본 한 벌로 만든 새 프로젝트를 production 하니스에서 다시 열어 탐색 시작부터 `composition:builder.boot.workspace`까지 측정했다. Headless Chrome에서 매번 새 context를 사용했다. CPU 1×에서 260·257·255ms, 4× 감속에서 812·811·814ms로 6회 모두 3초 미만이었다. 오류는 없었다. 브라우저 캐시를 비운 첫 방문 시간은 측정하지 않았다.
- G4의 새 실패는 0건이다. `f916d6067c`와 변경 전 `db7628bc49`에서 각각 15개 시나리오를 실행하고 초과 항목을 재측정했다. 두 커밋 모두 `boxModel.ts#length` 5건과 `warmCandidatesScanned` 1건이 같은 값으로 차단됐다. 전체 성능 게이트는 여전히 실패한다. 사용자 승인으로 해당 푸시에서만 생략했고 기준선은 유지했다.

## Consequences

### Positive

- 라벨 색 대비가 모든 한 벌에서 검사된다. 외부 한 벌의 읽을 수 없는 라벨이 들어오지 않는다.
- 작성자가 기본 크기 값을 복사하거나 의미 없는 `0`을 쓸 필요가 없다. 검증기 오탐이 사라진다 (shadcn 모의 177건).
- 파생 식이 한 곳이 된다. 공식이 바뀌어도 한 벌이 거절되지 않는다.
- 검증기에서 type 이름 목록 하나, 손으로 쓴 키 목록 하나, 사본 대조 함수 셋이 빠진다.
- 기본 표의 Canvas ↔ DOM 갈림 1건 (Accordion XL)이 닫힌다.

### Negative

- 저장형이 좁아진다. 사본 키를 가진 저장된 한 벌은 다시 만들어야 한다 (사용자 결정 1).
- rule에 대비 면 선언 하나가 더해진다 (기본 표 9 type 명시, 나머지는 `own`).
- 실행형 표를 조립할 때 CSS 키 순서를 보존해야 한다. 저작 도우미와 검증기도 동일한 사본 경로 정의를 따라야 한다.
