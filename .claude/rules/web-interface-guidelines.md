---
description: 웹 UI 구현과 리뷰에 적용하는 Vercel Web Interface Guidelines 기준 및 Composition 해석 경계
paths:
  - "apps/builder/src/builder/panels/**/*.tsx"
  - "apps/builder/src/builder/panels/**/*.css"
  - "apps/builder/src/builder/layout/**/*.tsx"
  - "apps/builder/src/preview/*.tsx"
  - "apps/builder/src/preview/catalog/*.tsx"
  - "apps/publish/src/**/*.tsx"
  - "apps/**/index.html"
  - "packages/shared/src/components/**/*.tsx"
  - "packages/shared/src/components/**/*.css"
  - "packages/rendering/src/renderers/CSSGenerator.ts"
  - "packages/rendering/scripts/generate-css.ts"
---

# Web Interface Guidelines

> **출처**: Vercel Labs
> [web-interface-guidelines/AGENTS.md](https://github.com/vercel-labs/web-interface-guidelines/blob/main/AGENTS.md),
> 2026-09-03 확인. 제작사 본문은 MIT License에 따라 skill reference 에 보관한다 (아래 §원문 기준선).
> 명시적인 UI 감사에서는 전역 `web-design-guidelines` skill이 지시하는 최신
> `command.md`를 다시 조회하고, 결과는 `file:line` 형식으로 보고한다.

## Composition 적용 경계

- 이 문서는 일반 웹 UI 기준선이다. 충돌 시 `AGENTS.md`, React Aria의 D1
  접근성 계약, `.claude/rules/ssot-hierarchy.md`, 관련 ADR과 도메인 rule이
  우선한다. 예외는 조용히 적용하지 말고 검증 근거와 함께 남긴다.
- Builder의 React Aria 컴포넌트에 일반론적인 keyboard handler나 ARIA를
  중복 구현하지 않는다. D1 DOM·focus·keyboard semantics는 React Aria가
  소유하고, 앱 코드는 조합과 접근 가능한 이름을 책임진다.
- URL 상태화는 공유·복원해야 하는 탐색 상태에 적용한다. transient selection,
  canvas gesture, drag presentation, 패널 내부 임시 상태를 자동으로 URL에
  올리지 않는다.
- `>50` 목록 가상화와 mutation `<500ms`는 측정·회귀 판단 기준이다. 기존
  virtualizer 경계와 실제 프로파일을 확인하며, 항목 수만으로 새 추상화를
  만들거나 timeout으로 성공·readiness를 가장하지 않는다.
- `touch-action: manipulation`과 drag의 `inert` 규칙은 일반 DOM control에
  적용한다. Canvas/Skia gesture surface는 기존 gesture·zoom·pointer 계약을
  먼저 확인한다.
- WCAG 2.1 AA를 필수 통과 기준으로 유지한다. APCA는 추가적인 대비 판단
  자료이며 WCAG 적합성을 대체하지 않는다.
- hit target 기준은 desktop `24px`, mobile `44px`이다. Builder의 28px dense
  control은 desktop 계약이며, publish/mobile surface에는 44px 기준을 적용한다.
  필드 안쪽 20px 단 (`css-tokens.md` §컨트롤 크기) 과 24px 기준의 관계는
  아직 정하지 않았다.
- 원문의 `truncate` · `min-w-0` 같은 이름은 CSS 동작을 가리킨다. 이
  저장소는 Tailwind 유틸을 인라인으로 쓰지 않으므로 시맨틱 클래스 + CSS 로
  같은 동작을 준다.
- 「native semantics 우선」 은 RAC 가 native 요소 (`button` · `input` …) 를
  그리는 것으로 충족한다 — 패널은 native 컨트롤을 직접 쓰지 않고 RAC 를
  거친다 (`panel-structure.md`).

## modern-web-guidance skill 적용 경계

전역 `modern-web-guidance` skill 은 자동 실행하지 않고 아래 범위에서만 조회한다 (사용자 결정 2026-12-13).

- **조회**: 빌더 chrome · 사용자 컴포넌트 CSS 의 플랫폼 기능 선택, Preview · Publish 결과물의 로드 성능, HTML sanitize, 날짜 · 시간대.
- **제외**: 사용자 컴포넌트의 DOM · 접근성 (D1 — 가이드가 native `<dialog>` · popover 를 권해도 RAC 를 바꾸지 않는다), 시각 값 (D3), Canvas/Skia.
- **브라우저**: Chrome + WebKit. Baseline Widely available 은 fallback 없이, 그보다 새 기능은 가이드의 fallback 을 따른다.
- 충돌 시 위 경계의 정본이 우선한다. 조회했으면 적용한 가이드 id 를 응답 끝에 밝힌다.

## 원문 기준선

Vercel 원문 (MUST/SHOULD/NEVER 목록 · MIT License) 은 [composition-patterns reference](../skills/composition-patterns/reference/web-interface-guidelines-vercel.md) 에 있다. 일반 웹 기준이라 여기 싣지 않는다 — UI 감사 · 접근성 리뷰 · 위 경계가 답하지 않는 질문에서 읽는다.
