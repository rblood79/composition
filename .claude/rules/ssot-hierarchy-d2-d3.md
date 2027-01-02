---
description: ssot-hierarchy.md §1 의 D2 정본 순서 상세 · 대조 게이트 · 마이그레이션 기준과 D3 CSS 생성 · 값 정본 (ADR-295 · 345) · 상태 우선순위 (ADR-297) · 부품 노드 — binding · rule · 디자인 시스템 · CSS 생성기 · ADR 작업 시 자동 로드
paths:
  - "docs/adr/**"
  - "packages/shared/src/catalog/bindings/*.ts*"
  - "packages/shared/src/catalog/document/d2Provenance.ts"
  - "packages/shared/src/catalog/generated/**"
  - "packages/shared/src/catalog/rule/**"
  - "packages/shared/src/catalog/resolvers/**"
  - "packages/shared/src/catalog/designSystem/**"
  - "packages/rendering/scripts/**"
  - "apps/builder/src/builder/catalogRuntime/__tests__/d2S2Alignment.static.test.ts"
---

# SSOT 체인 — D2 · D3 상세 (§1)

> [ssot-hierarchy.md](ssot-hierarchy.md) §1 에서 분리 (2026-12-23, 상시 로드 크기 축소) — 원문 그대로. 3-Domain 표 · 각 domain 의 금지 사항 · 경계 판정 · 금지 패턴은 정본 (상시 로드) 에 남아 있고, 절 번호는 인용 안정성을 위해 정본 번호를 유지한다. S2 버전을 올릴 때는 아래 1번 줄과 함께 정본 §1 표 · D2 정본 순서 줄 · AGENTS.md 의 판 표기도 고친다.

## 1. D2 (Props/API) — 정본 순서 · 게이트 · 마이그레이션 기준

- **역할로 나눈 기준 (ADR-359 결정 1, 2027-01-01)**: 값을 그대로 넘기는 새 동작 속성은 설치된 RAC 수신 부품의 키 · 타입을 먼저 따른다 (ADR-063 표 · AGENTS.md 와 같다). 아래 정본 순서는 디자인 · 콘텐츠 · 조립 · 변환 속성의 이름에 적용한다. 게이트는 type 이 아니라 **키마다** 판정한다 — S2 타입, 수신 부품의 타입, `d2Provenance.ts` 중 하나. S2 타입에 없는 선택지 값 (규칙의 크기 · 변형 축 포함) 은 `CATALOG_D2_VALUE_EXTENSIONS` 에 적는다. 새 쓰기 검사는 `catalogRuntime/newValueCheck.ts` 한 곳이다.
- **정본 순서 (2026-10-09 사용자 결정 — 「S2 1.8.0 고정 우선」, 1.8.0 은 당시 판 · 지금 고정 판은 아래 1번)**: prop 이름 · 값은 위에서부터 처음 답하는 곳을 따른다.
  1. **S2 `@react-spectrum/s2` 1.8.2** (버전 고정 = `apps/builder/package.json` 의 설치 버전 — 올릴 때는 이 줄과 oracle fixture (`adr295-s2-oracle.json` · `adr259-s2-oracle.json`, 생성기로만 갱신) 를 같이 고친다. Why: rule-why/ssot-hierarchy.md §D2). S2 는 RAC 위에 Spectrum 2 를 얹은 구현이라, 동작 · 상태 · 데이터 prop 은 RAC 이름 그대로이고 (`isSelected` · `selectedKeys` · `orientation` …) 시각 prop 은 Spectrum 축이다 (`variant` · `size` · `isEmphasized` · `fillStyle` · `staticColor` · `isQuiet` · `density`). 이 표면을 그대로 가져오면 D1 과 이름이 충돌하지 않는다. 읽기용 문서는 `react-spectrum` skill (`.claude/skills/react-spectrum/references/components/` — 공식 Agent Skill 스냅샷, 타입과 다르면 설치본).
  2. S2 에 없는 컴포넌트 · 축: **spectrum-design-data** (Spectrum 디자인 정본의 컴포넌트 스키마 — design-data MCP).
  3. 거기에도 없으면 **v3 `@adobe/react-spectrum`** (Spectrum 1 구현 — RAC 가 아니라 react-aria hooks 기반이라 동작 이름이 RAC 와 다를 수 있다: v3 `selectionStyle` ↔ RAC `selectionBehavior`).
  4. 어디에도 없으면 **composition 확장** — `packages/shared/src/catalog/document/d2Provenance.ts` 에 type · key 와 출처 (`v3` · `rac` · `composition`) 를 적는다 (2026-10-14 전까지는 binding 머리말).
