/**
 * ADR-345 — register a stored set: validated and hydrated once (`hydrateDesignSystem` — one object
 * per `<id>@<revision>`); an id that fails stays unregistered and its reasons are returned.
 * Registering the same content again is a no-op.
 */
import { hydrateDesignSystem, type HydrateResult } from "./hydrate";
import { registerHydratedDesignSystem } from "./registry";

export function registerDesignSystem(
  definition: unknown,
  options: { revision?: number } = {},
): HydrateResult {
  const result = hydrateDesignSystem(definition, options);
  if (result.ok) registerHydratedDesignSystem(result.set);
  return result;
}
