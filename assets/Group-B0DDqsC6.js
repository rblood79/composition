var e=`/**
 * Group Component Styles — RAC Group (\`div[role=group]\`)
 *
 * ADR-256 Phase 6a: a neutral container. Its look comes from the catalog rule (no paint) and,
 * inside a field, from the field's part rule. The old layout group's builder indicators
 * (dashed outline · label badge) and disabled dimming are gone — the Canvas drew neither, and
 * layout grouping is a frame (ADR-130).
 *
 * @see https://react-aria.adobe.com/Group
 */

@layer components {
  .react-aria-Group {
    position: relative;
    display: block;
    padding: 0;
    margin: 0;
  }
}
`;export{e as default};