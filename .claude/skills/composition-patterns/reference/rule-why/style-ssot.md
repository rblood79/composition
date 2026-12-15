# style-ssot.md — 사건 · 실측 기록 (Why)

> [style-ssot.md](../../../../rules/style-ssot.md) 의 규칙 항목에서 옮긴 사건 기록 (2026-12-03, 경로별 rule 자동 로드 크기 축소). 규칙 문장은 rule 에 그대로 있고 (2026-12-15 부터 §2 · §4 는 `style-ssot-panel-write.md`, §3 · §8 은 `style-ssot-consumer-read.md`, §5 는 `style-ssot-unit-input.md`), 각 항목 앞의 인용이 그 규칙의 첫머리다. 같은 증상을 디버깅할 때 · 규칙을 바꾸거나 예외를 판단할 때 읽는다.

## 2. 쓰기 · 미리보기 경로

- 「미리보기도 commit 과 같은 맥락으로 쓰기를 만든다 — `catalogStyleWritesOf` 에 record 의 `visual` 을 넘겨 border companion (`catalogBorderCompanionWrites`) 이 노드에 이미 있는 축을 채우지 않게 한다.」 — **Why (2026-10-15)**: 미리보기만 `visual` 없이 만들어 Width 드래그 중 색이 기본 회색 (`#d4d4d4`) 으로, Color 고르는 중 두께가 기본 1px 로 바뀌었다 (사용자 보고).
- 「**토큰 preset (Spacing · Radius · Border Width · Shadow · Font Size 의 단계) 은 노드에 토큰 참조 (`TokenUse`) 로 commit 된다 (ADR-298 Phase 2)** — 패널 값의 토큰 글자는 그 토큰의 CSS 변수 (`v …」 — **Why (2026-10-30 · 2026-11-01)**: 빌더 문서 root 의 computed value 로 풀면 chrome 고정값 (radius md 6) 이 사용자 문서에 들어간다 (295). 해석값을 commit 하던 동안은 테마 radius · 색 모드를 바꿔도 노드 값이 따라오지 않았다 (298 RED 1번).
- 「**값 쓰기는 「보이던 값과 같으면 지움」 을 거친다** — Styles commit · Fill · 캔버스 글자 편집 · 캔버스 spacing/resize 손잡이는 `catalogDropRestoredWrites` (`catalogRuntime/restoredWrites.ts`) 로 …」 — **Why (2026-11-11 사용자 보고 · 결정)**: 바꿨다가 원래 값으로 되돌려도 자기 값이 남아 instance Overrides 에 이력이 남았다. 원본에 적힌 값과만 비교하면 팔레트 컴포넌트 (값이 rule 에서 옴) 가 고쳐지지 않아 「보이던 값」 기준을 골랐다.
- 「미리보기는 끌기가 끝난 뒤 다시 걸리지 않는다 — 섹션이 프레임에 미룬 미리보기는 host `previewEpoch` (확정 · `cancelPreview` 마다 증가) 가 바뀌었으면 버리고, host 는 `root.previewing(id)` 인 record 의 기록만 이어받는다.」 — **Why (2026-10-19)**: 마지막 이동과 놓기가 한 프레임에 오면 확정 · 해제 뒤 미뤄 둔 미리보기가 다시 걸렸고, 확정 없이 끝난 끌기의 키가 다음 끌기에 섞였다 (code-review 후보 → 테스트 재현).
