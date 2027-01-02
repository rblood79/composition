/**
 * ADR-345 — the design system sets a theme can point at (`designSystem` id). The default set
 * (`spectrum2`) is always here; a built-in set (Phase 3 — shadcn) registers its stored form at load.
 * Phase 2 has no second built-in set: its gate (G2) registers probe sets through the same function.
 *
 * This module only looks sets up — the theme reads it on every page. Registering validates and
 * hydrates a stored form (`register.ts` — the validator stays out of the Preview · Publish first
 * chunk: the Preview loads it when the Builder sends a set).
 */
import { designSystemKey } from "./active";
import { DEFAULT_DESIGN_SYSTEM_ID } from "./defaultId";
import { SPECTRUM2_DESIGN_SYSTEM } from "./spectrum2";
import type { ActiveDesignSystem } from "./types";

const registered = new Map<string, ActiveDesignSystem>([
  [DEFAULT_DESIGN_SYSTEM_ID, SPECTRUM2_DESIGN_SYSTEM],
]);

/** Keep a hydrated set under its id (`register.ts` — after its stored form passed). */
export function registerHydratedDesignSystem(set: ActiveDesignSystem): void {
  registered.set(set.id, set);
}

/** `id` names nothing here: the content it now stands for did not become a set (`register.ts`). */
export function dropDesignSystem(id: string): void {
  if (id !== DEFAULT_DESIGN_SYSTEM_ID) registered.delete(id);
}

/** The set a theme's `designSystem` id names; absent id = the default set; unknown id = `undefined`. */
export function designSystemById(
  id: string | undefined,
): ActiveDesignSystem | undefined {
  return registered.get(id ?? DEFAULT_DESIGN_SYSTEM_ID);
}

/** The default set (a theme without `designSystem` · a set this document does not have). */
export function defaultDesignSystem(): ActiveDesignSystem {
  return registered.get(DEFAULT_DESIGN_SYSTEM_ID)!;
}

/** The ids a theme may name — the default first. */
export function registeredDesignSystemIds(): readonly string[] {
  return [...registered.keys()];
}

const preparedKeys = new Set<string>();
const refusedKeys = new Set<string>();

/** `set`'s library is prepared (`library.ts` — when it stores it): a theme may switch to it. */
export function markDesignSystemPrepared(set: ActiveDesignSystem): void {
  preparedKeys.add(designSystemKey(set));
}

/** `set`'s checks refused it (the Builder's prepare): it never gets a library in this document. */
export function markDesignSystemRefused(set: ActiveDesignSystem): void {
  refusedKeys.add(designSystemKey(set));
}

/**
 * What a theme naming `id` can be drawn with (ADR-345 2d): `default` (absent · the default id),
 * `prepared`, `preparing` (registered, its library not ready yet), `refused` (its checks refused
 * it) or `missing` (not registered here — a Preview before the set arrives, a Publish, a project
 * from another session). A reader draws `refused` and `missing` with the default set; a command
 * writes only `prepared` (`UNKNOWN_DESIGN_SYSTEM` · `DESIGN_SYSTEM_NOT_PREPARED`).
 */
export function designSystemAvailability(
  id: string | undefined,
): "default" | "prepared" | "preparing" | "refused" | "missing" {
  if (id === undefined || id === DEFAULT_DESIGN_SYSTEM_ID) return "default";
  const set = registered.get(id);
  if (!set) return "missing";
  if (refusedKeys.has(designSystemKey(set))) return "refused";
  return preparedKeys.has(designSystemKey(set)) ? "prepared" : "preparing";
}
