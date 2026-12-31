/**
 * ADR-356 §6.2 — a delivered folder's environment file (`config.json` beside the entry HTML): the
 * address of each API server of the document, by its key. The customer edits it; nothing is asked
 * of an API before it is read and holds every server the document names.
 */
import type { CatalogDocument } from "../../../packages/shared/src/catalog/document/types";
import type { CatalogApiEnvironment } from "../../../packages/shared/src/catalog/runtime/catalogData";
import {
  BUNDLE_CONFIG_SOURCE,
  BundleConfigError,
  parseBundleConfig,
} from "../../../packages/shared/src/collections/bundleConfig";

export { BUNDLE_CONFIG_SOURCE, BundleConfigError, parseBundleConfig };
export type { BundleConfigProblem } from "../../../packages/shared/src/collections/bundleConfig";

/** Read without the cache: an address the customer changed holds from the next open. */
export async function readBundleConfig(): Promise<CatalogApiEnvironment> {
  let text: string;
  try {
    const response = await fetch(
      new URL(BUNDLE_CONFIG_SOURCE, location.href).href,
      { cache: "no-store" },
    );
    if (
      !response.ok ||
      response.headers.get("content-type")?.includes("text/html")
    )
      throw new BundleConfigError("missing");
    text = await response.text();
  } catch {
    throw new BundleConfigError("missing");
  }
  return parseBundleConfig(text);
}

/** The document's servers are all in the file; one the document does not have is told and ignored. */
export function checkBundleConfig(
  environment: CatalogApiEnvironment,
  document: CatalogDocument,
): void {
  const keys = new Set<string>();
  for (const entry of Object.values(document.entries))
    if (entry.kind === "apiServer") keys.add(entry.key);
  const absent = [...keys].filter((key) => !Object.hasOwn(environment, key));
  if (absent.length) throw new BundleConfigError("absent", absent.join(", "));
  const unknown = Object.keys(environment).filter((key) => !keys.has(key));
  if (unknown.length)
    console.warn(
      `[publish] ${BUNDLE_CONFIG_SOURCE}: no such API server in this site — ignored: ${unknown.join(", ")}`,
    );
}
