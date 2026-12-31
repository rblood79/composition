## [위치를 정하지 않은 absolute 요소가 Canvas와 Preview에서 같은 자리에 있다] - 2026-12-31

### Fixed

- **가로·세로 배치나 grid 안에서 `absolute`로만 바꾼 요소가 Canvas에서 다른 자리에 그려지지 않는다**
  - **Why**: CSS는 혼자 있는 항목처럼 부모의 정렬 기준 자리에 두는데, 엔진은 어느 부모에서나 앞 요소 아래에 두었다. 페이지 본문의 제목이 Canvas에서는 맨 아래, Preview에서는 맨 위였다
- 위치: `packages/engine/src/tree.rs` (`static_alignment`)
