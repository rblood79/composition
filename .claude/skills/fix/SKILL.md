---
name: fix
description: Composition 버그의 원인을 추적하고 수정·회귀 검증할 때 사용.
argument-hint: [버그 설명]
---

# 버그 수정

재현과 계측으로 실제 원인을 좁히고, 요청 범위의 수정과 회귀 검증까지 완료합니다.
가설과 확인된 사실을 구분합니다. 임시 표시 보정이나 캐시 리셋으로 원인을 숨기지 않습니다.
같은 증상의 [프로젝트 메모리](../../../AGENTS.md#프로젝트-메모리)가 있으면 기록된 재현 입력으로 현재 동작을 확인합니다.

## 원인 확인

실패를 재현하고 입력이나 관측값이 특정 코드 경로를 원인으로 가리키면 바로 수정합니다.
여러 원인이 같은 증상을 설명하면 가설별로 예측이 갈리는 입력이나 측정값을 비교합니다.
저장·Undo, Canvas·Preview·Publish 등 여러 경계를 지나는 문제는 영향을 받는 경로와 각 경로의 검증 방법을 정합니다.

원인이 손 목록 (등록표 · 상수 · fixture) 의 누락이면, 같은 목록의 나머지 누락도 전수 대조하고
목록 ↔ 실제 집합 대조 테스트를 회귀 테스트로 둡니다 ([리뷰 계약](../review/references/contracts.md) §손 목록).

원인이 구현 때 빠진 입력 경우 (누락) 이면 사례 하나짜리 회귀 테스트로 끝내지 않고, 그 기능의 무작위 시험
(`*.property.test.ts`) 에 입력 축으로 더합니다. 무작위 시험이 없는 기능이면 인접 테스트로 고정하고 보고에 적습니다
([판독 루프 종결](../../rules/review-loop-closure.md) §7).

## 병렬 조사 에이전트에 넘길 것

독립적으로 확인할 경로가 있어 읽기 전용 조사 에이전트(debugger · Explore)에 맡길 때 다음 정보를 전달합니다.

- 모든 에이전트에 같은 재현 입력, 관찰한 결과, 기대한 결과와 관련 파일 경로를 전달합니다.
- 메인 세션이 생각하는 원인 · 수정안은 적지 않습니다. 가설을 받은 에이전트는 그 가설을 확인해 돌아오고, 여럿에게 같은 가설을 주면 전부 같은 방향을 봅니다.
- 에이전트마다 다른 것은 **조사할 가설 하나 또는 보는 방향 하나**뿐입니다 — 가설 표의 행을 하나씩, 또는 방향을 하나씩 (어떤 입력이면 이 증상이 나는지 거꾸로 · 값이 지나는 경로를 처음부터 끝까지 · 동작하는 비슷한 컴포넌트와 대조). 수를 채우려고 방향을 만들지 않습니다.
- 돌려받을 것: 「지지 · 반박 · 미확인」 판정과 근거 (`file:line` · 실행 출력). 근거가 길면 scratchpad 파일에 쓰고 응답은 판정 한 줄 + 경로로 받습니다.

Why: 넘긴 가설이 그대로 확인돼 돌아오는 것을 막는다 (arena-skill 분석 2026-12-01 — 진행자의 견해를 과제 글에 쓰면 전원이 같은 쪽으로 간다). 병렬 조사의 경위: composition-patterns [reference/harness-incidents.md](../composition-patterns/reference/harness-incidents.md) §5.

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
한 줄 수정 · 설정 · 문구 변경은 원복 RED 를 생략하고 인접 테스트 통과만 봅니다 (AGENTS.md §구현 의 TDD 예외와
같은 범위 — 2026-12-22 사용자 결정).

원복 RED 는 손으로 되돌리지 않고 [red-check.sh](scripts/red-check.sh) 로 실행합니다. 변이본은 대상 파일을
scratchpad 에 복사해 Edit 로 결함 상태로 고친 파일입니다 (행마다 남는 `.diff` 를 `--patch` 로 다시 넣을 수 있습니다).

```bash
bash .claude/skills/fix/scripts/red-check.sh --row a --swap <대상> <변이본> [--row b …] -- <테스트 명령…>
```

행마다 따로 백업 → 변이 → 테스트 → 바이트 복원 (`cmp`) 하고, 테스트 출력은 로그 파일로 보냅니다.
종료 코드: 0 = 모든 행 RED 확인 · 1 = 테스트가 변이를 못 잡은 행 있음 · 2 = 판정 없음 (빈 변이 · 변이 없는
기준 실행 실패 · 사용 오류) · 3 = 복원 실패 (남긴 백업 위치를 알려 줍니다). 옵션은 `--help`.

위치 · 개수를 계산하는 수정은 시작 offset 이 0 이 아닌 입력과 경계값 (0 · 1 · 넘침) 을 회귀 테스트에 넣습니다.
시각 변경은 `cross-check`, Builder 흐름은 사용 가능한 브라우저로 확인합니다.
같은 원인이 다른 경로에도 있는지 검색하되 무관한 리팩토링으로 확장하지 않습니다.
성능 상한은 해당 ADR의 현재 승인·만료 기록을 사용합니다.

실패를 고정한 테스트가 있으면 그 입력을 근거로 씁니다. 다음 진단에도 쓸 관측값과 적용 조건은 공용 프로젝트 메모리 기준에 따라 남깁니다.

사용자-가시 수정은 Fixed 엔트리 조각 (`docs/changelog/YYYY-MM-DD-<slug>.md` — 항목당 파일 하나)
을 같은 커밋 또는 바로 다음 커밋에 둡니다 ([CHANGELOG 규칙](../../rules/changelog.md)).
