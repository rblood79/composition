# SSOT 체인 정본 — 3-Domain 분할

> **정본**: composition 프로젝트 전체의 SSOT/권위 관계를 규정하는 최상위 규칙. 모든 ADR, skill, agent, 규칙 파일은 본 문서를 참조한다. 본 문서가 ADR-063(charter)의 명시적 부연이며, D3 SSOT 메커니즘은 ADR-142(2026-06-02 Implemented)로 재정의됐다. 다른 문서와 충돌 시 본 문서 우선.

> §9 사례 · 집행 · 허용 패턴 (2026-11-19 분리) 은 [ssot-hierarchy-context.md](ssot-hierarchy-context.md) — ADR 문서 · catalog · rendering · Canvas 작업 시 자동 로드. §0 역사적 맥락 · §2 용어 사전 · §5 주요 ADR 관계 (2026-08-31 분리) 는 [ssot-history.md](../skills/composition-patterns/reference/ssot-history.md) (필요할 때 읽는 참조). §1 의 D2 · D3 상세 (2026-12-23 분리) 는 [ssot-hierarchy-d2-d3.md](ssot-hierarchy-d2-d3.md) — binding · rule · 디자인 시스템 · CSS 생성기 · ADR 작업 시 자동 로드. 절 번호는 인용 안정성을 위해 그대로 둔다.

## 1. 3-Domain 분할 (핵심)

composition 아키텍처는 **3개의 독립 domain**으로 구성된다. 각 domain은 고유 권위를 가지며 경계 교차 금지.

| Domain              | 권위                                                                          | 내용                                                      | catalog 개입                      |
| ------------------- | ----------------------------------------------------------------------------- | --------------------------------------------------------- | --------------------------------- |
| **D1. DOM/접근성**  | **설치된 `react-aria-components` (절대)**                                     | HTML 구조, ARIA 속성, 키보드 동작, 포커스 관리, 접근성    | **금지 — 관찰·소비만**            |
| **D2. Props/API**   | **Composition 소유 — 동작은 RAC 수신 부품, 그 밖은 S2 1.8.2 → … → 확장**      | prop 이름 · 값 (isEmphasized, variant, staticColor 등)    | 타입 선언만, 구현은 RAC + custom  |
| **D3. 시각 스타일** | **catalog rule + theme/tokens — 테마가 가리키는 한 벌 (SSOT · S2 고정 아님)** | 화면에 보여지는 style 전부 — 색상/크기/폰트/레이아웃/형태 | **Frame/Group/Slot 포함 catalog** |

### D1 (DOM/접근성)

- **소유자**: 설치된 `react-aria-components` 패키지 — unstyled primitive 라이브러리. 버전 범위는 `pnpm-workspace.yaml` `catalogs.default` 가 정하고 (설치되는 판은 `pnpm-lock.yaml` 이 고정) `apps/builder` · `packages/shared` 가 소비한다
- **정본 판정**: DOM·ARIA·동작 질문은 설치된 패키지 소스 (`node_modules/react-aria-components`) 로 답한다. 읽기용 문서는 `react-aria` skill (`.claude/skills/react-aria/references/` — 공식 Agent Skill 스냅샷, 설치본과 다르면 설치본). 예제 코드 (RAC starter 등, 2026-09-29 저장소에서 제거) 는 권위가 없다
- **composition 역할**: RAC가 출력하는 DOM 구조를 **그대로 사용**. 수정/확장 금지
- **선택 이유**: RAC가 unstyled이므로 스타일 자유도 확보 가능 (← 이것이 RAC 선택의 본질적 이유)
- **금지 사항**:
  - RAC 컴포넌트의 DOM 구조 재작성
  - aria 속성 수동 작성 (RAC가 제공하는 것 사용) — 사용자 컴포넌트 (catalog · Preview · Publish) 한정, 빌더 chrome 은 아래 예외
  - 접근성 동작 변경
