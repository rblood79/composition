/**
 * ADR-356 — the endpoints' API servers in the Builder: an address in, a server and a path out.
 */
import type { ApiServerDraft } from "@composition/shared";
import {
  apiScopeOf,
  apiServerAddressProblem,
  inApiScope,
} from "../../../../../packages/shared/src/collections/apiServerAddress";
import type { ApiEndpointDefinition } from "../../../../../packages/shared/src/types/collection.types";
import type { ApiEndpoint, ApiServer } from "../../types/builder/data.types";

/** An address and a path as one line — for showing (a request joins them as a URL). */
export function joinEndpointUrl(address: string, path: string): string {
  if (!path) return address;
  if (!address) return path;
  return `${address.replace(/\/+$/, "")}/${path.replace(/^\/+/, "")}`;
}

/** The endpoint's whole address, its templates as written. */
export const endpointUrl = (
  endpoint: Pick<ApiEndpoint, "server" | "path">,
): string => joinEndpointUrl(endpoint.server.baseUrl, endpoint.path);

/**
 * Where a stored secret for this server may go: its origin — the page's for a path (`/api`), as the
 * request itself is resolved.
 */
export const apiServerOrigin = (server: Pick<ApiServer, "baseUrl">): string =>
  apiServerAddressProblem(server.baseUrl)
    ? ""
    : apiScopeOf(server.baseUrl).origin;

/** The endpoint as the shared requests take it: its server resolved. */
export function requestEndpoint(endpoint: ApiEndpoint): ApiEndpointDefinition {
  const { server, serverId: _server, ...definition } = endpoint;
  return {
    ...definition,
    baseUrl: server.baseUrl,
    credentials: server.credentials,
  } as ApiEndpointDefinition;
}

const slug = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

/** A key no server has: the host's own label (`api.example.com` → `example`). */
export function suggestApiServerKey(
  address: string,
  servers: Iterable<Pick<ApiServer, "key">>,
): string {
  let base = "app";
  try {
    const { hostname } = new URL(address);
    const labels = hostname.split(".").filter(Boolean);
    base = /^[\d.]+$|:/.test(hostname)
      ? "api"
      : slug(labels.length >= 2 ? labels[labels.length - 2]! : hostname) ||
        "api";
  } catch {
    // (A path of the page's own origin.)
  }
  const taken = new Set([...servers].map((server) => server.key));
  let key = base;
  for (let index = 2; taken.has(key); index += 1) key = `${base}-${index}`;
  return key;
}

export interface PickedApiServer {
  path: string;
  /** The server the address is under, by key. */
  key: string;
  /** … when the project has none: the one to add. */
  create?: ApiServerDraft;
}

/**
 * The server of a written address: the project's server it is under (the longest prefix), else one
 * to add for its origin. `undefined` = not an address (`http(s)://…` or `/…`).
 */
export function pickApiServer(
  input: string,
  servers: readonly ApiServer[],
): PickedApiServer | undefined {
  const text = input.trim();
  const relative = text.startsWith("/") && !text.startsWith("//");
  if (!relative && !/^https?:\/\/[^/]/i.test(text)) return undefined;
  // (A path's `{{ }}` stays as written: only the origin and the prefix are read from the URL.)
  let url: URL;
  try {
    url = new URL(text, "http://localhost/");
  } catch {
    return undefined;
  }
  const written = relative
    ? text
    : text.replace(/^https?:\/\/[^/?#]*/i, "") || "/";
  let found: { server: ApiServer; prefix: string } | undefined;
  for (const server of servers) {
    if (apiServerAddressProblem(server.baseUrl)) continue;
    const ofPage = !/^https?:/i.test(server.baseUrl);
    if (ofPage !== relative) continue;
    const scope = apiScopeOf(server.baseUrl, "http://localhost/");
    if (
      inApiScope(url, scope) &&
      written.startsWith(scope.prefix) &&
      (!found || scope.prefix.length > found.prefix.length)
    )
      found = { server, prefix: scope.prefix };
  }
  if (found)
    return {
      key: found.server.key,
      path: written.slice(found.prefix.length) || "/",
    };
  const baseUrl = relative ? "/" : url.origin;
  const key = suggestApiServerKey(baseUrl, servers);
  return {
    key,
    path: written,
    create: {
      key,
      name: relative ? key : url.host,
      baseUrl,
      credentials: "same-origin",
    },
  };
}

/** The server at an address (an OpenAPI `servers[0].url`): the project's with it, else one to add. */
export function apiServerAt(
  address: string,
  servers: readonly ApiServer[],
): { key: string; create?: ApiServerDraft } {
  // (One the rules refuse — a template, a relative name — is the page's origin; the author edits it.)
  const baseUrl = address && !apiServerAddressProblem(address) ? address : "/";
  // Only the origin folds case. A page-relative server must stay relative when deployed.
  const wanted = apiScopeOf(baseUrl);
  const same = servers.find((server) => {
    if (apiServerAddressProblem(server.baseUrl)) return false;
    if (/^https?:/i.test(server.baseUrl) !== /^https?:/i.test(baseUrl))
      return false;
    const scope = apiScopeOf(server.baseUrl);
    return scope.origin === wanted.origin && scope.prefix === wanted.prefix;
  });
  if (same) return { key: same.key };
  const key = suggestApiServerKey(baseUrl, servers);
  return {
    key,
    create: { key, name: key, baseUrl, credentials: "same-origin" },
  };
}
