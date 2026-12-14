/**
 * ADR-345 — the default design system set: S2 (`@react-spectrum/s2` 1.8.2). Its values are the
 * code's own S2 values (ADR-295 — `d3S2Alignment.static.test.ts` checks them against the installed
 * S2), copied once at module load before any theme is installed. Its table is the build-time rule
 * table itself — the default set is not exported as a stored form (its getters and length refs
 * would be lost to JSON).
 */
import {
  borderWidth,
  darkShadows,
  lightShadows,
  radius,
  S2_CONTROL_HEIGHT,
  S2_DEVICE,
  S2_FONT_RATIO,
  S2_FONT_SIZE_BASE,
  S2_ICON_SIZE,
  spacing,
  TYPOGRAPHY_STEPS,
} from "@composition/rendering";
import { COMPONENT_RULES_TABLE } from "../generated/componentRulesTable";
import type { ActiveDesignSystem, DesignSystemTokens } from "./types";

export const DEFAULT_DESIGN_SYSTEM_ID = "spectrum2";

const frozen = <T extends object>(value: T): Readonly<T> =>
  Object.freeze({ ...value });

const SPECTRUM2_TOKENS: DesignSystemTokens = Object.freeze({
  radius: frozen(radius as unknown as Record<string, number>),
  typography: Object.freeze({
    base: S2_FONT_SIZE_BASE,
    ratio: S2_FONT_RATIO,
    steps: frozen(TYPOGRAPHY_STEPS as Record<string, number>),
  }),
  controlHeight: frozen(S2_CONTROL_HEIGHT),
  iconSize: frozen(S2_ICON_SIZE),
  spacing: frozen(spacing as unknown as Record<string, number>),
  borderWidth: frozen(borderWidth as unknown as Record<string, number>),
  shadows: Object.freeze({
    light: frozen(lightShadows as unknown as Record<string, string>),
    dark: frozen(darkShadows as unknown as Record<string, string>),
  }),
  devices: Object.freeze({ touch: frozen(S2_DEVICE.touch) }),
});

export const SPECTRUM2_DESIGN_SYSTEM: ActiveDesignSystem = Object.freeze({
  id: DEFAULT_DESIGN_SYSTEM_ID,
  revision: 0,
  tokens: SPECTRUM2_TOKENS,
  table: COMPONENT_RULES_TABLE,
  contrastPairs: Object.freeze([]),
});
