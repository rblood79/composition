---
title: Token Reference Format
impact: HIGH
impactDescription: 테마 일관성, 디자인 시스템 통합 — S2 TokenRef 단일 체계
tags: [spec, token, design-system]
---

catalog rule 에서 색상, 간격 등의 값은 **토큰 참조 형식** `{category.name}` 을 사용합니다. 색상 토큰은 **S2 체계만** 허용 — M3 계열(`{color.primary}`, `{color.on-surface}` 등)과 `--primary` 류 CSS 변수는 금지 (정본: `.claude/rules/css-tokens.md`).

## Incorrect

```tsx
// ❌ 하드코딩된 값
variants: {
  accent: {
    paint: {
      backgroundColor: { default: "#3b82f6" }, // 하드코딩
      color: { default: "white" },             // 하드코딩
    },
  },
},

// ❌ CSS 변수 직접 사용
const background = "var(--accent)";

// ❌ 금지된 M3 토큰 (css-tokens.md)
paint: {
  backgroundColor: { default: "{color.primary}" },
  color: { default: "{color.on-primary}" },
},
```

## Correct

```tsx
// ✅ S2 TokenRef — variant paint 조건 트리의 leaf (ADR-297)
variants: {
  accent: {
    paint: {
      backgroundColor: {
        default: "{color.accent}",
        isHovered: "{color.accent-hover}",
        fillStyle: { outline: { default: "{color.transparent}" } },
      },
      color: { default: "{color.on-accent}" },
    },
  },
},
sizes: {
  M: {
    fontSize: "{typography.text-sm}",
    lineHeight: "{typography.text-sm--line-height}",
    borderRadius: "{radius.md}",
  },
},
```

## 토큰 카테고리

| 카테고리     | 형식             | 예시 (S2)                                           |
| ------------ | ---------------- | --------------------------------------------------- |
| 색상         | `{color.*}`      | `{color.accent}`, `{color.neutral}`, `{color.base}` |
| 간격         | `{spacing.*}`    | `{spacing.md}`                                      |
| 타이포그래피 | `{typography.*}` | `{typography.text-sm}`, `{typography.text-base}`    |
| 반경         | `{radius.*}`     | `{radius.sm}`, `{radius.md}`, `{radius.full}`       |
| 그림자       | `{shadow.*}`     | `{shadow.sm}`, `{shadow.md}`                        |

## 토큰 해석

`packages/rendering/src/tokens/tokenResolver.ts` (`renderers/utils/tokenResolver.ts` 는 다시 내보내기만 한다):

```tsx
// 테마별 실제 값으로 변환 (lightColors/darkColors — primitives/colors.ts, Spectrum 사다리)
resolveToken("{color.accent}", "light"); // → light 단의 hex
resolveToken("{color.accent}", "dark"); // → dark 단의 hex
resolveToken("{radius.md}"); // → 8
resolveToken("{typography.text-md}"); // → 16

// CSS 변수로 변환 (tokenToCSSVar — tokenResolver.ts)
tokenToCSSVar("{color.accent}"); // → "var(--accent)"
tokenToCSSVar("{color.on-accent}"); // → "var(--fg-on-accent)"
tokenToCSSVar("{color.neutral}"); // → "var(--fg)"
tokenToCSSVar("{color.accent-hover}"); // → "var(--accent-hover)"
tokenToCSSVar("{spacing.md}"); // → "var(--spacing-md)"
tokenToCSSVar("{shadow.md}"); // → "var(--shadow-md)"

// 숫자/색상 토큰 해석 (Skia Shape 변환 시)
// specShapeConverter.ts 가 Shape 의 fontSize, radius, fill 등이 TokenRef 일 때 자동 분기 처리
// — 숫자는 그 파일의 resolveNum(), 색은 tokenResolver.ts 의 resolveColor()
```

[토큰 해석기](../../../../packages/rendering/src/tokens/tokenResolver.ts)의 `cssVarToTokenRef("var(--spacing-md)")`는 역방향으로 `{spacing.md}`를 반환한다.

## 주의사항

- Shape 의 `fill`, `fontSize`, `radius` 등은 TokenRef(`"{category.name}"`) 또는 직접 값(string/number)일 수 있음 — 변환기(`specShapeConverter.ts`)가 자동 분기. 생성기 단계에서 TokenRef 를 number 로 강제 캐스팅 게이트 금지
- `resolveToken()` 없이 TokenRef 를 숫자 연산에 직접 사용 금지 — 문자열 연결로 NaN 전파 (`.claude/rules/canvas-rendering-shapes.md` §2)
- 칠 토큰은 variant `paint` 조건 트리의 leaf 로만 선언 (ADR-297) — `background*` 개별 필드 · 옛 `fill` · `colors` 칸 금지 → [spec-shape-rendering](spec-shape-rendering.md) §4

## 참조

- `.claude/rules/css-tokens-theme.md` — S2 TokenRef ↔ CSS 변수 매핑 정본 (금지 M3 토큰 목록은 `.claude/rules/css-tokens.md`)
- `packages/rendering/src/primitives/colors.ts` — lightColors/darkColors 정의
- `packages/rendering/src/primitives/typography.ts` / `radius.ts` / `shadows.ts` — 수치 토큰 정의
- `packages/rendering/src/tokens/tokenResolver.ts` — resolveToken / resolveColor / tokenToCSSVar / cssVarToTokenRef
- `apps/builder/src/builder/workspace/canvas/skia/specShapeConverter.ts` — resolveNum() (Skia 측)
