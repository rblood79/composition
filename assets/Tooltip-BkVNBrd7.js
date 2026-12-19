var e=`@layer components {
  /* ========== Tooltip Animations ========== */
  @keyframes tooltip-enter {
    from {
      opacity: 0;
      transform: scale(0.96) var(--tooltip-translate);
    }
    to {
      opacity: 1;
      transform: scale(1) translate3d(0, 0, 0);
    }
  }

  @keyframes tooltip-exit {
    from {
      opacity: 1;
      transform: scale(1) translate3d(0, 0, 0);
    }
    to {
      opacity: 0;
      transform: scale(0.96) var(--tooltip-translate);
    }
  }

  /* ========== Base Tooltip Styles ========== */
  .react-aria-Tooltip:where(:not([data-catalog-id])) {
    /* box-shadow 는 catalog \`Tooltip.structure.containerStyles.boxShadow\` 정본 →
       generated/Tooltip.css 가 emit (2026-07-25). Popover 와 동형. */
    border-radius: var(--radius-sm);
    background: var(--accent);
    color: var(--fg-on-accent);
    forced-color-adjust: none;
    outline: none;
    padding: 6px 10px;
    max-width: 150px;
    font-size: var(--text-xs);
    isolation: isolate;
    transition:
      transform 150ms cubic-bezier(0.16, 1, 0.3, 1),
      opacity 150ms cubic-bezier(0.16, 1, 0.3, 1);

    --tooltip-origin-x: 50%;
    --tooltip-origin-y: 100%;
    --tooltip-translate: translate3d(0, 4px, 0);
    transform-origin: var(--tooltip-origin-x) var(--tooltip-origin-y);

    &[data-entering] {
      will-change: transform, opacity;
      animation: tooltip-enter 150ms cubic-bezier(0.16, 1, 0.3, 1);
    }

    &[data-exiting] {
      will-change: transform, opacity;
      animation: tooltip-exit 100ms ease-in;
    }

    &[data-placement="top"] {
      margin-bottom: 8px;
      --origin: translateY(4px);
      --tooltip-translate: translate3d(0, 4px, 0);
      --tooltip-origin-x: 50%;
      --tooltip-origin-y: 100%;
    }

    &[data-placement="bottom"] {
      margin-top: 8px;
      --origin: translateY(-4px);
      --tooltip-translate: translate3d(0, -4px, 0);
      --tooltip-origin-x: 50%;
      --tooltip-origin-y: 0%;

      & .react-aria-OverlayArrow svg {
        transform: rotate(180deg);
      }
    }

    &[data-placement="right"] {
      margin-left: 8px;
      --origin: translateX(-4px);
      --tooltip-translate: translate3d(-4px, 0, 0);
      --tooltip-origin-x: 0%;
      --tooltip-origin-y: 50%;

      & .react-aria-OverlayArrow svg {
        transform: rotate(90deg);
      }
    }

    &[data-placement="left"] {
      margin-right: 8px;
      --origin: translateX(4px);
      --tooltip-translate: translate3d(4px, 0, 0);
      --tooltip-origin-x: 100%;
      --tooltip-origin-y: 50%;

      & .react-aria-OverlayArrow svg {
        transform: rotate(-90deg);
      }
    }

    & .react-aria-OverlayArrow svg {
      display: block;
      fill: var(--accent);
    }
  }

  /* ========== Reduced Motion Support ========== */
  @media (prefers-reduced-motion: reduce) {
    .react-aria-Tooltip:where(:not([data-catalog-id])) {
      animation: none !important;
      transition: none !important;
    }
  }

  /* ========== Color Variants ========== */
  .react-aria-Tooltip:where(:not([data-catalog-id]))[data-variant="primary"] {
    background: var(--accent);
    color: var(--fg-on-accent);

    & .react-aria-OverlayArrow svg {
      fill: var(--accent);
    }
  }

  .react-aria-Tooltip:where(:not([data-catalog-id]))[data-variant="secondary"] {
    background: var(--bg-inset);
    color: var(--color-white);

    & .react-aria-OverlayArrow svg {
      fill: var(--bg-inset);
    }
  }

  .react-aria-Tooltip:where(:not([data-catalog-id]))[data-variant="tertiary"] {
    background: var(--color-purple-600);
    color: var(--color-white);

    & .react-aria-OverlayArrow svg {
      fill: var(--color-purple-600);
    }
  }

  .react-aria-Tooltip:where(:not([data-catalog-id]))[data-variant="error"] {
    background: var(--negative);
    color: var(--color-white);

    & .react-aria-OverlayArrow svg {
      fill: var(--negative);
    }
  }

  /* ===== Filled Variant ===== */
  .react-aria-Tooltip:where(:not([data-catalog-id]))[data-variant="filled"] {
    background: var(--accent-subtle);
    color: var(--fg);

    & .react-aria-OverlayArrow svg {
      fill: var(--accent-subtle);
    }
  }

  /* ========== Size Variants ========== */
  .react-aria-Tooltip:where(:not([data-catalog-id]))[data-size="S"] {
    padding: 4px 8px;
    max-width: 120px;
    font-size: var(--text-xs);
  }

  .react-aria-Tooltip:where(:not([data-catalog-id]))[data-size="M"] {
    padding: 6px 10px;
    max-width: 150px;
    font-size: var(--text-xs);
  }

  .react-aria-Tooltip:where(:not([data-catalog-id]))[data-size="L"] {
    padding: var(--spacing-xs) var(--spacing-sm);
    max-width: 200px;
    font-size: var(--text-sm);
  }

  /* ========== Forced Colors Mode (High Contrast) ========== */
  @media (forced-colors: active) {
    .react-aria-Tooltip:where(:not([data-catalog-id])) {
      forced-color-adjust: auto;
    }
  }
}
`;export{e as default};