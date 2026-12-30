## [터치로 톡 친 차트의 툴팁이 남고, 키보드로 화면 밖 Gantt 막대에 가도 툴팁이 보임 — `useTouchPoint` · `GanttFocusTooltip`] - 2026-12-30

### Fixed

- **터치 화면에서 차트를 톡 치면 손을 떼는 순간 툴팁과 강조가 사라지던 것**
  - 톡 친 자리를 가리킨 채로 둔다. 그림 밖을 누르거나 빈 자리를 치면 지우고 (선택 · 고정을 켠 차트도 같다), 화면을 미는 손짓에는 남지 않는다.
  - 위치: `packages/shared/src/components/chart/useTouchPoint.ts` · `chartTargets.tsx` · `source/useLargePointing.tsx`
- **키보드로 화면 밖의 Gantt 막대에 가면 표가 스크롤되면서 툴팁이 닫히던 것**
  - 스크롤이 멎으면 그 막대 옆에 한 번 다시 연다. 그 뒤의 스크롤 · Escape 에는 닫힌다.
  - 위치: `packages/shared/src/catalog/runtime/ganttSpotlight.ts`

### Performance

- **점이 2,000개인 차트를 가리킬 때 밀리던 것**: CPU 4배 감속에서 프레임 p95 33 → 16.7ms. 표식이 200개를 넘는 차트는 전환 없이 바로 흐려진다.
  - 위치: `packages/shared/src/components/chart/svgDecorations.tsx` (`CrowdedMarks`)
- **Publish 가 받는 코드 감소**: 브라우저가 배치하는 화면에 필요 없는 엔진 배치 코드를 뺐다. 전체 팔레트 1,482,075 B(한도 1,484,059 B), 단순 문서 569,221 B(약 11 kB 감소).
  - 위치: `packages/shared/src/catalog/runtime/rootLayoutSource.ts` · `domOnlyLayoutTree.ts` · `apps/builder/vite.publishDefinitions.ts`
