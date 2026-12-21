## [테마를 X 로 하면 Preview · Publish 의 표가 끝없이 늘어나던 것] - 2026-12-21

### Fixed

- **테마의 디자인 시스템이 X (formula) 같은 다른 한 벌이면 Preview · Publish 의 가상 스크롤 표 (Gantt 트리 포함) 가 0.5초마다 수백 px 씩 아래로 계속 길어졌다** — Why: 디자인 시스템이 기본 한 벌이 아니면 `applyDesignSystemCss` 가 컴포넌트 번들 시트를 통째로 끄고 그 한 벌의 번들로 바꾼다. Publish 의 reset (`* { box-sizing: border-box }` · body 행간 등) 이 같은 시트 안에 있어 같이 꺼졌고, 행 (`border-bottom: 1px`) 이 `content-box` 가 되어 RAC 가 잰 높이에 1px 이 매번 더해졌다. reset 을 번들과 다른 시트 (`apps/publish/src/styles/publish-base.css` — `publishBaseStyles.ts` 가 싣는다) 로 옮겼다. 기본 한 벌에서는 달라지는 것이 없다
