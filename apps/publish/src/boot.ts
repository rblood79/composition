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
 * Keep the imports to the three below — this chunk must not reach the app's.
 */
import {
  CATALOG_DOM_FAMILY_LOADERS,
  type CatalogDomFamilyName,
} from "../../../packages/shared/src/catalog/runtime/domFamilies";
import { catalogDomFamilyHintsOf } from "../../../packages/shared/src/catalog/scope/domFamilyHints";
import { CATALOG_DOM_FAMILY_HINTS } from "../../../packages/shared/src/catalog/scope/generated/domFamilyHints";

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
    .then((text) => {
      for (const name of catalogDomFamilyHintsOf(
        text,
        CATALOG_DOM_FAMILY_HINTS,
      ))
        if (Object.hasOwn(CATALOG_DOM_FAMILY_LOADERS, name))
          void CATALOG_DOM_FAMILY_LOADERS[name as CatalogDomFamilyName]().catch(
            () => {},
          );
    })
    .catch(() => {});
