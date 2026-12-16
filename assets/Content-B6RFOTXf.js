var e=`@layer components {
  /* Heading component */
  /* S2 \`Heading\` has no font of its own: the browser's h rule (bold · the level's scale) is the
     floor (\`.claude/rules/text-font.md\`). */
  .react-aria-Heading {
    color: var(--fg);
    margin: 0;
  }

  /* Text component — S2 \`Text\` has no font of its own: its size comes from a \`[data-size]\` block
     (an owner's context) or its parent (2026-11-24). */
  .react-aria-Text {
    color: var(--fg);
  }

  /* Description slot */
  .react-aria-Description {
    font-size: var(--text-xs);
    color: var(--fg-base);
  }
}
`;export{e as default};