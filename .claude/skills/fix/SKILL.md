---
name: fix
description: Composition 버그의 원인을 추적하고 수정·회귀 검증할 때 사용.
argument-hint: [버그 설명]
---

# 버그 수정

재현과 계측으로 실제 원인을 좁히고, 요청 범위의 수정과 회귀 검증까지 완료합니다.
가설과 확인된 사실을 구분합니다. 임시 표시 보정이나 캐시 리셋으로 원인을 숨기지 않습니다.
착수 영역에 메모리 「착수 전 필독 (함정)」 항목이 있으면 그 함정이 재현되는 입력으로 먼저 지나갑니다.

## 원인 확인

실패를 재현하고 입력이나 관측값이 특정 코드 경로를 원인으로 가리키면 바로 수정합니다.
여러 원인이 같은 증상을 설명하면 가설별로 예측이 갈리는 입력이나 측정값을 비교합니다.
저장·Undo, Canvas·Preview·Publish 등 여러 경계를 지나는 문제는 영향을 받는 경로와 각 경로의 검증 방법을 정합니다.

원인이 손 목록 (등록표 · 상수 · fixture) 의 누락이면, 같은 목록의 나머지 누락도 전수 대조하고
목록 ↔ 실제 집합 대조 테스트를 회귀 테스트로 둡니다 ([리뷰 계약](../review/references/contracts.md) §손 목록).

## 병렬 조사 에이전트에 넘길 것

사용자가 위임을 명시해서 가설 · 항목을 조사 에이전트 (debugger · Explore, 읽기 전용) 로 나눠 보낼 때:

- 모든 에이전트에 **같은 증상 글**을 넘깁니다 — 재현 입력, 관찰한 결과, 기대한 결과, 관련 파일 경로. 에이전트는 이 대화를 보지 못하므로 글 하나로 읽혀야 합니다.
- 메인 세션이 생각하는 원인 · 수정안은 적지 않습니다. 가설을 받은 에이전트는 그 가설을 확인해 돌아오고, 여럿에게 같은 가설을 주면 전부 같은 방향을 봅니다.
- 에이전트마다 다른 것은 **조사할 가설 하나 또는 보는 방향 하나**뿐입니다 — 가설 표의 행을 하나씩, 또는 방향을 하나씩 (어떤 입력이면 이 증상이 나는지 거꾸로 · 값이 지나는 경로를 처음부터 끝까지 · 동작하는 비슷한 컴포넌트와 대조). 수를 채우려고 방향을 만들지 않습니다.
- 돌려받을 것: 「지지 · 반박 · 미확인」 판정과 근거 (`file:line` · 실행 출력). 근거가 길면 scratchpad 파일에 쓰고 응답은 판정 한 줄 + 경로로 받습니다.

Why: 넘긴 가설이 그대로 확인돼 돌아오는 것을 막는다 (arena-skill 분석 2026-12-01 — 진행자의 견해를 과제 글에 쓰면 전원이 같은 쪽으로 간다). 메모리 `feedback-parallel-investigation-over-sequential`.

도메인별 진단 시작점:

- 상태·Undo·페이지 전환: 문서를 바꾸는 길은 `CatalogCommand` → `workspace.execute` 하나이고
  history 의도 (`skip` 사유 넷) 와 `NodeEntry.children` 순서가 정본입니다.
  [상태 관리](../../rules/state-management.md)를 참조합니다.
- 레이아웃: `operationAffectsLayout` · `PAINT_ONLY_VISUAL_KEYS` (제외 방식) → `compositionRoot.plan` →
  `styleOf` → `PersistentLayoutTree` 증분 순서를 [레이아웃 규칙](../../rules/layout-engine.md)에 대조합니다.
  상자를 바꾸는 키가 paint-only 목록에 있으면 재계산이 빠집니다.
- Canvas: [렌더링 규칙](../../rules/canvas-rendering.md)의 초기화·캐시·컬링 경계와 owner 값으로
  칠하는 자식의 dirty 확장.
- Preview: `CatalogPreviewFrame` 의 origin 검증과 `PREVIEW_READY` 버퍼링, `CATALOG_DELTA` /
  `CATALOG_SNAPSHOT` 소비 (`packages/shared/src/catalog/preview/protocol.ts`).

검증은 실패 트리거를 고정하는 인접 테스트와 실제 사용자 동작에 맞춥니다. 원복 RED 는
타입별 실제 diff 행으로 기록합니다 (묶음 요약은 판독에서 근거 없음으로 잡힙니다).
시각 변경은 `cross-check`, Builder 흐름은 사용 가능한 브라우저로 확인합니다.
같은 원인이 다른 경로에도 있는지 검색하되 무관한 리팩토링으로 확장하지 않습니다.
성능 상한은 해당 ADR의 현재 승인·만료 기록을 사용합니다.

같은 원인이 다시 발생할 때 조사 경로를 바꿀 발견은 해당 도메인 규칙에 짧게 남깁니다. 상세 사례와 측정값은 연결된 skill reference에 둡니다. 영속 메모리 기록·정리는 사용자가 요청한 범위에서만 합니다.

사용자-가시 수정은 `docs/CHANGELOG.md` Fixed 엔트리를 같은 커밋 또는
바로 다음 커밋에 둡니다 ([CHANGELOG 규칙](../../rules/changelog.md)).
