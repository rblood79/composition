/**
 * ADR-345 — the default design system set: S2 (`@react-spectrum/s2` 1.8.2). Its values are the
 * code's own S2 values (ADR-295 — `d3S2Alignment.static.test.ts` checks them against the installed
 * S2) — the frozen S2 originals, never the token maps a theme install rewrites (a module re-run under
 * HMR after an install copies the same values). Its table is the build-time rule
 * table itself — the default set is not exported as a stored form (its getters and length refs
 * would be lost to JSON). The table is read through `defaultRuleTableSource.ts` (ADR-353 — the
 * Publish build fills it with the rows a document needs).
 */
import {
  S2_BORDER_WIDTH_TOKENS,
  S2_CONTROL_HEIGHT,
  S2_DARK_SHADOWS,
  S2_DEVICE,
  S2_CONTROL_HEIGHT_SM,
  S2_FIELD_BUTTON_SIZE,
  S2_FONT_RATIO,
  S2_FONT_SIZE_BASE,
  S2_ICON_SIZE,
  S2_LIGHT_SHADOWS,
  S2_RADIUS_TOKENS,
  S2_SPACING_TOKENS,
  TYPOGRAPHY_STEPS,
} from "@composition/rendering";
import {
  DEFAULT_NEUTRAL_RULE_TABLE,
  DEFAULT_RULE_TABLE,
} from "./defaultRuleTableSource";
import type { ActiveDesignSystem, DesignSystemTokens } from "./types";
import { registerNeutralRules } from "../connection/neutralRegistry";

import { DEFAULT_DESIGN_SYSTEM_ID } from "./defaultId";
export { DEFAULT_DESIGN_SYSTEM_ID };

const frozen = <T extends object>(value: T): Readonly<T> =>
  Object.freeze({ ...value });

registerNeutralRules(DEFAULT_RULE_TABLE, DEFAULT_NEUTRAL_RULE_TABLE);

const SPECTRUM2_TOKENS: DesignSystemTokens = Object.freeze({
  radius: frozen(S2_RADIUS_TOKENS as unknown as Record<string, number>),
  typography: Object.freeze({
    base: S2_FONT_SIZE_BASE,
    ratio: S2_FONT_RATIO,
    steps: frozen(TYPOGRAPHY_STEPS as Record<string, number>),
  }),
  controlHeight: frozen(S2_CONTROL_HEIGHT),
  iconSize: frozen(S2_ICON_SIZE),
  fieldButtonSize: frozen(S2_FIELD_BUTTON_SIZE),
  controlHeightSm: frozen(S2_CONTROL_HEIGHT_SM),
  spacing: frozen(S2_SPACING_TOKENS as unknown as Record<string, number>),
  borderWidth: frozen(
    S2_BORDER_WIDTH_TOKENS as unknown as Record<string, number>,
  ),
  shadows: Object.freeze({
    light: frozen(S2_LIGHT_SHADOWS as unknown as Record<string, string>),
    dark: frozen(S2_DARK_SHADOWS as unknown as Record<string, string>),
  }),
  devices: Object.freeze({ touch: frozen(S2_DEVICE.touch) }),
});

export const SPECTRUM2_DESIGN_SYSTEM: ActiveDesignSystem = Object.freeze({
  id: DEFAULT_DESIGN_SYSTEM_ID,
  revision: 0,
  tokens: SPECTRUM2_TOKENS,
  table: DEFAULT_RULE_TABLE,
  replacedTypes: new Set<string>(),
  contrastPairs: Object.freeze([]),
});
