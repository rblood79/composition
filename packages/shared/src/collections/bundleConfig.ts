/** ADR-356 §6.2 — both a folder update and the published site validate the customer’s config.json here. */
import type { CatalogApiEnvironment } from "../catalog/runtime/catalogData";
import {
  API_CREDENTIALS,
  apiServerAddressProblem,
  type ApiCredentials,
} from "./apiServerAddress";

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
