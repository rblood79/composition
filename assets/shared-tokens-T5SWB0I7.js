var e=`/* Shared Design Tokens - Used by both Builder and Preview
 * These tokens are fixed values and not customizable via AI Theme System.
 *
 * ADR-191 (2026-08-26): Tailwind 팔레트(--color-{family}-{step})는 이 파일에서 제거됨.
 *   정의 원천 = 설치된 tailwindcss/theme.css → generated/tailwind-palette.css (파생물).
 *   여기에는 semantic 계열(primary/error/info/success/warning/tertiary), base(black/white),
 *   custom 확장(zinc-850)처럼 Tailwind 가 정의하지 않는 토큰만 남긴다.
 */

@layer shared-tokens {
  :root {
    /* ADR-305 — 이 시트는 빌더 · 사용자 문서가 같이 싣는 중립 시트 (\`--*\` 만) 다. 문서 기본 글꼴 ·
     * 행간 (\`font-family\` · \`line-height\`) 은 각 문서의 테마 진입이 자기 시트로 싣는다:
     * 사용자 쪽 \`preview-root-typography.css\` · 빌더 쪽 \`apps/builder/src/builder/styles/builder-root-typography.css\`. */

    /* Typography Scale - Tailwind v4 표준 (고정값, AI 생성 불필요) */
    --icon-size: calc(var(--spacing-xl) * 1.125);
    /* Font Sizes */
    --text-2xs: 0.625rem;
    /* 10px */
    --text-xs: 0.75rem;
    /* 12px */
    --text-sm: 0.875rem;
    /* 14px */
    --text-base: 1rem;
    /* 16px */
    --text-lg: 1.125rem;
    /* 18px */
    --text-xl: 1.25rem;
    /* 20px */
    --text-2xl: 1.5rem;
    /* 24px */
    --text-3xl: 1.875rem;
    /* 30px */
    --text-4xl: 2.25rem;
    /* 36px */
    --text-5xl: 3rem;
    /* 48px */

    /* Line Heights (페어링) */
    --text-2xs--line-height: calc(1 / 0.625);
    --text-xs--line-height: calc(1 / 0.75);
    --text-sm--line-height: calc(1.25 / 0.875);
    --text-base--line-height: calc(1.5 / 1);
    --text-lg--line-height: calc(1.75 / 1.125);
    --text-xl--line-height: calc(1.75 / 1.25);
    --text-2xl--line-height: calc(2 / 1.5);
    --text-3xl--line-height: calc(2.25 / 1.875);
    --text-4xl--line-height: calc(2.5 / 2.25);
    --text-5xl--line-height: calc(3 / 3);

    /* Font Weights */
    --font-weight-thin: 100;
    --font-weight-light: 300;
    --font-weight-normal: 400;
    --font-weight-medium: 500;
    --font-weight-semibold: 600;
    --font-weight-bold: 700;
    --font-weight-extrabold: 800;

    /* Letter Spacing */
    --letter-spacing-tighter: -0.05em;
    --letter-spacing-tight: -0.025em;
    --letter-spacing-normal: 0em;
    --letter-spacing-wide: 0.025em;
    --letter-spacing-wider: 0.05em;

    /* Font Families (기본값, AI로 fontFamily만 커스터마이징 가능) */

    /* Spacing Scale - Tailwind v4 표준 (고정값, AI 생성 불필요) */
    --spacing-0: 0;
    --spacing: 0.25rem;
    --spacing-3xs: 0.0625rem;
    /* 1px */
    --spacing-2xs: 0.125rem;
    /* 2px */
    --spacing-xs: 0.25rem;
    /* 4px */
    --spacing-sm: 0.5rem;
    /* 8px */
    --spacing-md: 0.75rem;
    /* 12px */
    --spacing-lg: 1rem;
    /* 16px */
    --spacing-xl: 1.5rem;
    /* 24px */
    --spacing-2xl: 2rem;
    /* 32px */
    --spacing-3xl: 2.5rem;
    /* 40px */
    --spacing-4xl: 3rem;
    /* 48px */

    /* Border Radius - Tailwind v4 표준 (고정값, AI 생성 불필요) */
    --radius-none: 0px;
    /* 0px */
    --radius-xs: 0.125rem;
    /* 2px */
    --radius-sm: 0.25rem;
    /* 4px */
    --radius-md: 0.375rem;
    /* 6px */
    --radius-lg: 0.5rem;
    /* 8px */
    --radius-xl: 0.75rem;
    /* 12px */
    --radius-2xl: 1rem;
    /* 16px */
    --radius-3xl: 1.5rem;
    /* 24px */
    --radius-4xl: 2rem;
    /* 32px */
    --radius-full: 9999px;
    /* pill */

    /* Border width — ADR-227 Phase 3 테마 소유 축 (Skia 는 specs borderWidth 맵, 활성 테마가 둘 다 덮어쓴다) */
    --border-width-none: 0px;
    --border-width-thin: 1px;
    --border-width-thick: 2px;
    --border-width-hairline: 0.5px; /* RAC 레퍼런스 테마의 구분선 (ListBox — 2026-10-13) */

    /* Tracking - Tailwind v4 표준 (고정값, AI 생성 불필요) */
    --tracking-tighter: -0.05em;
    --tracking-tight: -0.025em;
    --tracking-normal: 0em;
    --tracking-wide: 0.025em;
    --tracking-wider: 0.05em;
    --tracking-widest: 0.1em;

    /* Leading - Tailwind v4 표준 (고정값, AI 생성 불필요) */
    --leading-tight: 1.25;
    --leading-snug: 1.375;
    --leading-normal: 1.5;
    --leading-relaxed: 1.625;
    --leading-loose: 2;

    /* Breakpoints - Tailwind v4 표준 (고정값, AI 생성 불필요) */
    --breakpoint-sm: 40rem;
    --breakpoint-md: 48rem;
    --breakpoint-lg: 64rem;
    --breakpoint-xl: 80rem;
    --breakpoint-2xl: 96rem;

    /* Container sizes - Tailwind v4 표준 (고정값, AI 생성 불필요) */
    --container-7xs: 8rem;
    --container-6xs: 10rem;
    --container-5xs: 12rem;
    --container-4xs: 14rem;
    --container-3xs: 16rem;
    --container-2xs: 18rem;
    --container-xs: 20rem;
    --container-sm: 24rem;
    --container-md: 28rem;
    --container-lg: 32rem;
    --container-xl: 36rem;
    --container-2xl: 42rem;
    --container-3xl: 48rem;
    --container-4xl: 56rem;
    --container-5xl: 64rem;
    --container-6xl: 72rem;
    --container-7xl: 80rem;

    /* Base Colors */
    --color-white: #fff;
    --color-black: #000;

    /* Primary Colors - Tailwind Blue (테마 기본 액센트) */
    --color-primary-50: var(--color-blue-50);
    --color-primary-100: var(--color-blue-100);
    --color-primary-200: var(--color-blue-200);
    --color-primary-300: var(--color-blue-300);
    --color-primary-400: var(--color-blue-400);
    --color-primary-500: var(--color-blue-500);
    --color-primary-600: var(--color-blue-600);
    --color-primary-700: var(--color-blue-700);
    --color-primary-800: var(--color-blue-800);
    --color-primary-900: var(--color-blue-900);
    --color-primary-950: var(--color-blue-950);

    /* Tailwind 팔레트 (--color-{family}-{step}) 는 여기 없다 — ADR-191:
     * generated/tailwind-palette.css 가 설치된 tailwindcss/theme.css 에서 파생한 유일한 정의.
     * 손으로 다시 적지 말 것 (재생성: pnpm generate:palette / 검증: pnpm validate:palette). */

    /* Status Colors — Tailwind 팔레트 alias (ADR-191 후속, 2026-08-27).
     * 예전엔 손으로 적은 hsl ramp 라 Skia(colors.ts: negative=red-500 / informative=blue-600 /
     * notice=orange-600 / positive=green-600)와 값이 달랐다. 이제 success→green / warning→orange /
     * error→red / info→blue 로 팔레트에 위임해 Builder Skia ↔ Preview DOM 이 같은 원천을 본다.
     * 단계 매핑 정본 검증: packages/specs/src/primitives/__tests__/semanticAlias.symmetry.test.ts */
    /* Success (Green) */
    --color-success-50: var(--color-green-50);
    --color-success-100: var(--color-green-100);
    --color-success-200: var(--color-green-200);
    --color-success-300: var(--color-green-300);
    --color-success-400: var(--color-green-400);
    --color-success-500: var(--color-green-500);
    --color-success-600: var(--color-green-600);
    --color-success-700: var(--color-green-700);
    --color-success-800: var(--color-green-800);
    --color-success-900: var(--color-green-900);
    --color-success-950: var(--color-green-950);

    /* Warning (Orange) */
    --color-warning-50: var(--color-orange-50);
    --color-warning-100: var(--color-orange-100);
    --color-warning-200: var(--color-orange-200);
    --color-warning-300: var(--color-orange-300);
    --color-warning-400: var(--color-orange-400);
    --color-warning-500: var(--color-orange-500);
    --color-warning-600: var(--color-orange-600);
    --color-warning-700: var(--color-orange-700);
    --color-warning-800: var(--color-orange-800);
    --color-warning-900: var(--color-orange-900);
    --color-warning-950: var(--color-orange-950);

    /* Error (Red) */
    --color-error-50: var(--color-red-50);
    --color-error-100: var(--color-red-100);
    --color-error-200: var(--color-red-200);
    --color-error-300: var(--color-red-300);
    --color-error-400: var(--color-red-400);
    --color-error-500: var(--color-red-500);
    --color-error-600: var(--color-red-600);
    --color-error-700: var(--color-red-700);
    --color-error-800: var(--color-red-800);
    --color-error-900: var(--color-red-900);
    --color-error-950: var(--color-red-950);

    /* Info (Blue) */
    --color-info-50: var(--color-blue-50);
    --color-info-100: var(--color-blue-100);
    --color-info-200: var(--color-blue-200);
    --color-info-300: var(--color-blue-300);
    --color-info-400: var(--color-blue-400);
    --color-info-500: var(--color-blue-500);
    --color-info-600: var(--color-blue-600);
    --color-info-700: var(--color-blue-700);
    --color-info-800: var(--color-blue-800);
    --color-info-900: var(--color-blue-900);
    --color-info-950: var(--color-blue-950);

    /* Tertiary Colors - Tailwind Purple */
    --color-tertiary-50: var(--color-purple-50);
    --color-tertiary-100: var(--color-purple-100);
    --color-tertiary-200: var(--color-purple-200);
    --color-tertiary-300: var(--color-purple-300);
    --color-tertiary-400: var(--color-purple-400);
    --color-tertiary-500: var(--color-purple-500);
    --color-tertiary-600: var(--color-purple-600);
    --color-tertiary-700: var(--color-purple-700);
    --color-tertiary-800: var(--color-purple-800);
    --color-tertiary-900: var(--color-purple-900);
    --color-tertiary-950: var(--color-purple-950);

    /* custom 확장 — Tailwind 에 없는 단계. builder-system.css --bg-raised (dark) 가 소비. ADR-191 R7 */
    --color-zinc-850: #202023;

    /* Status Semantic Colors */
    --status-success: var(--color-success-600);
    --status-warning: var(--color-warning-600);
    --status-error: var(--color-error-600);
    --status-info: var(--color-info-600);

    /* ==================== OpenAI/ChatGPT Style Colors ==================== */
    /* Base Colors - Reference Tailwind colors */
    --white: var(--color-white);
    --black: var(--color-black);

    /* Gray Scale - Reference Tailwind neutral colors
     * Maps OpenAI-style gray scale to Tailwind neutral scale
     * Standard values use direct references, in-between values use closest match
     */
    --gray-0: var(--color-white);
    --gray-25: var(--color-neutral-50);
    --gray-50: var(--color-neutral-50);
    --gray-75: var(--color-neutral-100);
    --gray-100: var(--color-neutral-100);
    --gray-150: var(--color-neutral-200);
    --gray-200: var(--color-neutral-200);
    --gray-250: var(--color-neutral-300);
    --gray-300: var(--color-neutral-300);
    --gray-350: var(--color-neutral-400);
    --gray-400: var(--color-neutral-400);
    --gray-450: var(--color-neutral-500);
    --gray-500: var(--color-neutral-500);
    --gray-550: var(--color-neutral-600);
    --gray-600: var(--color-neutral-600);
    --gray-650: var(--color-neutral-700);
    --gray-700: var(--color-neutral-700);
    --gray-750: var(--color-neutral-800);
    --gray-800: var(--color-neutral-800);
    --gray-850: var(--color-neutral-900);
    --gray-900: var(--color-neutral-900);
    --gray-925: var(--color-neutral-950);
    --gray-950: var(--color-neutral-950);
    --gray-975: var(--color-black);
    --gray-1000: var(--color-black);

    /* Green Scale - Reference Tailwind green colors */
    --green-25: var(--color-green-50);
    --green-50: var(--color-green-50);
    --green-75: var(--color-green-100);
    --green-100: var(--color-green-100);
    --green-200: var(--color-green-200);
    --green-300: var(--color-green-300);
    --green-400: var(--color-green-400);
    --green-500: var(--color-green-500);
    --green-600: var(--color-green-600);
    --green-700: var(--color-green-700);
    --green-800: var(--color-green-800);
    --green-900: var(--color-green-900);

    /* Blue Scale - Reference Tailwind blue colors */
    --blue-25: var(--color-blue-50);
    --blue-50: var(--color-blue-50);
    --blue-75: var(--color-blue-100);
    --blue-100: var(--color-blue-100);
    --blue-200: var(--color-blue-200);
    --blue-300: var(--color-blue-300);
    --blue-400: var(--color-blue-400);
    --blue-500: var(--color-blue-500);
    --blue-600: var(--color-blue-600);
    --blue-700: var(--color-blue-700);
    --blue-800: var(--color-blue-800);
    --blue-900: var(--color-blue-900);

    /* Red Scale - Reference Tailwind red colors */
    --red-25: var(--color-red-50);
    --red-50: var(--color-red-50);
    --red-75: var(--color-red-100);
    --red-100: var(--color-red-100);
    --red-200: var(--color-red-200);
    --red-300: var(--color-red-300);
    --red-400: var(--color-red-400);
    --red-500: var(--color-red-500);
    --red-600: var(--color-red-600);
    --red-700: var(--color-red-700);
    --red-800: var(--color-red-800);
    --red-900: var(--color-red-900);

    /* Orange Scale - Reference Tailwind orange colors */
    --orange-25: var(--color-orange-50);
    --orange-50: var(--color-orange-50);
    --orange-75: var(--color-orange-100);
    --orange-100: var(--color-orange-100);
    --orange-200: var(--color-orange-200);
    --orange-300: var(--color-orange-300);
    --orange-400: var(--color-orange-400);
    --orange-500: var(--color-orange-500);
    --orange-600: var(--color-orange-600);
    --orange-700: var(--color-orange-700);
    --orange-800: var(--color-orange-800);
    --orange-900: var(--color-orange-900);

    /* Yellow Scale - Reference Tailwind yellow colors */
    --yellow-25: var(--color-yellow-50);
    --yellow-50: var(--color-yellow-50);
    --yellow-75: var(--color-yellow-100);
    --yellow-100: var(--color-yellow-100);
    --yellow-200: var(--color-yellow-200);
    --yellow-300: var(--color-yellow-300);
    --yellow-400: var(--color-yellow-400);
    --yellow-500: var(--color-yellow-500);
    --yellow-600: var(--color-yellow-600);
    --yellow-700: var(--color-yellow-700);
    --yellow-800: var(--color-yellow-800);
    --yellow-900: var(--color-yellow-900);

    /* Purple Scale - Reference Tailwind purple colors */
    --purple-25: var(--color-purple-50);
    --purple-50: var(--color-purple-50);
    --purple-75: var(--color-purple-100);
    --purple-100: var(--color-purple-100);
    --purple-200: var(--color-purple-200);
    --purple-300: var(--color-purple-300);
    --purple-400: var(--color-purple-400);
    --purple-500: var(--color-purple-500);
    --purple-600: var(--color-purple-600);
    --purple-700: var(--color-purple-700);
    --purple-800: var(--color-purple-800);
    --purple-900: var(--color-purple-900);

    /* Ring Colors */
    --color-ring: var(--blue-400);
    --color-ring-danger: var(--red-200);

    /* Shadow Variables */
    --shadow-hairline-width: 1px;
    --shadow-hairline-color: rgba(0, 0, 0, 0.08);
    --shadow-100: 0 1px 2px -1px rgba(0, 0, 0, 0.08);
    --shadow-200: 0 2px 4px -1px rgba(0, 0, 0, 0.08);
    --shadow-300: 0 4px 8px -2px rgba(0, 0, 0, 0.1);
    --shadow-400: 0 8px 16px -4px rgba(0, 0, 0, 0.12);

    /* Legacy base styles (from original theme.css) */
    --border-radius: var(--radius-md);
    --gap: var(--spacing);
  }
}
`;export{e as default};