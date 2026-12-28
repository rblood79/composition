## [Link 밑줄 · 버튼의 바깥 글꼴] - 2026-12-29

### Fixed

- **Link 에 지정한 밑줄 · 취소선을 Canvas 도 그립니다.** `quiet` 와 `standalone` 을 함께 켠 Link 와 Breadcrumb 안의 Link 는 선을 지정해도 Preview 에만 나왔습니다. 지정하지 않으면 지금처럼 선이 없습니다.
- **ToggleButton · ActionButton 의 글자가 바깥에 지정한 글꼴을 따릅니다.** 글꼴을 지정한 Frame 안에서 Button 만 그 글꼴을 따르고 두 버튼은 테마 글꼴로 남았습니다. ActionButton 의 개수 배지는 Canvas 와 Preview 가 서로 달랐습니다.
