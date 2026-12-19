var e=`/* ============================================================
 * AUTO-GENERATED from catalog GridList — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * State styles only — the rest of its DOM visuals is a manual sheet (skipCSSGeneration)
 * ============================================================ */

@layer components {

.react-aria-GridList.react-aria-GridList {
  color: var(--fg);
}

.react-aria-GridList.react-aria-GridList {
  box-sizing: border-box;
}

.react-aria-GridList.react-aria-GridList {
  forced-color-adjust: none;
}

@media (forced-colors: active) {
.react-aria-GridList.react-aria-GridList {
  forced-color-adjust: auto;
}
}

.react-aria-GridList.react-aria-GridList:where([data-drop-target]) {
  background: var(--accent-subtle);
}

.react-aria-GridList.react-aria-GridList {
  outline: none;
}

.react-aria-GridList.react-aria-GridList:where([data-focus-visible]) {
  outline: var(--focus-ring-width) solid var(--focus-ring);
}

.react-aria-GridList.react-aria-GridList:where([data-drop-target]) {
  outline: var(--focus-ring-width) solid var(--focus-ring);
}

.react-aria-GridList.react-aria-GridList:where([data-drop-target]) {
  outline-offset: -1px;
}

.react-aria-GridList.react-aria-GridList > .react-aria-GridListSection {
  display: grid;
  gap: 0;
  width: 100%;
  grid-template-columns: minmax(0, 1fr);
}

.react-aria-GridList.react-aria-GridList > .react-aria-GridListSection > .react-aria-GridListHeader {
  grid-column: 1 / -1;
}

.react-aria-GridList.react-aria-GridList .react-aria-GridListHeader {
  position: sticky;
  z-index: 2;
  top: calc(var(--spacing-sm) * -1);
  font-size: var(--text-base);
  font-weight: 500;
  background: var(--bg-overlay);
  border: var(--border-width-hairline) solid var(--border);
  border-radius: var(--radius-lg);
  padding: var(--spacing-xs) var(--spacing-lg);
  cursor: default;
  user-select: none;
}

.react-aria-GridList.react-aria-GridList .react-aria-DropIndicator {
  display: none;
}

.react-aria-GridList.react-aria-GridList .react-aria-DropIndicator:where([data-drop-target]) {
  display: block;
  outline: var(--focus-ring-width) solid var(--focus-ring);
  outline-offset: -1px;
  background: var(--accent-subtle);
  border-radius: var(--radius-lg);
}

} /* @layer components */`;export{e as default};