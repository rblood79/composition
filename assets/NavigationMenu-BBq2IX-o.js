var e=`@layer components {
  [data-catalog-navigation-viewport] {
    position: absolute;
    box-sizing: border-box;
    pointer-events: none;
    transition:
      top 180ms ease,
      left 180ms ease,
      width 180ms ease,
      height 180ms ease;
  }

  /* Geometric border widths remain on the authored box. The shared viewport
     paints its backdrop without changing the RAC panel's layout or hit area. */
  [data-catalog-navigation-viewport-content] {
    background-color: transparent !important;
    background-image: none !important;
    border-color: transparent !important;
    border-image-source: none !important;
    box-shadow: none !important;
  }

  [data-catalog-navigation-viewport-entering] {
    animation: composition-navigation-panel-in 160ms ease-out;
  }

  @keyframes composition-navigation-panel-in {
    from {
      opacity: 0;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    [data-catalog-navigation-viewport] {
      transition: none;
    }

    [data-catalog-navigation-viewport-entering] {
      animation: none;
    }
  }
}
`;export{e as default};