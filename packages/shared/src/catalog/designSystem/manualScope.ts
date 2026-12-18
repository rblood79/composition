/**
 * ADR-345 V1 — which `.react-aria-<Type>` names of a manual sheet paint a catalog node of that type.
 *
 * Two kinds of name do not:
 *
 * - `.react-aria-<Type>:where(:not([data-catalog-id]))` reaches only the RAC parts the renderer draws
 *   without a catalog node — never a node of the document, whose look is its rule's. The `:where` keeps
 *   the selector's specificity as it was.
 * - a container's own part (`CONTAINER_OWNED_PARTS`): the Tree's chevron, the GridList's drag handle, a
 *   Tag's remove button and a calendar header's buttons are Buttons by type, but their placement is the
 *   container's. The container's sheet places them (`all: unset`, size, visibility, rotation), a set that
 *   restyles Button does not move them — and a rule swap of Button must not take that placement away,
 *   so it is not Button's declaration. Each entry names its container and must still match the sheet
 *   (the gate fails when the sheet no longer has it), so the list cannot rot.
 *
 * The gate `adr345Replacement.static.test.ts` and the freed-types test read the names through this one
 * function, so the two cannot count differently.
 */

/**
 * `.react-aria-<Type>` followed by the non-catalog scope (a formatter may wrap the `:where()` list). The scope
 * is `:not([data-catalog-id])`, or `:not([data-catalog-id], [data-catalog-id] *)` when the part must also
 * stay clear of a catalog node's descendants (the Tab family).
 */
const NON_CATALOG_SCOPED =
  /\.react-aria-[A-Z][A-Za-z]+:where\(\s*:not\(\[data-catalog-id\](?:\s*,\s*\[data-catalog-id\]\s*\*)?\s*\)\s*\)/g;

export interface ContainerOwnedPart {
  /** The manual sheet, as `index.css` imports it. */
  readonly sheet: string;
  /** The type whose part it is — the one that will move the declarations into its rule. */
  readonly owner: string;
  /** The type the part is drawn as. */
  readonly type: string;
  /** Matches the type's name in the part's selectors (nothing else of the sheet). */
  readonly name: RegExp;
}

export const CONTAINER_OWNED_PARTS: readonly ContainerOwnedPart[] = [
  {
    sheet: "Tree.css",
    owner: "Tree",
    type: "Button",
    // the item's chevron — size, level indent, visibility, the expanded turn
    name: /\.react-aria-Button(?=\[slot="chevron"\])/g,
  },
  {
    sheet: "Tree.css",
    owner: "Tree",
    type: "Button",
    // the item's own action button (a slot-less Button at the row's end)
    name: /\.react-aria-Button(?=:not\(\[slot\]\))/g,
  },
  {
    sheet: "GridList.css",
    owner: "GridList",
    type: "Button",
    name: /\.react-aria-Button(?=\[slot="drag"\])/g,
  },
  {
    sheet: "Table.css",
    owner: "Table",
    type: "Checkbox",
    // a row's selection checkbox — the colours the table gives its checkbox (`--selected-color` …)
    name: /\.react-aria-Checkbox(?![A-Za-z])/g,
  },
  {
    sheet: "GridList.css",
    owner: "GridList",
    type: "Checkbox",
    // the item's selection checkbox — its grid cell
    name: /\.react-aria-Checkbox(?![A-Za-z])/g,
  },
  {
    sheet: "Tree.css",
    owner: "Tree",
    type: "Checkbox",
    // the item's selection checkbox — the colours the tree gives it, no padding, no shrink
    name: /\.react-aria-Checkbox(?![A-Za-z])/g,
  },
  {
    sheet: "Table.css",
    owner: "Table",
    type: "TagList",
    // an array cell's chip list — the cell keeps its one line (nowrap · gap 4); the list's own look is TagGroup's
    name: /\.react-aria-TagList(?![A-Za-z])/g,
  },
  {
    sheet: "CalendarCommon.css",
    owner: "Calendar",
    type: "Select",
    // a month · year picker's Select in a calendar header — its flex share of the header and the trigger's
    // start padding (the container's layout; every Select name of this sheet is in a header selector)
    name: /\.react-aria-Select(?![A-Za-z])/g,
  },
  {
    sheet: "CalendarCommon.css",
    owner: "Calendar",
    type: "Button",
    // (every Button name of this sheet is in a calendar header's selector)
    name: /(?<=header[^{}]*)\.react-aria-Button/g,
  },
];

/** `css` without comments, the non-catalog-scoped names, and `sheet`'s container-owned parts. */
export function manualSheetCode(css: string, sheet?: string): string {
  let code = css
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(NON_CATALOG_SCOPED, "");
  for (const part of CONTAINER_OWNED_PARTS)
    if (part.sheet === sheet) code = code.replace(part.name, "");
  return code;
}

/** The type names `css` (the manual sheet `sheet`) paints on catalog nodes. */
export function manualSheetPaintedNames(
  css: string,
  sheet?: string,
): Set<string> {
  return new Set(
    [
      ...manualSheetCode(css, sheet).matchAll(/\.react-aria-([A-Z][A-Za-z]+)/g),
    ].map((m) => m[1]!),
  );
}
