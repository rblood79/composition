---
name: composition-patterns
description: Composition 코드 작업 전에 변경 영역의 정본 규칙 (SSOT · catalog runtime 상태 · Canvas · 레이아웃 · CSS 토큰 · RAC 조립 · Preview 동기화) 을 찾을 때 사용하는 색인.
---

# Composition 코드 계약

일반 코딩 절차 대신 현재 변경의 도메인에 해당하는 정본만 읽습니다.
Codex에서는 Claude의 glob 규칙 자동 로드를 전제하지 않습니다.

| 변경 영역                                 | 정본                                                                                          |
| ----------------------------------------- | --------------------------------------------------------------------------------------------- |
| 시각·DOM·Props 권위                       | [SSOT](../../rules/ssot-hierarchy.md)                                                         |
| catalog runtime·명령·selection·history    | [상태 관리](../../rules/state-management.md)                                                  |
| CanvasKit·Skia 캐시·렌더 루프             | [Canvas](../../rules/canvas-rendering.md)                                                     |
| Rust 엔진·layout invalidation·grid/flex   | [레이아웃](../../rules/layout-engine.md)                                                      |
| CSS·token·variant                         | [스타일](../../rules/css-tokens.md)                                                           |
| 컴포넌트 부품·소유 축 또는 글자 상속      | [부품](../../rules/catalog-subparts.md) · [Text·Heading](../../rules/text-font.md)            |
| 데이터 바인딩·Interaction / 대용량 업로드 | [데이터·동작](../../rules/data-interaction.md) · [업로드](../../rules/upload-runtime.md)      |
| children·RAC slot·조건부 표시·값 바인딩   | [RAC 조립 계약](rules/domain-rac-composition.md)                                              |
| 트리 구조 변경의 소비자                   | [구조 변경 감사](rules/domain-structure-change-audit.md)                                      |
| 패널 섹션                                 | [Section 계약](rules/domain-section-component.md)                                             |
| Preview 동기화                            | [origin](rules/postmessage-origin-verify.md), [ready 버퍼](rules/postmessage-buffer-ready.md) |

핵심 구분: DOM·접근성은 RAC, Props/API는 Spectrum 참조와 custom 계약,
시각은 catalog `COMPONENT_RULES_TABLE` + theme/tokens입니다 (Frame/Group/Slot 포함 —
컴포넌트당 spec 파일은 없습니다, ADR-248). Canvas와 Preview의 시각 결과를 같은 정본에 대조합니다.

## 규칙 색인 (`rules/`)

섹션 접두사와 기본 영향도는 [\_sections.md](rules/_sections.md). 변경 영역에 해당하는 것만 읽습니다.

- **domain** — [async-pipeline](rules/domain-async-pipeline.md) C · [component-lifecycle](rules/domain-component-lifecycle.md) H · [element-hierarchy](rules/domain-element-hierarchy.md) C · [history-integration](rules/domain-history-integration.md) C · [layout-resolution](rules/domain-layout-resolution.md) H · [o1-lookup](rules/domain-o1-lookup.md) C · [rac-composition](rules/domain-rac-composition.md) H · [section-component](rules/domain-section-component.md) H · [structure-change-audit](rules/domain-structure-change-audit.md) C
- **validation** — [error-boundary](rules/validation-error-boundary.md) C · [input-boundary](rules/validation-input-boundary.md) C
- **style** — [css-reuse](rules/style-css-reuse.md) H · [no-inline-tailwind](rules/style-no-inline-tailwind.md) C · [overlay-s2-pattern](rules/style-overlay-s2-pattern.md) H · [react-aria-prefix](rules/style-react-aria-prefix.md) C
- **spec** (catalog shape · 토큰 · 값 동기화) — [build-sync](rules/spec-build-sync.md) C · [container-dimension-injection](rules/spec-container-dimension-injection.md) C · [shape-rendering](rules/spec-shape-rendering.md) H · [single-source-truth](rules/spec-single-source-truth.md) H · [token-usage](rules/spec-token-usage.md) H · [value-sync](rules/spec-value-sync.md) C
- **react-aria** — [hooks-required](rules/react-aria-hooks-required.md) H · [no-manual-aria](rules/react-aria-no-manual-aria.md) H (사용자 컴포넌트 — 빌더 chrome 예외) · [stately-hooks](rules/react-aria-stately-hooks.md) H
- **zustand** (남은 UI · 데이터 store 만) — [factory-pattern](rules/zustand-factory-pattern.md) H · [modular-files](rules/zustand-modular-files.md) H
- **postmessage** — [origin-verify](rules/postmessage-origin-verify.md) C · [buffer-ready](rules/postmessage-buffer-ready.md) H
- **inspector** — [history-sync](rules/inspector-history-sync.md) H
- **perf** — [checklist](rules/perf-checklist.md) M (남은 것은 이 파일 하나. 범용 규칙 — barrel import 금지 · `Promise.all` 병렬 · lazy `import()` · Map/Set 조회 · `any` 금지 · 반환 타입 명시 — 의 규칙 파일들은 지웠고 lint/tsc 와 모델 기본 동작에 맡긴다)
- **arch** — [reference-impl](rules/arch-reference-impl.md) H

C = CRITICAL · H = HIGH · M = MEDIUM. 구현 레퍼런스는 `reference/` (canvas-details · child-composition ·
component-registry · compositional-architecture · layout-engine · layout-css-parity-ledger · style-panel · text-wrapping ·
rac-s2-integrations · table-data-grid · row-repeat · catalog-subparts-details · collection-store (ADR-325 실행 저장소) · panel-structure-details — 마지막 넷은 규칙 문서 크기 상한으로 옮긴 원문 · ssot-history (SSOT 역사 · 용어 · ADR 관계) · web-interface-guidelines-vercel (UI 감사 · 접근성 리뷰용 Vercel 원문) · `rule-why/` (경로별 rule 항목에서 옮긴 사건 · 실측 기록 — 같은 증상을 디버깅할 때)). **데이터 · 라우팅 · 폼 · 비동기 연동을 만들기 전에 [rac-s2-integrations](reference/rac-s2-integrations.md)
에서 레퍼런스 이름 · 모양과 빌더 현황을 먼저 찾는다.**
