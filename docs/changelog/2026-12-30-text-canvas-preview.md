## [글자 정렬 · 고정폭 글꼴 · 잘림이 Canvas 와 Preview 에서 같음 — 측정과 그리기의 줄 계산 공유] - 2026-12-30

### Changed

- **여러 줄이 된 Button · Link button 의 글자는 S2 처럼 왼쪽에서 시작한다**
  - **Why**: Preview 만 브라우저 기본값 (가운데) 이었다. S2 `Button.tsx` 는 `textAlign: 'start'`.

### Fixed

- **고정폭 글꼴이 Canvas 에서 기본 글꼴로 보이던 것 — 두 화면 모두 Source Code Pro**
  - 위치: `packages/rendering/src/primitives/spectrumFonts.ts` `withSpectrumCodeFamily`
- **좁은 Select · Cascader 의 값이 화살표를 덮던 것, 좁은 Filter bar · Event calendar 의 넘치는 글자**
- **`word-break: break-all` 의 줄 수와 최소 폭, 「…」 로 줄인 글자의 자리, 입력칸 안내 문구의 밑줄**
- **좁은 Badge 를 편집하면 낱말이 쪼개지던 것**
