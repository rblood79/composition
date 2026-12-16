var e=`@layer components {
  .react-aria-Link {
    /* Local color variable — variant overrides only this */
    --link-color: var(--accent);

    position: relative;
    display: inline-flex;
    align-items: center;
    gap: var(--spacing);
    font-weight: 400;
    text-decoration: none;
    cursor: pointer;
    transition: all 200ms;
    border-radius: var(--radius-sm);
    outline: none;

    /* (S2 \`Link.tsx\`: hover brings the underline back — no thickness or offset of its own, 2026-12-06.) */
    &[data-hovered] {
      text-decoration: underline;
    }

    /* ADR-297 Phase 3b: a catalog Link's disabled dim and focus ring are the Link rule's state tree
       (generated \`:where\` blocks, which this sheet's state selectors would outrank) — Builder Link only. */

    /* ===== Color Variants ===== */

    /* primary (기본): accent 계열 */
    &[data-variant="primary"] {
      --link-color: var(--accent);
    }

    /* secondary: neutral 텍스트 색상 */
    &[data-variant="secondary"] {
      --link-color: var(--fg);
    }

    &[data-static-color="black"] {
      --link-color: var(--color-black);
    }

    &[data-static-color="white"] {
      --link-color: var(--color-white);
    }

    /* S2 1.8.0 isStandalone (2026-10-10): 문단 밖 단독 링크 = medium weight. 값의 정본은
       catalog Link rule 의 top-level containerVariants.standalone (Canvas 가 같은 값을 읽는다 —
       rulePaint.ts). [data-size] 를 겹쳐 생성 size 블록(font-weight 400, 동일 특이도·뒤 순서)을
       이긴다. 밑줄은 우리 Link 가 rest 에서 이미 없어 바뀌지 않는다.
       현재 항목 (\`[data-current]\` — Nav 의 현재 Link, 2026-11-14) 은 뺀다: 굵기는 Link rule 의 isCurrent
       상태 값 (생성 Link.css) 이 정한다. */
    &[data-size][data-standalone="true"]:not([data-current]) {
      font-weight: 500;
    }

    /* ===== Size Variants ===== */

    &[data-size="XS"] {
      font-size: var(--text-2xs);
    }

    &[data-size="S"] {
      font-size: var(--text-xs);
    }

    &[data-size="M"] {
      font-size: var(--text-sm);
    }

    &[data-size="L"] {
      font-size: var(--text-base);
    }

    &[data-size="XL"] {
      font-size: var(--text-lg);
    }
  }

  /* 글자색 — Builder 자체 Link 만 (catalog 노드 \`[data-catalog-id]\` 는 Link rule 의 칠 트리가 정본, 생성
     \`generated/Link.css\` — ADR-297 Phase 3: 트리 블록이 \`:where()\` 라 이 시트의 상태 색이 이기면 Canvas 와 갈린다). */

  /* High contrast mode support */
  @media (forced-colors: active) {
    .react-aria-Link {
      &[data-hovered] {
        text-decoration: underline;
      }

      /* (a catalog Link's ring is the generated sheet's, loaded after this one — Builder links only) */

      &[data-disabled] {
        color: GrayText;
      }
    }
  }
}
`;export{e as default};