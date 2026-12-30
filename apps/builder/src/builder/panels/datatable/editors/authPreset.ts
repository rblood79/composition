/**
 * Auth 프리셋 ↔ 헤더·쿼리 항목 — ADR-212 Phase 4 P4.
 *
 * 프리셋 (None / Bearer / API Key(header|query) / Basic) 을 요청 헤더·쿼리 항목으로 펼친다.
 * 값은 항상 vault 참조 `{{secret.NAME}}` — 문서·export·AI payload 에 원문 secret 이 실리지
 * 않는다 (HC6, 공유 redactor 의 placeholder 문법과 같다). 인증 탭이 정한 프리셋은 API 정의의
 * `auth` 에 저장되고 (`EndpointAuth` — 어느 항목이 인증 항목인지), 저장된 적 없는 정의만 항목에서
 * 추측한다 (`authPresetOf`). 순수 함수 — 실제 secret 값은 vault (별도 저장) 가 갖는다.
 */
import type { EndpointAuth } from "../../../../../../../packages/shared/src/catalog/document/types";

export type AuthPreset = EndpointAuth;

export interface ApiHeaderEntry {
  key: string;
  value: string;
  enabled: boolean;
}
export interface ApiQueryEntry {
  key: string;
  value: string;
  type: "string" | "number" | "boolean";
  required: boolean;
}

const PLACEHOLDER = (name: string) => `{{secret.${name}}}`;

export function authToEntries(auth: AuthPreset): {
  headers: ApiHeaderEntry[];
  queryParams: ApiQueryEntry[];
} {
  switch (auth.type) {
    case "none":
      return { headers: [], queryParams: [] };
    case "bearer":
      return {
        headers: [
          {
            key: "Authorization",
            value: `Bearer ${PLACEHOLDER(auth.secretName)}`,
            enabled: true,
          },
        ],
        queryParams: [],
      };
    case "basic":
      return {
        headers: [
          {
            key: "Authorization",
            value: `Basic ${PLACEHOLDER(auth.secretName)}`,
            enabled: true,
          },
        ],
        queryParams: [],
      };
    case "apiKey":
      return auth.in === "header"
        ? {
            headers: [
              {
                key: auth.name,
                value: PLACEHOLDER(auth.secretName),
                enabled: true,
              },
            ],
            queryParams: [],
          }
        : {
            headers: [],
            queryParams: [
              {
                key: auth.name,
                value: PLACEHOLDER(auth.secretName),
                type: "string",
                required: true,
              },
            ],
          };
  }
}

export const AUTH_HEADER = "authorization";
export const API_KEY_HEADERS = new Set([
  "x-api-key",
  "api-key",
  "apikey",
  "x-auth-token",
]);
export const API_KEY_QUERIES = new Set([
  "api_key",
  "apikey",
  "api-key",
  "key",
  "token",
  "access_token",
]);

/** The vault name in a `{{secret.NAME}}` reference ("" when the value holds none). */
const secretNameIn = (value: string) =>
  /\{\{secret\.([^}]+)\}\}/.exec(value)?.[1] ?? "";
/** A value that is only a vault reference — what an API Key preset writes. */
const isSecretRef = (value: string) =>
  /^\s*\{\{secret\.[^}]+\}\}\s*$/.test(value);

const sameKey = (a: string, b: string) =>
  a.trim().toLowerCase() === b.trim().toLowerCase();

/** The preset an Authorization header carries — no other row can be taken for it. */
function authorizationPreset(
  headers: readonly ApiHeaderEntry[],
): AuthPreset | undefined {
  const header = headers.find((h) => sameKey(h.key, AUTH_HEADER));
  if (!header) return undefined;
  const secretName = secretNameIn(header.value);
  return /^\s*basic\s+/i.test(header.value)
    ? { type: "basic", secretName }
    : { type: "bearer", secretName };
}

/**
 * The preset read from the rows alone (a definition the Auth tab never set — a pasted cURL, an
 * import): the Authorization header, else a row under a well-known API key name. A vault reference
 * under another name is the user's own row — the tab's own entry is read from the definition
 * (`authPresetOf`), so it needs no guess (taken for the preset's, choosing None removed the row).
 */
