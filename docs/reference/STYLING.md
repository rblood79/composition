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
- 패널에 아이콘만 있는 버튼을 넣을 때는 [ActionIconButton](../../apps/builder/src/builder/components/ui/ActionIconButton.tsx)을 쓴다. 선택 상태를 유지하는 버튼은 같은 파일의 `ActionIconToggleButton`을 쓴다. 두 경우 모두 버튼에 접근 가능한 이름을 준다.

## CSS 로드 경로와 레이어 순서

[ADR-305](../adr/completed/305-builder-chrome-component-css-separation.md)에 따라 Builder와 사용자 페이지가 각자 위젯 스타일과 테마를 불러온다. 같은 React Aria 클래스 이름을 사용하더라도 수정할 CSS 파일은 화면에 따라 달라진다.

| 화면            | 진입점과 스타일                                                                                                                                                                                                                                                                                                                                                     | 먼저 선언한 레이어부터                                                                                              |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Builder         | [main.tsx](../../apps/builder/src/main.tsx)가 [앱 CSS](../../apps/builder/src/index.css)와 [편집 도구용 위젯 CSS](../../apps/builder/src/builder/styles/widgets/index.css)를 불러온다. 앱 CSS에서 Builder 테마와 공통 레이아웃·모듈을 불러온다.                                                                                                                     | `theme` → `dashboard` → `base` → `preview-system` → `components` → `shared-tokens` → `builder-system` → `utilities` |
| Preview·Publish | [Preview 진입점](../../apps/builder/src/preview/index.tsx)과 [Publish 스타일](../../apps/publish/src/styles/index.css)은 [컴포넌트 CSS](../../packages/shared/src/components/styles/index.css)를 공유한다. 여기서 [사용자 테마](../../packages/shared/src/components/theme-preview.css), 치수 토큰을 불러온 뒤 수동 CSS와 생성 CSS를 선언된 순서대로 섞어 불러온다. | `preview-system` → `shared-tokens` → `builder-system` → `components` → `utilities`                                  |

- 일반 선언은 뒤에 선언한 레이어가 앞선 레이어보다 우선한다. 레이어 밖의 일반 선언은 모든 레이어의 일반 선언보다 우선한다. 같은 레이어에서 선택자 우선순위도 같다면 뒤에 불러온 규칙이 적용된다. 레이어 이름이 순서에 들어 있어도 해당 테마를 두 화면에 모두 불러오는 것은 아니다.
- 사용자 컴포넌트의 CSS는 컴포넌트 TSX에서 다시 가져오지 않는다. [수동 Button.css](../../packages/shared/src/components/styles/Button.css)의 버튼 선택자는 `data-catalog-id`가 있는 노드를 제외한다. 문서에 배치한 버튼을 확인할 때는 [생성된 Button.css](../../packages/shared/src/components/styles/generated/Button.css)와 아래의 디자인 시스템별 스타일을 살펴본다.
- Builder 위젯에는 [Builder 토큰 규칙](../../.claude/rules/css-tokens.md)을 적용한다. 사용자 컴포넌트의 `--catalog-token-*` 값은 사용자 페이지에서 읽는다. 공통 팔레트는 [ADR-191](../adr/completed/191-tailwind-theme-single-source-palette.md)에 따라 생성한다. `pnpm test:css-boundary`로 Builder가 사용자 컴포넌트 시트를 가져오지 않는지 검사할 수 있다.

## 문서 컴포넌트

Canvas(Skia)와 Preview·Publish(DOM)는 [같은 시각 규칙(D3)](../../.claude/rules/ssot-hierarchy.md)을 사용한다. 먼저 문서 테마에서 어떤 디자인 시스템을 선택했는지 확인한다.

- **Spectrum 2**(`spectrum2`)가 기본값이다. `generated/componentRulesTable.ts`는 직접 편집하는 원본이다. 해당 항목이 [별도 규칙](../../packages/shared/src/catalog/rule/)을 가져오면 그 파일을 수정한다.
- **[shadcn/ui](../../packages/shared/src/catalog/designSystem/shadcn/index.ts)**(`shadcn`)와 **[X](../../packages/shared/src/catalog/designSystem/formula/index.ts)**(`formula`)는 각각 토큰과 컴포넌트별 규칙을 제공한다. 프로젝트에 저장한 디자인 시스템도 해당 정의에서 토큰과 교체 규칙을 확인한다. 교체할 수 있는 컴포넌트는 [교체 제한](../../packages/shared/src/catalog/designSystem/replacement.ts)을 따른다.
- **실행 중**에는 [활성 디자인 시스템](../../packages/shared/src/catalog/designSystem/active.ts)의 규칙을 읽는다. 파생 값을 캐시할 때는 `activeDesignSystemKey()`를 사용한다. [Publish](../../apps/publish/src/openProject.ts)는 문서에 필요한 정의만 설치할 수 있어, 같은 디자인 시스템에서도 읽을 수 있는 규칙의 범위가 다를 수 있다.

### 기본 CSS 생성

기본 디자인 시스템의 DOM 스타일은 [CSS 생성기](../../packages/rendering/scripts/generate-css.ts)가 파일로 만든다. 변경에 맞는 명령을 저장소 루트에서 실행한다.

| 변경 내용                                                                                       | 실행할 명령                                         |
| ----------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| CSS에 반영되는 컴포넌트 색·치수·구조·상태 또는 CSS 생성기                                       | `pnpm generate:css`                                 |
| 기본 테마의 [색상 정의](../../packages/rendering/src/primitives/colorAliases.ts)나 공통 토큰 값 | `pnpm build:specs`로 테마 색·팔레트·CSS를 함께 생성 |
| Skia만 읽는 값 또는 Builder 패널 CSS                                                            | 별도 생성 작업 없음                                 |

[생성된 CSS](../../packages/shared/src/components/styles/generated/)는 직접 편집하지 않는다. `pnpm -F @composition/rendering validate:sync`로 저장된 CSS가 생성 결과와 일치하는지 확인한다. 세부 조건은 [스타일 생성 규칙](../../.claude/skills/composition-patterns/rules/spec-build-sync.md)을 따른다.

### 테마를 바꿨을 때 확인할 항목

1. 기본값 이외의 디자인 시스템은 [Builder](../../apps/builder/src/builder/catalogRuntime/designSystem.ts)가 수동 CSS와 생성 CSS를 기존 가져오기 순서대로 묶어 준비한다. Preview에는 준비된 정의와 CSS를 보내고, 게시 파일에는 활성 디자인 시스템의 정의·버전·CSS를 넣는다.
2. Preview·Publish의 [시트 교체 함수](../../packages/shared/src/catalog/runtime/designSystemCss.dom.ts)는 기본 시트를 비활성화하고 `#catalog-design-system-components`를 사용한다. 기본값으로 돌아가면 이 요소를 지우고 기본 시트를 다시 켠다. 선택한 디자인 시스템의 CSS가 없으면 콘솔에 경고를 남기고 기본 시트를 사용한다.
3. 색이나 치수만 예상과 다르면 [테마 적용 함수](../../packages/shared/src/catalog/runtime/domView.runtime.ts)가 기록한 `#runtime-theme-vars`와 루트의 `data-theme` 속성을 확인한다. Publish의 [기본 스타일](../../apps/publish/src/publishBaseStyles.ts)은 디자인 시스템을 전환해도 유지되도록 별도로 삽입한다.
