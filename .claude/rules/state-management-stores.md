---
description: 데이터 편집 (ADR-286 — data store 는 문서의 투영) · 남은 Zustand store 규칙 — state-management.md §3 · 금지 패턴에서 분리
paths:
  - "**/stores/*.ts*"
  - "**/stores/utils/*.ts*"
  - "apps/builder/src/builder/components/panel/useSectionCollapse.ts"
  - "apps/builder/src/builder/panels/ai/aiComposerDraft.ts"
  - "apps/builder/src/builder/panels/design/designPanelView.ts"
  - "apps/builder/src/builder/panels/properties/state/stateSectionFocus.ts"
  - "apps/builder/src/builder/panels/styles/hooks/useFillValues.ts"
  - "apps/builder/src/builder/catalogRuntime/catalogData*.ts*"
  - "packages/shared/src/catalog/commands/data*.ts*"
---

# 상태 관리 규칙 — 데이터 편집 · 남은 Zustand store

> [state-management.md](state-management.md) §3 · 금지 패턴에서 분리 (2026-12-15) — 문서 · 명령 · 편집 파이프라인 · 요소 store 금지는 원래 파일.

## 3. 핵심 규칙 — 데이터 편집 · Zustand

- **데이터 편집도 문서 명령 하나 (ADR-286)**: `useDataStore.applyDataChange` 는 reduce 결과를 sink (`setDataDefinitionSink` — `bindCatalogDataStore`, `catalogDataStore.ts`) 로 넘기고 sink 가 `setDataEntries` (+ 바인딩 · 문서 명령) 를 `composeOver` 로 묶어 `workspace.execute` 한 step 으로 실행한다 — history · 저장 · 프로젝트 파일이 하나. store 의 정의 Map 은 step 마다 문서에서 다시 투영된다 (직접 set 금지 — `adr286G1` 정적 검사). 옛 `recordExternal` 데이터 경로 (`dataHistory.ts`) 는 삭제됐다.
- **Zustand 규칙은 남은 store 에만**: 슬라이스로 나눈 store (`builderUiStore` · `useDataStore`) 는 StateCreator 팩토리 · 슬라이스 파일 분리 — 단일 관심사 store 는 직접 `create`. selector 는 개별 값 단위로 쓰고 배열 / 객체가 필요하면 ref 캐싱 (Zustand v5 는 `equalityFn` 을 무시 · 그룹 selector 와 `useShallow` 는 로컬 ESLint 금지 — `apps/builder/eslint-local-rules/index.js`), `setTimeout` / `queueMicrotask` 안에서는 `get()` 으로 최신 값.

## 금지 패턴

- ❌ data store 의 정의 Map (`collections` · `variables` · `apiEndpoints`) 을 직접 set — 문서의 투영이다 (쓰기는 `applyDataChange` → sink → 문서 명령)
- ❌ `setTimeout` 안에서 바깥에서 잡은 store 값 사용 (남은 Zustand store — `get()` 필수)
