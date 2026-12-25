/**
 * ADR-353 Phase 4 — where a Publish tab's feature modules are installed.
 *
 * The Publish build takes the modules a document may not run (the data engine · a type's own logic —
 * `scope/generated/publishFeatures.json`) out of the first load: the modules that stay read them through
 * stand-ins the build generates (`apps/builder/vite.publishFeatures.ts`), each exported function a
 * `featureExport(module, index)`. The real module arrives in a unit's chunk, which installs its
 * functions here (`installFeatureModule`). Calling a function whose module was not installed throws
 * `CatalogFeatureNotInstalledError` — never a silent `undefined` — after telling the miss handler (the
 * app installs every unit and draws again).
 *
 * Builder · Preview · the tests do not go through here: their imports are the modules themselves.
 */

type FeatureFunction = (...args: never[]) => unknown;
type StandIn = FeatureFunction & { ready: () => boolean };

export class CatalogFeatureNotInstalledError extends Error {
  readonly code = "CATALOG_FEATURE_NOT_INSTALLED";

  constructor(readonly module: number) {
    super(
      `[ADR-353] feature module ${module} is not installed in this tab's scope`,
    );
    this.name = "CatalogFeatureNotInstalledError";
  }
}

const installed = new Map<number, readonly unknown[]>();
let onMiss: ((module: number) => void) | undefined;

/**
 * A set that records every module a stand-in was called for — there before this module loads, or
 * absent (`publishFeatureTrace.test.tsx` makes the build's table from it).
 */
const trace = (globalThis as { __compositionFeatureTrace?: Set<number> })
  .__compositionFeatureTrace;

/** Told (once per call) when a function of a module that is not installed is called. */
export function setFeatureMissHandler(
  handler: ((module: number) => void) | undefined,
): void {
  onMiss = handler;
}

/** Install a feature module's functions, in the order its stand-in names them. */
export function installFeatureModule(
  module: number,
  exports: readonly unknown[],
): void {
  installed.set(module, exports);
}

export function featureModuleInstalled(module: number): boolean {
  return installed.has(module);
}

function functionOf(module: number, index: number): FeatureFunction {
  const exports = installed.get(module);
  if (exports === undefined) {
    onMiss?.(module);
    throw new CatalogFeatureNotInstalledError(module);
  }
  return exports[index] as FeatureFunction;
}

/** The stand-in of a feature module's exported function. */
export function featureExport(module: number, index: number): FeatureFunction {
  if (trace) {
    const traced: StandIn = (...args) => {
      trace.add(module);
      return functionOf(module, index)(...args);
    };
    // (the trace records what a document without the unit would call: nothing is made ahead)
    traced.ready = () => false;
    return traced;
  }
  let found: FeatureFunction | undefined;
  const standIn: StandIn = (...args) =>
    (found ??= functionOf(module, index))(...args);
  standIn.ready = () => installed.has(module);
  return standIn;
}

/**
 * Whether `feature` can be called in this tab: false only for the stand-in of a module that is not
 * installed. For what is made ahead of its first use — a document without the unit makes nothing.
 */
export function featureReady(feature: object): boolean {
  return (feature as Partial<StandIn>).ready?.() ?? true;
}

/** (tests) Forget what was installed. */
export function resetFeatureSlotsForTest(): void {
  installed.clear();
  onMiss = undefined;
}
