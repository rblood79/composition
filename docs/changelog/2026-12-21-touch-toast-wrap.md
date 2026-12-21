## [Toast 본문이 터치 크기에서 버튼만 둘째 줄로 밀리던 것 — flex 줄 수집의 f32 누적 오차 허용] - 2026-12-21

### Fixed

- **flex-wrap 줄 수집**: 컨테이너 폭이 자식 max-content 의 합 (fit-content) 일 때, 같은 합을 다른 순서로 더한 값이 f32 로 1 ulp (1.5e-5px) 크게 나와 한 줄에 맞는 항목이 둘째 줄로 밀렸다. Toast 본문 (제목 + 버튼, 터치 글자 크기) 이 Canvas 에서만 두 줄 (94px) 이 됐고 Preview · Publish 는 한 줄 (70px) 이었다. 초과 판정에 0.005px 허용치를 둔다 (`flex.rs` `WRAP_FIT_EPS` — Blink 의 1/64px 보다 작아 눈에 보이는 초과는 그대로 줄바꿈).
- 터치 비교 검사 397건이 모두 통과한다 (Toast 해소).
