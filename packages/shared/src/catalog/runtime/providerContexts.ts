import type { Context } from "react";
import type { ContextValue } from "react-aria-components/slots";
import { catalogDomFamilyVisible } from "./domFamilyState";

/**
 * ADR-281 Decision 3 — the RAC contexts a page root's · frame's `Provider` fills, and which of the
 * inherited props each takes. Each row is checked against the installed RAC: `catalogProviderRow`
 * accepts a prop only if the context's props type declares it (a prop RAC does not take there is a
 * compile error). RAC's own rules then apply inside (Phase 0 probe): a component's
 * own value wins (P4); a context RAC supplies inside wins (a Select's trigger Button P1, a Dialog's
 * Button P3); a CheckboxGroup's Checkbox still reads the outer one (P2).
 */
export type CatalogInheritedFlag = "isDisabled" | "isReadOnly" | "isRequired";

/** One row: the catalog type a context is for, the context, and the inherited props it takes. */
export interface CatalogProviderRow {
  type: string;
  context: Context<unknown>;
  props: readonly CatalogInheritedFlag[];
}

/**
 * One row, checked against the installed RAC: a prop RAC's context does not take is a compile error.
 * A DOM family (`dom/<family>.ts`) builds the rows of its contexts (ADR-353 — this module imports no RAC
 * component, so a document that has no Button does not receive RAC's Button for its context).
 */
export function catalogProviderRow<P, E extends Element>(
  type: string,
  context: Context<ContextValue<P, E>>,
  props: readonly Extract<keyof P, CatalogInheritedFlag>[],
): CatalogProviderRow {
  return { type, context: context as unknown as Context<unknown>, props };
}

export const INHERITED_ALL = [
  "isDisabled",
  "isReadOnly",
  "isRequired",
] as const;
export const INHERITED_EDITABLE = ["isDisabled", "isReadOnly"] as const;
const ALL = INHERITED_ALL;
const EDITABLE = INHERITED_EDITABLE;

/**
 * The catalog types whose RAC context a `Provider` fills, and the inherited props each takes — the
 * order is the `Provider`'s nesting order. The context itself comes with the type's DOM family
 * (`installCatalogProviderRows`); `adr353DomFamilies.test.ts` checks every row a family installs is one
 * of these, with the same props.
 */
export const RAC_PROVIDER_TYPES: readonly (readonly [
  string,
  readonly CatalogInheritedFlag[],
])[] = [
  ["Button", ["isDisabled"]],
  ["ToggleButton", ["isDisabled"]],
  ["ToggleButtonGroup", ["isDisabled"]],
  ["Link", ["isDisabled"]],
  ["Checkbox", ALL],
  ["CheckboxGroup", ALL],
  ["Switch", EDITABLE],
  ["RadioGroup", ALL],
  ["TextField", ALL],
  ["NumberField", ALL],
  ["SearchField", ALL],
  ["Select", ["isDisabled", "isRequired"]],
  ["ComboBox", ALL],
  ["Slider", ["isDisabled"]],
  ["DateField", ALL],
  ["TimeField", ALL],
  ["DatePicker", ALL],
  ["DateRangePicker", ALL],
  ["Calendar", EDITABLE],
  ["RangeCalendar", EDITABLE],
  ["ColorField", ALL],
  ["ColorArea", ["isDisabled"]],
  ["ColorSlider", ["isDisabled"]],
  ["ColorWheel", ["isDisabled"]],
  ["Tabs", ["isDisabled"]],
  ["Disclosure", ["isDisabled"]],
];

const installedRows = new Map<
  string,
  { readonly row: CatalogProviderRow; readonly family: string }
>();

/** ADR-353 — adds a family's rows (`domInstall.ts` calls it; idempotent). */
export function installCatalogProviderRows(
  family: string,
  rows: readonly CatalogProviderRow[],
): void {
  for (const row of rows) installedRows.set(row.type, { row, family });
}

/** The installed rows, in `RAC_PROVIDER_TYPES` order. */
export function catalogInstalledProviderRows(): CatalogProviderRow[] {
  return RAC_PROVIDER_TYPES.flatMap(([type]) => {
    const entry = installedRows.get(type);
    return entry && catalogDomFamilyVisible(entry.family) ? [entry.row] : [];
  });
}

/** Per catalog type: the inherited props its RAC context takes (Canvas · dispatcher read it). */
export const CATALOG_INHERITED_RECEIVERS: ReadonlyMap<
  string,
  readonly CatalogInheritedFlag[]
> = new Map([
  ...RAC_PROVIDER_TYPES,
  ["ActionButton", ["isDisabled"]],
  ["TextArea", ALL],
  ["SegmentedControl", ["isDisabled"]],
  ["SegmentedControlItem", ["isDisabled"]],
  ["LinkButton", ["isDisabled"]],
  ["RangeSlider", ["isDisabled"]],
  ["SelectBoxGroup", ["isDisabled"]],
  ["SelectBox", ["isDisabled"]],
]);

/** The `Provider` values for the inherited flags in force (only the contexts that take one). */
export function catalogProviderValues(
  flags: Readonly<Partial<Record<CatalogInheritedFlag, boolean>>> & {
    /** ADR-314 — `isDisabled` is a loading Skeleton's: only `skeletonTakes` types take it. */
    readonly skeleton?: true;
  },
  skeletonTakes?: ReadonlySet<string>,
): [Context<unknown>, Record<string, boolean>][] {
  const out: [Context<unknown>, Record<string, boolean>][] = [];
  // (only the contexts whose family is installed — a context nothing here can read needs no value.
  //  A type the core draws with a family's RAC component names that family: `CATALOG_DOM_FAMILY_TYPES`)
  for (const { type, context, props } of catalogInstalledProviderRows()) {
    const value: Record<string, boolean> = {};
    for (const prop of props)
      if (
        flags[prop] !== undefined &&
        !(prop === "isDisabled" && flags.skeleton && !skeletonTakes?.has(type))
      )
        value[prop] = flags[prop]!;
    if (Object.keys(value).length) out.push([context, value]);
  }
  return out;
}
