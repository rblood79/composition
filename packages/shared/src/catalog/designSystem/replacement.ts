/**
 * ADR-345 V1 — which types a design system set may replace. A set replaces a type's rule whole; a type
 * whose look some code or a manual sheet decides is refused (breakdown §2.6 · §2.8 · §7):
 *
 * - the five types whose shape a module computes (`rule/eventCalendarMetrics.ts` · `tableTimeline.ts` ·
 *   `rating.ts` · `stepList.ts` · `timeline.ts` — user decision 9: they stay out of reach);
 * - a type a manual sheet of the Preview · Publish bundle paints (`components/styles/index.css`'s manual
 *   imports — a rule swap would not reach those declarations; user decision 1 moves a replaced type's
 *   manual declarations into its rule first, then the type leaves this list);
 * - a type whose DOM box the Canvas restates (`manualBoxRule` — a value copy that would not follow).
 *
 * The validator and the gate `adr345Replacement.static.test.ts` read the same lists — the gate derives
 * the manual-sheet list from the sheets themselves.
 */
import { manualBoxRule } from "../document/manualBoxRules";

/** The types whose shape a module computes (breakdown §2.8). */
export const CODE_SHAPED_TYPES: readonly string[] = [
  "EventCalendar",
  "Gantt",
  "Rating",
  "StepList",
  "Timeline",
];

/**
 * The types a manual sheet paints (`.react-aria-<Type>` in a manual sheet of `styles/index.css`, or a
 * sheet named after the type). The gate recomputes it from the files.
 */
export const MANUAL_SHEET_TYPES: readonly string[] = [
  "Avatar",
  "Badge",
  "Breadcrumb",
  "Breadcrumbs",
  "Button",
  "Calendar",
  "CascaderItem",
  "CalendarGrid",
  "Cell",
  "Checkbox",
  "CheckboxGroup",
  "ColorField",
  "ColorPicker",
  "ColorSwatch",
  "ColorSwatchPicker",
  "Column",
  "Content",
  "Description",
  "Dialog",
  "Field",
  "FieldError",
  "FieldLabel",
  "GridList",
  "GridListItem",
  "GridListSection",
  "Group",
  "Header",
  "Heading",
  "Icon",
  "Image",
  "Input",
  "Label",
  "Link",
  "ListBox",
  "ListBoxItem",
  "Menu",
  "MenuItem",
  "Meter",
  "Modal",
  "NumberField",
  "Pagination",
  "Popover",
  "ProgressBar",
  "Radio",
  "RadioGroup",
  "RangeCalendar",
  "Row",
  "Select",
  "SelectionIndicator",
  "Separator",
  "SheetBackdrop",
  "Switch",
  "Tab",
  "TabList",
  "Table",
  "TableBody",
  "TableHeader",
  "Tabs",
  "Tag",
  "TagGroup",
  "TagList",
  "Text",
  "TextField",
  "Toast",
  "ToggleButton",
  "ToggleButtonGroup",
  "Toolbar",
  "Tooltip",
  "Tree",
  "TreeItem",
];

export type ReplacementRefusal = "code-shaped" | "manual-sheet" | "canvas-box";

const CODE_SHAPED: ReadonlySet<string> = new Set(CODE_SHAPED_TYPES);
const MANUAL_SHEET: ReadonlySet<string> = new Set(MANUAL_SHEET_TYPES);

/** Why a set may not replace `type`, or `undefined` when it may. */
export function replacementRefusal(
  type: string,
): ReplacementRefusal | undefined {
  if (CODE_SHAPED.has(type)) return "code-shaped";
  if (MANUAL_SHEET.has(type)) return "manual-sheet";
  if (manualBoxRule(type) !== undefined) return "canvas-box";
  return undefined;
}
