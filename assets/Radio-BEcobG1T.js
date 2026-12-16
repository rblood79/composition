var e=`/**
 * Radio Component Styles
 *
 * ADR-256 Phase 3: the catalog Radio is RAC \`RadioField\` (\`div\` — the field state) around a
 * \`RadioButton\` (\`label\` — the pressable, with the pressed / focus-visible state) holding the ring
 * \`div.indicator\` and the text (the reference Radio; the ring was \`.react-aria-Radio::before\`). The
 * row and its gap are the generated sheet's (\`.react-aria-RadioButton\`, \`--radio-button-gap\`).
 */

@layer components {
  .react-aria-Radio:where(:not([data-catalog-id])) {
    /* Default (non-emphasized): neutral ring when selected — S2 1.8.0 */
    --radio-color: var(--fg);

    /* Emphasized (the group's S2 \`isEmphasized\`): accent ring */
    &[data-emphasized] {
      --radio-color: var(--accent);
    }

    position: relative;
    font-size: var(--text-base);
    line-height: var(--text-base--line-height);
    --label-font-size: var(--text-sm);
    color: var(--fg);
    forced-color-adjust: none;
    width: fit-content;

    /* indicator 상자는 px (ADR-295 Phase 1 — 종전 글자 토큰을 상자로 썼다). ADR-295 Phase 3c-2b: catalog Radio 의
       고리 (S2 \`controlSize('sm')\` · 선택 고리 (높이 − 4) / 2) 는 생성 시트의 \`RADIO_INDICATOR_SELECTORS\` 가 준다 —
       이 시트의 값은 빌더 chrome 의 것. */
    .indicator {
      display: block;
      flex-shrink: 0;
      width: 20px;
      height: 20px;
      box-sizing: border-box;
      border: 2px solid var(--border-hover);
      background: var(--color-white);
      border-radius: 20px;
      transition: all 0.2s ease;
    }

    &[data-disabled] {
      color: var(--fg-disabled);
    }

    /* ADR-297 Phase 3g: the ring's states are the Radio rule's tree (generated \`partStateStyles\`) on a
       catalog node — these are Builder widgets'. */
  }

  /* ===== Parent RadioGroup variant delegation ===== */

  .react-aria-RadioGroup:where(
      :not([data-catalog-id])
    )[data-radio-variant="secondary"]
    .react-aria-Radio:where(:not([data-catalog-id])) {
    --radio-color: var(--bg-inset);
  }

  .react-aria-RadioGroup:where(
      :not([data-catalog-id])
    )[data-radio-variant="tertiary"]
    .react-aria-Radio:where(:not([data-catalog-id])) {
    --radio-color: var(--color-purple-600);
  }

  .react-aria-RadioGroup:where(
      :not([data-catalog-id])
    )[data-radio-variant="error"]
    .react-aria-Radio:where(:not([data-catalog-id])) {
    --radio-color: var(--negative);
  }

  .react-aria-RadioGroup:where(
      :not([data-catalog-id])
    )[data-radio-variant="surface"]
    .react-aria-Radio:where(:not([data-catalog-id])) {
    --radio-color: var(--accent-subtle);
  }

  /* ===== Size delegation from RadioGroup ===== */

  /* Group Label font-size */
  .react-aria-RadioGroup:where(:not([data-catalog-id]))[data-radio-size="S"] {
    --label-font-size: var(--text-xs);
  }

  .react-aria-RadioGroup:where(:not([data-catalog-id]))[data-radio-size="M"] {
    --label-font-size: var(--text-sm);
  }

  .react-aria-RadioGroup:where(:not([data-catalog-id]))[data-radio-size="L"] {
    --label-font-size: var(--text-base);
  }

  .react-aria-RadioGroup:where(:not([data-catalog-id]))[data-radio-size="XL"] {
    --label-font-size: var(--text-lg);
  }

  .react-aria-RadioGroup:where(:not([data-catalog-id]))[data-radio-size="S"]
    .react-aria-Radio:where(:not([data-catalog-id])) {
    font-size: var(--text-sm);
    line-height: var(--text-sm--line-height);
    --label-font-size: var(--text-xs);
    --radio-gap: 6px;

    .indicator {
      width: 16px;
      height: 16px;
      border-radius: 16px;
    }
  }

  .react-aria-RadioGroup:where(:not([data-catalog-id]))[data-radio-size="M"]
    .react-aria-Radio:where(:not([data-catalog-id])) {
    font-size: var(--text-base);
    line-height: var(--text-base--line-height);
    --label-font-size: var(--text-sm);
    --radio-gap: var(--spacing-sm);

    .indicator {
      width: 20px;
      height: 20px;
      border-radius: 20px;
    }
  }

  .react-aria-RadioGroup:where(:not([data-catalog-id]))[data-radio-size="L"]
    .react-aria-Radio:where(:not([data-catalog-id])) {
    font-size: var(--text-lg);
    line-height: var(--text-lg--line-height);
    --label-font-size: var(--text-base);
    --radio-gap: 10px;

    .indicator {
      width: 24px;
      height: 24px;
      border-radius: 24px;
    }
  }

  /* xl (2026-08-21, design-data 감사 §1-3) — catalog Radio.sizes.xl 은 기존재했으나
     본 수동 CSS xl 블록 부재로 xl 선택 시 md 기본값으로 렌더되던 결손 보수.
     Skia indicator boxSize 30 / dotSize 14 (= 30 - 2×8 border) 대칭. */
  .react-aria-RadioGroup:where(:not([data-catalog-id]))[data-radio-size="XL"]
    .react-aria-Radio:where(:not([data-catalog-id])) {
    font-size: var(--text-xl);
    line-height: var(--text-xl--line-height);
    --label-font-size: var(--text-lg);
    --radio-gap: var(--spacing-md);

    .indicator {
      width: 30px;
      height: 30px;
      border-radius: 30px;
    }
  }
}
`;export{e as default};