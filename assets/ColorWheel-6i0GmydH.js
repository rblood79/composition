var e=`/* ADR-258 (2026-10-12): builder chrome 전용 (apps/builder/src/builder/styles/widgets/index.css — 패널의 색 고르기).
   Preview · Publish 의 ColorWheel · ColorThumb 는 catalog rule 의 생성 CSS (generated/ColorWheel.css · ColorThumb.css) 가 정본이다. */
@layer components {
  .react-aria-ColorThumb {
    border: 4px solid var(--bg-inset);
    box-shadow: var(--shadow-sm);
    width: 16px;
    height: 16px;
    border-radius: 50%;
    box-sizing: border-box;

    &[data-focus-visible] {
      width: 20px;
      height: 20px;
    }
  }

  .react-aria-ColorWheel {
    &[data-disabled] {
      .react-aria-ColorWheelTrack {
        background: gray !important;
      }

      .react-aria-ColorThumb {
        background: gray !important;
        opacity: 0.5;
      }
    }
  }
}
`;export{e as default};