import type {
  EndpointFetch,
  EndpointTemplateResolver,
} from "../../../../../../../packages/shared/src/collections/executeCollectionEndpoint";
import type { ApiEndpoint } from "../../../../types/builder/data.types";
import { assertSecretOrigins, substituteSecrets } from "./secretVault";

/**
 * ADR-350 Decision 7 — the Builder's side of 「Read all」: the shared whole read
 * (`readEndpointWhole`) asks each page with the Preview session's request, and these give it the
 * Builder's resolution and transport — what `executeApiEndpoint` does for one run.
 */

const TEMPLATES = /\{\{[^}]*\}\}/g;
/** `useAsyncList`'s load arguments other than the cursor: empty on a whole read (not sent). */
const OTHER_LOAD_ARGUMENT = /^(?:filterText|sortDescriptor|page|pageSize)\b/;

/**
 * A page's templates: `{{ cursor }}` is the page asked for, the other load arguments are empty (the
 * first load's, as the Preview's), a stored secret is its value; anything else (a route param · a
 * variable — the Preview's) does not resolve, and the request is refused (`executeApiEndpoint`'s rule).
 */
export function builderEndpointResolver(
  secrets: ReadonlyMap<string, string>,
  cursor: string | undefined,
  /** ADR-351 — the parent a level is asked for (none = the top level). */
  parentKey?: string,
): EndpointTemplateResolver {
  return (text) => {
    let unresolved = false;
    const resolved = text.replace(TEMPLATES, (template) => {
      const name = template.slice(2, -2).trim();
      if (name === "cursor") return cursor ?? "";
      if (name === "parentKey") return parentKey ?? "";
      if (OTHER_LOAD_ARGUMENT.test(name)) return "";
      const secret = substituteSecrets(template, secrets);
      if (secret !== template) return secret;
      unresolved = true;
      return template;
    });
    return unresolved ? undefined : resolved;
  };
}

/**
 * The Builder's transport: stored secrets into the headers · body, a secret only to the origin it
 * was saved for (and no redirect, which would carry it on), the dev proxy for another origin.
 */
export function builderEndpointFetch(
  endpoint: ApiEndpoint,
  secrets: ReadonlyMap<string, string>,
): EndpointFetch {
  // (The authored parts that may name a secret — the check reads the names, never the values.)
  const authored = [
    `${endpoint.baseUrl}${endpoint.path}`,
    ...endpoint.queryParams.map((param) => param.value),
    ...endpoint.headers.map((header) => header.value),
    endpoint.bodyTemplate ?? "",
  ];
  return async (input, init) => {
    const destination = input.toString();
    const headers = Object.fromEntries(
      Object.entries(init.headers).map(([key, value]) => [
        key,
        substituteSecrets(value, secrets),
      ]),
    );
    const body =
      typeof init.body === "string"
        ? substituteSecrets(init.body, secrets)
        : init.body;
    const carriesSecret = await assertSecretOrigins(
      endpoint.project_id,
      destination,
      authored,
    );
    let target = destination;
    // (`executeApiEndpoint`'s rule: an address of another origin goes through the dev proxy.)
    if (import.meta.env.DEV && input.origin !== window.location.origin) {
      target = `/api/proxy?url=${encodeURIComponent(destination)}`;
      if (carriesSecret) target += "&redirect=error";
    }
    return fetch(target, {
      ...init,
      headers,
      body,
      ...(carriesSecret ? { redirect: "error" as const } : {}),
    });
  };
}
