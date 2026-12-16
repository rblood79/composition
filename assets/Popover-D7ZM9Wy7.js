var e=`@layer components {
  /* ========== Animations ========== */
  @keyframes popover-enter {
    from {
      opacity: 0;
      transform: scale(0.95) translate3d(0, var(--popover-offset-y, -8px), 0);
    }
    to {
      opacity: 1;
      transform: scale(1) translate3d(0, 0, 0);
    }
  }

  @keyframes popover-exit {
    from {
      opacity: 1;
      transform: scale(1) translate3d(0, 0, 0);
    }
    to {
      opacity: 0;
      transform: scale(0.95) translate3d(0, var(--popover-offset-y, -8px), 0);
    }
  }

  /* ========== Base Popover Styles ========== */
  .react-aria-Popover {
    /* box-shadow 는 catalog \`Popover.structure.containerStyles.boxShadow\` 정본 →
       generated/Popover.css 가 emit (2026-07-25). 같은 값을 여기 중복 선언하면
       Style Panel 이 읽는 catalog 와 실제 CSS 가 갈라질 수 있어 제거. */
    /* Builder chrome의 내용 맞춤 폭은 사용자 문서의 S2 size 폭과 독립적이다. */
    display: flex;
    flex-direction: column;
    isolation: isolate;
    transition:
      transform 150ms cubic-bezier(0.16, 1, 0.3, 1),
      opacity 150ms cubic-bezier(0.16, 1, 0.3, 1);
    -webkit-font-smoothing: antialiased;
    -moz-osx-font-smoothing: grayscale;

    --popover-origin-x: 50%;
    --popover-origin-y: 0%;
    transform-origin: var(--popover-origin-x) var(--popover-origin-y);

    .react-aria-OverlayArrow svg {
      display: block;
      /* ADR-302: raised 삭제 — catalog Popover 바탕 (popover-background) 과 같은 칠. Builder 자체 popover 는 --popover-background 가 없어 --bg-raised (builder-system) */
      fill: var(--popover-background, var(--bg-raised));
      stroke: var(--border);
      /* ADR-913 slice 5 (2026-06-19): starter Popover.css:26 + Skia popover_arrow
         strokeWidth:2 정본 정렬. 기존 1px 는 composition manual CSS 단독 발산(DOM↔Skia 비대칭). */
      stroke-width: 2px;
    }

    &[data-entering] {
      will-change: transform, opacity;
      animation: popover-enter 150ms cubic-bezier(0.16, 1, 0.3, 1);
    }

    &[data-exiting] {
      will-change: transform, opacity;
      animation: popover-exit 150ms cubic-bezier(0.16, 1, 0.3, 1);
    }

    &[data-open] {
      opacity: 1;
    }

    /* ===== Placement Variants with Origin-Aware Animation ===== */
    &[data-placement="top"] {
      --origin: translateY(8px);
      --popover-offset-y: var(--spacing-sm);
      --popover-origin-x: 50%;
      --popover-origin-y: 100%;

      &:has(.react-aria-OverlayArrow) {
        margin-bottom: 6px;
      }
    }

    &[data-placement="bottom"] {
      --origin: translateY(-8px);
      --popover-offset-y: -8px;
      --popover-origin-x: 50%;
      --popover-origin-y: 0%;

      &:has(.react-aria-OverlayArrow) {
        margin-top: 6px;
      }

      .react-aria-OverlayArrow svg {
        transform: rotate(180deg);
      }
    }

    &[data-placement="right"] {
      --origin: translateX(-8px);
      --popover-offset-y: 0;
      --popover-origin-x: 0%;
      --popover-origin-y: 50%;

      &:has(.react-aria-OverlayArrow) {
        margin-left: 6px;
      }

      .react-aria-OverlayArrow svg {
        transform: rotate(90deg);
      }
    }

    &[data-placement="left"] {
      --origin: translateX(8px);
      --popover-offset-y: 0;
      --popover-origin-x: 100%;
      --popover-origin-y: 50%;

      &:has(.react-aria-OverlayArrow) {
        margin-right: 6px;
      }

      .react-aria-OverlayArrow svg {
        transform: rotate(-90deg);
      }
    }
  }

  /* (2026-06-22) Popover 내부 Dialog 래핑 제거(reference 정합) — Dialog 가 더 이상 없으므로
     position:static 상쇄 규칙 삭제. 모달용 Dialog padding 이 popover dropdown 에 새던 회귀 해소. */

  /* ========== Reduced Motion Support ========== */
  @media (prefers-reduced-motion: reduce) {
    .react-aria-Popover {
      animation: none !important;
      transition: none !important;
    }
  }

  /* ========== Color Variants ========== */
  .react-aria-Popover[data-variant="primary"] {
    border-color: var(--accent);

    .react-aria-OverlayArrow svg {
      stroke: var(--accent);
    }
  }

  .react-aria-Popover[data-variant="secondary"] {
    border-color: var(--border);

    .react-aria-OverlayArrow svg {
      stroke: var(--bg-inset);
    }
  }

  .react-aria-Popover[data-variant="tertiary"] {
    border-color: var(--color-purple-600);

    .react-aria-OverlayArrow svg {
      stroke: var(--color-purple-600);
    }
  }

  .react-aria-Popover[data-variant="error"] {
    border-color: var(--negative);

    .react-aria-OverlayArrow svg {
      stroke: var(--negative);
    }
  }

  /* ===== Filled Variant ===== */
  .react-aria-Popover[data-variant="filled"] {
    background: var(--accent-subtle);
    border: none;
    /* base 와 같은 elevation — 값을 재선언할 이유는 없으나 \`border: none\` 과 한 블록이라
       존치한다. ADR-166 Phase 2: base 가 \`{shadow.md}\` 로 바뀌었으므로 여기도 같은 토큰이어야
       한다. 구 \`color-mix(--fg 15%)\` 를 남기면 이 variant 만 명시도로 이겨 dark 후광이 잔존한다. */
    box-shadow: var(--shadow-md);

    .react-aria-OverlayArrow svg {
      fill: var(--accent-subtle);
      stroke: none;
    }
  }

  /* ========== 칠 (Builder 자체 popover 만) ==========
     catalog 노드의 바탕 · 글자 · 테두리는 Popover rule 의 칠 트리가 정본 (생성 \`generated/Popover.css\`).
     ADR-297 Phase 3 에서 트리 블록이 \`:where()\` 로 낮아져 이 시트가 catalog 노드를 칠하던 것을 막는다. */

  /* ========== Corner (Builder 자체 popover 만) ==========
     catalog 노드 (\`[data-catalog-id]\` — Popover · Dialog · Menu · Tooltip 컴포넌트) 의 모서리는
     catalog Popover rule 이 정본이다 (생성 \`generated/Popover.css\`). 이 시트는 그 뒤에 로드되어
     같은 명시도로 이겼다 — 2026-10-30 live: catalog 16px 이 Preview 에서 8px. */

  /* ========== Size Variants ========== */
  .react-aria-Popover[data-size="S"] {
    font-size: var(--text-sm);
  }

  .react-aria-Popover[data-size="M"] {
    font-size: var(--text-base);
  }

  .react-aria-Popover[data-size="L"] {
    font-size: var(--text-lg);
  }

  /* ========== Forced Colors Mode (High Contrast) ========== */
  @media (forced-colors: active) {
    .react-aria-Popover {
      forced-color-adjust: auto;
    }
  }

  /* S2 Popover의 catalog 표면: RAC의 entering/exiting 수명은 유지한다. */
  @keyframes catalog-popover-enter {
    from {
      opacity: 0;
      translate: var(--popover-s2-x, 0) var(--popover-s2-y, 0);
    }
    to {
      opacity: 1;
      translate: 0 0;
    }
  }
  @keyframes catalog-popover-exit {
    from {
      opacity: 1;
      translate: 0 0;
    }
    to {
      opacity: 0;
      translate: var(--popover-s2-x, 0) var(--popover-s2-y, 0);
    }
  }
  .react-aria-Popover[data-catalog-id] {
    transition:
      opacity 200ms,
      translate 200ms;
    &[data-entering] {
      animation: catalog-popover-enter 200ms ease-out;
    }
    &[data-exiting] {
      animation: catalog-popover-exit 200ms ease-in;
      pointer-events: none;
    }
    &[data-placement="top"] {
      --popover-s2-y: 4px;
    }
    &[data-placement="bottom"] {
      --popover-s2-y: -4px;
    }
    &[data-placement="left"] {
      --popover-s2-x: 4px;
    }
    &[data-placement="right"] {
      --popover-s2-x: -4px;
    }
    &[data-trigger="SubmenuTrigger"] {
      --popover-s2-x: 0;
      --popover-s2-y: 0;
    }
    .react-aria-OverlayArrow svg {
      fill: var(--popover-background);
      stroke: var(--popover-outline);
      stroke-width: 1px;
    }
    @media (prefers-reduced-motion: reduce) {
      animation: none !important;
      transition: none !important;
      translate: none;
    }
  }
}
`;export{e as default};