/**
 * ADR-353 Phase 4 — which feature units a document installs before its first screen.
 *
 * A unit is a group of modules the Publish build took out of the first load
 * (`scope/generated/publishFeatures.json` — made by `apps/builder/scripts/publish-features-manifest.mjs`,
 * which also drops from a unit any module a document without that unit calls while it is drawn).
 * What decides is the document's own use (`documentFeatures`) and the DOM families its types look up
 * — never a module name written in a file.
 *
 * - `data`: the data engine and what tables · schedules do with rows — a bound node, a collection, an
 *   endpoint, a view, a field's `validate` conditions, a repeated node (a static Select repeats its
 *   value's shape per item — a Meter under a row reads the field's limit), or a type of the families
 *   below (they sort · filter · group · place rows with or without a collection).
 * - `rules`: running a rule's Do list — a document with an interaction rule, or a collection with
 *   business actions.
 * - `edit`: committing changes to the document — no Publish document (it is not edited after it
 *   loads); installed only with everything else.
 *
 * A function of a unit that was not installed throws when called (`featureSlots.ts`); the app then
 * installs every unit and draws again.
 */
import type { DocumentFeature } from "./requiredSet";

export const FEATURE_UNIT_NAMES = ["data", "rules", "edit"] as const;
export type FeatureUnitName = (typeof FEATURE_UNIT_NAMES)[number];

/** The DOM families whose types work on rows with or without a collection. */
export const DATA_DOM_FAMILIES: ReadonlySet<string> = new Set([
  "table",
  "gantt",
  "schedule",
  "filterbar",
]);

const DATA_FEATURES: readonly DocumentFeature[] = [
  "binding",
  "collection",
  "endpoint",
  "view",
  "formula",
  "validation",
  "repeat",
];

export function featureUnitsOf(
  features: ReadonlySet<DocumentFeature>,
  domFamilies: readonly string[],
): FeatureUnitName[] {
  const units: FeatureUnitName[] = [];
  const data =
    DATA_FEATURES.some((feature) => features.has(feature)) ||
    domFamilies.some((family) => DATA_DOM_FAMILIES.has(family));
  // (a rule may call an endpoint or write rows: its Do list runs over the data engine)
  // (a rule · a collection's business action runs its Do over the data engine)
  const rules = features.has("interaction") || features.has("action");
  if (data || rules) units.push("data");
  if (rules) units.push("rules");
  return units;
}
