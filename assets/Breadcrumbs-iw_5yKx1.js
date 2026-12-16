var e=`@layer components {
  /*
   * S2 \`Breadcrumbs.tsx\` (2026-11-13 S2 구조): 조각 = RAC \`Breadcrumb\` (li) 안에 내용 (label Text) 을 감싼
   * \`.breadcrumb-link\` (RAC Link — 현재가 아닐 때) 또는 \`.breadcrumb-current\` (div — 현재 조각), 그 뒤 구분자
   * Icon (편집 가능한 노드 — S2 의 Chevron 자리). 조각 사이 gap · 글자 · 높이는 생성 Breadcrumbs.css 가 catalog
   * \`Breadcrumbs.sizes\` 로 적는다. 생성 Breadcrumb.css 는 로드되지 않아 조각 값은 여기 적는다 (catalog
   * \`Breadcrumb.sizes\` · \`variants.default\` 와 같은 값 — Canvas 는 catalog 를 읽는다).
   */
  .react-aria-Breadcrumbs {
    display: flex;
    align-items: center;
    list-style: none;
    margin: 0;
    padding: 0;
    color: var(--fg);

    /* S2 \`breadcrumbStyles\`: 조각 = 가로 flex. gap = 내용 ↔ 구분자 = S2 \`chevronStyles\` \`marginStart:
     * 'text-to-visual'\` (catalog \`Breadcrumb.sizes[*].gap\` — 6/14 em, 터치 8/17 em). */
    .react-aria-Breadcrumb {
      display: inline-flex;
      align-items: center;
      /* S2 \`breadcrumbStyles\` \`flexShrink: 0\` (catalog \`Breadcrumb.containerStyles\`). */
      flex-shrink: 0;
      gap: calc(
        1em *
          (
            6 / 14 + (8 / 17 - 6 / 14) *
              var(--catalog-token-size-device-touch, 0)
          )
      );
    }

    /* 구분자 Icon = S2 \`<ChevronIcon size="M" />\` 자리 — 크기와 관계없이 10 (× \`--s2-scale\`, catalog
     * \`Breadcrumb.sizes[*].iconSize\`), 색 S2 \`neutral\` (\`trailingIcon.color\`). SVG width/height 속성은 CSS 가
     * 덮는다. */
    .react-aria-Breadcrumb > .react-aria-Icon {
      display: inline-flex;
      width: calc(var(--catalog-token-size-unit, 1px) * 10);
      height: calc(var(--catalog-token-size-unit, 1px) * 10);
      color: var(--fg);

      svg {
        width: 100%;
        height: 100%;
      }
    }

    /* S2 \`linkStyles\` · \`currentStyles\`: 글자는 조각의 크기 글자 (controlFont), 줄 높이는 Link sheet 의 기본
     * 크기 비율 (Canvas \`manualBoxRules\` 와 같은 값). 링크 = \`neutral-subdued\` · hover · focus 때 밑줄,
     * 현재 = \`neutral\` 700. */
    /* (작성자 Link 노드가 든 조각은 그 Link 가 조각의 링크다 — 같은 값.) */
    .breadcrumb-link,
    .react-aria-Breadcrumb > .react-aria-Link,
    .breadcrumb-current {
      font-size: inherit;
      line-height: var(--catalog-token-text-sm--line-height);
      font-family: inherit;
    }

    .breadcrumb-link,
    .react-aria-Breadcrumb > .react-aria-Link {
      position: relative;
      color: var(--fg-muted);
      text-decoration: none;
      border-radius: var(--radius-sm);
      outline: none;
      cursor: pointer;
      transition: color 150ms;

      /* (focus 의 밑줄 · outline 은 catalog \`Breadcrumbs.partStateStyles\` — 생성 Breadcrumbs.css) */
      &[data-hovered] {
        text-decoration: underline;
      }

      /* S2 \`linkStyles\` \`isDisabled\`: color \`disabled\` (catalog \`Breadcrumb\` paint \`isDisabled\` — the label
       * Text's inline color is the same, \`catalogTextMetrics\`), no underline, default cursor. */
      &[data-disabled] {
        cursor: default;
        color: var(--fg-disabled);
        text-decoration: none;
      }
    }

    .breadcrumb-current {
      color: var(--fg);
      /* catalog Breadcrumb.variants.default.currentTextWeight (S2 \`fontWeight: 'bold'\`) */
      font-weight: 700;
    }

    /* label Text 는 링크 · 현재 상자의 글자 (크기 · 굵기 · 줄 높이 · 색) 를 따른다 — \`.react-aria-Text\` 가 자기 값을
     * 선언해 상속이 끊기므로 되살린다. Canvas 는 \`manualBoxRules\` · \`catalogTextMetrics\` 가 같은 값을 준다. */
    :is(
        .breadcrumb-link,
        .breadcrumb-current,
        .react-aria-Breadcrumb > .react-aria-Link
      )
      .react-aria-Text {
      font-size: inherit;
      font-weight: inherit;
      line-height: inherit;
      color: inherit;
    }

    /* Breadcrumbs isDisabled: RAC 가 조각 Link 마다 data-disabled 를 준다 (위 규칙 — S2 \`disabled\` 색).
     * 현재 조각은 S2 \`currentStyles\` 그대로 neutral. */
    &[data-disabled]
      :is(.breadcrumb-link, .react-aria-Breadcrumb > .react-aria-Link) {
      pointer-events: none;
    }
  }

  /* Forced Colors Mode (High Contrast) */
  @media (forced-colors: active) {
    .react-aria-Breadcrumbs {
      forced-color-adjust: auto;
    }
  }
}
`;export{e as default};