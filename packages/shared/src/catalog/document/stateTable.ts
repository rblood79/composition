/**
 * ADR-359 §4 — what an authored state value is keyed by, in the document's own words: the states a
 * part can be in and the rows a `StateRules` write is read from. No selector and no DOM attribute
 * lives here: the sheet (`runtime/stateStyles.ts`) and the Canvas read the same rows.
 */
import type { StateName } from "./types";

export type StateKey =
  "hovered" | "pressed" | "focusVisible" | "selected" | "disabled";

/** The states that are on, of one drawn part. Never stored. */
export type EffectiveState = ReadonlySet<StateKey>;

/**
 * Authored state rows. The order is the priority (user decision 4, 2027-01-02): a later row wins,
 * and every row's value already holds its scopes (origin → template → instance) merged.
 */
export const AUTHORED_STATE_ROWS: readonly {
  readonly name: StateName;
  readonly when: readonly StateKey[];
}[] = [
  { name: "hover", when: ["hovered"] },
  { name: "focusVisible", when: ["focusVisible"] },
  { name: "pressed", when: ["pressed"] },
  { name: "selected", when: ["selected"] },
  { name: "selectedHover", when: ["selected", "hovered"] },
  { name: "selectedPressed", when: ["selected", "pressed"] },
  { name: "disabled", when: ["disabled"] },
];

/** A state that is off while another is on: a disabled part is neither hovered nor pressed. */
export const STATE_BLOCKED_BY: Readonly<
  Partial<Record<StateKey, readonly StateKey[]>>
> = { hovered: ["disabled"], pressed: ["disabled"] };

const HAS_BLOCKER = (key: StateKey, state: EffectiveState) =>
  STATE_BLOCKED_BY[key]?.some((blocker) => state.has(blocker)) ?? false;

/** The rows that apply in a state, in priority order. */
export function matchedStateRows(state: EffectiveState): StateName[] {
  return AUTHORED_STATE_ROWS.filter((row) =>
    row.when.every((key) => state.has(key) && !HAS_BLOCKER(key, state)),
  ).map((row) => row.name);
}

/** The states a state name stands for (a display state, a context state). */
export function stateKeysOf(name: StateName | undefined): StateKey[] {
  return [
    ...(AUTHORED_STATE_ROWS.find((row) => row.name === name)?.when ?? []),
  ];
}

/**
 * Keys a later row's write takes over from what an earlier row wrote (the document's visual field
 * names): the cascade drops an earlier longhand under a later shorthand. One background: whichever
 * a later row writes is painted, without an earlier row's alpha.
 */
const SHORTHAND_PARTS: Readonly<Record<string, readonly string[]>> = {
  radius: [
    "radiusTopLeft",
    "radiusTopRight",
    "radiusBottomRight",
    "radiusBottomLeft",
  ],
  borderWidth: [
    "borderTopWidth",
    "borderRightWidth",
    "borderBottomWidth",
    "borderLeftWidth",
  ],
  padding: [
    "paddingX",
    "paddingY",
    "paddingTop",
    "paddingRight",
    "paddingBottom",
    "paddingLeft",
  ],
  paddingX: ["paddingLeft", "paddingRight"],
  paddingY: ["paddingTop", "paddingBottom"],
  fill: ["backgroundColor", "fillAlpha"],
  backgroundColor: ["fill", "fillAlpha"],
};

/** What the matched rows write together, in priority order; `undefined` when none of them applies. */
export function stateWritesOf(
  rows: Readonly<Partial<Record<StateName, Readonly<Record<string, unknown>>>>>,
  state: EffectiveState,
): Record<string, unknown> | undefined {
  const written: Record<string, unknown> = {};
  let any = false;
  for (const name of matchedStateRows(state)) {
    const values = rows[name];
    if (!values) continue;
    any = true;
    for (const key of Object.keys(values))
      for (const part of SHORTHAND_PARTS[key] ?? []) delete written[part];
    Object.assign(written, values);
  }
  return any ? written : undefined;
}

/**
 * A part's values in a state: its rest values, then what the matched rows write. A rest longhand
 * still refines a state's shorthand, as the sheet's variables do — except a border width, whose
 * `!important` shorthand in the sheet covers the inline sides (padding · radius are laid again).
 */
export function stateVisualOver<V extends Readonly<Record<string, unknown>>>(
  rest: V,
  written: Readonly<Record<string, unknown>>,
): V {
  const out: Record<string, unknown> = { ...rest };
  // (`fill` and `backgroundColor` are one paint: the state's write replaces the rest one.)
  if ("fill" in written) delete out.backgroundColor;
  if ("backgroundColor" in written) delete out.fill;
  if ("borderWidth" in written)
    for (const side of SHORTHAND_PARTS.borderWidth ?? []) delete out[side];
  return Object.assign(out, written) as V;
}
