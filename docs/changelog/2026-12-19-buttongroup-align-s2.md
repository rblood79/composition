## [ButtonGroup 의 Align 이 S2 와 같게 동작] - 2026-12-19

### Fixed

- 세로 ButtonGroup 에서 Align (Start · Center · End) 이 Canvas 와 Preview 둘 다 효과가 없었습니다. 이제 S2 처럼 버튼이 왼쪽 · 가운데 · 오른쪽에 놓입니다.

### Changed

- 가로 ButtonGroup 은 S2 처럼 Align 을 읽지 않습니다. 묶음의 폭을 넓힌 뒤 Align 으로 버튼을 옮기던 화면은 왼쪽 정렬이 됩니다.
- Dialog · Sheet 의 버튼 묶음은 S2 Dialog 처럼 묶음 자체가 오른쪽에 놓입니다 (`margin-left: auto`). 보이는 자리는 전과 같고, 직접 넣은 ButtonGroup 도 오른쪽에 놓입니다.
