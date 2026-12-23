/**
 * Auth 프리셋 ↔ 헤더·쿼리 항목 — ADR-212 Phase 4 P4.
 *
 * 프리셋 (None / Bearer / API Key(header|query) / Basic) 을 요청 헤더·쿼리 항목으로 펼친다.
 * 값은 항상 vault 참조 `{{secret.NAME}}` — 문서·export·AI payload 에 원문 secret 이 실리지
 * 않는다 (HC6, 공유 redactor 의 placeholder 문법과 같다). 기존 항목에서 프리셋을 역판정한다.
 * 순수 함수 — 실제 secret 값은 vault (별도 저장) 가 갖는다.
 */
export type AuthPreset =
  | { type: "none" }
  | { type: "bearer"; secretName: string }
  | { type: "basic"; secretName: string }
  | {
      type: "apiKey";
      in: "header" | "query";
      name: string;
      secretName: string;
    };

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

const AUTH_HEADER = "authorization";
const API_KEY_HEADERS = new Set([
  "x-api-key",
  "api-key",
  "apikey",
  "x-auth-token",
]);
const API_KEY_QUERIES = new Set([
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

export function detectAuthPreset(
  headers: readonly ApiHeaderEntry[],
  queryParams: readonly ApiQueryEntry[],
): AuthPreset {
  for (const h of headers) {
    if (h.key.trim().toLowerCase() !== AUTH_HEADER) continue;
    const secretName = secretNameIn(h.value);
    return /^\s*basic\s+/i.test(h.value)
      ? { type: "basic", secretName }
      : { type: "bearer", secretName };
  }
  // An API Key header / query: a vault reference under any name (the user names the key), else a
  // well-known key name.
  const header =
    headers.find((h) => isSecretRef(h.value)) ??
    headers.find((h) => API_KEY_HEADERS.has(h.key.trim().toLowerCase()));
  if (header)
    return {
      type: "apiKey",
      in: "header",
      name: header.key,
      secretName: secretNameIn(header.value),
    };
  const query =
    queryParams.find((q) => isSecretRef(q.value)) ??
    queryParams.find((q) => API_KEY_QUERIES.has(q.key.trim().toLowerCase()));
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
 * An edit the Auth tab made: the preset it wrote, and what the request read as right after
 * (`detectAuthPreset`).
 */
export interface AppliedAuthPreset {
  auth: AuthPreset;
  reads: AuthPreset;
}

const sameKey = (a: string, b: string) =>
  a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * The preset the request carries now: that of the latest of the tab's `edits` the request still
 * shows — it reads as that edit left it, and the entries the edit wrote are there as written (an
 * edit undone shows the one before it). With none shown the request is read alone
 * (`detectAuthPreset`): a first look, a save not back yet, a preset written elsewhere (a pasted
 * cURL, the Headers tab). Read alone after each edit, a row the edit left (another secret
 * reference, a name like an API key) is taken for the preset's.
 */
export function currentAuthPreset(
  headers: readonly ApiHeaderEntry[],
  queryParams: readonly ApiQueryEntry[],
  edits: readonly AppliedAuthPreset[] = [],
): AuthPreset {
  const reads = detectAuthPreset(headers, queryParams);
  const text = JSON.stringify(reads);
  const has = (
    rows: readonly { key: string; value: string }[],
    entry: { key: string; value: string },
  ) =>
    rows.some(
      (row) => sameKey(row.key, entry.key) && row.value === entry.value,
    );
  for (const edit of edits.toReversed()) {
    if (JSON.stringify(edit.reads) !== text) continue;
    const written = authToEntries(edit.auth);
    if (
      written.headers.every((entry) => has(headers, entry)) &&
      written.queryParams.every((entry) => has(queryParams, entry))
    )
      return edit.auth;
  }
  return reads;
}

/**
 * The request's headers and query with `auth` applied in place of `current`. The preset owns one
 * entry — `current`'s (the Authorization header, the API Key entry under any name) — and the new
 * entries take the place of a row of the same name; every other row stays, one named like an API
 * key too (a `key` · `token` query the request needs beside its bearer token). `current` left out
 * is read from the request (see `currentAuthPreset` for an edit after the first).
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
