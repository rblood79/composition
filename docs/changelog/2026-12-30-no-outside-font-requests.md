## [게시 화면이 글꼴을 받으러 다른 서버에 가지 않는다 — fonts only from the app's own files] - 2026-12-30

### Changed

- **게시 화면과 Builder 가 쓰는 글꼴이 모두 저장소의 파일이다** — 인터넷이 없는 곳에서도 요청이 나가지 않고 같은 모양으로 그려진다 (ADR-356 Phase 1)
  - **Why**: 게시 화면은 열 때마다 Google Fonts 를 불렀고, 글꼴 목록의 Adobe Clean Spectrum 과 일본어 · 중국어 문서의 글꼴은 Adobe 서버에서만 왔다. 1차 고객 대부분이 폐쇄망이다
  - 게시 화면의 Inter 가 인터넷 없이도 나온다. 전에는 받지 못하면 기본 글꼴로 바뀌어 줄바꿈까지 달라졌다
  - 기본 글꼴 Pretendard 를 Canvas · Preview · 게시 화면이 한 파일 (가변) 로 읽는다. 전에는 게시 화면만 굵기별 파일이라 550 같은 중간 굵기의 줄바꿈이 Canvas 와 달랐다
  - 받는 양: 보통 굵기만 쓰던 화면은 글꼴이 0.77 → 2.06 MB 로 늘고, 굵기를 셋 이상 쓰는 화면은 줄어든다. 글자가 처음 보이는 시각은 그대로다
  - 위치: `packages/rendering/src/primitives/builtinFonts.ts` (서체 정의) · `packages/shared/src/catalog/runtime/fontDefaults.ts` `catalogFontCss` (Builder · Preview · Publish 의 한 시트) · `apps/publish/src/App.tsx` · `loadCustomFontsToSkia.ts` · `apps/builder/public/fonts/` (Pretendard · Inter 의 라이선스 원문 추가)

### Fixed

- 글꼴 칸이 고른 「Monospace」 라는 이름을 운영체제의 Courier 로 보이던 것 — 문서가 그리는 Monoplex KR 로 보인다 (`FontFamilyPicker.tsx`)

### Removed

- **글꼴 목록의 「Adobe Clean Spectrum」** — 이 글꼴을 고른 글자는 기본 글꼴로 그려진다. 저장된 값은 바꾸지 않는다 (사용자 결정 2026-12-30)
- **일본어 · 중국어 문서의 전용 글꼴** — 언어가 달라도 기본 글꼴로 그린다. Pretendard 에 없는 한자는 보는 기기의 글꼴이 그린다. `lang` 과 언어 설정은 그대로다 (사용자 결정 2026-12-30)
- 옛 데이터 연결의 표본 주소 이름 `JSONPLACEHOLDER` · `DUMMYJSON`
