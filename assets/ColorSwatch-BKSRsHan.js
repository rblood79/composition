var e=`/* Component imports removed - managed by index.css */

@layer components {
  .react-aria-ColorSwatch {
    /* S2 swatch 는 정사각 (size × size) — 높이는 생성 CSS 의 per-size height, 폭은 그 비율.
       (종전 고정 width/height 28px 는 S/L 에서 직사각이었다, 2026-10-10.) Canvas 는 같은
       정사각을 \`styleOf\` 가 공급한다 (compositionRoot.ts). */
    aspect-ratio: 1 / 1;
    border-radius: var(--radius-md);
    /* 경계선은 S2 \`border: 1px solid gray-1000/42\` — 견본 DOM inline (\`domBinding\`) · Canvas
       \`color_swatch\` 가 같은 값 (\`colorHandle.ts\`). 옛 inset box-shadow 링은 2026-11-18 삭제. */
  }

  /* S2 1.8.0 \`rounding\` (2026-10-10): default → sm · none → 0 · full → 원 — 생성 size 블록은 S2 기본
     (default = {radius.sm}, ADR-295 후속 2026-10-31). 값의 정본은 catalog ColorSwatch rule 의 top-level
     containerVariants.rounding (Canvas 가 같은 블록을 읽는다 — rulePaint.ts). nested
     composition 에 두면 catalogSizeAxisSkip 이 per-size height 공급을 끊어 수동 sheet 로 적는다.
     [data-size] 를 겹쳐 생성 size 블록(동일 특이도, 뒤 순서)의 모서리를 이긴다. */
  .react-aria-ColorSwatch[data-size][data-rounding="default"] {
    border-radius: var(--radius-sm);
  }

  .react-aria-ColorSwatch[data-size][data-rounding="none"] {
    border-radius: 0;
  }

  .react-aria-ColorSwatch[data-size][data-rounding="full"] {
    border-radius: 9999px;
  }
}
`;export{e as default};