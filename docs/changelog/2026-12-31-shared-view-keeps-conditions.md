## [보기를 함께 쓰게 해도 상대 목록의 필터 조건이 사라지지 않음 — `catalogShareView` · `catalogJoinSharedView` · `catalogViewSharers`] - 2026-12-31

### Fixed

- **「이름 붙여 공유」 · 「함께 볼 목록」 으로 다른 목록을 넣으면 그 목록이 가진 조건이 알림 없이 버려지던 것**: 조건을 공유 보기로 옮긴다. 둘 다 가진 같은 조건은 하나만 남고, 되돌리기 한 번으로 돌아온다. 정렬은 공유 보기의 것을 쓰고 없으면 그 목록의 것을 쓴다.
- **차트 패널이 그 차트로 거르는 표를 「함께 볼 목록」 에 내던 것**: 같은 보기를 읽으면 차트가 자기를 거르므로 뺀다. 표 패널은 전부터 뺐다.
  - 위치: `apps/builder/src/builder/catalogRuntime/viewAuthoring.ts` · `CatalogFilterSection.tsx`
