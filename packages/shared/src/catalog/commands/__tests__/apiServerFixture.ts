/**
 * ADR-356 test support: an endpoint written with its address (`baseUrl`), as the API server entry
 * of that address and the endpoint naming it.
 */
import type { ApiServerEntry, DataEntry } from "../../document/types";
import type { CatalogCommand } from "../compose";
import { setDataEntries } from "../data";

export function apiServerEntry(
  baseUrl: string,
  patch: Partial<ApiServerEntry> = {},
): ApiServerEntry {
  const key =
    baseUrl
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "app";
  return {
    kind: "apiServer",
    id: `data:apiServer:${key}`,
    name: key,
    key,
    baseUrl,
    credentials: "same-origin",
    ...patch,
  };
}

/** The entries, each endpoint's `baseUrl` turned into its server (one entry an address). */
export function withApiServers(entries: readonly unknown[]): DataEntry[] {
  const servers = new Map<string, ApiServerEntry>();
  const rest = entries.map((entry) => {
    const item = entry as Record<string, unknown>;
    if (item.kind !== "endpoint" || typeof item.baseUrl !== "string")
      return item as unknown as DataEntry;
    const { baseUrl, ...endpoint } = item;
    const server = apiServerEntry(baseUrl as string);
    servers.set(server.id, server);
    return { ...endpoint, serverId: server.id } as unknown as DataEntry;
  });
  return [...servers.values(), ...rest];
}

/** `setEndpoint` for an endpoint written with its address. */
export const setEndpoint = (input: { entry: unknown }): CatalogCommand =>
  setDataEntries({ puts: withApiServers([input.entry]), label: "Edit API" });
