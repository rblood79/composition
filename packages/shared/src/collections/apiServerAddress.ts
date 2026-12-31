/**
 * ADR-356 §6.2 · §6.3 — an API server's address and the requests made under it.
 *
 * One check of the address (the document's servers and the environment file read the same rules) and
 * one join: the address and an endpoint's path are put together as a URL, never as text, and the
 * result must stay inside the server's origin and path prefix.
 */

/** The page a same-origin address (`/api`) is read against; no page (tests · Node) = this. */
const NO_PAGE = "http://localhost/";
const pageUrl = (): string =>
  typeof window === "undefined" || !/^https?:/.test(window.location.href)
    ? NO_PAGE
    : window.location.href;

export type ApiServerAddressProblem =
  /** Not `http(s)://host…` and not a path starting with one `/`. */
  | "form"
  /** `user:password@`. */
  | "userinfo"
  /** `?…` or `#…`. */
  | "query"
  /** `{{ … }}` — an address is not a template (the environment file changes it). */
  | "template"
  /** A backslash, a space or a control character. */
  | "character";

/** What is wrong with an API server's address, or `undefined`. `""` is `/` (the page's origin). */
export function apiServerAddressProblem(
  address: string,
): ApiServerAddressProblem | undefined {
  if (address === "") return undefined;
  // (A single brace is an OpenAPI server variable.)
  if (/[{}]/.test(address)) return "template";
  // (The URL parser drops tabs · newlines and reads `\` as `/` — `/\host` would leave the origin.)
  // eslint-disable-next-line no-control-regex
  if (/[\\\s\u0000-\u001f\u007f]/.test(address)) return "character";
  if (/[?#]/.test(address)) return "query";
  if (address.startsWith("/")) return address[1] === "/" ? "form" : undefined;
  const authority = /^https?:\/\/([^/]+)/i.exec(address)?.[1];
  if (authority === undefined) return "form";
  if (authority.includes("@")) return "userinfo";
  try {
    new URL(address);
    return undefined;
  } catch {
    return "form";
  }
}

/** The environment file's name of a server: lowercase letters · digits · single hyphens between. */
export const isApiServerKey = (value: unknown): value is string =>
  typeof value === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);

export const API_CREDENTIALS = ["same-origin", "include"] as const;
/** Whether a request to a server carries cookies: only to the page's origin, or always. */
export type ApiCredentials = (typeof API_CREDENTIALS)[number];

/** A browser's HTTP cache can reuse a response across credentials modes at the same URL. */
export function apiFetchPolicy(credentials: ApiCredentials = "same-origin") {
  return { credentials, redirect: "manual", cache: "no-store" } as const;
}

/** Where a server's requests may go: its origin, and the path prefix (no trailing `/`; `""` = all). */
export interface ApiScope {
  origin: string;
  prefix: string;
}

export type ApiAddressErrorCode =
  /** The server's own address is not one (`apiServerAddressProblem`). */
  | "ADDRESS"
  /** The path leaves the server's prefix (`..`). */
  | "PATH_OUTSIDE"
  /** The answer's next page address is outside the server. */
  | "NEXT_OUTSIDE"
  /** The server answered with a redirect. */
  | "REDIRECT";

export class ApiAddressError extends Error {
  constructor(
    readonly code: ApiAddressErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "ApiAddressError";
  }
}

export function apiScopeOf(address: string, page = pageUrl()): ApiScope {
  if (apiServerAddressProblem(address))
    throw new ApiAddressError("ADDRESS", "API 서버의 주소가 올바르지 않습니다");
  const url = new URL(address || "/", page);
  return { origin: url.origin, prefix: url.pathname.replace(/\/+$/, "") };
}

/** Whether a URL — already parsed, so its dot segments are folded — is inside a server. */
export function inApiScope(url: URL, scope: ApiScope): boolean {
  return (
    url.origin === scope.origin &&
    (url.pathname === scope.prefix ||
      url.pathname.startsWith(`${scope.prefix}/`))
  );
}

/**
 * The URL of `path` (its templates resolved; it may carry a query) under a server's address, and
 * the server's scope. A path that leaves the prefix is refused.
 */
export function joinApiAddress(
  address: string,
  path: string,
  page?: string,
): { url: URL; scope: ApiScope } {
  const scope = apiScopeOf(address, page);
  const at = path.search(/[?#]/);
  const pathname = (at < 0 ? path : path.slice(0, at)).replace(/^\/+/, "");
  const rest = at < 0 ? "" : path.slice(at);
  const url = new URL(
    `${scope.origin}${scope.prefix}${pathname ? `/${pathname}` : ""}${rest}`,
  );
  if (!inApiScope(url, scope))
    throw new ApiAddressError(
      "PATH_OUTSIDE",
      "요청 경로가 API 서버의 주소 밖입니다",
    );
  return { url, scope };
}

/** A next page's address as the answer gave it, read against the request it answered. */
export function nextApiAddress(next: string, from: URL, scope: ApiScope): URL {
  let url: URL;
  try {
    url = new URL(next, from);
  } catch {
    throw new ApiAddressError(
      "NEXT_OUTSIDE",
      "다음 페이지 주소를 읽을 수 없습니다",
    );
  }
  if (!inApiScope(url, scope))
    throw new ApiAddressError(
      "NEXT_OUTSIDE",
      "다음 페이지 주소가 API 서버 밖입니다",
    );
  return url;
}

/** Refuses a redirect (a `redirect: "manual"` fetch answers it with an unreadable response). */
export function assertNoApiRedirect(response: Response): void {
  if (response.type === "opaqueredirect")
    throw new ApiAddressError(
      "REDIRECT",
      "API 서버가 다른 주소로 넘겼습니다. API 서버의 주소를 최종 주소로 고치세요",
    );
}
