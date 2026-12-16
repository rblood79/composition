var e=`/*
 * Field.css — 독립 구조 유틸리티 CSS (ADR-106-d G2 정당화)
 *
 * 이 파일은 FieldSpec 의 CSS 파생물이 아닌 composition 고유 구조 컴포넌트 전용 CSS 이다.
 * - FieldSpec (skipCSSGeneration: true) 이 emit 하는 selector 는 \`.react-aria-Field\`
 * - 이 파일의 selector (.react-aria-FieldGroup / .react-aria-DataField) 는 다른 scope
 * - CSS 변수 5건 spec token 파생 (--spacing-sm, --spacing-2, --text-sm, --text-base, --radius-sm)
 * - residual debt: .value-image 40px×40px 고정 수치 — spec.sizes 미선언 (ADR-106-d R1)
 * - 근거: ADR-106-d, ADR-059 Tier 3 예외 목록 등록
 */
@layer components {
  /* FieldGroup for grouping form elements */
  .react-aria-FieldGroup {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-sm);
  }

  /* DataField - Collection 데이터 표시 컴포넌트 */
  .react-aria-DataField {
    display: flex;
    align-items: center;
    gap: var(--spacing-2);
    font-size: var(--text-sm);
  }

  .react-aria-DataField .label {
    font-weight: 600;
  }

  .react-aria-DataField .value {
  }

  /* Empty value */
  .react-aria-DataField .value-empty {
    font-style: italic;
  }

  /* Boolean value */
  .react-aria-DataField .value-boolean {
    font-weight: 600;
    font-size: var(--text-base);
  }

  /* Number value */
  .react-aria-DataField .value-number {
    font-variant-numeric: tabular-nums;
  }

  /* Email value */
  .react-aria-DataField .value-email {
    text-decoration: none;
  }

  .react-aria-DataField .value-email:hover {
    text-decoration: underline;
  }

  /* URL value */
  .react-aria-DataField .value-url {
    text-decoration: none;
  }

  .react-aria-DataField .value-url:hover {
    text-decoration: underline;
  }

  /* Image value */
  .react-aria-DataField .value-image {
    width: 40px;
    height: 40px;
    border-radius: var(--radius-sm);
    object-fit: cover;
  }
}
`;export{e as default};