---
name: composition-patterns
description: Composition 코드 작업 전에 변경 영역의 정본 규칙 (SSOT · catalog runtime 상태 · Canvas · 레이아웃 · CSS 토큰 · RAC 조립 · Preview 동기화) 을 찾을 때 사용하는 색인.
---

# Composition 코드 계약

일반 코딩 절차 대신 현재 변경의 도메인에 해당하는 정본만 읽습니다.
Codex에서는 Claude의 glob 규칙 자동 로드를 전제하지 않습니다.

| 변경 영역                                         | 정본                                                                                                     |
| ------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| 시각·DOM·Props 권위                               | [SSOT](../../rules/ssot-hierarchy.md) · [D1 예외 목록](../../rules/ssot-d1-exceptions.md)                |
| SSOT 집행·허용 패턴 · D2 · D3 상세                | [집행](../../rules/ssot-hierarchy-context.md) · [D2 · D3 상세](../../rules/ssot-hierarchy-d2-d3.md)      |
| SSOT 사례 — CSS layer / RAC 구조                  | [CSS](../../rules/ssot-hierarchy-context-css.md) · [RAC](../../rules/ssot-hierarchy-context-rac.md)      |
| catalog runtime·명령·selection·history            | [상태 관리](../../rules/state-management.md) · [store](../../rules/state-management-stores.md)           |
| 컴포넌트 원본·instance / 패널 글자·값 입력        | [원본](../../rules/state-management-components.md) · [입력](../../rules/state-management-panel-input.md) |
| CanvasKit·Skia 캐시·렌더 루프                     | [Canvas](../../rules/canvas-rendering.md) · [장면·캐시](../../rules/canvas-rendering-scene.md)           |
| Canvas shape·상자·칠 / 글자·서체                  | [shape](../../rules/canvas-rendering-shapes.md) · [글자](../../rules/canvas-rendering-text.md)           |
| Canvas 포인터·선택·hover·드래그                   | [Canvas 인터랙션](../../rules/canvas-interaction.md)                                                     |
| layout invalidation·styleOf 직렬화·엔진 소속 배치 | [레이아웃](../../rules/layout-engine.md) · [엔진 배치](../../rules/layout-engine-placement.md)           |
| Rust 엔진 grid/flex 알고리즘·CSS 정합 색인        | [엔진 정합](../../rules/layout-engine-css-parity.md)                                                     |
| parity 격자가 못 여는 축                          | [parity 격자](../../rules/layout-engine-parity-grid.md)                                                  |
| CSS 시맨틱 변수·빌더 chrome 표면                  | [스타일](../../rules/css-tokens.md) · [빌더 chrome](../../rules/css-tokens-builder-chrome.md)            |
| TokenRef·테마 색·variant 칠 토큰                  | [TokenRef·테마](../../rules/css-tokens-theme.md)                                                         |
| Styles 값 저장·읽기 (typed field·shorthand·dirty) | [Style SSOT](../../rules/style-ssot.md)                                                                  |
| Styles 패널 쓰기·dirty / 단위 입력 commit         | [쓰기](../../rules/style-ssot-panel-write.md) · [입력](../../rules/style-ssot-unit-input.md)             |
| Styles 값을 consumer 가 읽는 순서                 | [읽기](../../rules/style-ssot-consumer-read.md)                                                          |
| 컴포넌트 부품·소유 축 또는 글자 상속              | [부품](../../rules/catalog-subparts.md) · [Text·Heading](../../rules/text-font.md)                       |
| 부품 — field 가족                                 | [field](../../rules/catalog-subparts-field.md)                                                           |
| 부품 — 오버레이·컬렉션·감싸개                     | [오버레이·컬렉션](../../rules/catalog-subparts-overlay-collection.md)                                    |
| 부품 — 제목·설명·글자                             | [제목·글자](../../rules/catalog-subparts-title-text.md)                                                  |
| 부품 — 묶음·indicator·조작기                      | [조작기](../../rules/catalog-subparts-controls.md)                                                       |
| 데이터 Collections / 대용량 업로드                | [데이터](../../rules/data-interaction.md) · [업로드](../../rules/upload-runtime.md)                      |
| 상태 변수                                         | [변수](../../rules/data-interaction-variables.md)                                                        |
| Interaction 규칙·실행                             | [규칙](../../rules/data-interaction-rules.md)                                                            |
| Preview 세션의 collection 실행                    | [세션](../../rules/data-interaction-session.md)                                                          |
| 반복 표시·항목 노드                               | [반복](../../rules/data-interaction-repeat.md)                                                           |
| children·RAC slot·조건부 표시·값 바인딩           | [RAC 조립 계약](rules/domain-rac-composition.md)                                                         |
| 트리 구조 변경의 소비자                           | [구조 변경 감사](rules/domain-structure-change-audit.md)                                                 |
| 패널 구조·클래스·섹션                             | [패널 구조](../../rules/panel-structure.md) · [Section 계약](rules/domain-section-component.md)          |
| Design 패널 Property 탭 항목                      | [Design 패널](../../rules/panel-structure-design-panel.md)                                               |
| 패널 id 저장 키·지연 import·아이콘 (`.ts`)        | [패널 .ts](../../rules/panel-structure-ts.md)                                                            |
| Preview 동기화                                    | [origin](rules/postmessage-origin-verify.md), [ready 버퍼](rules/postmessage-buffer-ready.md)            |
| 웹 UI 감사·접근성 리뷰·CSS 플랫폼 기능 선택       | [웹 UI 기준](../../rules/web-interface-guidelines.md) (일반 기준선 — 충돌 시 위 정본이 우선)             |
| 성능 측정·게이트 수치                             | [측정 무결성](../../rules/measurement-validity.md) · [perf 체크리스트](rules/perf-checklist.md)          |

