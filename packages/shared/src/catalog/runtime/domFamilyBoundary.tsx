/**
 * ADR-353 결정 8 (나) — a drawing that asks for a DOM family that is not installed waits for it: the
 * lookup suspends (`requireCatalogDom` throws the family's request), React keeps what is already drawn
 * below `CatalogDomFamilyBoundary` — hidden, not removed: the same elements, their inputs and state —
 * and draws again once the family is installed. The session, its graph · runtime and the visitor's
 * unsaved changes are untouched; a Do is not repeated.
 *
 * Each family is requested once. A failed request is the error of every later lookup of that family
 * (the boundary above shows it). Without `installCatalogDomRecovery` — verification turned recovery
 * off — a miss is `CatalogDomNotInstalledError` as it is.
 */
import { Suspense, type ReactNode } from "react";
import type { CatalogDomFamilyName } from "./domFamilies";
import { setCatalogDomRecovery } from "./domFamilyState";
import { installCatalogDomFamilies } from "./domInstall";

export interface CatalogDomFamilyRecovery {
  readonly family: CatalogDomFamilyName;
  readonly kind: string;
  readonly key: string;
}

const requested = new Map<CatalogDomFamilyName, Promise<void>>();
const failed = new Map<CatalogDomFamilyName, unknown>();

/**
 * Turns the recovery on (idempotent — the latest `onRecover` reports). `onRecover` is called once per
 * family, when it is installed (the caller records family · kind · key).
 *
 * Called when a file is opened: a family that could not be received before is asked for again — the
 * visitor's 「다시 시도」 is a new attempt, not the old failure.
 */
export function installCatalogDomRecovery(
  onRecover?: (recovery: CatalogDomFamilyRecovery) => void,
): void {
  for (const family of failed.keys()) requested.delete(family);
  failed.clear();
  setCatalogDomRecovery(({ family, kind, key }) => {
    if (failed.has(family)) throw failed.get(family);
    let request = requested.get(family);
    if (!request) {
      request = installCatalogDomFamilies([family]).then(
        () => onRecover?.({ family, kind, key }),
        // (settles either way: React draws again, and the lookup then throws the cause above — a
        //  rejected request thrown again would be waited for again, without end)
        (cause: unknown) => void failed.set(family, cause),
      );
      requested.set(family, request);
    }
    return request;
  });
}

/** What waits for a recovered family: everything drawn below stays mounted while it does. */
export function CatalogDomFamilyBoundary({
  children,
}: {
  children: ReactNode;
}) {
  return <Suspense fallback={null}>{children}</Suspense>;
}
