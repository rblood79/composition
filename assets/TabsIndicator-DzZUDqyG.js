var e=`/* ============================================================
 * Tabs Indicator Supplement (manual — complements generated Tabs family CSS)
 *
 * ADR-345 2e-2: every rule here reaches only the RAC parts drawn without a catalog node
 * (\`:where(:not([data-catalog-id], [data-catalog-id] *))\`). What a catalog Tab · SelectionIndicator takes
 * from this sheet — the bar's box · transition · forced colors · reduced motion, the label Text's
 * inheritance — is the Tab rule's \`structure.composition.rootSelectors\` (the Canvas reads the same
 * entries); a catalog Tab's \`::before\` line was always transparent (its selected color is
 * scoped below), so it is not carried over.
 *
 * Why manual: indicator pattern has two render modes + orientation branch:
 *   1. default: ::before 선/막대, [data-selected]에서 색 변경
 *   2. showIndicator=true: <SelectionIndicator> DOM 요소, ::before 숨김
 * CSS generator (archetype-based)는 이 복합 상태를 표현하지 못함.
 *
 * 복원 배경: ADR-059 B1.7 (e27665c7)에서 수동 Tabs.css 전체 삭제 시
 * indicator 블록까지 함께 소실되어 showIndicator prop이 시각 반영 불가 상태였음.
 * ============================================================ */

@layer components {
  /* 선택 표시의 S2 neutral 색상 */
  .react-aria-Tabs:where(:not([data-catalog-id], [data-catalog-id] *)),
  .react-aria-TabList:where(:not([data-catalog-id], [data-catalog-id] *)) {
    --tab-accent: var(--fg);
  }

  /* Tab 기본: position:relative로 ::before/SelectionIndicator 앵커 제공 */
  .react-aria-Tab:where(:not([data-catalog-id], [data-catalog-id] *)) {
    position: relative;
  }

  /* selected 상태 — 색상만 변경 (S2 ui 글꼴 굵기 400 유지) */
  /* (ADR-297 Phase 3g: a catalog Tab's selected color is the Tab rule's paint tree — Builder tabs only) */
  .react-aria-Tab:where(
      :not([data-catalog-id], [data-catalog-id] *)
    )[data-selected] {
    color: var(--fg);
  }

  /* ADR-234 Phase 3c — Tab instance 의 label Text 는 Tab 글자 (크기 · 굵기 · 줄 높이 · 상태별 색) 를 상속한다.
     \`.react-aria-Text\` 가 자기 값을 선언해 상속이 끊기므로 되살린다 (Button \`.button-base > *\` 선례).
     Canvas 는 \`itemLabelInheritance.ts\` 가 같은 값을 주입. label 인라인 style (작성자 값) 은 여전히 이긴다.
     클래스 반복 = \`.react-aria-Text[data-size]\` (0,2,0) 보다 높은 specificity. */
  .react-aria-Tab:where(:not([data-catalog-id], [data-catalog-id] *))
    .react-aria-Text:where(
      :not([data-catalog-id], [data-catalog-id] *)
    ).react-aria-Text {
    font-size: inherit;
    font-weight: inherit;
    line-height: inherit;
    color: inherit;
  }

  /* ========== 기본 모드: ::before 선/막대 ========== */
  .react-aria-Tab:where(
      :not([data-catalog-id], [data-catalog-id] *)
    )[data-orientation="horizontal"]::before {
    content: "";
    position: absolute;
    bottom: 0;
    left: 0;
    right: 0;
    height: 2px;
    background: transparent;
    transition: background 200ms;
  }

  .react-aria-Tab:where(
      :not([data-catalog-id], [data-catalog-id] *)
    )[data-orientation="horizontal"][data-selected]::before {
    background: var(--tab-accent);
  }

  .react-aria-Tab:where(
      :not([data-catalog-id], [data-catalog-id] *)
    )[data-orientation="vertical"]::before {
    content: "";
    position: absolute;
    top: 0;
    bottom: 0;
    left: -12px;
    width: 2px;
    background: transparent;
    transition: background 200ms;
  }

  .react-aria-Tab:where(
      :not([data-catalog-id], [data-catalog-id] *)
    )[data-orientation="vertical"][data-selected]::before {
    background: var(--tab-accent);
  }

  /* ========== showIndicator=true 모드: SelectionIndicator DOM ========== */
  .react-aria-TabList:where(
      :not([data-catalog-id], [data-catalog-id] *)
    )[data-show-indicator="true"]
    .react-aria-Tab:where(
      :not([data-catalog-id], [data-catalog-id] *)
    )::before {
    display: none;
  }

  .react-aria-Tab:where(:not([data-catalog-id], [data-catalog-id] *))
    .react-aria-SelectionIndicator:where(
      :not([data-catalog-id], [data-catalog-id] *)
    ) {
    position: absolute;
    border-radius: 9999px;
    pointer-events: none;
    transition:
      translate 200ms cubic-bezier(0.16, 1, 0.3, 1),
      width 200ms cubic-bezier(0.16, 1, 0.3, 1),
      height 200ms cubic-bezier(0.16, 1, 0.3, 1);
  }

  .react-aria-TabList:where(
      :not([data-catalog-id], [data-catalog-id] *)
    )[data-orientation="horizontal"]
    .react-aria-Tab:where(:not([data-catalog-id], [data-catalog-id] *))
    .react-aria-SelectionIndicator:where(
      :not([data-catalog-id], [data-catalog-id] *)
    ) {
    left: 0;
    bottom: 0;
    width: 100%;
    height: 2px;
  }

  .react-aria-TabList:where(
      :not([data-catalog-id], [data-catalog-id] *)
    )[data-orientation="vertical"]
    .react-aria-Tab:where(:not([data-catalog-id], [data-catalog-id] *))
    .react-aria-SelectionIndicator:where(
      :not([data-catalog-id], [data-catalog-id] *)
    ) {
    top: 0;
    left: -12px;
    height: 100%;
    width: 2px;
  }

  @media (forced-colors: active) {
    .react-aria-Tab:where(:not([data-catalog-id], [data-catalog-id] *))
      .react-aria-SelectionIndicator:where(
        :not([data-catalog-id], [data-catalog-id] *)
      ) {
      forced-color-adjust: none;
      background: Highlight;
    }
    .react-aria-Tab:where(
        :not([data-catalog-id], [data-catalog-id] *)
      )[data-disabled]
      .react-aria-SelectionIndicator:where(
        :not([data-catalog-id], [data-catalog-id] *)
      ) {
      background: GrayText;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .react-aria-Tab:where(:not([data-catalog-id], [data-catalog-id] *))
      .react-aria-SelectionIndicator:where(
        :not([data-catalog-id], [data-catalog-id] *)
      ),
    .react-aria-Tab:where(
        :not([data-catalog-id], [data-catalog-id] *)
      )[data-orientation="horizontal"]::before,
    .react-aria-Tab:where(
        :not([data-catalog-id], [data-catalog-id] *)
      )[data-orientation="vertical"]::before {
      transition: none;
    }
  }
}
`;export{e as default};