핵심 구분: DOM·접근성은 RAC, Props/API는 Spectrum 참조와 custom 계약,
시각은 catalog rule + theme/tokens입니다 — 값 · 모양은 테마가 가리키는 디자인 시스템 한 벌 단위이고
S2 에 고정이 아닙니다 (ADR-345 · Frame/Group/Slot 포함 — 컴포넌트당 spec 파일은 없습니다, ADR-248).
Canvas와 Preview의 시각 결과를 같은 정본 (활성 한 벌) 에 대조합니다.

## 반복된 실수 — 금지

- **builder 타입 검사는 `pnpm -F @composition/builder type-check` 만** 씁니다. `tsc --noEmit` · `tsc -p .` 는
  references 만 있는 `tsconfig.json` 을 읽어 파일 0개를 검사하고 통과합니다 (3회 재발). exit code 는 pipe 없이 받습니다.
- **경고 전용 지표를 0 으로 만들려고 연쇄 수정하지 않습니다.** 상한 안이면 그대로 두고 요청 범위에서 닫습니다.
  실제로 깨지는 시나리오가 있을 때만 남은 위험으로 한 줄 보고합니다.

## 규칙 색인 (`rules/`)

섹션 접두사와 기본 영향도는 [\_sections.md](rules/_sections.md). 변경 영역에 해당하는 것만 읽습니다.

