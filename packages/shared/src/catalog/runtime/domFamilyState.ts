/**
 * ADR-353 Phase 2 — which DOM families are installed, and the error a lookup raises when its family is
 * not (breakdown §3.4: a lookup is synchronous and never answers a missing family with `undefined` —
 * the record would silently draw as a generic element).
 *
 * A leaf module: the lookup sites (`domBinding.runtime.ts` · `racSlotScope.tsx`) import it, so it
 * imports none of them.
 */
import {
  catalogDomFamilyOfKey,
  type CatalogDomFamilyName,
  type CatalogDomKeyKind,
} from "./domFamilies";

const installed = new Set<string>();

/** `installCatalogDomFamily` marks a family once its entries are in the tables. */
export function markCatalogDomFamilyInstalled(name: string): void {
  installed.add(name);
}

export function catalogDomFamilyInstalled(name: string): boolean {
  return installed.has(name);
}

/**
 * Installed — and, under `withOnlyCatalogDomFamilies`, one of the named. What a family adds besides
 * lookup keys (a `Provider` row) is read through this, so verification sees it leave with the family.
 */
export function catalogDomFamilyVisible(name: string): boolean {
  return installed.has(name) && (!allowed || allowed.has(name));
}

/** A lookup found a key whose family is not installed. */
export class CatalogDomNotInstalledError extends Error {
  readonly code = "CATALOG_DOM_NOT_INSTALLED";

  constructor(
    readonly family: CatalogDomFamilyName,
    readonly kind: CatalogDomKeyKind,
    readonly key: string,
  ) {
    super(`CATALOG_DOM_NOT_INSTALLED:${family}:${kind}:${key}`);
    this.name = "CatalogDomNotInstalledError";
  }
}

let recovery:
  ((miss: CatalogDomNotInstalledError) => PromiseLike<void>) | undefined;

/**
 * ADR-353 결정 8 (나) — what a lookup of a family that is not installed waits for (`domFamilyBoundary.tsx`
 * sets it). With it a miss throws that request — React's suspension — instead of the error.
 */
export function setCatalogDomRecovery(next: typeof recovery): void {
  recovery = next;
}

let allowed: ReadonlySet<string> | undefined;
let observed: ((miss: CatalogDomNotInstalledError) => void) | undefined;

/**
 * Verification only (ADR-353 G2): while `run` runs, a lookup sees only the named families — as if the
 * rest were not installed. One process can then ask, for every type, "does the set the document names
 * cover every lookup its drawing makes?" without loading the runtime once per type.
 *
 * With `onMiss` a lookup outside the named families is reported and then answered (the family is
 * installed here) — one drawing lists every family it asks for, not only the first.
 */
export function withOnlyCatalogDomFamilies<T>(
  names: Iterable<string>,
  run: () => T,
  onMiss?: (miss: CatalogDomNotInstalledError) => void,
): T {
  const before = [allowed, observed] as const;
  allowed = new Set(names);
  observed = onMiss;
  try {
    return run();
  } finally {
    [allowed, observed] = before;
  }
}

/**
 * Before a table lookup: the key's family is installed, or the key has none (its DOM is the generic
 * fallback). Throws `CatalogDomNotInstalledError` otherwise — or, where recovery is on, the request the
 * drawing waits for.
 */
export function requireCatalogDom(kind: CatalogDomKeyKind, key: string): void {
  const family = catalogDomFamilyOfKey(kind, key);
  if (!family) return;
  if (!installed.has(family)) {
    const miss = new CatalogDomNotInstalledError(family, kind, key);
    // (every lookup is made while drawing — the thrown request suspends that drawing)
    throw recovery ? recovery(miss) : miss;
  }
  if (allowed && !allowed.has(family)) {
    const miss = new CatalogDomNotInstalledError(family, kind, key);
    if (!observed) throw miss;
    observed(miss);
  }
}
