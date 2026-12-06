// resolver.ts 와 fieldSource.ts 가 같이 읽는 display state prop 목록 — resolver.ts 에 두면
// fieldSource → resolver → positions → fieldSource 순환이 된다.
import type { DisplayStateName } from "../document/types";

/**
 * Accepted boolean props a display state sets, the way the old Canvas and Preview read a state
 * origin (`readForcedVariantStates`: RAC `isSelected` / `isDisabled` / `isExpanded`).
 */
export const DISPLAY_STATE_PROPS: Readonly<
  Partial<Record<DisplayStateName, Readonly<Record<string, boolean>>>>
> = {
  selected: { isSelected: true },
  unselected: { isSelected: false },
  disabled: { isDisabled: true },
  collapsed: { isExpanded: false },
};
