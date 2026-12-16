var e=`/* ============================================================
 * AUTO-GENERATED from catalog TagGroup — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * State styles only — the rest of its DOM visuals is a manual sheet (skipCSSGeneration)
 * ============================================================ */

@layer components {

.react-aria-TagGroup.react-aria-TagGroup .react-aria-Tag:where([data-selected]) {
  --tag-color: var(--fg);
  --tag-text: var(--bg);
  --tag-border: var(--fg);
}

.react-aria-TagGroup.react-aria-TagGroup .react-aria-Tag:where([data-focus-visible]) {
  outline: var(--focus-ring-width) solid var(--focus-ring);
  outline-offset: var(--focus-ring-offset);
}

.react-aria-TagGroup.react-aria-TagGroup .react-aria-Tag:where([data-pressed]) {
  scale: none;
  transform: perspective(max(var(--catalog-press-height, 0px), calc(var(--catalog-press-width, 0px) / 3), 24px)) translate3d(0, 0, -2px);
}

.react-aria-TagGroup.react-aria-TagGroup .react-aria-Tag {
  will-change: transform;
}

.react-aria-TagGroup.react-aria-TagGroup .react-aria-Tag:where([data-selected]) .tag-remove-btn {
  color: inherit;
}

.react-aria-TagGroup.react-aria-TagGroup .react-aria-Tag .tag-remove-btn:where([data-focus-visible]) {
  outline: var(--focus-ring-width) solid var(--focus-ring);
  outline-offset: -1px;
}

.react-aria-TagGroup.react-aria-TagGroup .react-aria-Tag .tag-remove-btn:where([data-pressed]) {
  scale: none;
  transform: perspective(max(var(--catalog-press-height, 0px), calc(var(--catalog-press-width, 0px) / 3), 24px)) translate3d(0, 0, -2px);
}

.react-aria-TagGroup.react-aria-TagGroup .react-aria-Tag .tag-remove-btn {
  will-change: transform;
  transition: color 200ms, transform 150ms cubic-bezier(0.45, 0, 0.4, 1);
}

.react-aria-TagGroup.react-aria-TagGroup .react-aria-Tag .react-aria-Button[slot=remove]:where([data-focus-visible]) {
  outline-offset: -4px;
}

.react-aria-TagGroup.react-aria-TagGroup[data-emphasized] .react-aria-Tag:where([data-selected]) {
  --tag-color: var(--accent);
  --tag-text: var(--fg-on-accent);
  --tag-border: var(--accent);
}

.react-aria-TagGroup.react-aria-TagGroup .tag-show-all-btn:focus-visible {
  outline: var(--focus-ring-width) solid var(--focus-ring);
  outline-offset: var(--focus-ring-offset);
}

} /* @layer components */`;export{e as default};