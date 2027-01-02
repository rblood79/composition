/**
 * ADR-345 — register a stored set: validated and hydrated once (`hydrateDesignSystem` — one object
 * per `<id>@<revision>`); an id that fails names nothing — not the content it named before (another
 * project's set, an older one) — and its reasons are returned.
 * Registering the same content again is a no-op.
 */
import { hydrateDesignSystem, type HydrateResult } from "./hydrate";
import { dropDesignSystem, registerHydratedDesignSystem } from "./registry";

export function registerDesignSystem(
  definition: unknown,
  options: { revision?: number } = {},
): HydrateResult {
  const result = hydrateDesignSystem(definition, options);
  if (result.ok) registerHydratedDesignSystem(result.set);
  else {
    const id = (definition as { id?: unknown } | null)?.id;
    if (typeof id === "string") dropDesignSystem(id);
  }
  return result;
}