- **domain** — [async-pipeline](rules/domain-async-pipeline.md) C · [component-lifecycle](rules/domain-component-lifecycle.md) H · [element-hierarchy](rules/domain-element-hierarchy.md) C · [history-integration](rules/domain-history-integration.md) C · [layout-resolution](rules/domain-layout-resolution.md) H · [o1-lookup](rules/domain-o1-lookup.md) C · [rac-composition](rules/domain-rac-composition.md) H · [section-component](rules/domain-section-component.md) H · [structure-change-audit](rules/domain-structure-change-audit.md) C
- **validation** — [error-boundary](rules/validation-error-boundary.md) C · [input-boundary](rules/validation-input-boundary.md) C
- **style** — [css-reuse](rules/style-css-reuse.md) H · [no-inline-tailwind](rules/style-no-inline-tailwind.md) C · [overlay-s2-pattern](rules/style-overlay-s2-pattern.md) H · [react-aria-prefix](rules/style-react-aria-prefix.md) C
- **spec** (catalog shape · 토큰 · 값 동기화) — [build-sync](rules/spec-build-sync.md) C · [container-dimension-injection](rules/spec-container-dimension-injection.md) C · [shape-rendering](rules/spec-shape-rendering.md) H · [single-source-truth](rules/spec-single-source-truth.md) H · [token-usage](rules/spec-token-usage.md) H · [value-sync](rules/spec-value-sync.md) C
- **react-aria** — [hooks-required](rules/react-aria-hooks-required.md) H · [no-manual-aria](rules/react-aria-no-manual-aria.md) H (사용자 컴포넌트 — 빌더 chrome · 닫힌 D1 예외 목록 제외) · [stately-hooks](rules/react-aria-stately-hooks.md) H
- **zustand** (남은 UI · 데이터 store 만) — [factory-pattern](rules/zustand-factory-pattern.md) H · [modular-files](rules/zustand-modular-files.md) H
- **postmessage** — [origin-verify](rules/postmessage-origin-verify.md) C · [buffer-ready](rules/postmessage-buffer-ready.md) H
- **inspector** — [history-sync](rules/inspector-history-sync.md) H
- **perf** — [checklist](rules/perf-checklist.md) M (범용 규칙 파일은 지웠다 — lint/tsc 에 맡긴다)
- **arch** — [reference-impl](rules/arch-reference-impl.md) H

C = CRITICAL · H = HIGH · M = MEDIUM.

## 구현 레퍼런스 (`reference/`)

규칙이 아니라 구현 상세 · 기록입니다. 필요한 절만 grep 으로 찾아 읽습니다 (큰 파일은 통째로 읽지 않습니다).

**데이터 · 라우팅 · 폼 · 비동기 연동을 만들기 전에 [rac-s2-integrations](reference/rac-s2-integrations.md) (67 KB) 에서 레퍼런스 이름 · 모양과 빌더 현황을 먼저 찾는다.**

- **Canvas · 레이아웃** — [canvas-details](reference/canvas-details.md) (§사건 기록 포함) · [child-composition](reference/child-composition.md) · [component-registry](reference/component-registry.md) · [compositional-architecture](reference/compositional-architecture.md) · [layout-engine](reference/layout-engine.md) · [layout-css-parity-ledger](reference/layout-css-parity-ledger.md) (193 KB — 엔진 ↔ Chrome 실측, 절 단위로) · [text-wrapping](reference/text-wrapping.md)
- **패널 · 데이터** — [style-panel](reference/style-panel.md) · [collection-store](reference/collection-store.md) (실행 저장소 ADR-325 · 모아서 저장 324 · 참조 셀 338 · 필드 의미 341 · Pages 시스템 collection 337)
- **규칙 문서 크기 상한으로 옮긴 원문** — [table-data-grid](reference/table-data-grid.md) · [row-repeat](reference/row-repeat.md) · [catalog-subparts-details](reference/catalog-subparts-details.md) · [panel-structure-details](reference/panel-structure-details.md)
- **배경** — [ssot-history](reference/ssot-history.md) (SSOT 역사 · 용어 · ADR 관계) · [web-interface-guidelines-vercel](reference/web-interface-guidelines-vercel.md) (UI 감사용 Vercel 원문) · `reference/rule-why/` (경로별 rule 에서 옮긴 사건 · 실측 기록 — 같은 증상을 디버깅할 때) · [harness-incidents](reference/harness-incidents.md) (상시 로드 규칙 · 하니스 skill 의 근거 사건 — 전제 확정 · 판독 루프 · 병렬 세션 커밋)
