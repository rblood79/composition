var e=`/* composition Theme System - Refactored (Phase 1 Complete)
 *
 * This file now imports from the new modular theme architecture:
 * - builder-system.css: Builder UI tokens (header, sidebar, inspector)
 * - preview-system.css: Preview component tokens (user-customizable)
 * - shared-tokens.css: Common design tokens (typography, spacing, colors)
 *
 * Benefits:
 * - Builder UI unaffected by user theme changes
 * - Independent dark mode for Builder and Preview
 * - Better organization and maintainability
 * - Smaller bundle size through better tree-shaking
 */

/* Layer order is declared once in the app entry point (index.css).
 * Do NOT redeclare @layer here — duplicate @layer declarations
 * cause CSS rules to appear twice in browser DevTools.
 */

/* Import modular theme files
 * IMPORTANT: Import order matters for CSS variables!
 * Later imports override earlier ones (regardless of layer order)
 * Order: preview-system (base) → shared-tokens → generated/tailwind-palette → generated/semantic-palette → generated/chart-palette → builder-system (overrides)
 *
 * ADR-191: 팔레트(--color-{family}-{step})는 손으로 쓰지 않는다 — generated/tailwind-palette.css 가
 * 설치된 tailwindcss/theme.css 에서 파생된 유일한 정의다 (재생성: pnpm generate:palette).
 * ADR-193: semantic·named hue(--positive / --hue-indigo …)의 light/dark 단계도 손으로 쓰지 않는다 —
 * generated/semantic-palette.css 가 packages/specs semanticPaletteMap.ts(Skia colors.ts 와 같은 표)에서 파생.
 */
@import "./styles/theme/preview-system.css";
@import "./styles/theme/shared-tokens.css";
@import "./styles/theme/generated/tailwind-palette.css";
@import "./styles/theme/generated/semantic-palette.css";
@import "./styles/theme/generated/chart-palette.css";
@import "./styles/theme/builder-system.css";

/* Note: color themes for dark and light modes are generated with Leonardo.
 * Light: https://leonardocolor.io/theme.html?name=Light&config=%7B%22baseScale%22%3A%22Gray%22%2C%22colorScales%22%3A%5B%7B%22name%22%3A%22Gray%22%2C%22colorKeys%22%3A%5B%22%23000000%22%5D%2C%22colorspace%22%3A%22RGB%22%2C%22ratios%22%3A%5B%22-1.12%22%2C%221.45%22%2C%222.05%22%2C%223.02%22%2C%224.54%22%2C%227%22%2C%2210.86%22%5D%2C%22smooth%22%3Afalse%7D%2C%7B%22name%22%3A%22Purple%22%2C%22colorKeys%22%3A%5B%22%235e30eb%22%5D%2C%22colorspace%22%3A%22RGB%22%2C%22ratios%22%3A%5B%22-1.12%22%2C%221.45%22%2C%222.05%22%2C%223.02%22%2C%224.54%22%2C%227%22%2C%2210.86%22%5D%2C%22smooth%22%3Afalse%7D%2C%7B%22name%22%3A%22Red%22%2C%22colorKeys%22%3A%5B%22%23e32400%22%5D%2C%22colorspace%22%3A%22RGB%22%2C%22ratios%22%3A%5B%22-1.12%22%2C%221.45%22%2C%222.05%22%2C%223.02%22%2C%224.54%22%2C%227%22%2C%2210.86%22%5D%2C%22smooth%22%3Afalse%7D%5D%2C%22lightness%22%3A98%2C%22contrast%22%3A1%2C%22saturation%22%3A100%2C%22formula%22%3A%22wcag2%22%7D
 * Dark: https://leonardocolor.io/theme.html?name=Dark&config=%7B%22baseScale%22%3A%22Gray%22%2C%22colorScales%22%3A%5B%7B%22name%22%3A%22Gray%22%2C%22colorKeys%22%3A%5B%22%23000000%22%5D%2C%22colorspace%22%3A%22RGB%22%2C%22ratios%22%3A%5B%22-1.12%22%2C%221.45%22%2C%222.05%22%2C%223.02%22%2C%224.54%22%2C%227%22%2C%2210.86%22%5D%2C%22smooth%22%3Afalse%7D%2C%7B%22name%22%3A%22Purple%22%2C%22colorKeys%22%3A%5B%22%235e30eb%22%5D%2C%22colorspace%22%3A%22RGB%22%2C%22ratios%22%3A%5B%22-1.12%22%2C%221.45%22%2C%222.05%22%2C%223.02%22%2C%224.54%22%2C%227%22%2C%2210.86%22%5D%2C%22smooth%22%3Afalse%7D%2C%7B%22name%22%3A%22Red%22%2C%22colorKeys%22%3A%5B%22%23e32400%22%5D%2C%22colorspace%22%3A%22RGB%22%2C%22ratios%22%3A%5B%22-1.12%22%2C%221.45%22%2C%222.05%22%2C%223.02%22%2C%224.54%22%2C%227%22%2C%2210.86%22%5D%2C%22smooth%22%3Afalse%7D%5D%2C%22lightness%22%3A11%2C%22contrast%22%3A1%2C%22saturation%22%3A100%2C%22formula%22%3A%22wcag2%22%7D
 */
`;export{e as default};