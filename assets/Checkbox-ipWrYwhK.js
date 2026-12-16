var e=`/**
 * Checkbox Component Styles
 *
 * Two structures carry \`.react-aria-Checkbox\`: the shared \`Checkbox\` (Builder UI — RAC \`Checkbox\`, the
 * \`label\` itself) and the catalog Checkbox (ADR-256 Phase 3 — RAC \`CheckboxField\` \`div\` around a
 * \`CheckboxButton\` \`label\`). RAC puts the pressed / focus-visible state on the label, so those
 * selectors name both.
 */

@layer components {
  /* ADR-295 Phase 1 · 2: 글자 토큰을 상자 크기로 쓰던 자리는 px 로 고정했다 (터치 벌에서 글자 토큰이 커지면
     DOM 상자만 커진다). */
  /* ADR-295 Phase 3c-2b: catalog 컴포넌트의 표시 상자 (S2 \`controlSize('sm')\` · Switch track 폭 글자 × 26 / 14 · thumb)
     는 생성 시트의 rule 선택자 (\`*_INDICATOR_SELECTORS\` — RAC 버튼을 넣어 이 시트보다 specificity 가 같거나 높고 뒤에
     실린다) 가 준다. 이 시트의 size 블록은 빌더 chrome (생성 toggle 시트를 싣지 않는다) 의 295 전 px 이다. */
  /* ADR-256 G5: the indicator always holds its svg (the reference's div.indicator > svg);
     unselected it does not show. Both structures' RAC label carries the state. */

  .react-aria-Checkbox:where(:not([data-catalog-id])) {
    /* Default (non-emphasized): neutral color when selected */
    --selected-color: var(--fg);
    --checkmark-color: var(--color-white);

    /* Emphasized: accent color when selected */
    &[data-emphasized] {
      --selected-color: var(--accent);
      --checkmark-color: var(--fg-on-accent);
    }

    display: flex;
    position: relative;
    align-items: center;
    gap: var(--cb-gap, var(--spacing-sm));
    font-size: var(--text-base);
    line-height: var(--text-base--line-height);
    --label-font-size: var(--text-sm);
    color: var(--fg);
    white-space: nowrap;
    forced-color-adjust: none;
    padding: var(--spacing) 0;

    /* Size variables (md default) */
    --cb-font-size: var(--text-base);
    --cb-box-size: 20px;

    &[data-size="S"] {
      --cb-font-size: var(--text-sm);
      --cb-box-size: 16px;
      --cb-gap: 6px;
      --label-font-size: var(--text-xs);
      font-size: var(--text-sm);
      line-height: var(--text-sm--line-height);
    }

    &[data-size="M"] {
      --cb-font-size: var(--text-base);
      --cb-box-size: 20px;
      --cb-gap: var(--spacing-sm);
      --label-font-size: var(--text-sm);
      font-size: var(--text-base);
      line-height: var(--text-base--line-height);
    }

    &[data-size="L"] {
      --cb-font-size: var(--text-lg);
      --cb-box-size: 24px;
      --cb-gap: 10px;
      --label-font-size: var(--text-base);
      font-size: var(--text-lg);
      line-height: var(--text-lg--line-height);
    }

    /* xl (2026-08-21, design-data 감사 §1-3) — Radio/Switch 형제 4단계 미러.
       catalog Checkbox.sizes.xl + Skia indicator boxSize 30(--text-3xl) 대칭. */
    &[data-size="XL"] {
      --cb-font-size: var(--text-xl);
      --cb-box-size: 30px;
      --cb-gap: var(--spacing-md);
      --label-font-size: var(--text-lg);
      font-size: var(--text-xl);
      line-height: var(--text-xl--line-height);
    }

    &[data-size] {
      font-size: var(--cb-font-size);

      .checkbox {
        width: var(--cb-box-size);
        height: var(--cb-box-size);
      }

      svg {
        width: var(--cb-box-size);
        height: var(--cb-box-size);
      }
    }

    .checkbox {
      width: var(--cb-box-size);
      height: var(--cb-box-size);
      border: 2px solid var(--border);
      border-radius: var(--radius-sm);
      transition: all 0.2s ease;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    svg {
      width: var(--cb-box-size);
      height: var(--cb-box-size);
      fill: none;
      stroke: var(--checkmark-color);
      transition: all 0.2s ease;
    }

    &[data-disabled] {
      color: var(--fg-disabled);
    }

    /* ADR-297 Phase 3g: the indicator's states are the Checkbox rule's tree (generated
       \`partStateStyles\`) on a catalog node — these are Builder widgets'. */
  }

  /* ===== Size delegation from CheckboxGroup ===== */

  /* Group Label font-size */
  .react-aria-CheckboxGroup:where(
      :not([data-catalog-id])
    )[data-checkbox-size="S"] {
    --label-font-size: var(--text-xs);
  }

  .react-aria-CheckboxGroup:where(
      :not([data-catalog-id])
    )[data-checkbox-size="M"] {
    --label-font-size: var(--text-sm);
  }

  .react-aria-CheckboxGroup:where(
      :not([data-catalog-id])
    )[data-checkbox-size="L"] {
    --label-font-size: var(--text-base);
  }

  .react-aria-CheckboxGroup:where(
      :not([data-catalog-id])
    )[data-checkbox-size="XL"] {
    --label-font-size: var(--text-lg);
  }

  .react-aria-CheckboxGroup:where(
      :not([data-catalog-id])
    )[data-checkbox-size="S"]
    .react-aria-Checkbox:where(:not([data-catalog-id])) {
    --cb-font-size: var(--text-sm);
    --cb-box-size: 16px;
    --cb-gap: 6px;
    --label-font-size: var(--text-xs);
    line-height: var(--text-xs--line-height);
  }

  .react-aria-CheckboxGroup:where(
      :not([data-catalog-id])
    )[data-checkbox-size="M"]
    .react-aria-Checkbox:where(:not([data-catalog-id])) {
    --cb-font-size: var(--text-base);
    --cb-box-size: 20px;
    --cb-gap: var(--spacing-sm);
    --label-font-size: var(--text-sm);
    line-height: var(--text-sm--line-height);
  }

  .react-aria-CheckboxGroup:where(
      :not([data-catalog-id])
    )[data-checkbox-size="L"]
    .react-aria-Checkbox:where(:not([data-catalog-id])) {
    --cb-font-size: var(--text-lg);
    --cb-box-size: 24px;
    --cb-gap: 10px;
    --label-font-size: var(--text-base);
    line-height: var(--text-base--line-height);
  }

  .react-aria-CheckboxGroup:where(
      :not([data-catalog-id])
    )[data-checkbox-size="XL"]
    .react-aria-Checkbox:where(:not([data-catalog-id])) {
    --cb-font-size: var(--text-xl);
    --cb-box-size: 30px;
    --cb-gap: var(--spacing-md);
    --label-font-size: var(--text-lg);
    line-height: var(--text-lg--line-height);
  }

  .react-aria-CheckboxGroup:where(:not([data-catalog-id]))[data-checkbox-size]
    .react-aria-Checkbox:where(:not([data-catalog-id])) {
    font-size: var(--cb-font-size);

    .checkbox {
      width: var(--cb-box-size);
      height: var(--cb-box-size);
    }

    svg {
      width: var(--cb-box-size);
      height: var(--cb-box-size);
    }
  }
}
`;export{e as default};