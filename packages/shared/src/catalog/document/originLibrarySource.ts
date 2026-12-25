/**
 * ADR-353 Phase 3 — where the reusable origins (definitions · templates) come from.
 *
 * Here: the generated origin library itself — every origin, as before. The Builder, the Preview and
 * the tests read this module.
 *
 * The Publish build swaps this module for `scope/scopedOriginLibrarySource.ts`
 * (`apps/builder/vite.publishDefinitions.ts` `publishDefinitionSeams`): the origins a document needs, installed before its
 * library is made. Both modules export the same names (`publishBuild.static.test.ts`).
 */
import {
  REUSABLE_ORIGIN_DEFINITIONS,
  REUSABLE_ORIGIN_TEMPLATES,
} from "./generated/reusableOriginLibrary";
import { selectionItemTemplates } from "./selectionItemTemplates";
import type { LibraryDefinition, LibraryTemplateNode } from "./types";

/** Every reusable origin's definition. */
export function originDefinitions(): readonly LibraryDefinition[] {
  return REUSABLE_ORIGIN_DEFINITIONS;
}

/** Every origin template node, as authored. */
export function originTemplates(): readonly LibraryTemplateNode[] {
  return REUSABLE_ORIGIN_TEMPLATES;
}

/** The templates a library is made from — the authored nodes with the selection items' parts. */
export function originLibraryTemplates(): readonly LibraryTemplateNode[] {
  return selectionItemTemplates(REUSABLE_ORIGIN_TEMPLATES);
}

/** Changes when origins are installed — never here (a memo over the origins keys on it). */
export function originLibraryEpoch(): number {
  return 0;
}
