import {
  primitiveRegistration,
  primitiveRegistrationTypes,
} from "../componentCatalog";
import { activeComponentRulesTable } from "../designSystem/active";
import { CATALOG_PARTS_STYLED_BY } from "../document/rulePartRules";
import { CATALOG_SLOT_TYPES } from "../document/slotTypes";
import { CATALOG_STATE_PROVIDERS } from "../document/stateProviders";
import { RAC_STATE_KEYS } from "../generated/racStateKeys";
import {
  CATALOG_DOM_SLOT_TYPES,
  CATALOG_RAC_SLOT_CONSUMERS,
} from "../racSlotContract";

/**
 * ADR-359 §3.9 — does this build's implementation still answer what the document's definitions
 * declare? The definitions are made without it, so a renamed renderer, export or primitive, a changed
 * state or slot table only shows here: each difference is one line, and a build with any is not
 * shipped.
 */

/** The RAC part a catalog type renders, where the names differ (its render props are that part's). */
const RAC_PART_OF_TYPE: Readonly<Record<string, string>> = {
  // ADR-256 Phase 3: the toggle roots are RAC's `*Field` (state, no interaction keys).
  Checkbox: "CheckboxField",
  Switch: "SwitchField",
  Radio: "RadioField",
  TextArea: "TextField",
  ActionButton: "Button",
  Accordion: "DisclosureGroup",
  RangeSlider: "Slider",
  SegmentedControl: "ToggleButtonGroup",
  SegmentedControlItem: "ToggleButton",
  // (2026-11-18) A Card is RAC's GridListItem in its CardView (S2 CardView — its SelectionIndicator
  //   reads the item's `isSelected`).
  Card: "GridListItem",
};

/**
 * State keys of composition parts outside RAC's structure (ADR-256 Phase 9): a calendar month
 * block's place among the shown months — the reference starter's `i === 0` · `i === months - 1`
 * around its previous · next Buttons.
 */
const COMPOSITION_STATE_KEYS: Readonly<Record<string, readonly string[]>> = {
  CalendarMonth: ["isFirstMonth", "isLastMonth"],
  // (S2 체크리스트 §9.3: an item its S2 UnavailableMenuItemTrigger marks unavailable.)
  MenuItem: ["isUnavailable"],
};

/** What the installed RAC's run and the composition parts give for a type. */
function installedStateKeys(type: string): readonly string[] {
  return [
    ...(RAC_STATE_KEYS[RAC_PART_OF_TYPE[type] ?? type] ?? []),
    ...(COMPOSITION_STATE_KEYS[type] ?? []),
  ];
}

/** Bindings that name something else than their type (a RAC export · an internal renderer). */
const OTHER_NAMES: Readonly<Record<string, string>> = {
  Content: "s2content",
  Footer: "s2footer",
  TextArea: "TextField",
};

export function catalogExecutionIssues(): string[] {
  const issues: string[] = [];
  const binding = (type: string) => {
    const registration = primitiveRegistration(type);
    return registration?.kind === "primitive"
      ? registration.binding
      : undefined;
  };
  // Every type draws by the RAC export or the renderer of its own name, save the ones above.
  for (const type of primitiveRegistrationTypes()) {
    const own = binding(type);
    const source = own?.source;
    if (source?.kind === "rac") {
      if (source.component !== (OTHER_NAMES[type] ?? type))
        issues.push(`export:${type}`);
    } else if (source?.kind === "internal") {
      if (source.renderer !== (OTHER_NAMES[type] ?? type.toLowerCase()))
        issues.push(`renderer:${type}`);
    }
    if (
      (type === "Icon" || type === "Illustration") &&
      own?.skiaPrimitive !== "icon_font"
    )
      issues.push(`primitive:${type}`);
  }

  const types = new Set([
    ...primitiveRegistrationTypes(),
    ...Object.keys(CATALOG_STATE_PROVIDERS),
    ...Object.keys(RAC_STATE_KEYS),
  ]);
  for (const type of types) {
    const declared = [...(CATALOG_STATE_PROVIDERS[type] ?? [])]
      .sort()
      .join(",");
    if (declared !== [...installedStateKeys(type)].sort().join(","))
      issues.push(`state:${type}`);
  }
  const delivered = new Set([
    ...Object.keys(CATALOG_RAC_SLOT_CONSUMERS),
    ...CATALOG_DOM_SLOT_TYPES,
  ]);
  for (const type of new Set([...delivered, ...CATALOG_SLOT_TYPES]))
    if (delivered.has(type) !== CATALOG_SLOT_TYPES.has(type))
      issues.push(`slot:${type}`);

  const table = activeComponentRulesTable() as Record<
    string,
    { structure?: unknown }
  >;
  for (const type of primitiveRegistrationTypes()) {
    const own = binding(type)?.source;
    const shared =
      own?.kind === "rac" &&
      own.component.toLowerCase() !== type.toLowerCase() &&
      table[own.component]?.structure
        ? own.component
        : undefined;
    if (shared !== CATALOG_PARTS_STYLED_BY[type])
      issues.push(`styled-by:${type}`);
  }
  return issues.sort();
}
