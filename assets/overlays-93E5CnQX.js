var e=`@import "./animations.css";

@layer components {
  .react-aria-ModalOverlay {
    position: fixed;
    top: 0;
    left: 0;
    width: 100vw;
    display: flex;
    align-items: center;
    justify-content: center;
    height: var(--visual-viewport-height);
    background: var(--overlay-backdrop);
    z-index: 100;
  }

  .react-aria-ModalOverlay,
  .react-aria-SheetBackdrop {
    &[data-entering] {
      animation: modal-fade 200ms both;
    }

    &[data-exiting] {
      /* Sheet의 scroll 종료가 fade보다 늦어도 배경이 다시 나타나지 않는다. */
      animation: modal-fade 150ms reverse ease-in both;
    }

    @media (prefers-reduced-motion: reduce) {
      &[data-entering],
      &[data-exiting] {
        animation: none;
      }
    }
  }

  .react-aria-Modal {
    /* ADR-141 Phase 5 (P4 / 감사 H14·H15): radius lg→xl + max-width 300px→min(500px,90vw)
       — starter Modal 정합. radius 는 ModalSpec.sizes.md.borderRadius 와 동일 토큰(R5 dual-CSS).
       max-width 는 min() 복합값이라 ContainerStylesSchema 미수용 → 수동 CSS 전용. */
    border-radius: var(--radius-xl);
    outline: none;
    /* box-shadow 는 catalog \`Modal.structure.containerStyles.boxShadow\` 정본 →
       generated/Modal.css 가 emit (2026-07-25). 여기 있던 \`var(--drop-shadow-md)\` 는
       drop-shadow() filter 함수를 box-shadow 에 쓴 타입 오용이라 계산값이 \`none\` 이었다
       — 즉 Modal 은 그동안 그림자가 아예 없었다(live 실측). */
    background: var(--bg-overlay);
    color: var(--fg);
    border: 1px solid var(--border-hover);
    max-width: min(500px, 90vw);

    &[data-entering] {
      animation: modal-zoom 300ms cubic-bezier(0.175, 0.885, 0.32, 1.275);
    }
  }

  .react-aria-Dialog:where(:not([data-catalog-id])) {
    outline: none;
    box-sizing: border-box;
    overflow: auto;
    padding: var(--spacing-md);
    max-height: inherit;

    .react-aria-Heading[slot="title"] {
      line-height: 1;
      margin-top: 0;
    }
  }

  .react-aria-Popover:where(:not([data-catalog-id])) {
    outline: none;
    background: var(--bg-overlay);
    border: 1px solid var(--border);
    border-radius: var(--radius-md);
    /* box-shadow 제거 (2026-07-25): \`--drop-shadow-md\` 는 \`drop-shadow(...)\` **filter 함수**라
       box-shadow 값으로는 무효 — 계산값이 \`none\` 으로 죽던 선언이었다(live 실측). 게다가 이
       파일은 index.css 30행이라 뒤에 오는 정의에 어차피 덮였다. Popover elevation 정본은
       catalog \`structure.containerStyles.boxShadow\` → generated/Popover.css.
       ※ 아래 \`.react-aria-Modal\` 의 동일 무효 선언은 고치면 없던 그림자가 새로 생기는
         시각 변경이라 별도 판단 대상으로 남긴다. */

    &[data-entering] {
      animation: modal-fade 200ms;
    }
  }

  /* RAC PreviewTrigger 의 long press 방지 (usePreviewTrigger 가 trigger 에 inline 으로 주던 값).
     inline 으로 두면 RAC 가 trigger 의 작성 style 전체를 덮어 이 sheet 로 옮겼다
     (catalog/runtime/previewTriggerTarget.components.tsx — 2026-11-14). */
  [data-preview-trigger] {
    -webkit-touch-callout: none;
    -webkit-user-drag: none;
  }
}
`;export{e as default};