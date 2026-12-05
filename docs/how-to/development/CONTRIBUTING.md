# 코딩 컨벤션

## 스타일링 가이드

스타일을 어디에서 고칠지는 화면의 소유자가 결정한다.

| 바꾸려는 대상                     | 수정 위치                                                                                                                                              | 확인할 화면                                         |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------- |
| Builder의 패널·도구 모음·편집기   | 해당 패널의 CSS 또는 `apps/builder/src/builder/styles/`의 ITCSS 레이어. TSX에서는 의미가 드러나는 클래스 이름을 쓰고, CSS에서 Builder 토큰을 사용한다. | 해당 Builder 화면                                   |
| 사용자가 문서에 배치하는 컴포넌트 | 치수·색·상태는 catalog rule 및 theme/tokens에서 수정한다. DOM에 생성되는 CSS가 달라지면 루트에서 `pnpm generate:css`를 실행한다.                       | 같은 상태의 Canvas와 Preview, 변경이 닿으면 Publish |
| Publish 앱의 탐색·외곽 UI         | `apps/publish/src/`의 해당 컴포넌트와 스타일                                                                                                           | Publish 화면                                        |

Builder 테마는 밝게·어둡게·자동 설정을 따르며 패널 CSS는 해당 테마 토큰을 소비한다. [Builder 스타일 진입점](../../../apps/builder/src/builder/styles/index.css) · [테마 설정](../../../apps/builder/src/stores/uiStore.ts)

Catalog의 `generated/componentRulesTable.ts`는 직접 편집하는 원본이며, 각 컴포넌트가 별도 rule 파일을 참조하면 그 파일을 고친다. 생성 CSS에는 생성 명령의 결과를 반영한다. [Catalog 시각 원본](../../../packages/shared/src/catalog/generated/componentRulesTable.ts) · [스타일 생성 규칙](../../../.claude/skills/composition-patterns/rules/spec-build-sync.md)

### Tailwind CSS v4 사용 규칙

#### 1. 버전 정보

- Tailwind CSS v4 사용
- PostCSS 플러그인: @tailwindcss/postcss

#### 2. CSS 파일 작성 규칙

```css
/* 올바른 사용 */
@import "tailwindcss";

/* 잘못된 사용 - 사용하지 않음 */
@tailwind base;
@tailwind components;
@tailwind utilities;
```

#### 3. PostCSS 설정

```javascript
// postcss.config.js
export default {
  plugins: {
    "@tailwindcss/postcss": {}, // tailwindcss가 아닌 @tailwindcss/postcss 사용
    autoprefixer: {},
  },
};
```

Builder 패널의 반응형 스타일은 모바일 우선으로 작성한다. 기존 클래스와 CSS 토큰을 재사용하고 중첩은 필요한 범위로 제한한다.
