import { activeComponentRulesTable } from "../designSystem/active";

/**
 * A loading picker's field spinner — S2 Picker · ComboBox: a ProgressCircle of size S before the chevron (a
 * Select's trigger lays it out; a ComboBox's lies over the input's end, `comboBoxEnd` in from its box). The DOM
 * (`pickerSpinner.ts`) and the Canvas (`_pickerSpinner` — layout room · paint) read this one.
 */
export const CATALOG_PICKER_SPINNER = {
  size: "S",
  comboBoxEnd: 30,
  /** The ProgressCircle rule's own diameter at that size. */
  get diameter(): number {
    return (
      Number(activeComponentRulesTable().ProgressCircle?.sizes.S?.height) || 0
    );
  },
} as const;
