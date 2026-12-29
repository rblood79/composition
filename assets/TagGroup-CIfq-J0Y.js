var e=`/* ============================================================
 * AUTO-GENERATED from catalog TagGroup — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * State styles only — the rest of its DOM visuals is a manual sheet (skipCSSGeneration)
 * ============================================================ */

@layer components {

.react-aria-TagGroup.react-aria-TagGroup:where([data-label-position="side"]) {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: start;
}

.react-aria-TagGroup.react-aria-TagGroup:where([data-label-position="side"]) > :is(.react-aria-Label, .react-aria-FieldLabel) {
  grid-column: 1;
  width: var(--form-label-width);
  text-align: var(--form-label-align, start);
  justify-content: var(--form-label-align, start);
}

.react-aria-TagGroup.react-aria-TagGroup:where([data-label-position="side"]) > :not(.react-aria-Label, .react-aria-FieldLabel) {
  grid-column: 2;
  min-width: 0;
}

.react-aria-TagGroup.react-aria-TagGroup:where([data-label-align="end"]) {
  --form-label-align: end;
}

.react-aria-TagGroup.react-aria-TagGroup:where([data-tag-size="XS"]) {
  --label-font-size: var(--text-2xs);
}

.react-aria-TagGroup.react-aria-TagGroup:where([data-tag-size="S"]) {
  --label-font-size: var(--text-xs);
}

.react-aria-TagGroup.react-aria-TagGroup:where([data-tag-size="M"]) {
  --label-font-size: var(--text-sm);
}

.react-aria-TagGroup.react-aria-TagGroup:where([data-tag-size="L"]) {
  --label-font-size: var(--text-base);
}

.react-aria-TagGroup.react-aria-TagGroup:where([data-tag-size="XL"]) {
  --label-font-size: var(--text-lg);
}

.react-aria-TagGroup.react-aria-TagGroup .react-aria-TagList {
  display: contents;
}

.react-aria-TagGroup.react-aria-TagGroup .tag-list-wrapper {
  display: flex;
  flex-wrap: wrap;
  gap: var(--spacing-sm);
  align-items: center;
  height: 100%;
  min-height: 30px;
}

.react-aria-TagGroup.react-aria-TagGroup:where([data-tag-size="XS"]) .tag-list-wrapper {
  min-height: 30px;
  gap: var(--spacing-sm);
}

.react-aria-TagGroup.react-aria-TagGroup:where([data-tag-size="S"]) .tag-list-wrapper {
  min-height: 22px;
  gap: var(--spacing-sm);
}

.react-aria-TagGroup.react-aria-TagGroup:where([data-tag-size="M"]) .tag-list-wrapper {
  min-height: 30px;
  gap: var(--spacing-sm);
}

.react-aria-TagGroup.react-aria-TagGroup:where([data-tag-size="L"]) .tag-list-wrapper {
  min-height: 42px;
  gap: var(--spacing-sm);
}

.react-aria-TagGroup.react-aria-TagGroup:where([data-tag-size="XL"]) .tag-list-wrapper {
  min-height: 30px;
  gap: var(--spacing-sm);
}

.react-aria-TagGroup.react-aria-TagGroup .react-aria-Tag {
  --tag-color: var(--bg-overlay);
  --tag-text: var(--fg);
  --tag-border: var(--border);
  color: var(--tag-text);
  background: var(--tag-color);
  border: var(--border-width-thin) solid var(--tag-border);
  forced-color-adjust: none;
  border-radius: var(--radius-md);
  padding: var(--spacing-xs) var(--spacing-md);
  font-size: var(--text-sm);
  line-height: var(--text-sm--line-height);
  outline: none;
  cursor: default;
  display: flex;
  align-items: center;
  white-space: nowrap;
  transition: all 200ms;
}

.react-aria-TagGroup.react-aria-TagGroup .react-aria-Tag:first-child {
  display: flex;
  flex-direction: row;
}

.react-aria-TagGroup.react-aria-TagGroup .react-aria-Tag[data-allows-removing] {
  padding-right: var(--spacing-xs);
}

.react-aria-TagGroup.react-aria-TagGroup .react-aria-Tag .react-aria-Text.react-aria-Text {
  font-size: inherit;
  font-weight: inherit;
  line-height: inherit;
  color: inherit;
}

.react-aria-TagGroup.react-aria-TagGroup .react-aria-Tag[data-href] {
  text-decoration: none;
  cursor: pointer;
}

.react-aria-TagGroup.react-aria-TagGroup:where([data-tag-variant="primary"]) .react-aria-Tag {
  --tag-color: var(--accent);
  --tag-text: var(--fg-on-accent);
  --tag-border: var(--accent);
}

.react-aria-TagGroup.react-aria-TagGroup:where([data-tag-variant="secondary"]) .react-aria-Tag {
  --tag-color: var(--bg-inset);
  --tag-text: var(--color-white);
  --tag-border: var(--border);
}

.react-aria-TagGroup.react-aria-TagGroup:where([data-tag-variant="tertiary"]) .react-aria-Tag {
  --tag-color: var(--color-purple-600);
  --tag-text: var(--color-white);
  --tag-border: var(--color-purple-600);
}

.react-aria-TagGroup.react-aria-TagGroup:where([data-tag-variant="error"]) .react-aria-Tag {
  --tag-color: var(--negative);
  --tag-text: var(--color-white);
  --tag-border: var(--negative);
}

.react-aria-TagGroup.react-aria-TagGroup:where([data-tag-variant="surface"]) .react-aria-Tag {
  --tag-color: var(--accent-subtle);
  --tag-text: var(--fg);
  --tag-border: var(--border);
}

.react-aria-TagGroup.react-aria-TagGroup:where([data-tag-size="XS"]) .react-aria-Tag {
  padding: var(--spacing-3xs) var(--spacing-xs);
  font-size: var(--text-2xs);
  line-height: var(--text-2xs--line-height);
  border-radius: var(--radius-sm);
}

.react-aria-TagGroup.react-aria-TagGroup .react-aria-TagList:where([data-tag-size="XS"]) .react-aria-Tag {
  padding: var(--spacing-3xs) var(--spacing-xs);
  font-size: var(--text-2xs);
  line-height: var(--text-2xs--line-height);
  border-radius: var(--radius-sm);
}

.react-aria-TagGroup.react-aria-TagGroup:where([data-tag-size="XS"]) .react-aria-Tag[data-allows-removing] {
  padding-right: var(--spacing-3xs);
}

.react-aria-TagGroup.react-aria-TagGroup .react-aria-TagList:where([data-tag-size="XS"]) .react-aria-Tag[data-allows-removing] {
  padding-right: var(--spacing-3xs);
}

.react-aria-TagGroup.react-aria-TagGroup:where([data-tag-size="XS"]) .tag-show-all-btn {
  padding: var(--spacing-3xs) var(--spacing-xs);
  font-size: var(--text-2xs);
  line-height: var(--text-2xs--line-height);
  border-radius: var(--radius-sm);
}

.react-aria-TagGroup.react-aria-TagGroup:where([data-tag-size="S"]) .react-aria-Tag {
  padding: var(--spacing-2xs) var(--spacing-sm);
  font-size: var(--text-xs);
  line-height: var(--text-xs--line-height);
  border-radius: var(--radius-sm);
}

.react-aria-TagGroup.react-aria-TagGroup .react-aria-TagList:where([data-tag-size="S"]) .react-aria-Tag {
  padding: var(--spacing-2xs) var(--spacing-sm);
  font-size: var(--text-xs);
  line-height: var(--text-xs--line-height);
  border-radius: var(--radius-sm);
}

.react-aria-TagGroup.react-aria-TagGroup:where([data-tag-size="S"]) .react-aria-Tag[data-allows-removing] {
  padding-right: var(--spacing-2xs);
}

.react-aria-TagGroup.react-aria-TagGroup .react-aria-TagList:where([data-tag-size="S"]) .react-aria-Tag[data-allows-removing] {
  padding-right: var(--spacing-2xs);
}

.react-aria-TagGroup.react-aria-TagGroup:where([data-tag-size="S"]) .tag-show-all-btn {
  padding: var(--spacing-2xs) var(--spacing-sm);
  font-size: var(--text-xs);
  line-height: var(--text-xs--line-height);
  border-radius: var(--radius-sm);
}

.react-aria-TagGroup.react-aria-TagGroup:where([data-tag-size="M"]) .react-aria-Tag {
  padding: var(--spacing-xs) var(--spacing-md);
  font-size: var(--text-sm);
  line-height: var(--text-sm--line-height);
  border-radius: var(--radius-md);
}

.react-aria-TagGroup.react-aria-TagGroup .react-aria-TagList:where([data-tag-size="M"]) .react-aria-Tag {
  padding: var(--spacing-xs) var(--spacing-md);
  font-size: var(--text-sm);
  line-height: var(--text-sm--line-height);
  border-radius: var(--radius-md);
}

.react-aria-TagGroup.react-aria-TagGroup:where([data-tag-size="M"]) .react-aria-Tag[data-allows-removing] {
  padding-right: var(--spacing-xs);
}

.react-aria-TagGroup.react-aria-TagGroup .react-aria-TagList:where([data-tag-size="M"]) .react-aria-Tag[data-allows-removing] {
  padding-right: var(--spacing-xs);
}

.react-aria-TagGroup.react-aria-TagGroup:where([data-tag-size="M"]) .tag-show-all-btn {
  padding: var(--spacing-xs) var(--spacing-md);
  font-size: var(--text-sm);
  line-height: var(--text-sm--line-height);
  border-radius: var(--radius-md);
}

.react-aria-TagGroup.react-aria-TagGroup:where([data-tag-size="L"]) .react-aria-Tag {
  padding: var(--spacing-sm) var(--spacing-lg);
  font-size: var(--text-base);
  line-height: var(--text-base--line-height);
  border-radius: var(--radius-lg);
}

.react-aria-TagGroup.react-aria-TagGroup .react-aria-TagList:where([data-tag-size="L"]) .react-aria-Tag {
  padding: var(--spacing-sm) var(--spacing-lg);
  font-size: var(--text-base);
  line-height: var(--text-base--line-height);
  border-radius: var(--radius-lg);
}

.react-aria-TagGroup.react-aria-TagGroup:where([data-tag-size="L"]) .react-aria-Tag[data-allows-removing] {
  padding-right: var(--spacing-sm);
}

.react-aria-TagGroup.react-aria-TagGroup .react-aria-TagList:where([data-tag-size="L"]) .react-aria-Tag[data-allows-removing] {
  padding-right: var(--spacing-sm);
}

.react-aria-TagGroup.react-aria-TagGroup:where([data-tag-size="L"]) .tag-show-all-btn {
  padding: var(--spacing-sm) var(--spacing-lg);
  font-size: var(--text-base);
  line-height: var(--text-base--line-height);
  border-radius: var(--radius-lg);
}

.react-aria-TagGroup.react-aria-TagGroup:where([data-tag-size="XL"]) .react-aria-Tag {
  padding: var(--spacing-md) var(--spacing-xl);
  font-size: var(--text-lg);
  line-height: var(--text-lg--line-height);
  border-radius: var(--radius-lg);
}

.react-aria-TagGroup.react-aria-TagGroup .react-aria-TagList:where([data-tag-size="XL"]) .react-aria-Tag {
  padding: var(--spacing-md) var(--spacing-xl);
  font-size: var(--text-lg);
  line-height: var(--text-lg--line-height);
  border-radius: var(--radius-lg);
}

.react-aria-TagGroup.react-aria-TagGroup:where([data-tag-size="XL"]) .react-aria-Tag[data-allows-removing] {
  padding-right: var(--spacing-md);
}

.react-aria-TagGroup.react-aria-TagGroup .react-aria-TagList:where([data-tag-size="XL"]) .react-aria-Tag[data-allows-removing] {
  padding-right: var(--spacing-md);
}

.react-aria-TagGroup.react-aria-TagGroup:where([data-tag-size="XL"]) .tag-show-all-btn {
  padding: var(--spacing-md) var(--spacing-xl);
  font-size: var(--text-lg);
  line-height: var(--text-lg--line-height);
  border-radius: var(--radius-lg);
}

.react-aria-TagGroup.react-aria-TagGroup .react-aria-Tag .tag-leading-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 14px;
  height: 14px;
  font-size: 14px;
  margin-right: var(--spacing-xs);
  flex-shrink: 0;
  color: inherit;
  pointer-events: none;
}

.react-aria-TagGroup.react-aria-TagGroup .react-aria-Tag > .react-aria-Icon[slot="icon"] {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 14px;
  height: 14px;
  flex-shrink: 0;
  color: inherit;
}

.react-aria-TagGroup.react-aria-TagGroup .react-aria-Tag > .react-aria-Icon[slot="icon"] > svg {
  width: 100%;
  height: 100%;
}

.react-aria-TagGroup.react-aria-TagGroup .react-aria-Tag > .react-aria-Avatar[slot="avatar"] {
  width: 16px;
  height: 16px;
  flex-shrink: 0;
}

.react-aria-TagGroup.react-aria-TagGroup .react-aria-Tag .tag-leading-avatar {
  width: 16px;
  height: 16px;
  border-radius: 50%;
  object-fit: cover;
  margin-right: var(--spacing-xs);
  flex-shrink: 0;
  pointer-events: none;
  background-color: var(--bg-muted);
}

.react-aria-TagGroup.react-aria-TagGroup .react-aria-Tag .tag-remove-btn {
  background: none;
  border: none;
  padding: var(--spacing-2xs);
  margin-left: var(--spacing-2xs);
  color: var(--fg-base);
  outline: none;
  font-size: var(--text-sm);
  border-radius: 100%;
  aspect-ratio: 1/1;
  height: 100%;
  cursor: pointer;
}

.react-aria-TagGroup.react-aria-TagGroup .react-aria-Tag .react-aria-Button[slot="remove"] {
  flex-shrink: 0;
  color: inherit;
}

.react-aria-TagGroup.react-aria-TagGroup:where([data-tag-size="XS"]) .react-aria-Tag > .react-aria-Icon[slot="icon"] {
  width: 14px;
  height: 14px;
}

.react-aria-TagGroup.react-aria-TagGroup:where([data-tag-size="XS"]) .react-aria-Tag .tag-leading-icon {
  width: 14px;
  height: 14px;
  font-size: 14px;
  margin-right: var(--spacing-xs);
}

.react-aria-TagGroup.react-aria-TagGroup:where([data-tag-size="XS"]) .react-aria-Tag > .react-aria-Avatar[slot="avatar"] {
  width: 16px;
  height: 16px;
}

.react-aria-TagGroup.react-aria-TagGroup:where([data-tag-size="XS"]) .react-aria-Tag .tag-leading-avatar {
  width: 16px;
  height: 16px;
  margin-right: var(--spacing-xs);
}

.react-aria-TagGroup.react-aria-TagGroup:where([data-tag-size="XS"]) .react-aria-Tag .react-aria-Button[slot="remove"] {
  width: 18px;
  height: 18px;
  border-radius: 9px;
}

.react-aria-TagGroup.react-aria-TagGroup:where([data-tag-size="XS"]) .react-aria-Tag .tag-remove-btn svg {
  width: 14px;
  height: 14px;
}

.react-aria-TagGroup.react-aria-TagGroup:where([data-tag-size="S"]) .react-aria-Tag > .react-aria-Icon[slot="icon"] {
  width: 14px;
  height: 14px;
}

.react-aria-TagGroup.react-aria-TagGroup:where([data-tag-size="S"]) .react-aria-Tag .tag-leading-icon {
  width: 14px;
  height: 14px;
  font-size: 14px;
  margin-right: var(--spacing-xs);
}

.react-aria-TagGroup.react-aria-TagGroup:where([data-tag-size="S"]) .react-aria-Tag > .react-aria-Avatar[slot="avatar"] {
  width: 16px;
  height: 16px;
}

.react-aria-TagGroup.react-aria-TagGroup:where([data-tag-size="S"]) .react-aria-Tag .tag-leading-avatar {
  width: 16px;
  height: 16px;
  margin-right: var(--spacing-xs);
}

.react-aria-TagGroup.react-aria-TagGroup:where([data-tag-size="S"]) .react-aria-Tag .react-aria-Button[slot="remove"] {
  width: 18px;
  height: 18px;
  border-radius: 9px;
}

.react-aria-TagGroup.react-aria-TagGroup:where([data-tag-size="S"]) .react-aria-Tag .tag-remove-btn svg {
  width: 14px;
  height: 14px;
}

.react-aria-TagGroup.react-aria-TagGroup:where([data-tag-size="M"]) .react-aria-Tag > .react-aria-Icon[slot="icon"] {
  width: 14px;
  height: 14px;
}

.react-aria-TagGroup.react-aria-TagGroup:where([data-tag-size="M"]) .react-aria-Tag .tag-leading-icon {
  width: 14px;
  height: 14px;
  font-size: 14px;
  margin-right: var(--spacing-xs);
}

.react-aria-TagGroup.react-aria-TagGroup:where([data-tag-size="M"]) .react-aria-Tag > .react-aria-Avatar[slot="avatar"] {
  width: 16px;
  height: 16px;
}

.react-aria-TagGroup.react-aria-TagGroup:where([data-tag-size="M"]) .react-aria-Tag .tag-leading-avatar {
  width: 16px;
  height: 16px;
  margin-right: var(--spacing-xs);
}

.react-aria-TagGroup.react-aria-TagGroup:where([data-tag-size="M"]) .react-aria-Tag .react-aria-Button[slot="remove"] {
  width: 18px;
  height: 18px;
  border-radius: 9px;
}

.react-aria-TagGroup.react-aria-TagGroup:where([data-tag-size="M"]) .react-aria-Tag .tag-remove-btn svg {
  width: 14px;
  height: 14px;
}

.react-aria-TagGroup.react-aria-TagGroup:where([data-tag-size="L"]) .react-aria-Tag > .react-aria-Icon[slot="icon"] {
  width: 14px;
  height: 14px;
}

.react-aria-TagGroup.react-aria-TagGroup:where([data-tag-size="L"]) .react-aria-Tag .tag-leading-icon {
  width: 14px;
  height: 14px;
  font-size: 14px;
  margin-right: var(--spacing-xs);
}

.react-aria-TagGroup.react-aria-TagGroup:where([data-tag-size="L"]) .react-aria-Tag > .react-aria-Avatar[slot="avatar"] {
  width: 16px;
  height: 16px;
}

.react-aria-TagGroup.react-aria-TagGroup:where([data-tag-size="L"]) .react-aria-Tag .tag-leading-avatar {
  width: 16px;
  height: 16px;
  margin-right: var(--spacing-xs);
}

.react-aria-TagGroup.react-aria-TagGroup:where([data-tag-size="L"]) .react-aria-Tag .react-aria-Button[slot="remove"] {
  width: 18px;
  height: 18px;
  border-radius: 9px;
}

.react-aria-TagGroup.react-aria-TagGroup:where([data-tag-size="L"]) .react-aria-Tag .tag-remove-btn svg {
  width: 14px;
  height: 14px;
}

.react-aria-TagGroup.react-aria-TagGroup:where([data-tag-size="XL"]) .react-aria-Tag > .react-aria-Icon[slot="icon"] {
  width: 14px;
  height: 14px;
}

.react-aria-TagGroup.react-aria-TagGroup:where([data-tag-size="XL"]) .react-aria-Tag .tag-leading-icon {
  width: 14px;
  height: 14px;
  font-size: 14px;
  margin-right: var(--spacing-xs);
}

.react-aria-TagGroup.react-aria-TagGroup:where([data-tag-size="XL"]) .react-aria-Tag > .react-aria-Avatar[slot="avatar"] {
  width: 16px;
  height: 16px;
}

.react-aria-TagGroup.react-aria-TagGroup:where([data-tag-size="XL"]) .react-aria-Tag .tag-leading-avatar {
  width: 16px;
  height: 16px;
  margin-right: var(--spacing-xs);
}

.react-aria-TagGroup.react-aria-TagGroup:where([data-tag-size="XL"]) .react-aria-Tag .react-aria-Button[slot="remove"] {
  width: 18px;
  height: 18px;
  border-radius: 9px;
}

.react-aria-TagGroup.react-aria-TagGroup:where([data-tag-size="XL"]) .react-aria-Tag .tag-remove-btn svg {
  width: 14px;
  height: 14px;
}

.react-aria-TagGroup.react-aria-TagGroup .tag-show-all-btn {
  width: fit-content;
  background: none;
  border: var(--border-width-thin) solid transparent;
  border-radius: var(--radius-md);
  padding: var(--spacing-xs) var(--spacing-md);
  font-size: var(--text-sm);
  line-height: var(--text-sm--line-height);
  color: var(--accent-content);
  cursor: pointer;
  outline: none;
  display: flex;
  align-items: center;
  white-space: nowrap;
  transition: all 200ms;
}

.react-aria-TagGroup.react-aria-TagGroup [slot="description"] {
  font-size: var(--text-sm);
}

.react-aria-TagGroup.react-aria-TagGroup [slot="errorMessage"] {
  font-size: var(--text-sm);
  color: var(--negative);
}

.react-aria-TagGroup.react-aria-TagGroup .react-aria-Tag:where([data-hovered]) {
  border-color: var(--border-hover);
  background: color-mix(in srgb, var(--tag-color) 92%, black);
}

.react-aria-TagGroup.react-aria-TagGroup .react-aria-Tag:where([data-disabled]) {
  border-color: var(--border-disabled);
  color: var(--fg-disabled);
}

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