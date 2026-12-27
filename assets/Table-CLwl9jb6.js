var e=`/* ============================================================
 * AUTO-GENERATED from catalog Table — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * State styles only — the rest of its DOM visuals is a manual sheet (skipCSSGeneration)
 * ============================================================ */

@layer components {

.react-aria-Table.react-aria-Table:where([data-drop-target]) {
  background: color-mix(in srgb, var(--accent) 8%, transparent);
}

.react-aria-Table.react-aria-Table:where([data-focus-visible]) {
  outline: var(--focus-ring-width) solid var(--focus-ring);
}

.react-aria-Table.react-aria-Table:where([data-drop-target]) {
  outline: var(--focus-ring-width) solid var(--focus-ring);
}

.react-aria-Table.react-aria-Table:where([data-focus-visible]) {
  outline-offset: var(--focus-ring-offset);
}

.react-aria-Table.react-aria-Table:where([data-drop-target]) {
  outline-offset: -1px;
}

.react-aria-Table.react-aria-Table .react-aria-Row:where([data-striped]) {
  background: var(--table-stripe);
}

.react-aria-Table.react-aria-Table .react-aria-Row:where([data-sync-active]) {
  background: var(--bg-muted);
}

.react-aria-Table.react-aria-Table :where(.react-aria-Row:not([data-hovered], [data-pressed], [data-selected], [data-drop-target])) .react-aria-Cell:where([data-stripe="on"]) {
  background: var(--table-stripe);
}

.react-aria-Table.react-aria-Table :where(.react-aria-Row:not([data-hovered], [data-pressed], [data-selected], [data-drop-target])) .react-aria-Cell:where([data-stripe="off"]) {
  background: var(--bg);
}

.react-aria-Table.react-aria-Table .react-aria-Row {
  --catalog-row-text: initial;
}

.react-aria-Table.react-aria-Table .react-aria-Row:where([data-selected]) {
  --catalog-row-text: currentColor;
}

.react-aria-Table.react-aria-Table .react-aria-Row:where([data-hovered]) {
  background: var(--bg-muted);
}

.react-aria-Table.react-aria-Table .react-aria-Row:where([data-pressed]) {
  background: var(--bg-overlay);
}

.react-aria-Table.react-aria-Table .react-aria-Row:where([data-selected]) {
  background: var(--tbl-selected-bg);
}

.react-aria-Table.react-aria-Table .react-aria-Row:where([data-drop-target]) {
  background: color-mix(in srgb, var(--accent) 12%, transparent);
}

.react-aria-Table.react-aria-Table .react-aria-Row:where([data-selected]) {
  color: var(--tbl-selected-color);
}

.react-aria-Table.react-aria-Table .react-aria-Row:where([data-focus-visible]) {
  outline: var(--focus-ring-width) solid var(--focus-ring);
}

.react-aria-Table.react-aria-Table .react-aria-Row:where([data-drop-target]) {
  outline: var(--focus-ring-width) solid var(--focus-ring);
}

.react-aria-Table.react-aria-Table .react-aria-Row:where([data-focus-visible]) {
  outline-offset: var(--focus-ring-inset-offset);
}

.react-aria-Table.react-aria-Table .react-aria-Row:where([data-focus-visible][data-selected]) {
  outline-offset: -4px;
}

.react-aria-Table.react-aria-Table[data-gantt-body] .react-aria-Row:where(:not([data-selected])):where([data-hovered]) {
  background: color-mix(in srgb, var(--fg-emphasis) 7%, transparent);
}

.react-aria-Table.react-aria-Table[data-gantt-body] .react-aria-Row:where(:not([data-selected])):where([data-pressed]) {
  background: color-mix(in srgb, var(--fg-emphasis) 10%, transparent);
}

.react-aria-Table.react-aria-Table .react-aria-Row[data-selected] .react-aria-Cell:where([data-focus-visible]) {
  outline-color: var(--focus-ring);
  outline-offset: -4px;
}

.react-aria-Table.react-aria-Table .react-aria-Row:where([data-selected]):has(+ [data-selected]) {
  --radius-bottom: 0px;
}

.react-aria-Table.react-aria-Table .react-aria-Row:where([data-selected]):has(+ .react-aria-DropIndicator + [data-selected]) {
  --radius-bottom: 0px;
}

.react-aria-Table.react-aria-Table .react-aria-Row[data-selected] + .react-aria-Row:where([data-selected]) {
  --radius-top: 0px;
}

.react-aria-Table.react-aria-Table .react-aria-Row[data-selected] + .react-aria-DropIndicator + .react-aria-Row:where([data-selected]) {
  --radius-top: 0px;
}

.react-aria-Table.react-aria-Table .react-aria-Row:where([data-selected]) .react-aria-Checkbox {
  --selected-color: var(--tbl-cb-selected-on);
  --checkmark-color: var(--tbl-cb-checkmark-on);
}

.react-aria-Table.react-aria-Table .react-aria-Row .react-aria-Cell [slot="edit"] {
  visibility: hidden;
}

.react-aria-Table.react-aria-Table .react-aria-Row:is(:hover, [data-focus-visible-within]) .react-aria-Cell [slot="edit"] {
  visibility: visible;
}

.react-aria-Table.react-aria-Table .react-aria-Cell[data-editing] [slot="edit"] {
  visibility: visible;
}

.react-aria-Table.react-aria-Table .react-aria-Cell:where([data-focus-visible]) {
  outline: var(--focus-ring-width) solid var(--focus-ring);
  outline-offset: var(--focus-ring-inset-offset);
}

.react-aria-Table.react-aria-Table .react-aria-Column:where([data-focus-visible]) {
  outline: var(--focus-ring-width) solid var(--focus-ring);
  outline-offset: var(--focus-ring-inset-offset);
}

.react-aria-Table.react-aria-Table .react-aria-Row [slot="drag"]:where([data-focus-visible]) {
  border-radius: var(--radius-sm);
  outline: var(--focus-ring-width) solid var(--focus-ring);
}

.react-aria-Table.react-aria-Table[data-node-table] .react-aria-Cell[data-drag-cell] > .catalog-drag-handle:where([data-focus-visible]) {
  outline: var(--focus-ring-width) solid var(--focus-ring);
}

.react-aria-Table.react-aria-Table .react-aria-ColumnResizer:where([data-focus-visible]) {
  display: block;
}

.react-aria-Table.react-aria-Table .react-aria-ColumnResizer:where([data-focus-visible])::before {
  width: 2px;
  background: var(--informative);
}

.react-aria-Table.react-aria-Table[data-selection-style="highlight"] .react-aria-Row:where([data-selected]) {
  --row-highlight-top: inset 0 var(--border-width-thin) var(--accent);
  --row-highlight-bottom: inset 0 calc(-1 * var(--border-width-thin)) var(--accent);
  background: color-mix(in srgb, var(--accent) 10%, var(--bg));
  color: var(--fg);
  box-shadow: inset var(--border-width-thin) 0 var(--accent), inset calc(-1 * var(--border-width-thin)) 0 var(--accent), var(--row-highlight-top), var(--row-highlight-bottom);
}

.react-aria-Table.react-aria-Table[data-selection-style="highlight"] .react-aria-Row:where([data-selected][data-hovered]) {
  background: color-mix(in srgb, var(--accent) 15%, var(--bg));
}

.react-aria-Table.react-aria-Table[data-selection-style="highlight"] .react-aria-Row:where([data-selected][data-pressed]) {
  background: color-mix(in srgb, var(--accent) 15%, var(--bg));
}

.react-aria-Table.react-aria-Table[data-selection-style="highlight"] .react-aria-Row:where([data-selected]):has(+ [data-selected]) {
  --row-highlight-bottom: 0 0 transparent;
}

.react-aria-Table.react-aria-Table[data-selection-style="highlight"] .react-aria-Row[data-selected] + .react-aria-Row:where([data-selected]) {
  --row-highlight-top: 0 0 transparent;
}

.react-aria-Table.react-aria-Table .react-aria-Cell:is([data-row-edit="new"], [data-row-edit="unlinked"]) {
  box-shadow: inset 3px 0 var(--positive-visual);
}

.react-aria-Table.react-aria-Table .react-aria-Cell[data-row-edit="dirty"] {
  box-shadow: inset 3px 0 var(--notice-visual);
}

.react-aria-Table.react-aria-Table .react-aria-Cell[data-edited] {
  background: color-mix(in srgb, var(--notice-visual) 14%, transparent);
}

.react-aria-Table.react-aria-Table .react-aria-Cell:is([data-row-edit="conflict"], [data-row-edit="failed"]) {
  box-shadow: inset 3px 0 var(--negative-visual);
}

.react-aria-Table.react-aria-Table .react-aria-Cell[data-row-edit="pending"] {
  box-shadow: inset 3px 0 var(--informative-visual);
}

.react-aria-Table.react-aria-Table .react-aria-Row:is([data-edit-status="conflict"], [data-edit-status="failed"]) .react-aria-Cell[data-edited] {
  background: color-mix(in srgb, var(--negative-visual) 14%, transparent);
}

.react-aria-Table.react-aria-Table .react-aria-Cell [data-edit-note] {
  display: block;
  font-size: var(--text-xs);
  color: var(--negative);
}

.react-aria-Table.react-aria-Table[data-cell-selection] {
  user-select: none;
}

.react-aria-Table.react-aria-Table[data-cell-selection] .react-aria-Cell:where([data-selected]) {
  background: color-mix(in srgb, var(--accent) 10%, var(--bg));
}

.react-aria-Table.react-aria-Table[data-cell-selection] .react-aria-Cell[data-fill-corner] {
  position: relative;
}

.react-aria-Table.react-aria-Table[data-cell-selection] .table-fill-handle {
  position: absolute;
  inset-inline-end: 0;
  inset-block-end: 0;
  width: 7px;
  height: 7px;
  background: var(--accent);
  box-shadow: 0 0 0 1px var(--bg);
  cursor: crosshair;
  touch-action: none;
  z-index: 1;
}

.react-aria-Table.react-aria-Table[data-cell-selection] .react-aria-Cell[data-fill-target] {
  outline: 1px dashed var(--accent);
  outline-offset: -1px;
}

} /* @layer components */`;export{e as default};