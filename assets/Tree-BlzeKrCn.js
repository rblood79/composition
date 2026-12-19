var e=`/* ============================================================
 * AUTO-GENERATED from catalog Tree — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * State styles only — the rest of its DOM visuals is a manual sheet (skipCSSGeneration)
 * ============================================================ */

@layer components {

.react-aria-Tree.react-aria-Tree {
  color: var(--fg);
}

.react-aria-Tree.react-aria-Tree {
  border-style: solid;
}

.react-aria-Tree.react-aria-Tree {
  border-color: var(--border);
}

.react-aria-Tree.react-aria-Tree {
  box-sizing: border-box;
}

.react-aria-Tree.react-aria-Tree {
  max-height: 100%;
}

.react-aria-Tree.react-aria-Tree {
  forced-color-adjust: none;
}

@media (forced-colors: active) {
.react-aria-Tree.react-aria-Tree {
  forced-color-adjust: auto;
}
}

.react-aria-Tree.react-aria-Tree:where([data-drop-target]) {
  background: color-mix(in srgb, var(--accent) 8%, transparent);
}

.react-aria-Tree.react-aria-Tree {
  outline: none;
}

.react-aria-Tree.react-aria-Tree:where([data-focus-visible]) {
  outline: var(--focus-ring-width) solid var(--focus-ring);
}

.react-aria-Tree.react-aria-Tree:where([data-drop-target]) {
  outline: var(--focus-ring-width) solid var(--focus-ring);
}

.react-aria-Tree.react-aria-Tree:where([data-focus-visible]) {
  outline-offset: var(--focus-ring-inset-offset);
}

.react-aria-Tree.react-aria-Tree:where([data-drop-target]) {
  outline-offset: -1px;
}

.react-aria-Tree.react-aria-Tree[data-selection-mode="multiple"] {
  --checkbox-width: 20px;
}

.react-aria-Tree.react-aria-Tree[data-allows-dragging] {
  --drag-button-width: 23px;
}

.react-aria-Tree.react-aria-Tree .react-aria-TreeItem {
  display: flex;
}

.react-aria-Tree.react-aria-Tree .react-aria-TreeItem {
  width: 100%;
}

.react-aria-Tree.react-aria-Tree .react-aria-TreeItem {
  box-sizing: border-box;
}

.react-aria-Tree.react-aria-Tree .react-aria-TreeItem {
  align-items: center;
}

.react-aria-Tree.react-aria-Tree .react-aria-TreeItem {
  gap: var(--spacing-2xs);
}

.react-aria-Tree.react-aria-Tree .react-aria-TreeItem {
  min-height: calc(var(--catalog-token-size-unit) * 40 / 1);
}

.react-aria-Tree.react-aria-Tree .react-aria-TreeItem {
  padding: var(--spacing-xs) var(--spacing-sm);
}

.react-aria-Tree.react-aria-Tree .react-aria-TreeItem {
  --padding: var(--spacing);
}

.react-aria-Tree.react-aria-Tree .react-aria-TreeItem {
  border-radius: var(--radius-sm);
}

.react-aria-Tree.react-aria-Tree .react-aria-TreeItem {
  position: relative;
}

.react-aria-Tree.react-aria-Tree .react-aria-TreeItem {
  transform: translateZ(0);
}

.react-aria-Tree.react-aria-Tree .react-aria-TreeItem {
  transition: background 200ms, color 200ms;
}

.react-aria-Tree.react-aria-Tree .react-aria-TreeItem {
  font-size: var(--text-base);
}

@media (forced-colors: active) {
.react-aria-Tree.react-aria-Tree .react-aria-TreeItem {
  forced-color-adjust: auto;
}
}

.react-aria-Tree.react-aria-Tree .react-aria-TreeItem:where([data-hovered]) {
  background: color-mix(in srgb, var(--fg-emphasis) 7%, var(--bg));
}

.react-aria-Tree.react-aria-Tree .react-aria-TreeItem:where([data-pressed]) {
  background: color-mix(in srgb, var(--fg-emphasis) 7%, var(--bg));
}

.react-aria-Tree.react-aria-Tree .react-aria-TreeItem:where([data-selected]) {
  background: var(--accent-subtle);
}

.react-aria-Tree.react-aria-Tree .react-aria-TreeItem:where([data-drop-target]) {
  background: color-mix(in srgb, var(--accent) 8%, transparent);
}

@media (forced-colors: active) {
.react-aria-Tree.react-aria-Tree .react-aria-TreeItem:where([data-selected]) {
  background: Highlight;
}
}

.react-aria-Tree.react-aria-Tree .react-aria-TreeItem {
  color: var(--fg);
}

.react-aria-Tree.react-aria-Tree .react-aria-TreeItem:where([data-selected]) {
  color: var(--fg-on-accent);
}

.react-aria-Tree.react-aria-Tree .react-aria-TreeItem:where([data-disabled]) {
  color: var(--fg-disabled);
}

@media (forced-colors: active) {
.react-aria-Tree.react-aria-Tree .react-aria-TreeItem:where([data-selected]) {
  color: HighlightText;
}
}

.react-aria-Tree.react-aria-Tree .react-aria-TreeItem {
  cursor: pointer;
}

.react-aria-Tree.react-aria-Tree .react-aria-TreeItem:where([data-disabled]) {
  cursor: not-allowed;
}

.react-aria-Tree.react-aria-Tree .react-aria-TreeItem:where([data-disabled]) {
  pointer-events: none;
}

.react-aria-Tree.react-aria-Tree .react-aria-TreeItem {
  outline: none;
}

.react-aria-Tree.react-aria-Tree .react-aria-TreeItem:where([data-focus-visible]) {
  outline: var(--focus-ring-width) solid var(--focus-ring);
}

.react-aria-Tree.react-aria-Tree .react-aria-TreeItem:where([data-drop-target]) {
  outline: var(--focus-ring-width) solid var(--focus-ring);
}

.react-aria-Tree.react-aria-Tree .react-aria-TreeItem:where([data-focus-visible]) {
  outline-offset: var(--focus-ring-inset-offset);
}

.react-aria-Tree.react-aria-Tree .react-aria-TreeItem:where([data-focus-visible][data-selected]) {
  outline-offset: -4px;
}

@media (forced-colors: active) {
.react-aria-Tree.react-aria-Tree .react-aria-TreeItem:where([data-focus-visible]) {
  outline-color: Highlight;
}
}

.react-aria-Tree.react-aria-Tree .react-aria-TreeItem[data-allows-dragging] {
  padding-left: var(--spacing-2xs);
}

.react-aria-Tree.react-aria-Tree .react-aria-TreeItem[data-dragging] {
  opacity: 0.6;
}

.react-aria-Tree.react-aria-Tree .react-aria-TreeItem .react-aria-Button[slot="chevron"] {
  all: unset;
  display: flex;
  visibility: hidden;
  align-items: center;
  justify-content: center;
  width: calc(40px + (var(--tree-item-level) - 1) * 16px);
  height: 100%;
  padding-left: calc((var(--tree-item-level) - 1) * 16px);
  flex-shrink: 0;
  cursor: pointer;
}

.react-aria-Tree.react-aria-Tree .react-aria-TreeItem .react-aria-Button[slot="chevron"] .react-aria-Icon {
  height: auto;
}

.react-aria-Tree.react-aria-Tree .react-aria-TreeItem .react-aria-Button[slot="chevron"] svg {
  rotate: 0deg;
  transition: rotate 200ms;
  width: 16px;
  height: 16px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2px;
}

.react-aria-Tree.react-aria-Tree .react-aria-TreeItem[data-has-child-items] .react-aria-Button[slot="chevron"] {
  visibility: visible;
}

.react-aria-Tree.react-aria-Tree .react-aria-TreeItem[data-expanded] .react-aria-Button[slot="chevron"] .react-aria-Icon[data-icon="chevron-right"] svg {
  rotate: 90deg;
}

.react-aria-Tree.react-aria-Tree .react-aria-TreeItem:where([data-selected]) .react-aria-Button {
  color: var(--fg-on-accent);
}

.react-aria-Tree.react-aria-Tree .react-aria-TreeItem .react-aria-Button:not([slot]) {
  margin-left: auto;
  background: transparent;
  border: none;
  padding: var(--spacing-xs);
  border-radius: var(--radius-xs);
  transition: background 200ms;
  cursor: pointer;
}

.react-aria-Tree.react-aria-Tree .react-aria-TreeItem .react-aria-Button:not([slot]):where([data-hovered]) {
  background: color-mix(in srgb, var(--fg) 8%, transparent);
}

.react-aria-Tree.react-aria-Tree .react-aria-TreeItem .react-aria-Button:not([slot]):where([data-pressed]) {
  background: color-mix(in srgb, var(--fg) 12%, transparent);
}

.react-aria-Tree.react-aria-Tree .react-aria-TreeItem:where([data-disabled]) .react-aria-Text {
  color: var(--fg-disabled);
}

.react-aria-Tree.react-aria-Tree .react-aria-TreeItem:where([data-disabled]) .react-aria-Button[slot="chevron"] .react-aria-Icon {
  color: var(--fg-disabled);
}

.react-aria-Tree.react-aria-Tree .react-aria-TreeItem [slot="drag"] {
  all: unset;
  width: 15px;
  text-align: center;
}

.react-aria-Tree.react-aria-Tree .react-aria-TreeItem [slot="drag"]:where([data-focus-visible]) {
  border-radius: var(--radius-xs);
  outline: var(--focus-ring-width) solid var(--focus-ring);
}

.react-aria-Tree.react-aria-Tree .react-aria-TreeItem .react-aria-Checkbox {
  --selected-color: var(--accent);
  --selected-color-pressed: var(--accent);
  --checkmark-color: var(--fg-on-accent);
  --background-color: var(--accent-subtle);
}

.react-aria-Tree.react-aria-Tree .react-aria-TreeItem .react-aria-Checkbox[slot="selection"] {
  padding: 0;
  flex-shrink: 0;
}

.react-aria-Tree.react-aria-Tree .react-aria-TreeItem:where([data-selected]):has(+ [data-selected]) {
  border-end-start-radius: 0;
  border-end-end-radius: 0;
}

.react-aria-Tree.react-aria-Tree .react-aria-TreeItem[data-selected] + .react-aria-TreeItem:where([data-selected]) {
  border-start-start-radius: 0;
  border-start-end-radius: 0;
}

.react-aria-Tree.react-aria-Tree .react-aria-DropIndicator:where([data-drop-target]) {
  outline: var(--focus-ring-width) solid var(--focus-ring);
  margin-left: calc(8px + var(--checkbox-width, 0px) + var(--drag-button-width, 0px) + 46px + (var(--tree-item-level) - 1) * 16px);
}

} /* @layer components */`;export{e as default};