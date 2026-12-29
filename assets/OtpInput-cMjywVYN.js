var e=`/* ============================================================
 * AUTO-GENERATED from catalog OtpInput — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: default
 * ============================================================ */

@layer components {

.react-aria-OtpInput {
  /* Base styles — archetype: default */
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    box-sizing: border-box;
    width: fit-content;
    gap: var(--spacing-xs);

  /* Default size */
}


/* ── Tier 2: Composite Delegation ── */


@media (forced-colors: active) {
  .react-aria-OtpInput {
    forced-color-adjust: auto;
  }
}


  .react-aria-OtpInput [data-otp-control] {
    position: relative;
    direction: ltr;
    height: 32px;
  }

  .react-aria-OtpInput [data-otp-cells] {
    display: flex;
    height: 100%;
    gap: var(--spacing-xs);
  }

  .react-aria-OtpInput [data-otp-cell] {
    display: grid;
    position: relative;
    flex: 1 1 0;
    min-width: 0;
    place-items: center;
    box-sizing: border-box;
    border-style: solid;
    border-width: 1px;
    border-radius: 6px;
    border-color: var(--neutral-outline);
    color: var(--neutral-content);
    font-family: source-code-pro, Pretendard, monospace;
    font-size: 16px;
  }

  .react-aria-OtpInput [data-otp-active] {
    border-color: var(--focus-ring);
  }

  .react-aria-OtpInput [data-otp-caret]::after {
    content: "";
    position: absolute;
    width: 1px;
    height: 1em;
    background: currentColor;
    left: 50%;
    top: 50%;
    transform: translateY(-50%);
  }

  .react-aria-OtpInput [data-otp-control] > input.react-aria-Input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    opacity: 0;
  }

  .react-aria-OtpInput [data-otp-control]:focus-within [data-otp-cells] {
    outline: var(--focus-ring-width) solid var(--focus-ring);
    outline-offset: var(--focus-ring-offset);
    border-radius: 6px;
  }

  .react-aria-OtpInput[data-disabled] [data-otp-cell] {
    color: var(--fg-disabled);
    border-color: var(--border-disabled);
  }


} /* @layer components */`;export{e as default};