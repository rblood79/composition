var e=`/**
 * Switch Component Styles
 *
 * ADR-345 2e-2: every rule here reaches only the RAC parts drawn without a catalog node
 * (\`:where(:not([data-catalog-id]))\`). A catalog Switch's look — the root's forced-color-adjust and line
 * height, the track's box · border · transition, the thumb's \`::before\` — is the Switch rule's
 * (\`rootSelectors\`, \`sizes\`).
 */

@layer components {
  /* ADR-295 Phase 1 · 2: 글자 토큰을 상자 크기로 쓰던 자리는 px 로 고정했다 (터치 벌에서 글자 토큰이 커지면
     DOM 상자만 커진다). */
  /* ADR-295 Phase 3c-2b: catalog 컴포넌트의 표시 상자 (S2 \`controlSize('sm')\` · Switch track 폭 글자 × 26 / 14 · thumb)
     는 생성 시트의 rule 선택자 (\`*_INDICATOR_SELECTORS\` — RAC 버튼을 넣어 이 시트보다 specificity 가 같거나 높고 뒤에
     실린다) 가 준다. 이 시트의 size 블록은 빌더 chrome (생성 toggle 시트를 싣지 않는다) 의 295 전 px 이다. */
  /* Two structures carry \`.react-aria-Switch\`: the shared \`Switch\` / PropertySwitch (RAC \`Switch\`, the
     \`label\` itself) and the catalog Switch (ADR-256 Phase 3 — RAC \`SwitchField\` \`div\` around a
     \`SwitchButton\` \`label\`). RAC puts the pressed / focus-visible state on the label, so those
     selectors name both. */
  .react-aria-Switch:where(:not([data-catalog-id])) {
    /* Default (non-emphasized): neutral color when selected */
    --switch-color: var(--fg);
    --switch-thumb-color: var(--color-white);

    /* Emphasized: accent color when selected */
    &[data-emphasized] {
      --switch-color: var(--accent);
      --switch-thumb-color: var(--fg-on-accent);
    }

    /* catalog(D3 SSOT) containerStyles = inline-flex — 블록 stretch(flex) 였던
       종전 값은 Skia(fit-content)와 폭 발산 (CSS 388 vs Skia 89, 2026-07-13 sweep).
       S2 Switch 도 inline-flex. */
    display: inline-flex;
    position: relative;
    /* The row (indicator · text) is the root only in the shared Switch (a RAC \`Switch\` — \`label\`); the
       catalog Switch is a RAC \`SwitchField\` column around a \`SwitchButton\` row (ADR-256 Phase 3 — the
       generated sheet lays both out). */
    &:is(label) {
      align-items: center;
      gap: var(--switch-gap, 10px);
    }
    font-size: var(--text-sm);
    line-height: var(--text-sm--line-height);
    --label-font-size: var(--text-sm);
    color: var(--fg);
    forced-color-adjust: none;
    padding: var(--spacing) 0;

    .indicator {
      display: flex;
      align-items: center;
      width: 36px;
      height: 20px;
      border-radius: 20px;
      border: 2px solid var(--border-hover);
      background: var(--accent-subtle);
      transition: all 200ms;

      &:before {
        content: "";
        display: block;
        width: calc(18px - 2px);
        height: calc(18px - 2px);
        border-radius: 18px;
        margin: 0px;
        background: var(--bg-muted);
        /* 이동은 translate, 확대는 scale로 분리해 이동 거리까지 확대되지 않게 한다. */
        transform-origin: left center;
        transition: all 200ms;
      }
    }

    /* ADR-297 Phase 3g: the track's and thumb's states are the Switch rule's tree (generated
       \`partStateStyles\`) on a catalog node — these are Builder widgets'. */

    /* 비활성 시각은 catalog structure.states.disabled의 opacity로만 적용한다.
       별도 text/border/thumb 색을 추가하면 Canvas와 이중 감쇠 차이가 생긴다. */
  }

  /* ===== Size Variants ===== */

  .react-aria-Switch:where(:not([data-catalog-id]))[data-size="S"] {
    font-size: var(--text-xs);
    line-height: var(--text-xs--line-height);
    --label-font-size: var(--text-xs);
    --switch-gap: var(--spacing-sm);

    .indicator {
      width: calc(30px + 2px);
      height: calc(16px + 2px);
      border-radius: 16px;

      &:before {
        width: 14px;
        height: 14px;
        border-radius: 14px;
        margin: 0px;
      }
    }
  }

  .react-aria-Switch:where(:not([data-catalog-id]))[data-size="M"] {
    font-size: var(--text-sm);
    line-height: var(--text-sm--line-height);
    --label-font-size: var(--text-sm);
    --switch-gap: 10px;

    .indicator {
      width: 36px;
      height: 20px;
      border-radius: 20px;

      &:before {
        width: calc(18px - 2px);
        height: calc(18px - 2px);
        border-radius: 18px;
        margin: 0px;
      }
    }
  }

  .react-aria-Switch:where(:not([data-catalog-id]))[data-size="L"] {
    font-size: var(--text-base);
    line-height: var(--text-base--line-height);
    --label-font-size: var(--text-base);
    --switch-gap: var(--spacing-md);

    .indicator {
      width: calc(48px - 4px);
      height: 24px;
      border-radius: 24px;

      &:before {
        width: 20px;
        height: 20px;
        border-radius: 20px;
        margin: 0px;
      }
    }
  }

  /* xl (2026-08-21, design-data 감사 §1-3) — catalog Switch.sizes.xl 은 기존재했으나
     본 수동 CSS xl 블록 부재로 xl 선택 시 md 기본값으로 렌더되던 결손 보수.
     track 52×30 / thumb 24 — Skia indicator {52,30,24,3} 대칭. */
  .react-aria-Switch:where(:not([data-catalog-id]))[data-size="XL"] {
    font-size: var(--text-lg);
    line-height: var(--text-lg--line-height);
    --label-font-size: var(--text-lg);
    --switch-gap: 14px;

    .indicator {
      width: calc(48px + 4px);
      height: 30px;
      border-radius: 30px;

      &:before {
        width: 24px;
        height: 24px;
        border-radius: 24px;
        /* (트랙 높이 - thumb 높이) / 2에서 border 2px을 뺀 내부 여백. */
        margin: 0 calc((30px - 24px) / 2 - 2px);
      }
    }
  }
}
`;export{e as default};