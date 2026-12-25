## [Publish 첫 로드에서 RAC 목록 · overlay 를 빼고, Builder · Preview 의 초기 번들을 되돌린다 — ADR-353 Phase 2 보강] - 2026-12-25

### Fixed

- **Builder 와 Preview 의 초기 번들이 Phase 2 (`8374a3497f`) 에서 커졌던 것을 되돌렸습니다** (gzip · 진입이 정적으로 닿는 JS): Builder 1,916,179 → 1,669,239 B (Phase 2 전 1,802,175 B) · Preview 1,063,536 → 107,831 B (Phase 2 전 704,245 B).
  - **Why**: Phase 2 가 전체 설치 모듈 (`domFullInstall`) 을 두 진입에 정적으로 import 했습니다. 두 진입은 DOM runtime 을 `import()` 로 늦게 받는데, 전체 설치가 그것을 진입의 정적 closure 로 끌어왔습니다. Phase 2 는 Publish 만 재서 놓쳤습니다.
  - 전체 설치 import 를 DOM runtime 을 늦게 받는 모듈로 옮겼습니다 (`apps/builder/src/preview/catalog/catalogPreviewApp.ts` · `builder/catalogRuntime/domBinding.ts`).

### Performance

- **Publish 의 첫 로드 JS 가 더 줄었습니다** (gzip): 글 · 그림 · 버튼 · 링크만 있는 문서 800,042 → 739,003 B (기준선 대비 −26.5 %), 폼 문서 940,478 → 936,279 B. 팔레트 148 종 문서가 끝까지 받는 양은 1,462,216 → 1,463,217 B 입니다 (기준선의 +2.5 % 그대로).
- **첫 화면** (Chrome 159 · Fast 4G · CPU 4 배 · HTTP/2 · cold · 3 회 중앙값, Phase 1 빌드와 같은 시점에 번갈아 두 번씩): 단순 문서 2,789 · 2,823 → 2,433 · 2,477 ms · 폼 문서 3,002 · 2,997 → 2,935 · 2,923 ms (여섯 회 모두 3 초 아래) · 팔레트 148 종 문서 4,570 · 4,744 → 4,686 · 4,649 ms (측정 폭 안).
  - **Why**: 모든 문서가 받는 청크에 RAC 의 Select · ListBox · Popover · Dialog · Menu · Slider 가 남아 있었습니다. Toast 가 쓰지 않으면서 다시 내보내던 공용 Button 이 RAC 의 Select context 를 정적으로 읽었고, picker 의 진행 표시가 RAC 를 root 로 import 했기 때문입니다.
  - `packages/shared/package.json` 에 `sideEffects` 를 선언했습니다 (전체 설치 모듈과 CSS 만 부수 효과) — 쓰지 않는 재수출이 번들에서 빠집니다.
  - picker 의 state context 와 carousel · password 의 버튼을 family 의 부품으로 읽습니다. Button 하나짜리 문서가 더 받는 것은 6 파일 4,045 B 입니다.
  - family 절반 이상이 같이 쓰는 RAC 모듈은 한 청크입니다 (`publish-rac-shared` · 43,670 B). 번들러에 맡기면 「그 모듈을 쓰는 family 의 집합」 마다 1 kB 가 안 되는 청크가 수십 개 생겨, 팔레트 148 종 문서가 받는 양이 허용 폭 (+3 %) 을 넘었습니다 (+3.5 %).
  - 위치: `packages/shared/package.json` · `packages/shared/src/catalog/runtime/domParts.ts` · `pickerSpinner.ts` · `dom/bindings.button.ts` · `packages/shared/src/components/Button.tsx` · `actionButtonGroupContext.ts` · `apps/builder/vite.publish.config.ts`

### Changed

- 새 조회 `catalogDomPartIfInstalled(key)` — family 가 설치되지 않았으면 `undefined` 를 돌려줍니다 (`catalogDomPart` 는 던집니다). 다른 family 의 존재에 적응만 하는 자리에 씁니다 (picker 가 없는 문서의 Button 은 Select 안일 수 없습니다).
- Chart · Disclosure · StepList 만 쓰는 문서는 RAC 공용 청크를 통째로 받아 묶기 전보다 42 kB, Tabs 만 쓰는 문서는 22 kB 더 받습니다. 어느 문서도 Phase 2 (`8374a3497f`) 보다 많이 받지는 않습니다.

### Tests

- `apps/builder/src/publish/__tests__/publishFirstLoad.build.test.ts` — 첫 로드에 RAC 의 목록 · overlay 컴포넌트가 없습니다 · Button 하나짜리 문서가 더 받는 모듈은 버튼의 것뿐입니다 · family 32 개가 더 받는 파일 수가 115 미만입니다 (지금 102, 묶음이 없으면 131).
- `publishBuild.static.test.ts` — 전체 설치 모듈은 진입이 아니라 DOM runtime 을 늦게 받는 모듈이 싣습니다 · shared 의 `sideEffects` 선언 · shared 의 모듈을 부수 효과로만 import 하는 자리는 선언된 모듈뿐입니다 (선언에 없으면 배포 빌드에서만 조용히 빠집니다) · Publish 의 청크 묶음은 셋입니다.
- 원복 확인: 일곱 가지를 하나씩 되돌리면 실패했습니다 (진입의 전체 설치 · `sideEffects` 선언 · picker 진행 표시의 RAC root import · Button 의 Select context · button binding 의 정적 import · RAC 공용 묶음 · 선언에 없는 부수 효과 import).
- 실행 확인 (배포 빌드): Builder 에서 13 종을 놓고 Preview 와 Publish 를 열어 같은 내용 (102 노드) 을 확인했고, 변경 전 빌드와 Chrome 159 · WebKit 27.2 에서 10 회씩 대조해 화면 캡처 320 장의 차이가 0 입니다. 표본 문서의 조작 (단순 1 · 폼 4 · 팔레트 148 종 문서 95) 에서 family 누락 0 · 오류 0.

### Notes

- 확정한 목표 (단순 문서 첫 로드 JS ≤ 704 kB) 까지 약 35 kB 가 남았습니다. 팔레트 148 종 문서의 허용 폭은 6.6 kB 남았습니다 — 받는 단위를 더 나누는 Phase 3 · 4 에서 다시 잽니다.
- 기록은 `docs/adr/design/353-publish-document-scoped-install-breakdown.md` §12.11.
