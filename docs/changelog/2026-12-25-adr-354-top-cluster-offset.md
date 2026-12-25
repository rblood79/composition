## [위쪽 패널 묶음에 남은 옛 이동값이 높이 조절을 막지 않습니다 — ADR-354 (stale top offset)] - 2026-12-25

### Fixed

- **위쪽 zone 의 패널 묶음은 저장 배치에 y 이동값이 남아 있어도 같은 만큼 늘어납니다.** 위쪽 묶음은 늘 줄의 위 끝에 서므로, 늘릴 수 있는 높이에서 그 값을 빼지 않습니다.
  - 위치: `apps/builder/src/builder/layout/panelWorkspacePolicyV4.ts`