- **사용자 컴포넌트의 D1 예외 — 닫힌 목록 (전문은 [ssot-d1-exceptions.md](ssot-d1-exceptions.md), 해당 runtime 파일 · D1 게이트 · ADR 작업 시 자동 로드)**: Table 칸 범위 선택 (ADR-315 · 317) · TokenField 필수 · 오류 · Resizable 손잡이 (ADR-318) · Cascader 폼 값 input (ADR-322) · 일정 · 공정 끌기 (ADR-323) · Chart 표식 선택 (ADR-327) · StepList 키 이동 (ADR-335) · 레이아웃 랜드마크 · skip link (ADR-340) · [Menubar 메뉴 간 전환](../../docs/adr/design/349-page-component-interactions-breakdown.md#menubar-결정) · [Navigation Menu 패널 탐색·전환](../../docs/adr/design/349-page-component-interactions-breakdown.md#navigation-menu-결정) (ADR-349). 각 항목은 사용자 결정으로 범위를 닫았고 대조 게이트가 있다 — 목록 밖 구현 · 다른 컴포넌트로의 확대는 규칙 위반이다. 이 영역을 고치기 전에 전문을 읽는다.
- **빌더 chrome 예외 — 수동 ARIA 허용 (사용자 결정 2026-11-10)**: 빌더 패널 · 메뉴 등 chrome 은 RAC 컴포넌트가 렌더 비용을 키우는 곳에서 ARIA 속성을 직접 적을 수 있다 (예: 패널 `Section` — RAC `Disclosure` 대신 자체 구현). 속성 이름 · 값은 설치본 RAC · react-aria hook 이 같은 패턴에 내는 계약 (`aria-expanded` · `aria-controls` · `role` · `aria-labelledby` …) 을 따른다. 사용자 컴포넌트는 예외 없음 — Preview · Publish 의 DOM 계약은 RAC 그대로다. (Why: [rule-why/ssot-hierarchy.md](../skills/composition-patterns/reference/rule-why/ssot-hierarchy.md) §D1)

### D2 (Props/API)

- **Composition 소유 (ADR-359)**: 새 동작 속성은 RAC 수신 부품의 키 이름. 상세 d2-d3 §1.
- **정본 순서 (2026-10-09 — 그 밖의 속성)**: prop 이름 · 값은 앞에서부터 처음 답하는 곳을 따른다 — 1. S2 `@react-spectrum/s2` 1.8.2 (고정) → 2. spectrum-design-data → 3. v3 `@adobe/react-spectrum` → 4. composition 확장 (`d2Provenance.ts` 에 type · key · 출처). 단계별 판정 · 버전 올리는 절차 · 대조 게이트 (`d2S2Alignment.static.test.ts`) · 마이그레이션 기준 (RAC + custom 구현으로 가능한 범위는 채택) 은 [ssot-hierarchy-d2-d3.md](ssot-hierarchy-d2-d3.md) (binding · rule · ADR 작업 시 자동 로드).
- S2 의 스타일은 쓰지 않는다 — 시각 값은 D3 (catalog) 가 정본이다. (Why: rule-why/ssot-hierarchy.md §D2)
- **금지 사항**:
  - 위 정본 순서에 없는 커스텀 prop 임의 도입 (디자인 일관성 훼손) — 확장은 4번으로 명시한다
  - RSP prop 중 RAC로 구현 불가능한 것을 억지 구현

### D3 (시각 스타일)

> 일반 컴포넌트의 SSOT 는 catalog rule (`packages/shared/src/catalog/`) + theme/tokens root collection(ADR-110)이고, 그 값 · 모양은 테마가 가리키는 **디자인 시스템 한 벌** 단위다 (ADR-345) — D3 는 S2 에 고정이 아니다. Frame/Group/Slot에도 같은 원칙을 적용한다.

- **SSOT (일반 컴포넌트)**: 활성 한 벌의 rule 표 + theme/tokens root collection. 실행 코드는 표를 `activeComponentRulesTable()` 로 읽는다 — `COMPONENT_RULES_TABLE` (`packages/shared/src/catalog/generated/componentRulesTable.ts`) 은 한 벌 `spectrum2` 의 표다 (테마가 한 벌을 지정하지 않을 때 쓴다). `PrimitiveBinding` (`packages/shared/src/catalog/bindings/index.ts` 의 `PRIMITIVE_BINDINGS` 가 전체 목록) 이 코드 정의를 담당
- **CSS 생성 · 값 정본 (활성 한 벌의 정의 데이터 — ADR-345 · S2 설치본 대조는 `spectrum2` 한 벌만, ADR-295) · 상태 우선순위 (rule `paint` 조건 트리 하나 — ADR-297)**: 상세는 [ssot-hierarchy-d2-d3.md](ssot-hierarchy-d2-d3.md) (rule · 디자인 시스템 · CSS 생성기 · ADR 작업 시 자동 로드). 상태 칠을 한 consumer 에만 두거나 두 번째 파생식 (color-mix · opacity) 으로 만들지 않는다.
- **목적**: **Builder(Skia)와 Preview/Publish(DOM/CSS)의 시각 정합성 유지**
- **consumer (대등, symmetric)**:
  - **Builder** = Skia 렌더 (`apps/builder/src/builder/workspace/canvas/skia/*`)
  - **Preview/Publish** = DOM + CSS 렌더 (shared catalog runtime + catalog에서 생성한 CSS)
- **대칭 원칙**: "CSS가 기준, Skia가 따라간다"가 아니며, 역도 아님. **두 경로가 동일 SSOT(catalog)로부터 동일 시각 결과를 산출**하는지 검증
- **대칭 정의 재확인**: 대칭은 "구현 방법"이 아니라 **"시각 결과"의 동일성**. Skia가 arc 그리든 DOM이 border-radius 쓰든 **보여지는 결과가 같으면 통과**
- **금지 사항**:
  - 수동 CSS가 SSOT(catalog)에서 파생이 아니라 독립 정의
  - `@sync` 주석으로 CSS 파일 간 참조 (SSOT 거치지 않은 consumer-to-consumer)
  - Skia 전용 시각 표현 (DOM/CSS로 재현 불가능한 효과를 도입)

children·RAC slot·필수 부품·상태 주체·값 바인딩의 구현·검증은
[RAC 조립 계약](../skills/composition-patterns/rules/domain-rac-composition.md)을 따른다.

**컴포넌트별 부품 노드 · 소유 축 (ADR-251 이후)**: 요약은 [ssot-hierarchy-d2-d3.md](ssot-hierarchy-d2-d3.md), 구현 사실은 [catalog-subparts.md](catalog-subparts.md) (catalog · catalogRuntime · Canvas catalog 작업 시 자동 로드). 금지: 자식 style 을 RAC 내부 sub-part 로 운반하는 custom prop 신설 (RSP 미규정 — D2 위반).

**D1 ↔ D3 분리 사례 (RAC `Group` ↔ canonical `frame`)**: [ssot-hierarchy-context.md](ssot-hierarchy-context.md) §9.

## 3. 경계 판정 기준

D3 SSOT(catalog)가 어디까지 관여하는지의 판정:

| 요소                                        | 어느 domain? | SSOT 관여                        |
| ------------------------------------------- | ------------ | -------------------------------- |
| `<div role="...">` 같은 DOM 태그/속성       | D1           | ❌                               |
| `aria-invalid`, `aria-label` 등 ARIA        | D1           | ❌                               |
| 키보드 네비게이션 동작                      | D1           | ❌                               |
| `isQuiet: boolean` props 선언               | D2           | ✅ (타입만)                      |
| S2 에 없는 prop 선언 (v3 · RAC · 자체 확장) | D2           | ✅ (`d2Provenance.ts` 에 출처)   |
| 색상 (background/border/text)               | D3           | ✅ (catalog SSOT)                |
| 크기 (height/padding/gap)                   | D3           | ✅ (catalog SSOT)                |
| 폰트 (size/weight/family)                   | D3           | ✅ (catalog SSOT + theme/tokens) |
| 형태 (border-radius/shadow)                 | D3           | ✅ (catalog SSOT)                |
| 애니메이션/transition                       | D3           | ✅ (catalog SSOT)                |
| layout flow (flex-direction 등)             | D3           | ✅ (catalog SSOT)                |

**회색지대 판정 원칙**: 의심스러우면 **"Builder와 Preview가 시각적으로 달라질 수 있는 요소인가?"** 질문. 그렇다면 D3 → catalog SSOT.

**생성 CSS archetype 미지정 = 중립 상자 (ADR-223)**: [ssot-hierarchy-context.md](ssot-hierarchy-context.md) §9.

## 4. 집행 메커니즘

→ [ssot-hierarchy-context.md](ssot-hierarchy-context.md) §9 (대칭 검증 수단 · 위반 대응 표 · ADR 의 domain 명시 의무).

## 6. 금지 패턴 요약

- ❌ catalog이 DOM 구조 지정 (D1 침범)
- ❌ 출처 기록 없는 prop 도입 (D2 위반) — S2 에 없는 prop 은 `d2Provenance.ts` 에 출처를 적었을 때만 허용한다 (§1 D2)
- ❌ catalog의 시각 규칙과 독립된 값을 수동 CSS에 중복 선언 (§1 D3)
- ❌ `@sync` 주석으로 CSS↔CSS 참조 (D3 symmetric 위반)
- ❌ "CSS가 기준, Skia 따라가" 언어 사용 (대칭 위반)
- ❌ Skia 전용 시각 효과를 도입 (대칭 결과 불가능)
- ❌ 컴포넌트당 spec 파일 신규 생성 — 어떤 컴포넌트에도 (ADR-142 로 폐기, 마지막 3개와 `packages/specs` 는 ADR-248 에서 삭제. 예외 없음)
- ❌ RAC 컴포넌트 DOM 재작성 또는 ARIA 수동 작성 (D1 침범) — 허용된 예외는 §1 D1 이 가리키는 목록뿐

## 7. 허용 패턴

→ [ssot-hierarchy-context.md](ssot-hierarchy-context.md) §9.

## 8. 참조

- D3 SSOT 재정의 (컴포넌트당 spec → catalog, 2026-07-08 본 문서 반영 · 2026-10-04 Frame/Group/Slot 통합과 specs 패키지 제거): [ADR-142](../../docs/adr/completed/142-starter-spec-component-system-cutover.md), [ADR-036 Superseded 안내](../../docs/adr/completed/036-spec-first-single-source.md)
- 역사적 맥락 확장: ssot-history.md §0 · §5 (머리말의 링크)
- ADR 현황: [docs/adr/README.md](../../docs/adr/README.md)
- composition 패턴: [SKILL.md](../skills/composition-patterns/SKILL.md)
- 대칭 검증 skill: [cross-check](../skills/cross-check/SKILL.md)