export function detectAuthPreset(
  headers: readonly ApiHeaderEntry[],
  queryParams: readonly ApiQueryEntry[],
): AuthPreset {
  const authorization = authorizationPreset(headers);
  if (authorization) return authorization;
  const header = headers.find((h) =>
    API_KEY_HEADERS.has(h.key.trim().toLowerCase()),
  );
  if (header)
    return {
      type: "apiKey",
      in: "header",
      name: header.key,
      secretName: secretNameIn(header.value),
    };
  const query = queryParams.find((q) =>
    API_KEY_QUERIES.has(q.key.trim().toLowerCase()),
  );
  if (query)
    return {
      type: "apiKey",
      in: "query",
      name: query.key,
      secretName: secretNameIn(query.value),
    };
  return { type: "none" };
}

/**
 * The preset the request carries. `stored` is what the Auth tab set (the definition's `auth`): it
 * holds while the entry it wrote is in the request as written — and, for None, while no
 * Authorization header is. Its entry changed outside the tab (the Headers tab, code), only what
 * cannot be another row's is read: the Authorization header; the row under the preset's own name
 * when it still holds a vault reference (another vault name); the one row that carries the
 * preset's own vault reference (renamed) — else None. A definition that never stored one is read
 * from its rows alone (`detectAuthPreset`).
 */
export function authPresetOf(
  headers: readonly ApiHeaderEntry[],
  queryParams: readonly ApiQueryEntry[],
  stored?: AuthPreset,
): AuthPreset {
  if (!stored) return detectAuthPreset(headers, queryParams);
  const has = (
    rows: readonly { key: string; value: string }[],
    entry: { key: string; value: string },
  ) =>
    rows.some(
      (row) => sameKey(row.key, entry.key) && row.value === entry.value,
    );
  const authorization = authorizationPreset(headers);
  const written = authToEntries(stored);
  if (
    written.headers.every((entry) => has(headers, entry)) &&
    written.queryParams.every((entry) => has(queryParams, entry)) &&
    (stored.type !== "none" || !authorization)
  )
    return stored;
  if (authorization) return authorization;
  if (stored.type === "apiKey") {
    const rows: readonly { key: string; value: string }[] =
      stored.in === "header" ? headers : queryParams;
    const named = rows.find(
      (row) => sameKey(row.key, stored.name) && isSecretRef(row.value),
    );
    if (named) return { ...stored, secretName: secretNameIn(named.value) };
    // (Shown as none, the next preset chosen would leave this row and carry the secret twice.)
    const carrying = rows.filter(
      (row) => row.value === PLACEHOLDER(stored.secretName),
    );
    if (carrying.length === 1) return { ...stored, name: carrying[0]!.key };
  }
  return { type: "none" };
}

/**
 * The request's headers and query with `auth` applied in place of `current`. The preset owns one
 * entry — `current`'s (the Authorization header, the API Key entry under any name) — and the new
 * entries take the place of a row of the same name; every other row stays, one named like an API
 * key too (a `key` · `token` query the request needs beside its bearer token). `current` is the
 * preset the request carries (`authPresetOf`); left out it is read from the rows alone.
 */
export function withAuthPreset(
  headers: readonly ApiHeaderEntry[],
  queryParams: readonly ApiQueryEntry[],
  auth: AuthPreset,
  current: AuthPreset = detectAuthPreset(headers, queryParams),
): { headers: ApiHeaderEntry[]; queryParams: ApiQueryEntry[] } {
  const entries = authToEntries(auth);
  const lower = (key: string) => key.trim().toLowerCase();
  const written = {
    header: new Set(entries.headers.map((h) => lower(h.key))),
    query: new Set(entries.queryParams.map((q) => lower(q.key))),
  };
  const owned = (key: string, where: "header" | "query") =>
    (where === "header" && lower(key) === AUTH_HEADER) ||
    (current.type === "apiKey" &&
      current.in === where &&
      lower(current.name) === lower(key)) ||
    written[where].has(lower(key));
  return {
    headers: [
      ...headers.filter((h) => !owned(h.key, "header")),
      ...entries.headers,
    ],
    queryParams: [
      ...queryParams.filter((q) => !owned(q.key, "query")),
      ...entries.queryParams,
    ],
  };
}
