/**
 * ADR-353 Phase 3 — the reusable origins in a Publish build: `document/originLibrarySource.ts`'s other
 * body (`apps/builder/vite.publishDefinitions.ts` `publishDefinitionSeams`). Starts empty and is filled by installing the
 * origins a document needs (`installOrigins` — templates as a library takes them, after the selection
 * items' parts), or the whole generated library (`installWholeOriginLibrary`).
 */
import { selectionItemTemplates } from "../document/selectionItemTemplates";
import type { LibraryDefinition, LibraryTemplateNode } from "../document/types";

const definitions: LibraryDefinition[] = [];
const definitionIds = new Set<string>();
/** Installed templates, as a library takes them. */
const templates: LibraryTemplateNode[] = [];
const templateIds = new Set<string>();
/** The whole library's authored templates — set by `installWholeOriginLibrary`. */
let authored: readonly LibraryTemplateNode[] | undefined;
let epoch = 0;

export function originDefinitions(): readonly LibraryDefinition[] {
  return definitions;
}

/**
 * The origin template nodes. Until the whole library is installed these are the installed ones as a
 * library takes them: what is derived from the authored nodes (`nestingRules.ts` parts hosts) reads
 * the same from them (`apps/publish/src/__tests__/adr353DefinitionScope.test.tsx` draws with them).
 */
export function originTemplates(): readonly LibraryTemplateNode[] {
  return authored ?? templates;
}

export function originLibraryTemplates(): readonly LibraryTemplateNode[] {
  return authored ? selectionItemTemplates(authored) : templates;
}

export function originLibraryEpoch(): number {
  return epoch;
}

/** Install origins — one already installed is kept as it is. */
export function installOrigins(bundle: {
  readonly originDefinitions: readonly LibraryDefinition[];
  readonly originTemplates: readonly LibraryTemplateNode[];
}): void {
  if (authored) return;
  for (const definition of bundle.originDefinitions) {
    if (definitionIds.has(definition.id)) continue;
    definitionIds.add(definition.id);
    definitions.push(definition);
  }
  for (const template of bundle.originTemplates) {
    if (templateIds.has(template.id)) continue;
    templateIds.add(template.id);
    templates.push(template);
  }
  epoch += 1;
}

/** Install the whole generated library, in its own order (a full install's library comes out). */
export function installWholeOriginLibrary(
  wholeDefinitions: readonly LibraryDefinition[],
  wholeTemplates: readonly LibraryTemplateNode[],
): void {
  definitions.length = 0;
  definitions.push(...wholeDefinitions);
  definitionIds.clear();
  for (const definition of wholeDefinitions) definitionIds.add(definition.id);
  authored = wholeTemplates;
  epoch += 1;
}

/** Empty again — a test installs one scope after another in one module graph. */
export function resetScopedOriginLibraryForTest(): void {
  definitions.length = 0;
  definitionIds.clear();
  templates.length = 0;
  templateIds.clear();
  authored = undefined;
  epoch += 1;
}
