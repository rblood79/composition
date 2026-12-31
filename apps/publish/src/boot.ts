/**
 * ADR-353 Phase 2 — starts the document's DOM family requests beside the app's own chunk.
 *
 * The app installs the families its validated document needs (`openProject.ts`), but it can ask for them
 * only once its own chunk has arrived and run — one request stage after everything else. This module is
 * a second, small entry: it runs as soon as it and the project file are here (the entry HTML started that
 * request — `catalogProject.ts` `CATALOG_PROJECT_REQUEST_KEY`), reads the families the file's text names
 * (`domFamilyHints.ts`) and imports them. The app's later import of the same family is the same module —
 * nothing is requested twice.
 *
 * A hint only: nothing here is awaited by the app, a failed or absent hint changes no result, and a ZIP ·
 * a file picked by the visitor has none (the app asks after it has read the file).
 *
 * ADR-353 Phase 3 — the definition data too: the scope file and the bundles of the definitions the
 * file names (`definitionRequests.ts`), or the whole data's chunk. The app asks at the same addresses
 * (one request each for the tab).
 *
 * ADR-353 Phase 4 — and the feature units the document uses (`featureInstall.ts`).
 *
 * Keep the imports to the ones below — this chunk must not reach the app's.
 */
import {
  CATALOG_DOM_FAMILY_LOADERS,
  type CatalogDomFamilyName,
} from "../../../packages/shared/src/catalog/runtime/domFamilies";
import { catalogDomFamilyHintsOf } from "../../../packages/shared/src/catalog/scope/domFamilyHints";
import {
  definitionDataConfig,
  scopedDefinitionRequests,
} from "./definitionRequests";
import { documentFeatureUnits, installFeatureUnits } from "./featureInstall";
import { startProjectPart } from "./projectParts";

/**
 * Start the requests of these DOM families (unknown names are no family) and of the feature units a
 * document of those families uses (ADR-353 Phase 4).
 */
function startFamilies(names: readonly string[], document: unknown): void {
  for (const name of names)
    if (Object.hasOwn(CATALOG_DOM_FAMILY_LOADERS, name))
      void CATALOG_DOM_FAMILY_LOADERS[name as CatalogDomFamilyName]().catch(
        () => {},
      );
  if (document)
    void installFeatureUnits(documentFeatureUnits(document, names)).catch(
      () => {},
    );
}

/**
 * The file's document, where the build shipped definition data and the text is a project file's
 * JSON — else `undefined` (the dev server · a ZIP · an error page).
 */
function fileOf(
  text: string,
): { document?: unknown; designSystem?: unknown } | undefined {
  if (!definitionDataConfig()) return undefined;
  try {
    return (JSON.parse(text) as { document?: unknown } | null) ?? undefined;
  } catch {
    return undefined;
  }
}

/**
 * What the file's document will install, started now: its definition data (the scope file and its
 * bundles — or the whole data's chunk) and its DOM families. A scoped document's families are the
 * scope table's own answer; any other document's are read from the text with the hint table, which
 * only that path receives.
 */
async function startDocumentRequests(
  given: string,
  url: string,
): Promise<void> {
  const config = definitionDataConfig();
  // The app asks for the theme ladders with the library (`openProject.ts` — every load), a chunk it
  // otherwise finds only after its data is installed.
  void import("../../../packages/shared/src/catalog/runtime/ladderGenerate").catch(
    () => {},
  );
  // ADR-356 — a project folder's manifest holds no document: its part is followed here (the app reads
  //   the same request — `projectParts.ts`).
  const folder = await folderDocument(given, url);
  const text = folder?.text ?? given;
  const file = folder ? folder.file() : fileOf(text);
  const document = file?.document;
  const scoped =
    config && document
      ? await scopedDefinitionRequests(
          document,
          config,
          file.designSystem !== undefined,
        ).catch(() => undefined)
      : undefined;
  if (scoped) return startFamilies(scoped.needs.domFamilies, document);
  if (config && document)
    void import("../../../packages/shared/src/catalog/scope/wholeDefinitionData").catch(
      () => {},
    );
  const { CATALOG_DOM_FAMILY_HINTS } =
    await import("../../../packages/shared/src/catalog/scope/generated/domFamilyHints");
  startFamilies(
    catalogDomFamilyHintsOf(text, CATALOG_DOM_FAMILY_HINTS),
    // (the dev server ships no units — and a text that is no project file names no document)
    document ?? (folder ? undefined : safeDocument(text)),
  );
}

/** The document part of a v2 manifest as a file (`undefined`: the text is no manifest). */
async function folderDocument(
  text: string,
  url: string,
): Promise<
  { text: string; file: () => ReturnType<typeof fileOf> } | undefined
> {
  let parts: Record<string, { path?: unknown } | undefined>;
  try {
    const manifest = JSON.parse(text) as {
      formatVersion?: unknown;
      parts?: typeof parts;
    } | null;
    if (manifest?.formatVersion !== "2.0.0" || !manifest.parts)
      return undefined;
    parts = manifest.parts;
  } catch {
    return undefined;
  }
  for (const part of Object.values(parts))
    if (typeof part?.path === "string")
      void startProjectPart(new URL(part.path, url).href);
  const path = parts.document?.path;
  const bytes =
    typeof path === "string"
      ? await startProjectPart(new URL(path, url).href)
      : null;
  if (!bytes) return undefined;
  const document = new TextDecoder().decode(bytes);
  return {
    text: document,
    file: () => {
      if (!definitionDataConfig()) return undefined;
      try {
        return {
          document: JSON.parse(document) as unknown,
          ...(parts.designSystem ? { designSystem: true } : {}),
        };
      } catch {
        return undefined;
      }
    },
  };
}

/** The document of a project file's text — where `fileOf` was not asked (no definition data shipped). */
function safeDocument(text: string): unknown {
  try {
    return (JSON.parse(text) as { document?: unknown } | null)?.document;
  } catch {
    return undefined;
  }
}

/** `CATALOG_PROJECT_REQUEST_KEY` (`catalogProject.ts` — `projectRequestScript.static.test.ts` keeps them equal). */
export const BOOT_PROJECT_REQUEST_KEY = "__compositionProjectRequest";

const started = (
  globalThis as {
    [BOOT_PROJECT_REQUEST_KEY]?: { url: string; response: Promise<Response> };
  }
)[BOOT_PROJECT_REQUEST_KEY];

if (started && !/\.zip(?:$|[?#])/i.test(started.url))
  void started.response
    // (a copy — the app reads the response itself)
    .then((response) => (response.ok ? response.clone().text() : ""))
    .then((text) => startDocumentRequests(text, started.url))
    .catch(() => {});
