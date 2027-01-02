/**
 * ADR-345 §4.1 — the condition inputs of the variant paint (data only: `contract.ts` and
 * `conditionConsumers.ts` read it).
 */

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
