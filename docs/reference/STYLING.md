# 스타일 수정 위치와 CSS 생성

Builder에서 편집 도구로 쓰는 버튼과 사용자가 캔버스에 배치한 버튼은 서로 다른 스타일을 사용한다. 먼저 변경할 화면을 고른다.

| 대상                            | 수정 위치                                                                                                                                                              | 확인할 화면                                                                                |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Builder 패널·도구 모음·편집기   | 해당 패널의 CSS 또는 [Builder 공통 스타일](../../apps/builder/src/builder/styles/index.css)의 레이아웃·모듈                                                            | Builder에서 해당 화면을 열고 밝은 테마와 어두운 테마로 확인                                |
| 사용자가 문서에 배치한 컴포넌트 | [Catalog 규칙](../../packages/shared/src/catalog/generated/componentRulesTable.ts)과 [디자인 시스템 토큰](../../packages/shared/src/catalog/designSystem/spectrum2.ts) | 같은 테마·크기·상태의 Canvas와 Preview를 대조하고 배포 화면에 영향이 있으면 Publish도 확인 |
| Publish 앱 자체의 탐색·외곽 UI  | [Publish 앱](../../apps/publish/src/App.tsx)과 [기본 스타일](../../apps/publish/src/styles/publish-base.css)                                                           | Publish에서 해당 화면 확인                                                                 |

## Builder 편집 도구

[앱 CSS 진입점](../../apps/builder/src/index.css)에서 레이어 순서를 선언하고 Tailwind CSS v4를 `@import "tailwindcss"`로 한 번 불러온다. [PostCSS 설정](../../apps/builder/postcss.config.js)은 `@tailwindcss/postcss`와 `autoprefixer`를 사용한다. 패널별 CSS에 Tailwind를 다시 불러오거나 이전 버전의 `@tailwind` 지시문을 추가하지 않는다.

- TSX에서는 역할이 드러나는 클래스 이름을 사용한다. 공통 스타일은 기존 ITCSS 레이어에 두고, 패널 전용 선택자는 해당 패널 안으로 범위를 제한한다. 반응형 스타일은 좁은 화면부터 작성한다.
- [Builder 테마](../../apps/builder/src/builder/styles/builder-theme.css)는 [밝게·어둡게·자동 설정](../../apps/builder/src/stores/uiStore.ts)을 따른다. [Builder 토큰](../../packages/shared/src/components/styles/theme/builder-system.css)에서 패널 표면은 `--chrome-surface`, 본문은 `--fg`, 일반 컨트롤 높이는 `--control-size`를 사용한다.

## 문서 컴포넌트

Canvas(Skia)와 Preview·Publish(DOM)는 [같은 시각 규칙(D3)](../../.claude/rules/ssot-hierarchy.md)을 사용한다. `generated/componentRulesTable.ts`는 직접 편집하는 원본이다. 해당 항목이 [별도 규칙](../../packages/shared/src/catalog/rule/)을 가져오면 그 파일을 수정한다.

Canvas는 실행 중에 규칙을 읽는다. 기본 디자인 시스템의 DOM 스타일은 [CSS 생성기](../../packages/rendering/scripts/generate-css.ts)가 파일로 만들므로, 아래에서 변경에 맞는 명령을 저장소 루트에서 실행한다.

| 변경 내용                                                                                       | 실행할 명령                                         |
| ----------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| CSS에 반영되는 컴포넌트 색·치수·구조·상태 또는 CSS 생성기                                       | `pnpm generate:css`                                 |
| 기본 테마의 [색상 정의](../../packages/rendering/src/primitives/colorAliases.ts)나 공통 토큰 값 | `pnpm build:specs`로 테마 색·팔레트·CSS를 함께 생성 |
| Skia만 읽는 값 또는 Builder 패널 CSS                                                            | 별도 생성 작업 없음                                 |

[생성된 CSS](../../packages/shared/src/components/styles/generated/)는 직접 편집하지 않는다. `pnpm -F @composition/rendering validate:sync`로 저장된 CSS가 생성 결과와 일치하는지 확인한다. 세부 조건은 [스타일 생성 규칙](../../.claude/skills/composition-patterns/rules/spec-build-sync.md)을 따른다.
