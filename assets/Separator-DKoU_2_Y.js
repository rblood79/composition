var e=`/** S2 Divider geometry. Paint and S/M/L thickness/radius come from catalog CSS. */
@layer components {
  .react-aria-Separator {
    align-self: stretch;
    flex: 0 0 auto;
    margin: 0;
    padding: 0;
    border: none;
    width: auto;
  }

  /* RAC only emits aria-orientation for vertical separators. */
  .react-aria-Separator[aria-orientation="vertical"] {
    width: 2px;
    height: auto;
  }

  .react-aria-Separator[aria-orientation="vertical"][data-size="S"] {
    width: 1px;
  }

  .react-aria-Separator[aria-orientation="vertical"][data-size="L"] {
    width: 4px;
  }

  @media (forced-colors: active) {
    .react-aria-Separator {
      background: ButtonBorder;
      forced-color-adjust: none;
    }
  }
}
`;export{e as default};