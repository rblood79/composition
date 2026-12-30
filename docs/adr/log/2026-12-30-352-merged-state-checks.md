- 2026-12-30 — ADR-352: main 과 합친 상태를 클라우드 컨테이너 (Linux) 에서 확인했다. type-check 6/6, 단위 (builder 13,863 · shared 5,076 · rendering 4,491 · publish 124) 와 chart · chart-a11y 브라우저 1,625 (부하 때 1건 실패, 단독 2회 통과), `codex:preflight` 13/13, 전체 팔레트 Publish 1,482,471 B (한도까지 1,588 B). 톡 친 차트를 방향키로 가리킬 때 마우스 움직임에 툴팁이 닫히던 것을 고쳤다. `perf-ratchet` (로컬 라이선스 세션 없음) · g3 시각 비교 · 실제 Builder 확인은 하지 않았다. G7 은 열림 — 닫힘은 사용자 확인 대기.

## 고른 표식으로 목록 거르기 (2026-12-30, 사용자 결정: 고른 값 방식)

- 선택 key 는 표식 이름이라 목록 조건이 필드 값과 비교하지 못했다. Chart 상태 `selectedValues` (차원 값, 관찰만) 를 더하고 「이 컨트롤로 거르기」의 Chart 가 그 상태를 따른다. 저장 계약 번호 (120) 는 올리지 않았다 — 기존 문서의 모양은 바뀌지 않고 `stateVariable.source.prop` 의 값이 하나 는다.
- 시험: `adr352Range.browser.test.tsx` (고른 점 → 날짜 값) · `adr284Authoring.test.tsx` (연결 · 날짜 거르기 · Code view).
- 대량 파일 (`dataAsset`) 은 행을 넘겨받지 않아 고른 값이 비어 거르지 않는다.
