## [레이아웃 프리셋 재배치 — 내용을 유지한 채 배치만 바꾼다] - 2026-12-31

### Added

- **레이아웃 프리셋을 바꾸면 이름이 같은 Slot은 내용을 유지하고 자리와 크기만 새 프리셋을 따른다** — 「적용 방식」의 기본값이 「재배치」이고, 「덮어쓰기」와 「병합」은 그대로 고를 수 있다
  - **Why**: 덮어쓰기는 Slot에 직접 넣은 요소를 지우고, 병합은 있던 Slot을 옛 자리에 남겨 배치가 섞였다. 이름이 모두 같으면 병합은 아무 일도 하지 않았다
  - 새 프리셋에 자리가 없는 Slot에 내용이 있으면 따로 유지할지, 어느 Slot으로 옮길지 묻는다. 옮기면 페이지 내용에 가려지는 Slot은 선택지에서 뺀다
  - 프리셋이 넣어 둔 부품을 고치지 않았으면 빈 Slot으로 보고 새 프리셋의 부품으로 바꾼다. 사용자가 바꾼 색과 안쪽 배치는 남는다
  - 위치: `apps/builder/src/builder/catalogRuntime/layoutPreset.ts` · `packages/shared/src/catalog/commands/project.ts` · `apps/builder/src/builder/panels/properties/editors/LayoutPresetSelector/`

### Changed

- **재배치는 물을 것이 없으면 확인 창 없이 바로 적용한다** — 한 번에 되돌릴 수 있다. 덮어쓰기는 지금처럼 먼저 확인한다