- **게이트 (2026-10-14)**: `apps/builder/src/builder/catalogRuntime/__tests__/d2S2Alignment.static.test.ts` 가 설치된 S2 의 TypeScript 타입 (상속한 RAC prop 포함) 과 모든 binding 의 보이는 `accepts` 키 · `options` 값을 대조한다 — S2 에 없는 키는 `d2Provenance.ts` 에 있어야 하고, S2 가 선언하는 키가 거기 있으면 낡은 것으로 막는다. (Why: rule-why/ssot-hierarchy.md §D2) S2 의 상위집합인 RAC prop (Calendar `visibleDuration` ⊃ S2 `visibleMonths`) 은 `rac` 출처로 둔다.
- **마이그레이션 기준**: **RAC + custom 구현으로 달성 가능한 범위 전부** 채택
  - 예: `isQuiet` — RAC 지원 가능 → 채택
  - 예: `contextualHelp` — RAC에 직접 없으나 custom 구현 가능 → 채택
  - 기본 정책: **채택 방향**. 명시적 기각은 매우 드묾

## 1. D3 (시각 스타일) — CSS 생성 · 값 정본 · 상태 우선순위 · 부품 노드

- **CSS 생성**: `packages/rendering/scripts/generate-css.ts`가 catalog의 structure·size·variant를 읽는다. 별도 native spec 입력은 없다.
- **값 · 모양 정본 = 활성 디자인 시스템 한 벌 (ADR-345, 2026-12-15)**: D3 의 값 (토큰) 과 모양 (type 단위 rule) 은 한 벌 `{id, name, tokens, rules}` (`catalog/designSystem/`) 의 정의 데이터가 정본이고, 테마가 `designSystem` 으로 한 벌을 가리킨다 (없으면 `spectrum2`). 한 벌들은 같은 토큰 이름 · rule 어휘 · D1 · D2 위에 서로 다른 값 · 모양을 넣는다 — D3 는 S2 에 고정이 아니다. 실행 시점의 rule · 토큰 읽기는 활성 한 벌을 거친다 (`activeComponentRulesTable()` — 우회 읽기는 `adr345RuleReadGate`, 게이트 사슬 `codex:design-system`). 한 벌이 rule 을 통째로 바꾸지 못하는 type (코드가 모양을 계산 · 수동 시트가 칠함 · Canvas 가 상자를 다시 적음) 의 목록은 `designSystem/replacement.ts` 가 정본이다.
- **`spectrum2` 한 벌의 계약 — 값 = S2 설치본, 이름 = 저장소 (ADR-295, 2026-10-31)**: 이 줄은 `spectrum2` 한 벌에만 해당한다 — 다른 한 벌의 값은 S2 와 대조하지 않는다. 사용자 컴포넌트의 치수 값 (radius · 글자 단계 · 행간 식 · control 높이 · 아이콘 단 · 여백 · 간격 · 막대 두께) 은 설치된 `@react-spectrum/s2` 의 style macro · 표가 정본이고, TokenRef 이름 (`{radius.md}` · `{size.height.M}`) · 패널 라벨 (XS ~ XL) 은 저장소 것을 그대로 쓴다. 값의 형 (고정 · `scale` 배율 · 글자 상대 · 높이 상대) 도 S2 를 따르며 터치 기기 값 (`scale` 1.25 · 글자 기준 17) 은 resolver 가 두 벌로 낸다. rule 값과 설치본의 대조는 `d3S2Alignment.static.test.ts`, S2 와 다르게 둔 리터럴은 `componentRulesTable.static.test.ts` 의 분류 목록 (의도적 · 대기 0) 이 막는다. 빌더 chrome 은 대상이 아니다 — [css-tokens.md](css-tokens.md) §컨트롤 크기.
- **상태 우선순위 = 조건 트리 순서 한 곳 (ADR-297, 2026-11-02)**: variant 칠과 그 상태 (hover · pressed · selected · emphasized · quiet · fillStyle · staticColor · disabled · invalid) 는 rule 의 `paint` 조건 트리 하나이고 우선순위는 키 순서다 (마지막에 맞는 가지가 이김 — S2 style macro 와 같은 모양). Canvas 는 평가 (`resolveCatalogPaint`), 생성 CSS 는 compile (`compileConditionTree` — 트리 순서 = cascade) 로 같은 트리를 읽는다. 상태 칠을 한 consumer 에만 두거나 두 번째 파생식 (color-mix · opacity) 으로 만들지 않는다 — 상세 [canvas-rendering.md](canvas-rendering.md) §2.5.5.

**컴포넌트별 부품 노드 · 소유 축 (ADR-251 이후)**: field 가족의 부품 (Label · Input · Button …) 은 부품 원본의 instance 이고 모양은 부품 자신의 rule, 부모 rule 은 배치만 — 글자 축 · style 축의 소유자, picker 의 ListBox · Popover, quiet, 라벨 행 · 도움말, 바탕의 제목 · 설명, 그룹 묶음 노드, toggle indicator, Color 조작기, Table 열 트랙의 구현 사실은 [catalog-subparts.md](catalog-subparts.md) (catalog · catalogRuntime · Canvas catalog 작업 시 자동 로드). 금지: 자식 style 을 RAC 내부 sub-part 로 운반하는 custom prop 신설 (RSP 미규정 — D2 위반).
