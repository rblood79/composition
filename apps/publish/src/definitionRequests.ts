/**
 * ADR-353 Phase 3 — the requests for the definition data a document installs: the scope file (the
 * table · the validation lists · the core data) and one bundle per definition the document names.
 *
 * Shared by the boot module (`boot.ts` — it starts them beside the app's chunk) and the app
 * (`definitionData.ts` — it installs what they bring): a request is made once per address, whoever
 * asks first. No dependency on the library or the rule table — the boot chunk must not reach the app's.
 */
import type {
  DefinitionData,
  DefinitionScopeTable,
} from "../../../packages/shared/src/catalog/scope/definitionDataTypes";
import {
  documentDefinitionNeeds,
  type DocumentDefinitionNeeds,
} from "../../../packages/shared/src/catalog/scope/definitionGroups";
import type { LibraryToken } from "../../../packages/shared/src/catalog/document/types";
import { DEFAULT_DESIGN_SYSTEM_ID } from "../../../packages/shared/src/catalog/designSystem/defaultId";
import { documentFeatures } from "../../../packages/shared/src/catalog/scope/requiredSet";

/** Set by the Publish build (`vite.publish.config.ts`); absent in the dev server and the tests. */
declare const __COMPOSITION_DEFINITION_DATA__: DefinitionDataConfig | undefined;

export interface DefinitionDataConfig {
  /** Where the data files are (`…/assets/definitions-<hash>/`). */
  readonly base: string;
  /** The compressed size of the whole data's chunk — a document whose bundles are larger takes it. */
  readonly wholeBytes: number;
}

/** What the build shipped, or `undefined` where the whole data is the app's own (dev · tests). */
export function definitionDataConfig(): DefinitionDataConfig | undefined {
  return typeof __COMPOSITION_DEFINITION_DATA__ === "undefined"
    ? undefined
    : __COMPOSITION_DEFINITION_DATA__;
}

/** `scope.json` — everything a scoped document reads before its own bundles. */
export interface DefinitionScopeFile {
  readonly table: DefinitionScopeTable;
  readonly lists: {
    readonly tokens: readonly LibraryToken[];
    readonly bindingIds: readonly string[];
  };
  readonly core: DefinitionData;
}

const REQUESTS = "__compositionDefinitionRequests";

/** One request per address for the tab (a failed one is forgotten — the next ask requests again). */
export function definitionRequest<T>(url: string): Promise<T> {
  const holder = globalThis as { [REQUESTS]?: Map<string, Promise<unknown>> };
  const requests = (holder[REQUESTS] ??= new Map());
  let request = requests.get(url) as Promise<T> | undefined;
  if (!request) {
    request = fetch(url, { credentials: "same-origin" }).then((response) => {
      if (!response.ok)
        throw new Error(`DEFINITION_DATA_HTTP_${response.status}`);
      return response.json() as Promise<T>;
    });
    request.catch(() => requests.delete(url));
    requests.set(url, request);
  }
  return request;
}

/** More named definitions than this: the whole data, without asking for the scope file first. */
const MAX_SCOPED_SEEDS = 60;

/**
 * A cheap first answer from the file alone — `false`: this document takes the whole data.
 *
 * A site drawn with another design system set takes it: the set's checks and its final table read
 * every row of the default table (ADR-345 — `designSystem/validate.ts` · `hydrate.ts`). The set is
 * named by a theme of the document (`preset.designSystem` — a built-in set has no entry of its own)
 * and shipped beside it (`ProjectContentV2.designSystem` — `shippedSet`).
 */
export function mayInstallScoped(
  document: unknown,
  shippedSet = false,
): boolean {
  if (shippedSet) return false;
  if (documentFeatures(document).has("designSystem")) return false;
  const entries = (document as { entries?: Record<string, unknown> } | null)
    ?.entries;
  if (!entries || typeof entries !== "object") return true;
  const named = new Set<string>();
  for (const id in entries) {
    const entry = entries[id] as
      | {
          kind?: unknown;
          definitionId?: unknown;
          preset?: { designSystem?: unknown } | null;
        }
      | null
      | undefined;
    if (
      entry?.kind === "theme" &&
      typeof entry.preset?.designSystem === "string" &&
      entry.preset.designSystem !== DEFAULT_DESIGN_SYSTEM_ID
    )
      return false;
    if (typeof entry?.definitionId === "string") named.add(entry.definitionId);
    if (named.size > MAX_SCOPED_SEEDS) return false;
  }
  return true;
}

export interface ScopedDefinitionRequests {
  readonly file: DefinitionScopeFile;
  readonly needs: DocumentDefinitionNeeds;
  /** The bundles of the definitions the document names (those that have one). */
  readonly bundles: Promise<DefinitionData[]>;
}

/**
 * The scoped requests of `document`: the scope file, then the bundles its table names. `undefined`:
 * the document takes the whole data (a stored design system set · bundles larger than the whole).
 */
export async function scopedDefinitionRequests(
  document: unknown,
  config: DefinitionDataConfig,
  /** The file ships a design system set beside the document. */
  shippedSet = false,
): Promise<ScopedDefinitionRequests | undefined> {
  if (!mayInstallScoped(document, shippedSet)) return undefined;
  const file = await definitionRequest<DefinitionScopeFile>(
    `${config.base}scope.json`,
  );
  const needs = documentDefinitionNeeds(document, file.table);
  if (needs.bundleBytes >= config.wholeBytes) return undefined;
  const bundles = Promise.all(
    needs.seeds
      .filter((at) => (file.table.bundles[at] ?? 0) > 0)
      .map((at) =>
        definitionRequest<DefinitionData>(`${config.base}${at}.json`),
      ),
  );
  // (the boot starts them and does not wait: a failure is the app's to see when it asks)
  bundles.catch(() => {});
  return { file, needs, bundles };
}
