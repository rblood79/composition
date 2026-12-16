var e=`/* ADR-258 (2026-10-12): builder chrome 전용 (apps/builder/src/builder/styles/widgets/index.css — 패널의 색 고르기).
   Preview · Publish 의 ColorArea · ColorThumb 는 catalog rule 의 생성 CSS (generated/ColorArea.css · ColorThumb.css) 가 정본이다. */
/* Component imports removed - managed by index.css */

@layer components {
  .react-aria-ColorArea {
    width: 100%;
    height: 180px;
    border-radius: var(--radius-md);
    flex-shrink: 0;
    contain: layout style;
    touch-action: none;
  }

  .react-aria-ColorThumb {
    border: 4px solid var(--bg-inset);
    box-shadow: var(--shadow-sm);
    width: 16px;
    height: 16px;
    border-radius: 50%;
    box-sizing: border-box;
    will-change: transform;

    &[data-focus-visible] {
      width: 20px;
      height: 20px;
    }
  }

  .react-aria-ColorArea {
    &[data-disabled] {
      background: gray !important;

      .react-aria-ColorThumb {
        background: gray !important;
      }
    }
  }
}
`;export{e as default};