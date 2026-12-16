var e=`@layer components {
  /* 입력칸 (\`.react-aria-Input\` · \`.react-aria-TextArea\`) 은 catalog Input rule 의 생성 CSS
     (\`generated/Input.css\`) 가 정본이다 — ADR-253 Phase 3. 여기에 다시 적지 않는다. */

  /* 공통 Label, FieldError */
  .react-aria-Label {
    cursor: default;
    font-size: var(--label-font-size, var(--text-sm));
    line-height: var(--label-line-height, var(--text-sm--line-height));
    font-weight: var(--label-font-weight, 500);
    color: var(--label-color, var(--fg));
    /* margin-bottom: var(--label-margin, 0); */
  }

  .react-aria-FieldError {
    font-size: var(--error-font-size, var(--text-xs));
    color: var(--negative);
    /* margin-top: var(--error-margin, 0); */
  }

  [slot="description"] {
    font-size: var(--text-xs);
    font-weight: 400;
  }
}
`;export{e as default};