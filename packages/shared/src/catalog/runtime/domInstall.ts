/**
 * ADR-353 Phase 2 — the DOM registry's install side. A family (`dom/<family>.ts`) is data: the entries
 * it adds to each lookup table. Installing is idempotent and order-free — the same family again changes
 * nothing, and no entry of one family overwrites another's (the key table is disjoint,
 * `adr353DomFamilies.test.ts`).
 */
import type { Context, ElementType } from "react";
import {
  installCatalogDelegatedDom,
  type DelegatedDomBinding,
} from "./delegatedDom.runtime";
import {
  installCatalogDomBindings,
  installCatalogRacComponents,
} from "./domBinding.runtime";
import type { DomBinding } from "./domBinding.runtime";
import {
  CATALOG_DOM_FAMILY_LOADERS,
  type CatalogDomFamilyName,
} from "./domFamilies";
import {
  catalogDomFamilyInstalled,
  markCatalogDomFamilyInstalled,
} from "./domFamilyState";
import { installCatalogDomParts, type CatalogDomParts } from "./domParts";
import { installCatalogInternalRenderers } from "./domRegistry.runtime";
import {
  installCatalogProviderRows,
  type CatalogProviderRow,
} from "./providerContexts";
import { installCatalogSlotContexts } from "./racSlotScope";

/** What one family adds to the lookup tables. */
export interface CatalogDomFamily {
  readonly name: CatalogDomFamilyName;
  readonly delegated?: Readonly<Record<string, DelegatedDomBinding>>;
  readonly bindings?: Readonly<Record<string, DomBinding>>;
  readonly internal?: Readonly<Record<string, ElementType>>;
  readonly rac?: Readonly<Record<string, ElementType>>;
  // (a RAC context is typed by its component's props — the table reads them as `Context<unknown>`)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  readonly slotContexts?: Readonly<Record<string, Context<any>>>;
  /** What the core renderers read inside a type-specific branch (`domParts.ts`). */
  readonly parts?: Partial<CatalogDomParts>;
  /** The RAC contexts a page root's · frame's `Provider` fills (`providerContexts.ts`). */
  readonly providerRows?: readonly CatalogProviderRow[];
}

/** Adds a family's entries (once). */
export function installCatalogDomFamily(family: CatalogDomFamily): void {
  if (catalogDomFamilyInstalled(family.name)) return;
  if (family.delegated) installCatalogDelegatedDom(family.delegated);
  if (family.bindings) installCatalogDomBindings(family.bindings);
  if (family.internal) installCatalogInternalRenderers(family.internal);
  if (family.rac) installCatalogRacComponents(family.rac);
  if (family.slotContexts) installCatalogSlotContexts(family.slotContexts);
  if (family.parts) installCatalogDomParts(family.parts);
  if (family.providerRows)
    installCatalogProviderRows(family.name, family.providerRows);
  markCatalogDomFamilyInstalled(family.name);
}

/**
 * Gets and installs the named families (the ones already installed are skipped — a tab keeps what it
 * received). All requests start together; nothing is installed unless every one arrives, so a failed
 * request leaves the registry as it was.
 */
export async function installCatalogDomFamilies(
  names: Iterable<CatalogDomFamilyName>,
): Promise<void> {
  const wanted = [...new Set(names)].filter(
    (name) => !catalogDomFamilyInstalled(name),
  );
  const modules = await Promise.all(
    wanted.map((name) => CATALOG_DOM_FAMILY_LOADERS[name]()),
  );
  for (const module of modules) installCatalogDomFamily(module.DOM_FAMILY);
}
