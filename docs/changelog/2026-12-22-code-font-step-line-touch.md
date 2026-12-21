## [Code · Kbd 가 코드 글꼴로 그려지고 X 의 Step · Timeline 선이 터치에서 커진다 — S2 code font · device line lengths] - 2026-12-22

### Fixed

- **Code · Kbd 의 글자가 Canvas · Preview 모두 S2 코드 글꼴 (Source Code Pro) 로 그려진다** — 세 한 벌 (Spectrum 2 · shadcn · X) 모두. 굵기는 그대로 (Code 400 · Kbd 500)
  - **Why**: rule 이 번들에 없는 `JetBrains Mono` 를 적어 Canvas 는 본문 글꼴로 떨어졌고, DOM 은 그것에 맞추려고 `font-family: inherit` 로 본문 글꼴을 썼다. S2 코드 글꼴 (`source-code-pro` 400 · 700) 은 이미 두 consumer 가 읽어 들인다 (사용자 결정 2026-12-22 「Source Code Pro」)
  - 위치: `componentRulesTable.ts` Code · Kbd (variant `fontFamily` · root selector) · 생성 `Code.css` · `Kbd.css` · `document/ruleDefinition.ts` (variant 글꼴을 굵기처럼 정의의 `visual.fontFamily` 로 실어 Canvas 가 그 글꼴로 재고 · 받고 · 그린다 — 전에는 그리기만 variant 글꼴을 읽고 측정 · 글꼴 받기는 본문 글꼴이었다) · `catalogRuntime/canvasBinding.ts` (variant 가 글꼴을 정한 rule 의 `fontFamily` 를 Canvas 장면 검사가 받는다)
  - 코드 글꼴에 없는 글자 (한글 · 가나 · 한자) 는 두 consumer 모두 기본 글꼴 (Pretendard) 로 그린다 — DOM 목록이 `catalogCssFontFamily` 로 기본 글꼴을 generic 앞에 둔다. 직접 정한 글꼴처럼 사이트 언어 글꼴로 바꾸지 않으므로, ja · zh 사이트의 Code · Kbd 안 글자는 전처럼 언어 글꼴이 아니라 Pretendard 로 그려진다
- **한 벌 X 의 Step · Timeline 선이 터치 기기에서 글자와 같이 커진다** — 표식에서 선까지의 간격 (4) 과 선의 최소 길이 (16) 가 X 에서 기기 길이라 「Preview at touch size」 에서 커진다. 데스크톱 값과 기본 한 벌 · shadcn 은 바뀌지 않는다. 표식 그림은 고정 크기 그대로
  - **Why**: 두 값이 rule 밖 코드 상수 (`STEP_LAYOUT` · `TIMELINE_LAYOUT`) 라 한 벌이 바꿀 수 없었고 DOM 은 px 로 썼다. 이제 Step · TimelineItem 크기 칸 `trackGap` · `minTrack` 이 정본이고, Canvas 는 그 숫자로 선을 놓고 DOM 은 한 벌이 기기 길이로 적었으면 그 식으로 쓴다
  - 위치: `rule/stepList.ts` · `rule/timeline.ts` · `runtime/stepList.ts` · `runtime/timeline.ts` · `catalogRuntime/ruleShapes.ts` · `designSystem/formula/rules.ts`
