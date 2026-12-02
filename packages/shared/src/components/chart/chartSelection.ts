/**
 * ADR-327 Phase 3 — Chart 표식의 선택 · 실행 (사용자 결정 4 = listbox). 규칙은 설치본 RAC 를 옮긴 것이다 — 새로 정하지 않는다:
 * - `react-stately` `SelectionManager` 의 `select` (selectionBehavior `toggle` — RAC ListBox 기본) · `toggleSelection` ·
 *   `replaceSelection` · `clearSelection` (`"all"` 은 모든 key 로 펼친다 — `getSelectAllKeys`).
 * - `react-aria` `useSelectableItem` 의 누르기 · 키: 실행 (`onAction`) 이 있고 선택이 비었거나 고를 수 없으면 실행이
 *   먼저 (`hasPrimaryAction`), 아니면 누르기 = 선택. Space = 선택 (`isSelectionKey`), Enter = 실행이 있으면 실행
 *   (`isActionKey`) · 없으면 선택. toggle 방식이라 더블클릭 실행 (`hasSecondaryAction`) 은 없다.
 * - `useSelectableCollection` 의 Esc = 선택 지우기 (`disallowEmptySelection` 이면 그대로).
 */
export type ChartSelectionMode = "none" | "single" | "multiple";

export interface ChartSelectionState {
  mode: ChartSelectionMode;
  selected: ReadonlySet<string> | "all";
  disallowEmptySelection: boolean;
  /** `"all"` 을 펼칠 모든 key (그린 option 의 key). */
  allKeys: readonly string[];
}

const keysOf = (state: ChartSelectionState): Set<string> =>
  new Set(state.selected === "all" ? state.allKeys : state.selected);

const isEmpty = (state: ChartSelectionState) =>
  state.selected !== "all" && state.selected.size === 0;

const isSelected = (state: ChartSelectionState, key: string) =>
  state.selected === "all" || state.selected.has(key);

/** `SelectionManager.replaceSelection` — 바뀌지 않으면 null. */
function replace(state: ChartSelectionState, key: string): Set<string> | null {
  if (state.mode === "none") return null;
  return new Set([key]);
}

/** `SelectionManager.toggleSelection` — 바뀌지 않으면 null. */
export function chartToggleSelection(
  state: ChartSelectionState,
  key: string,
): Set<string> | null {
  if (state.mode === "none") return null;
  if (state.mode === "single" && !isSelected(state, key))
    return replace(state, key);
  const keys = keysOf(state);
  if (keys.has(key)) keys.delete(key);
  else keys.add(key);
  if (state.disallowEmptySelection && keys.size === 0) return null;
  return keys;
}

/** `SelectionManager.select` (toggle 방식). */
export function chartSelect(
  state: ChartSelectionState,
  key: string,
): Set<string> | null {
  if (state.mode === "none") return null;
  if (state.mode === "single")
    return isSelected(state, key) && !state.disallowEmptySelection
      ? chartToggleSelection(state, key)
      : replace(state, key);
  return chartToggleSelection(state, key);
}

/** `SelectionManager.clearSelection` — Esc. 바뀌지 않으면 null. */
export function chartClearSelection(
  state: ChartSelectionState,
): Set<string> | null {
  if (state.disallowEmptySelection || isEmpty(state)) return null;
  return new Set();
}

export type ChartPressOutcome =
  | { kind: "select"; keys: Set<string> }
  | { kind: "action"; key: string }
  | null;

/**
 * 표식 하나를 누름 (포인터 · 터치 — 움직이지 않은 pointerup) · Space · Enter 의 결과 (`useSelectableItem`). key 가 없는 표식
 * (묶인 bucket) 은 고를 수도 실행할 수도 없다.
 */
export function chartPress(
  state: ChartSelectionState,
  key: string | undefined,
  input: "pointer" | " " | "Enter",
  hasAction: boolean,
  /**
   * 고를 수 없는 표식의 실행 key (대상 하나 형태 — `chartWholeActionKey`). RAC 의 고를 수 없는 항목
   * (`canSelectItem` false) 처럼 실행만 받는다.
   */
  actionKey?: string,
): ChartPressOutcome {
  if (key === undefined) {
    if (actionKey === undefined || !hasAction) return null;
    return input === " " ? null : { kind: "action", key: actionKey };
  }
  const allowsSelection = state.mode !== "none";
  const hasPrimaryAction = hasAction && (!allowsSelection || isEmpty(state));
  const select = (): ChartPressOutcome => {
    const keys = chartSelect(state, key);
    return keys ? { kind: "select", keys } : null;
  };
  if (input === " ") return allowsSelection ? select() : null;
  if (input === "Enter") {
    if (hasPrimaryAction) return { kind: "action", key };
    return allowsSelection && !hasAction ? select() : null;
  }
  if (hasPrimaryAction) return { kind: "action", key };
  return allowsSelection ? select() : null;
}
