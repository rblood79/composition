/**
 * ADR-345 — the design system sets a theme can point at (`designSystem` id). The default set
 * (`spectrum2`) is always here; a built-in set (Phase 3 — shadcn) registers its stored form at load.
 * Phase 2 has no second built-in set: its gate (G2) registers probe sets through the same function.
 *
 * This module only looks sets up — the theme reads it on every page. Registering validates and
 * hydrates a stored form (`register.ts` — the validator stays out of the Preview · Publish first
 * chunk: the Preview loads it when the Builder sends a set).
 */
import { DEFAULT_DESIGN_SYSTEM_ID, SPECTRUM2_DESIGN_SYSTEM } from "./spectrum2";
import type { ActiveDesignSystem } from "./types";

const registered = new Map<string, ActiveDesignSystem>([
  [DEFAULT_DESIGN_SYSTEM_ID, SPECTRUM2_DESIGN_SYSTEM],
]);

/** Keep a hydrated set under its id (`register.ts` — after its stored form passed). */
export function registerHydratedDesignSystem(set: ActiveDesignSystem): void {
  registered.set(set.id, set);
}

/** The set a theme's `designSystem` id names; absent id = the default set; unknown id = `undefined`. */
export function designSystemById(
  id: string | undefined,
): ActiveDesignSystem | undefined {
  return registered.get(id ?? DEFAULT_DESIGN_SYSTEM_ID);
}

/** The ids a theme may name — the default first. */
export function registeredDesignSystemIds(): readonly string[] {
  return [...registered.keys()];
}
