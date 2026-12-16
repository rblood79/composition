var e=`/**
 * Label Component Styles
 *
 * Label은 텍스트 콘텐츠에 맞게 크기 결정 (fit-content)
 *
 * skipCSSGeneration: true — ADR-106-c 정당화 (G3 → G2 재판정)
 *
 * 이유: base.css의 --label-font-size CSS 변수 상속 메커니즘 보존
 *   base.css에서 \`.react-aria-Label { font-size: var(--label-font-size, var(--text-sm)); }\` 를 선언.
 *   부모 컴포넌트(TextField/Checkbox/RadioGroup 등 22개+)가 --label-font-size CSS 변수를 주입.
 *   만약 generated CSS가 \`.react-aria-Label[data-size="M"] { font-size: var(--text-sm); }\` 를 emit하면,
 *   CSS specificity로 base.css의 var(--label-font-size) 상속 패턴을 파괴
 *   → 부모 주입 font-size 무시됨 (CSSGenerator 구조적 미지원).
 *
 * 필드 Label은 catalog의 실제 Text/NBSP/Icon 자식을 inline 흐름으로 배치한다.
 * 크기 CSS 변수 상속은 유지하고, typed part 기본값과 authored override는 DOM binding이 전달한다.
 * Canvas는 같은 catalog 값과 Rust가 계산한 line/fragment를 소비한다.
 */

@layer components {
  .react-aria-Label {
    display: inline;
    box-sizing: border-box;
    width: fit-content;
    height: fit-content;
    white-space: nowrap;
    font-weight: 500;
    background: transparent;
    border: none;
    padding: 0;
  }

  /* ===== Variant — G3 residual debt: LabelSpec.variants 없음, spec 미연결 독립 정의 ===== */

  .react-aria-Label[data-variant="accent"] {
    color: var(--fg);
  }

  .react-aria-Label[data-variant="neutral"] {
    color: var(--fg-muted);
  }

  .react-aria-Label[data-variant="purple"] {
    color: var(--color-purple-600);
  }

  .react-aria-Label[data-variant="negative"] {
    color: var(--negative);
  }

  /* ===== State ===== */

  /* (RAC \`Label\` is not focusable — D1: this never reaches a catalog label; Builder widgets only) */
  .react-aria-Label:where(
      :not([data-catalog-id], [data-catalog-id] *)
    )[data-focus-visible] {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }

  .react-aria-Label[data-disabled] {
    opacity: 0.38;
    cursor: not-allowed;
    pointer-events: none;
  }

  /* ===== Necessity Indicator ===== */

  .necessity-indicator {
    margin-left: 0.25em;
  }

  .necessity-indicator.icon {
    color: var(--negative);
    font-weight: 700;
  }

  .necessity-indicator.label {
    color: var(--fg-muted);
    font-weight: 400;
    font-size: 0.85em;
  }

  @media (forced-colors: active) {
    .react-aria-Label {
      forced-color-adjust: auto;
    }
  }
}
`;export{e as default};