var e=`/* Preview System Tokens - Preview iframe Components Only
 * These tokens are customizable via AI Theme System
 * Used ONLY in Preview iframe (src/preview/)
 * User theme changes affect ONLY these tokens, NOT Builder UI
 *
 * 테마 색 (ADR-293, 2026-10-30): catalog 가 \`{color.X}\` 로 읽는 테마 색 변수 (\`--bg*\` · \`--fg\` ·
 * \`--fg-muted\` · \`--fg-on-accent\` · \`--border*\` · \`--accent*\` · \`--neutral-*-hover\` · \`--negative-*\` …)
 * 는 여기서 계산하지 않는다. resolver (\`resolveThemeSnapshot\`) 가 Canvas (Skia) 와 같은 객체에서 값을 만들고
 * Preview · Publish 의 \`applyCatalogPreviewTheme\` 가 \`#runtime-theme-vars\` 에 싣는다 — 폴백 없음, 값이
 * 빠지면 화면이 깨져 보여야 끊긴 채널이 드러난다.
 *
 * 여기 남는 것: Skia 대응이 없는 DOM 전용 색 (\`--bg-emphasis\` · \`--fg-emphasis\` · \`--link\` ·
 * \`--border-pressed\` …) — resolver 가 싣는 두 축 사다리 (\`--tint-N\` · \`--tone-N\`, ADR-302) 의 단을 읽는다 ·
 * 그림자 · forced-colors 블록. 옛 \`--tint\` 프리셋 · oklch 상대색 사다리 · chart accent 식은 없다 (ADR-302 Phase 3).
 */

@layer preview-system {
  :root {
    /* ===== DOM 전용 색 (Skia 대응 없음 — catalog 가 참조하지 않는다) ===== */

    /* 두 축 사다리 \`--tint-N\` (accent 16 단) · \`--tone-N\` (tone 13 단) 은 resolver 가 모드별 값으로 싣는다
     * (ADR-302 — Canvas 와 같은 사다리). Spectrum dark 사다리는 명도가 뒤집혀 있어 같은 단이 두 모드에서
     * 같은 역할이다 — dark 블록에서 다시 선언하지 않는다. */

    /* Surface — track (Spectrum track-color gray-300) · 눌린 inset */
    --bg-emphasis: var(--tone-300);
    --bg-inset-pressed: var(--color-button-background-pressed, var(--tone-200));

    /* Foreground — 본문 (neutral gray-800) · 강조. disabled 글자 \`--fg-disabled\` 는 테마 역할 (resolver) */
    --fg-base: var(--color-text-base, var(--tone-800));
    --fg-emphasis: var(--color-text-hover, var(--tone-900));
    --fg-field: var(--color-field-text, var(--tone-800));
    --fg-on-accent-pressed: var(
      --color-highlight-foreground-pressed,
      var(--tone-100)
    );

    /* Link */
    --link: var(--color-link, var(--tint-1200));
    --link-secondary: var(--color-link-secondary, var(--tone-900));
    --link-pressed: var(--color-link-pressed, var(--tint-1300));

    /* Border — popover 바탕 · 테두리 · 목록 focus 는 테마 역할 (resolver) */
    --border-pressed: var(--color-border-pressed, var(--tone-500));

    --accent-negative: var(
      --color-highlight-background-invalid,
      var(--color-error-600)
    );

    /* Focus (ADR-061) */
    /* 색 \`--focus-ring\` 은 테마 역할 (resolver — alias \`focus-ring\` = accent 800) */
    --focus-ring-width: 2px;
    --focus-ring-offset: 2px;
    --focus-ring-inset-offset: -2px;

    /* Shadow System — Adobe Spectrum 2 역할 토큰 기반 3단계 (ADR-166 Phase 1)
     *   sm ← drop-shadow-emphasized / md ← drop-shadow-elevated / lg ← drop-shadow-dragged
     *   각 단계는 Spectrum 3레이어 레시피(ambient + transition + key) 승계.
     *   TS 정본은 packages/specs/src/primitives/shadows.ts (lightShadows/darkShadows) —
     *   두 값이 어긋나면 CSS 축과 Skia 축이 발산한다.
     *   --shadow-xl 은 제거됨 (Spectrum 미발행 + D3 소비처 0건).
     *   AI Theme Integration: --box-shadow-* 오버라이드 훅 유지. */
    --shadow-sm: var(
      --box-shadow-sm,
      0 2px 8px rgb(0 0 0 / 0.08),
      0 1px 4px rgb(0 0 0 / 0.04),
      0 0 1px rgb(0 0 0 / 0.08)
    );
    --shadow-md: var(
      --box-shadow-md,
      0 4px 12px rgb(0 0 0 / 0.08),
      0 2px 6px rgb(0 0 0 / 0.04),
      0 0 2px rgb(0 0 0 / 0.12)
    );
    --shadow-lg: var(
      --box-shadow-lg,
      0 12px 16px rgb(0 0 0 / 0.08),
      0 6px 8px rgb(0 0 0 / 0.04),
      0 0 6px rgb(0 0 0 / 0.16)
    );

    /* Drop shadows (for filter property) */
    --drop-shadow-sm: var(
      --filter-drop-shadow-sm,
      drop-shadow(0 1px 1px rgb(0 0 0 / 0.05))
    );
    --drop-shadow-md: var(
      --filter-drop-shadow-md,
      drop-shadow(0 4px 3px rgb(0 0 0 / 0.07))
        drop-shadow(0 2px 2px rgb(0 0 0 / 0.06))
    );

    /* Inset shadows */
    --inset-shadow-xs: var(
      --inset-box-shadow-xs,
      inset 0 1px 1px 0 rgb(0 0 0 / 0.05)
    );
    --inset-shadow-sm: var(
      --inset-box-shadow-sm,
      inset 0 2px 4px 0 rgb(0 0 0 / 0.05)
    );

    /* Overlay backgrounds — \`--overlay-backdrop\` 은 테마 색이라 resolver 가 싣는다 (ADR-293). Builder
       chrome 대화상자는 이 변수를 읽지 않는다 (각자 class 의 배경). */
    --overlay-backdrop-light: rgba(255 255 255 / 0.8);
    --highlight-hover-overlay: rgba(255 255 255 / 0.1);
    --highlight-pressed-overlay: rgba(255 255 255 / 0.2);
  }

  /* Dark theme overrides — 사다리 변수 (\`--tint-N\` · \`--tone-N\`) 는 resolver 의 dark 값이라 여기 없다. */
  [data-theme="dark"] {
    --accent-negative: var(
      --color-highlight-background-invalid,
      var(--color-error-500)
    );

    /* Shadow System — Dark mode: light 대비 전 레이어 alpha ×3 (Spectrum 규칙, ADR-166)
     *   offset·blur 는 light 와 동일. 구 dark 값은 배수가 3~5배로 불균일했다. */
    --shadow-sm: var(
      --box-shadow-sm,
      0 2px 8px rgb(0 0 0 / 0.24),
      0 1px 4px rgb(0 0 0 / 0.12),
      0 0 1px rgb(0 0 0 / 0.24)
    );
    --shadow-md: var(
      --box-shadow-md,
      0 4px 12px rgb(0 0 0 / 0.24),
      0 2px 6px rgb(0 0 0 / 0.12),
      0 0 2px rgb(0 0 0 / 0.36)
    );
    --shadow-lg: var(
      --box-shadow-lg,
      0 12px 16px rgb(0 0 0 / 0.24),
      0 6px 8px rgb(0 0 0 / 0.12),
      0 0 6px rgb(0 0 0 / 0.48)
    );

    /* Overlay backgrounds - Dark mode */
    --highlight-hover-overlay: rgba(0 0 0 / 0.1);
    --highlight-pressed-overlay: rgba(0 0 0 / 0.2);
  }

  /* Windows high contrast mode overrides */
  @media (forced-colors: active) {
    :root {
      --bg: Canvas;
      --bg-raised: Canvas;
      --bg-overlay: Canvas;
      --bg-inset: Field;
      --focus-ring: Highlight;
      --fg: ButtonText;
      --fg-base: ButtonText;
      --fg-emphasis: ButtonText;
      --fg-disabled: GrayText;
      --fg-muted: ButtonText;
      --fg-field: FieldText;
      --link: LinkText;
      --link-secondary: LinkText;
      --link-pressed: LinkText;
      --border: ButtonBorder;
      --border-hover: ButtonBorder;
      --border-pressed: ButtonBorder;
      --border-disabled: GrayText;
      --bg-inset-pressed: ButtonFace;
      --accent: Highlight;
      --accent-pressed: Highlight;
      --accent-negative: LinkText;
      --accent-subtle: Highlight;
      /* 바탕 위 accent (글자 · 선 · 채움, ADR-290) — link 와 같은 시스템 색 */
      --accent-content: LinkText;
      --accent-content-hover: LinkText;
      --fg-on-accent: HighlightText;
      --fg-on-accent-pressed: HighlightText;
      --negative: LinkText;
      --negative-pressed: LinkText;
    }
  }
}
`;export{e as default};