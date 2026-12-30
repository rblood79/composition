/**
 * ADR-356 §6.2 — a delivered folder's environment file (`config.json` beside the entry HTML): the
 * address of each API server of the document, by its key. The customer edits it; nothing is asked
 * of an API before it is read and holds every server the document names.
 */
import type { CatalogDocument } from "../../../packages/shared/src/catalog/document/types";
import type { CatalogApiEnvironment } from "../../../packages/shared/src/catalog/runtime/catalogData";
import {
  API_CREDENTIALS,
  apiServerAddressProblem,
  type ApiCredentials,
} from "../../../packages/shared/src/collections/apiServerAddress";

export const BUNDLE_CONFIG_SOURCE = "config.json";

export type BundleConfigProblem =
  /** No file (or the server answered with its own page). */
  | "missing"
  /** Not JSON, or not this format. */
  | "format"
  /** A server's address or cookies rule is not one (its key). */
  | "server"
  /** A server the document names is not in it (its key). */
  | "absent";

export class BundleConfigError extends Error {
  constructor(
    readonly problem: BundleConfigProblem,
    readonly detail = "",
  ) {
    super(`BUNDLE_CONFIG_${problem}${detail && `:${detail}`}`);
    this.name = "BundleConfigError";
  }
}

const record = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);

export function parseBundleConfig(text: string): CatalogApiEnvironment {
  let file: unknown;
  try {
    file = JSON.parse(text);
  } catch {
    throw new BundleConfigError("format");
  }
  if (!record(file) || file.formatVersion !== 1 || !record(file.apiServers))
    throw new BundleConfigError("format");
  const environment: Record<string, CatalogApiEnvironment[string]> =
    Object.create(null);
  for (const [key, server] of Object.entries(file.apiServers)) {
    if (
      !record(server) ||
      typeof server.baseUrl !== "string" ||
      apiServerAddressProblem(server.baseUrl) ||
      (server.credentials !== undefined &&
        !API_CREDENTIALS.includes(server.credentials as ApiCredentials))
    )
      throw new BundleConfigError("server", key);
    environment[key] = {
      baseUrl: server.baseUrl,
      ...(server.credentials !== undefined
        ? { credentials: server.credentials as ApiCredentials }
        : {}),
    };
  }
  return environment;
}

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
