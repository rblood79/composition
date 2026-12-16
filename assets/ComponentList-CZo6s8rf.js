var e=`@layer components {
  /* Components Panel 전용 스타일 */
  .panel-wrapper[data-panel="components"] {
    /* 카테고리 헤더 스타일 */
    .category-info {
      display: flex;
      align-items: center;
      gap: var(--spacing);
    }

    .category-icon-small {
      color: var(--accent);
      flex-shrink: 0;
    }

    /* section-content: 컴포넌트 그리드 레이아웃 */

    /* list-group: 그리드 레이아웃 래퍼 */
    .list-group {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(64px, 1fr));
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: var(--spacing-sm);
    }

    /* list-item = button (통합 구조) */
    .list-item {
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: var(--gap);
      padding: var(--spacing-xs);
      font-size: var(--text-xs);
      background-color: var(--bg);
      border: 1px solid var(--border);
      border-radius: var(--radius-md);
      color: var(--fg);
      transition:
        background-color 0.2s ease,
        border-color 0.2s ease,
        color 0.2s ease,
        opacity 0.2s ease;
      cursor: pointer;
      /* 카드 100 = 행 28 × 3 + gap 8 × 2 — 패널 세로 모듈 (2026-09-13). 종전 aspect-ratio 1
         은 열 폭에 따라 104.5 등 격자 밖 값이 됐다. */
      box-sizing: border-box;
      height: calc(var(--control-size) * 3 + var(--spacing-sm) * 2);

      .list-item-icon {
        position: relative;
        border: none;
        border: 1px solid var(--border);
        background: var(--bg-inset);
        padding: var(--spacing-sm);
        cursor: pointer;
        z-index: 1;
        display: flex;
        align-items: center;
        justify-content: center;
        transition:
          background-color 0.2s ease,
          border-color 0.2s ease,
          stroke 0.2s ease;
        stroke: var(--fg-muted);
        border-radius: var(--spacing-sm);
      }

      .list-item-name {
        width: 100%;
        font-size: var(--text-xs);
        font-weight: var(--font-weight-semibold);
        text-overflow: ellipsis;
        overflow: hidden;
        white-space: nowrap;
        padding: 0 var(--spacing-2xs);
        text-align: center;
        color: var(--accent);
      }

      .react-aria-Badge {
        position: absolute;
        top: 0;
        right: 0;
        translate: 33% -33%;
        background-color: var(--negative);
        color: var(--color-white);
        border-radius: 48px;
        font-size: var(--text-xs);
        line-height: var(--text-xs--line-height);
        aspect-ratio: 1;
        font-family: var(--font-mono);
        font-weight: var(--font-weight-normal);
        padding: var(--spacing-2xs);
        display: flex;
        align-items: center;
        justify-content: center;
        width: var(--text-xl);
        height: var(--text-xl);
      }

      &:hover {
        border-color: color-mix(in srgb, var(--accent) 85%, black);
        background-color: var(--color-primary-100);
        color: var(--fg-emphasis);
      }
    }
  }
}
`;export{e as default};