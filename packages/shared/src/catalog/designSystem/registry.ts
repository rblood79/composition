/**
 * ADR-345 — the design system sets a theme can point at (`designSystem` id). The default set
 * (`spectrum2`) is always here; a built-in set (Phase 3 — shadcn) registers its stored form at load.
 * Phase 2 has no second built-in set: its gate (G2) registers probe sets through the same function.
 *
 * A registered set is validated and hydrated once (`hydrateDesignSystem` — one object per id) — an id
 * that fails stays unregistered and its reasons are returned.
 */
import { hydrateDesignSystem, type HydrateResult } from "./hydrate";
import { DEFAULT_DESIGN_SYSTEM_ID, SPECTRUM2_DESIGN_SYSTEM } from "./spectrum2";
import type { ActiveDesignSystem } from "./types";

const registered = new Map<string, ActiveDesignSystem>([
  [DEFAULT_DESIGN_SYSTEM_ID, SPECTRUM2_DESIGN_SYSTEM],
]);

/** Register a stored set (validated + hydrated). Registering the same content again is a no-op. */
export function registerDesignSystem(definition: unknown): HydrateResult {
  const result = hydrateDesignSystem(definition);
  if (result.ok) registered.set(result.set.id, result.set);
  return result;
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
