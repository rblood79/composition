var e=`@layer components {
  .react-aria-ColorPicker {
    background: none;
    border: none;
    padding: 0;
    display: flex;
    align-items: center;
    gap: 10px;
    outline: none;
    border-radius: var(--radius-sm);
    appearance: none;
    vertical-align: middle;
    font-size: var(--text-sm);
    color: var(--fg);

    /* Accent local */
    --field-accent: var(--accent);

    /* Size locals (md default)
     * spec.sizes.md: paddingX=14, paddingY=14, gap=10
     * @spec-align: --cp-dialog-padding ≈ sizes.md.paddingX (현재 14px ✅)
     * @spec-align: --cp-dialog-gap ≈ sizes.md.gap (현재 10px ✅)
     * @spec-align: --cp-btn-width/height — spec 외부 독자 수치, 별도 sizes 필드 필요 ⚠️
     * @spec-align: --cp-dialog-min-width: 192px — spec 외부 레이아웃 상수 ❌
     */
    --cp-font-size: var(--text-sm);
    --cp-gap: 10px;
    --cp-btn-width: 32px;
    --cp-btn-height: 32px;
    --cp-dialog-padding: 14px;
    --cp-dialog-gap: 10px;
    --cp-dialog-min-width: 192px;

    /* ===== Variant ===== */
    &[data-variant="secondary"] {
      --field-accent: var(--bg-inset);
    }
    &[data-variant="tertiary"] {
      --field-accent: var(--color-purple-600);
    }

    /* ===== Size ===== */
    &[data-size="S"] {
      /* spec.sizes.sm: paddingX=10, gap=8
       * @spec-align: --cp-dialog-padding: 12px ⚠️ (spec paddingX=10 과 불일치 — 의도적 확장?)
       * @spec-align: --cp-dialog-gap: 6px ⚠️ (spec gap=8 과 불일치)
       */
      --cp-font-size: var(--text-xs);
      --cp-gap: 6px;
      --cp-btn-width: 24px;
      --cp-btn-height: 24px;
      --cp-dialog-padding: var(--spacing-md);
      --cp-dialog-gap: 6px;
      --cp-dialog-min-width: 160px;
    }
    &[data-size="M"] {
      /* spec.sizes.md: paddingX=14, gap=10
       * @spec-align: --cp-dialog-padding: 14px ✅
       * @spec-align: --cp-dialog-gap: 10px ✅
       */
      --cp-font-size: var(--text-sm);
      --cp-gap: 10px;
      --cp-btn-width: 32px;
      --cp-btn-height: 32px;
      --cp-dialog-padding: 14px;
      --cp-dialog-gap: 10px;
      --cp-dialog-min-width: 192px;
    }
    &[data-size="L"] {
      /* spec.sizes.lg: paddingX=18, gap=10
       * @spec-align: --cp-dialog-padding: 18px ✅
       * @spec-align: --cp-dialog-gap: 10px ✅
       */
      --cp-font-size: var(--text-lg);
      --cp-gap: 10px;
      --cp-btn-width: 40px;
      --cp-btn-height: 40px;
      --cp-dialog-padding: 18px;
      --cp-dialog-gap: 10px;
      --cp-dialog-min-width: 224px;
    }

    font-size: var(--cp-font-size);
    gap: var(--cp-gap);

    /* ===== Focus Visible (variant-aware) ===== */
    /* (the catalog ColorPicker has no such variant — Builder widgets only) */

    /* ===== Popover Dialog Border (variant-aware) ===== */
    &[data-variant="primary"] .color-picker-popover .react-aria-Dialog,
    &[data-variant="secondary"] .color-picker-popover .react-aria-Dialog,
    &[data-variant="tertiary"] .color-picker-popover .react-aria-Dialog {
      border: 1px solid var(--field-accent);
    }
  }

  /* ===== Color Picker Button Container ===== */
  .color-picker-button {
    background: none;
    border: none;
    padding: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    outline: none;
    cursor: pointer;

    width: var(--cp-btn-width, 32px);
    height: var(--cp-btn-height, 32px);
  }

  /* ===== Color Picker Popover ===== */
  .color-picker-popover {
    .react-aria-Dialog {
      outline: none;
      padding: var(--cp-dialog-padding, 14px);
      display: flex;
      flex-direction: column;
      gap: var(--cp-dialog-gap, 10px);
      min-width: var(--cp-dialog-min-width, 192px);
      max-height: inherit;
      box-sizing: border-box;
      overflow: auto;
      background: var(--bg-inset);
    }
  }

  /* ===== Color Swatch Button ===== */
  .color-swatch-button {
    display: flex;
    align-items: center;
    justify-content: center;
    padding: var(--spacing);
    background: var(--bg-muted);
    border: none;
    border-radius: var(--radius-md);
    cursor: pointer;
    min-height: var(--text-sm);
    box-shadow: var(--inset-shadow-sm);

    &:hover {
      background: var(--bg-overlay);
    }

    &[data-pressed] {
      background: var(--accent-subtle);
    }

    &[data-focus-visible] {
      outline: 2px solid var(--accent);
      outline-offset: -2px;
    }

    .react-aria-ColorSwatch {
      width: 100%;
      height: 100%;
      border-radius: var(--radius-sm);
    }
  }

  /* ========== Forced Colors Mode ========== */
  @media (forced-colors: active) {
    .react-aria-ColorPicker {
      forced-color-adjust: auto;
    }

    .color-picker-popover .react-aria-Dialog {
      border-color: ButtonBorder;
    }
  }
}
`;export{e as default};