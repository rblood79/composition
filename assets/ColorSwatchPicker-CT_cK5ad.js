var e=`@layer components {
  .react-aria-ColorSwatchPicker {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
  }

  .react-aria-ColorSwatchPickerItem {
    position: relative;
    outline: none;
    border-radius: var(--radius-lg);
    width: fit-content;
    forced-color-adjust: none;

    /* ADR-297 Phase 3g: a catalog item's focus · selected ring · disabled opacity are the ColorSwatchPicker rule's tree
       (generated — state blocks only) — these are Builder widgets'. */

    &:where(:not([data-catalog-id]))[data-disabled] {
      opacity: 0.2;
    }
  }

  /* ADR-295 후속 (2026-10-31): S2 \`ColorSwatchPicker\` 항목의 모서리 = 견본 \`rounding\` (none 0 · default sm ·
     full 원) — 선택 표시 (S2 \`div\`, radius inherit — Canvas \`color_swatch\` 도 견본 모서리) · focus 링이
     견본 모양을 따른다. 사용자 컴포넌트만 ([data-catalog-id] — 빌더 색 팔레트는 위 값 그대로). */
  .react-aria-ColorSwatchPickerItem[data-catalog-id] {
    border-radius: var(--radius-sm);

    &:has(> .react-aria-ColorSwatch[data-rounding="none"]) {
      border-radius: 0;
    }

    &:has(> .react-aria-ColorSwatch[data-rounding="full"]) {
      border-radius: 9999px;
    }
  }

  .react-aria-ColorSwatchPicker {
    &[data-layout="stack"] {
      flex-direction: column;
    }
  }
}
`;export{e as default};