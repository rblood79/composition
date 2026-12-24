## [Publish 를 Builder 와 다른 빌드로 — 방문자 첫 로드 −94 kB] - 2026-12-24

### Performance

- **Publish (`publish/index.html`) 의 첫 로드 JS 가 1,289,059 → 1,195,410 B gzip 으로 줄었습니다 (−93,649 B · −7.3%). 파일 146 → 63 개, 청크를 받아야 다음 청크를 알게 되는 단계 8 → 3.**
  - **Why**: Publish 가 Builder 빌드의 세 번째 진입이었습니다. tree-shaking 은 빌드 하나가 기준이라 Builder 가 쓰는 export 는 남고, Publish 가 barrel (`packages/rendering/src/index.ts` 등) 로 닿는 모듈은 Publish 청크에 들어갔습니다 — Skia 그리기 (`skiaPrimitives.ts`) · CSS 생성기 (`CSSGenerator.ts`) · RAC drag · virtualizer 가 방문자 첫 로드에 실렸습니다.
  - 이제 Publish 는 자기 빌드 (`apps/builder/vite.publish.config.ts`) 입니다. Builder 빌드 다음에 돌아 같은 `dist` 에 더합니다. 진입 HTML · 주소 (`<base>publish/`) · 출력 위치 (`dist/publish/index.html` · `dist/assets`) 는 ADR-305 Decision 6 그대로입니다.
  - 진입 (`src/publish/main.tsx`) 이 앱을 정적으로 싣습니다 — 앱의 CSS 가 진입 HTML 의 `<link>` 로 실립니다 (전에는 앱 청크가 온 뒤).
  - Builder 초기 JS 1,812,786 → 1,811,985 B · Preview 초기 JS 751,076 → 750,955 B (둘 다 줄어든 쪽).
  - 위치: `apps/builder/vite.publish.config.ts` · `vite.shared.ts` (두 빌드가 같이 쓰는 base · alias · RAC 문자열 범위 · modulepreload 정책) · `vite.config.ts` · `package.json` `build`

### Fixed

- **번들 측정 스크립트가 Preview 초기 JS 를 적게 세던 것을 고쳤습니다 (336,657 B 로 기록 — 실제 751,076 B).** `adr209-bundle-closure.mjs` 가 `/* empty css */import"./x.js"` 형태의 import 를 놓쳐, 그 청크와 그 아래 전부가 초기 집합에서 빠졌습니다. 이 스크립트로 적은 옛 Preview 초기 JS 값 (배포 기록 · ADR-305 · ADR-335 의 Preview 수치) 은 적게 셌을 수 있습니다 — 빠지는 양은 그 빌드의 청크 그래프마다 다릅니다.
- **같은 스크립트의 lazy · `--family` 표식이 `dist/assets` 전체가 아니라 그 진입이 닿는 청크에서만 찾습니다.** `dist` 에 두 빌드의 청크가 같이 있어, 폴더 전체에서 찾으면 다른 빌드의 같은 이름 청크까지 합산합니다.
- **`pnpm perf:build-dist` 가 Publish 도 빌드합니다.** Builder 빌드만 돌리면 dist 에 Publish 가 없고, 하니스 서버 (`perfDist.mjs`) 가 `publish/` 요청을 Builder 문서로 돌려줘 Publish 를 재는 하니스가 이유 없이 시간 초과합니다. 서버는 이제 그 요청에 404 와 다시 빌드하라는 문구를 냅니다.

### Tests

- `apps/builder/src/publish/__tests__/publishBuild.static.test.ts` — Builder 빌드의 진입은 둘 (`index.html` · `preview.html`), Publish 빌드의 진입은 하나, 같은 base · 같은 `dist` · `emptyOutDir: false`, `build` 스크립트의 순서.
- 실행 확인: 팔레트 148 개 컴포넌트를 넣은 프로젝트 파일 하나를 변경 전 · 후 빌드의 Publish 에 넣어 대조 — 28 화면 (본문 + overlay 13 × light · dark) 요소 차이 0, 전체 페이지 화면 픽셀 차이 0. 남은 style 차이는 React 생성 id 이름과 Gantt 오늘 선의 시간 경과분.
