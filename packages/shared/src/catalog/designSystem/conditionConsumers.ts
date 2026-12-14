/**
 * ADR-345 §4.1 (round 1 h8 · round 2 h13) — who reads a condition of a rule's trees. A condition is
 * allowed where every consumer of that tree can evaluate it; the validator (V3, Phase 2) and the gate
 * `adr345ConditionConsumers.static.test.ts` share this data.
 *
 * Judged by the real inputs, not the names: the Canvas paint input passes `isFocused` and
 * `inPopover` though both are `DOM_CONDITIONS` (`resolvers/paintConditions.ts`).
 */
import type { DomCondition } from "../rule/conditionTree";

/** `DOM_CONDITIONS` in two classes (§4.1 table) — exhaustive, no overlap. */
export const DOM_CONDITION_CLASSES: Readonly<
  Record<"transient" | "resting", readonly DomCondition[]>
> = {
  // A moment or an environment — the Canvas draws a resting document.
  transient: [
    "isFocused",
    "isFocusWithin",
    "isDropTarget",
    "isAutofilled",
    "forcedColors",
    "isDragging",
  ],
  // True at rest too — both consumers must judge the same state.
  resting: [
    "isEmpty",
    "inPopover",
    "isDialogTrigger",
    "isCatalogNode",
    "isLink",
    "isIndeterminate",
    "isToday",
    "isUnavailable",
    "isSelectionStart",
    "isSelectionEnd",
  ],
};

/**
 * The conditions the Canvas evaluates a variant's paint tree with (`catalogPaintConditions`). The
 * gate compares this with what the function really returns.
 */
export const CATALOG_PAINT_CONDITION_INPUTS: readonly string[] = [
  "fillStyle",
  "inPopover",
  "isCollapsed",
  "isCurrent",
  "isDisabled",
  "isEmphasized",
  "isExpanded",
  "isFocusVisible",
  "isFocused",
  "isHovered",
  "isInvalid",
  "isPicker",
  "isPressed",
  "isQuiet",
  "isSearchFieldPart",
  "isSelected",
  "size",
];

/**
 * The default set's variant paint branches on a condition the Canvas paint input never sets
 * (`<type>.<property>:<condition>`): forced colors (no such mode on the Canvas), Checkbox's
 * indeterminate (the Canvas draws it as selected — `runtime/rulePaint.ts`), a field's focus-within.
 * The Canvas passes these branches as false. A replacing rule may not add one (V3).
 */
export const DEFAULT_SET_DOM_ONLY_PAINT_BRANCHES: readonly string[] = [
  "ActionButton.backgroundColor:forcedColors",
  "ActionButton.color:forcedColors",
  "Button.backgroundColor:forcedColors",
  "Button.backgroundImage:forcedColors",
  "Button.borderColor:forcedColors",
  "Button.color:forcedColors",
  "Checkbox.backgroundColor:isIndeterminate",
  "Checkbox.borderColor:isIndeterminate",
  "DateInput.borderColor:isFocusWithin",
  "Input.borderColor:isFocusWithin",
  "LinkButton.backgroundColor:forcedColors",
  "LinkButton.backgroundImage:forcedColors",
  "LinkButton.borderColor:forcedColors",
  "LinkButton.color:forcedColors",
  "SliderFill.backgroundColor:forcedColors",
  "SliderTrackBar.backgroundColor:forcedColors",
  "ToggleButton.backgroundColor:forcedColors",
  "ToggleButton.color:forcedColors",
];
