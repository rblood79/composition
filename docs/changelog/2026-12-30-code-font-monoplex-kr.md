## [고정폭 글꼴이 저장소의 Monoplex KR 이 되어 폐쇄망에서도 그려진다 — code font as a shipped file] - 2026-12-30

### Changed

- **Code · Kbd · OTP input 과 글꼴 「Monospace」 가 Monoplex KR 로 그려진다** — Canvas · Preview · Publish 모두, 한 벌 셋 (Spectrum 2 · shadcn · X) 모두. 한글도 고정폭이다 (영문의 두 배 폭). 글꼴 파일은 저장소에 있어 인터넷이 없어도 나온다
  - **Why**: 코드 글꼴 `source-code-pro` 는 Adobe 서버에만 있어, 폐쇄망에서는 본문 글꼴로 그려졌다. 제품에 고정폭 글꼴 파일이 하나도 없었고, Source Code Pro 에는 한글이 없다 (사용자 결정 2026-12-30 「빌더의 monospace 기본폰트는 Monoplex KR」 — 2026-12-22 의 「Source Code Pro」 를 대신한다)
  - 달라지는 모양: 영문 · 숫자가 약 12% 좁아지고 (글자 폭 0.6 → 0.528 em), 그 안의 한글은 Pretendard 가 아니라 Monoplex KR 의 한글이다
  - **굵게는 없다** — Regular 하나만 싣는다 (사용자 결정 「Regular 하나로 적용해」). 고정폭 글자에 굵게를 정해도 Canvas · Preview · Publish 모두 보통 굵기로 그리고, 굵기 목록에는 Regular 만 나온다. Monoplex KR 에 없는 글자 (그리스 문자 · 가나 · 일부 기호) 는 기본 글꼴이 그리므로 굵게가 그대로 보인다 — 세 쪽 모두. 전에 Source Code Pro 에서 700 을 정한 글자는 보통 굵기가 된다
  - 위치: `packages/rendering/src/primitives/codeFont.ts` (정의 한 곳 — 이름 · 파일 · `@font-face` · Canvas 가 청할 굵기) · `apps/builder/public/fonts/MonoplexKR-Regular.woff2` · `.ttf` · `MonoplexKR-LICENSE.txt` (OFL 1.1 원문) · `componentRulesTable.ts` Code · Kbd · 생성 `Code.css` · `Kbd.css` · `OtpInput.css` · `loadCustomFontsToSkia.ts` (Canvas 가 문서가 쓸 때 ttf 를 받는다) · `fonts/builtinFonts.ts` (Builder · Preview 의 선언) · `apps/publish/src/App.tsx` (Publish 의 선언) · `nodeRendererText.ts` (굵은 face 가 없는 글꼴에 굵게를 합성하지 않는다) · `catalogFontUse.ts` (값이 있는 OTP input 이 Canvas 에 그 글꼴을 청한다 — 전에는 Code · Kbd 가 같이 있어야 Canvas 의 OTP 숫자가 코드 글꼴이었다)
  - 남은 것: Publish 는 열 때 Google Fonts 를 한 번 부르고, 글꼴 목록의 Adobe Clean Spectrum 은 Adobe 서버에서만 온다 — ADR-356 의 서체 단계가 없앤다 (같은 날 반영: `2026-12-30-no-outside-font-requests.md`)
