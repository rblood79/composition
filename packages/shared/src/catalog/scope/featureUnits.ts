/**
 * ADR-353 Phase 4 — the feature units a build split from the first load, by name: each loader
 * receives the unit's chunk, which installs its modules (`featureSlots.ts`).
 *
 * This is the body of every build that split nothing — Builder · Preview · the dev server · the tests:
 * no unit, their imports are the modules themselves. The Publish build reads a generated body in its
 * place (`apps/builder/vite.publishFeatures.ts` — one loader per unit of
 * `scope/generated/publishFeatures.json`).
 */
export const FEATURE_UNIT_LOADERS: Readonly<
  Record<string, () => Promise<unknown>>
> = {};
