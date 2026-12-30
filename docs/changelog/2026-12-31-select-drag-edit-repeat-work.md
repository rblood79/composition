## [요소를 고르고 끌고 편집할 때 되풀이하던 계산을 줄임 — `settled` · `reads_area_height` · `catalogReorderPlaces`] - 2026-12-31

### Performance

- **편집**: 요소 하나를 고칠 때 페이지 전체를 두 번 배치하던 것을 한 번으로 줄였다 (60개 요소 문서의 배치 계산 1,891 → 976 회). 높이가 다른 카드가 한 줄에 선 문서에서는 건드리지 않은 카드를 다시 풀지 않는다 (9,351 → 3,333 회).
  - 위치: `packages/engine/src/tree.rs`
- **고르기**: 순서 바꾸기 · 복제 메뉴가 형제 요소를 전부 읽지 않는다. 형제가 많아도 읽는 양이 같다.
  - 위치: `apps/builder/src/builder/catalogRuntime/insertParent.ts` · `packages/shared/src/catalog/commands/collections.ts` · `CatalogPropertiesPanel.runtime.ts`
- **끌기**: 끄는 동안 상자 모양을 한 번만 읽는다 (포인터가 움직일 때마다 다시 만들었다).
  - 위치: `apps/builder/src/builder/catalogRuntime/canvasGesture.ts`
