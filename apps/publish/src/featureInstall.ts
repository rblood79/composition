/**
 * ADR-353 Phase 4 — receives the feature units a document uses (`scope/featureNeeds.ts` decides;
 * each unit's chunk installs its modules — `scope/featureSlots.ts`).
 *
 * Shared by the boot module (it starts the requests beside the app's chunk) and the app (it waits for
 * them before the first screen): one request per unit for the tab, a failed one is forgotten — the
 * next ask requests again. Where the build split nothing (the dev server · the tests) there is no unit.
 *
 * Keep the imports to the ones below — the boot chunk must not reach the app's.
 */
import {
  featureUnitsOf,
  type FeatureUnitName,
} from "../../../packages/shared/src/catalog/scope/featureNeeds";
import { FEATURE_UNIT_LOADERS } from "../../../packages/shared/src/catalog/scope/featureUnits";
import { documentFeatures } from "../../../packages/shared/src/catalog/scope/requiredSet";

const requests = new Map<string, Promise<void>>();

function installFeatureUnit(name: string): Promise<void> {
  const load = FEATURE_UNIT_LOADERS[name];
  if (!load) return Promise.resolve();
  let request = requests.get(name);
  if (!request) {
    request = load().then(
      () => {},
      (cause: unknown) => {
        requests.delete(name);
        throw cause;
      },
    );
    requests.set(name, request);
  }
  return request;
}

export function installFeatureUnits(names: readonly string[]): Promise<void> {
  return Promise.all(names.map(installFeatureUnit)).then(() => {});
}

/** Every unit the build split — what Builder · Preview have in their own chunks. */
export function installEveryFeatureUnit(): Promise<void> {
  return installFeatureUnits(Object.keys(FEATURE_UNIT_LOADERS));
}

/** The units `document` installs, drawn with `domFamilies`. */
export function documentFeatureUnits(
  document: unknown,
  domFamilies: readonly string[],
): FeatureUnitName[] {
  return featureUnitsOf(documentFeatures(document), domFamilies);
}
