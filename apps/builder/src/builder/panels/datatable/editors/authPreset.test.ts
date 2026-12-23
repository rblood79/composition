/**
 * ADR-212 Phase 4 P4 — Auth 프리셋. None/Bearer/API Key(header|query)/Basic 을 헤더·쿼리 항목
 * 으로 펼치되 값은 vault 참조 `{{secret.NAME}}` (문서에 원문 없음, HC6). 기존 항목에서 프리셋을
 * 역판정한다.
 */
import { describe, expect, it } from "vitest";
import {
  authPresetOf,
  authToEntries,
  detectAuthPreset,
  withAuthPreset,
} from "./authPreset";

describe("authToEntries", () => {
  it("none → 항목 없음", () => {
    expect(authToEntries({ type: "none" })).toEqual({
      headers: [],
      queryParams: [],
    });
  });
  it("bearer → Authorization: Bearer {{secret.NAME}}", () => {
    expect(authToEntries({ type: "bearer", secretName: "TOKEN" })).toEqual({
      headers: [
        {
          key: "Authorization",
          value: "Bearer {{secret.TOKEN}}",
          enabled: true,
        },
      ],
      queryParams: [],
    });
  });
  it("apiKey header → 지정 헤더 이름 + {{secret}}", () => {
    expect(
      authToEntries({
        type: "apiKey",
        in: "header",
        name: "X-API-Key",
        secretName: "KEY",
      }),
    ).toEqual({
      headers: [{ key: "X-API-Key", value: "{{secret.KEY}}", enabled: true }],
      queryParams: [],
    });
  });
  it("apiKey query → 쿼리 항목 + {{secret}}", () => {
    expect(
      authToEntries({
        type: "apiKey",
        in: "query",
        name: "api_key",
        secretName: "KEY",
      }),
    ).toEqual({
      headers: [],
      queryParams: [
        {
          key: "api_key",
          value: "{{secret.KEY}}",
          type: "string",
          required: true,
        },
      ],
    });
  });
  it("basic → Authorization: Basic {{secret.NAME}}", () => {
    expect(authToEntries({ type: "basic", secretName: "BASIC" })).toEqual({
      headers: [
        {
          key: "Authorization",
          value: "Basic {{secret.BASIC}}",
          enabled: true,
        },
      ],
      queryParams: [],
    });
  });
});

describe("detectAuthPreset", () => {
  it("Authorization Bearer 헤더 → bearer", () => {
    expect(
      detectAuthPreset(
        [{ key: "Authorization", value: "Bearer {{secret.T}}", enabled: true }],
        [],
      ),
    ).toMatchObject({ type: "bearer" });
  });
  it("X-API-Key 헤더 → apiKey header", () => {
    expect(
      detectAuthPreset(
        [{ key: "X-API-Key", value: "{{secret.K}}", enabled: true }],
        [],
      ),
    ).toMatchObject({ type: "apiKey", in: "header", name: "X-API-Key" });
  });
  it("api_key 쿼리 → apiKey query", () => {
    expect(
      detectAuthPreset(
        [],
        [
          {
            key: "api_key",
            value: "{{secret.K}}",
            type: "string",
            required: true,
          },
        ],
      ),
    ).toMatchObject({ type: "apiKey", in: "query", name: "api_key" });
  });
  it("auth 없음 → none", () => {
    expect(
      detectAuthPreset(
        [{ key: "Accept", value: "application/json", enabled: true }],
        [],
      ),
    ).toEqual({
      type: "none",
    });
  });
});

// 사용자가 이름을 정한 API Key 항목도 프리셋이 소유한다 (판정 · 교체 · 해제) — 인증 탭이 정해 정의에
// 저장한 것일 때다. 2026-12-23: 저장된 적 없는 정의에서 「아무 이름의 vault 참조 = API key」 로 추측하지
// 않는다 — 헤더 탭에서 직접 넣은 `X-Signature: {{secret.SIG}}` 를 인증 항목으로 보여 주고, None 이나
// Bearer 를 고르면 그 행을 지웠다 (전에는 인증 탭이 자기가 쓴 행을 다시 찾을 길이 이 추측뿐이었다).
describe("custom API Key names and secret names", () => {
  const custom = [{ key: "X-Custom", value: "{{secret.K}}", enabled: true }];
  const other = { key: "Accept", value: "application/json", enabled: true };
  const stored = {
    type: "apiKey",
    in: "header",
    name: "X-Custom",
    secretName: "K",
  } as const;
  it("a vault reference under a name of the user's is the preset's only when stored", () => {
    expect(detectAuthPreset([other, ...custom], [])).toEqual({ type: "none" });
    expect(
      detectAuthPreset(
        [],
        [{ key: "sig", value: "{{secret.K}}", type: "string", required: true }],
      ),
    ).toEqual({ type: "none" });
    expect(authPresetOf([other, ...custom], [], stored)).toEqual(stored);
    // (A well-known key name and the Authorization header are read from the rows alone.)
    expect(
      detectAuthPreset(
        [{ key: "X-API-Key", value: "{{secret.K}}", enabled: true }],
        [],
      ),
    ).toEqual({
      type: "apiKey",
      in: "header",
      name: "X-API-Key",
      secretName: "K",
    });
    expect(
      detectAuthPreset(
        [
          {
            key: "Authorization",
            value: "Bearer {{secret.MY_TOKEN}}",
            enabled: true,
          },
        ],
        [],
      ),
    ).toEqual({ type: "bearer", secretName: "MY_TOKEN" });
  });
  it("a preset chosen where none is stored leaves the user's vault reference", () => {
    expect(
      withAuthPreset([other, ...custom], [], {
        type: "bearer",
        secretName: "T",
      }).headers.map((h) => h.key),
    ).toEqual(["Accept", "X-Custom", "Authorization"]);
    expect(
      withAuthPreset([other, ...custom], [], { type: "none" }).headers,
    ).toEqual([other, ...custom]);
  });
  it("replacing or clearing the stored preset removes the custom-named entry", () => {
    const renamed = withAuthPreset(
      [other, ...custom],
      [],
      { type: "apiKey", in: "header", name: "X-Other", secretName: "K" },
      stored,
    );
    expect(renamed.headers.map((h) => h.key)).toEqual(["Accept", "X-Other"]);
    expect(
      withAuthPreset([other, ...custom], [], { type: "none" }, stored).headers,
    ).toEqual([other]);
  });
});

// 2026-12-23 — 프리셋이 갖는 항목은 지금 판정된 하나 (와 새 항목이 쓰는 이름) 뿐이다. 이름이 API key
// 처럼 생겼다고 다른 행을 지우지 않는다 (인증 탭에서 secret 이름만 바꿔도 `key` · `token` 쿼리가 사라졌다).
describe("entries the preset does not own stay", () => {
  const bearer = (name: string) => ({
    key: "Authorization",
    value: `Bearer {{secret.${name}}}`,
    enabled: true,
  });
  const query = (key: string, value: string) => ({
    key,
    value,
    type: "string" as const,
    required: false,
  });

  it("renaming the bearer secret keeps query rows and headers named like an API key", () => {
    const headers = [
      { key: "X-API-Key", value: "abc", enabled: true },
      bearer("A"),
    ];
    const queryParams = [query("key", "k"), query("token", "t")];
    expect(
      withAuthPreset(headers, queryParams, { type: "bearer", secretName: "B" }),
    ).toEqual({ headers: [headers[0], bearer("B")], queryParams });
  });

  it("renaming the secret of the detected query key keeps the other query rows", () => {
    const queryParams = [
      { ...query("api_key", "{{secret.A}}"), required: true },
      query("key", "k"),
    ];
    expect(
      withAuthPreset([], queryParams, {
        type: "apiKey",
        in: "query",
        name: "api_key",
        secretName: "B",
      }).queryParams,
    ).toEqual([
      queryParams[1],
      { ...query("api_key", "{{secret.B}}"), required: true },
    ]);
  });

  it("the new preset's entry takes the place of a row of the same name", () => {
    const next = withAuthPreset(
      [bearer("A"), { key: "x-api-key", value: "abc", enabled: true }],
      [query("token", "t")],
      { type: "apiKey", in: "header", name: "X-API-Key", secretName: "K" },
    );
    expect(next.headers).toEqual([
      { key: "X-API-Key", value: "{{secret.K}}", enabled: true },
    ]);
    expect(next.queryParams).toEqual([query("token", "t")]);
  });

  // 이어지는 편집 — 인증 탭은 정의에 저장된 프리셋을 넘긴다 (요청을 다시 읽어 추측하지 않는다).
  it("given the preset the request carries, only its entry is replaced", () => {
    // None, then Bearer: the `key` query was never the tab's.
    expect(
      withAuthPreset(
        [],
        [query("key", "k")],
        { type: "bearer", secretName: "A" },
        { type: "none" },
      ),
    ).toEqual({ headers: [bearer("A")], queryParams: [query("key", "k")] });
    // An API Key the tab wrote under `X-API-Key`, renamed: a header named like one stays, and so
    // does another secret reference — the tab's own entry goes, the secret is carried once.
    const others = [
      { key: "X-Auth-Token", value: "abc", enabled: true },
      { key: "X-Client", value: "{{secret.B}}", enabled: true },
    ];
    expect(
      withAuthPreset(
        [...others, { key: "X-API-Key", value: "{{secret.A}}", enabled: true }],
        [],
        { type: "apiKey", in: "header", name: "X-Foo", secretName: "A" },
        { type: "apiKey", in: "header", name: "X-API-Key", secretName: "A" },
      ).headers,
    ).toEqual([
      ...others,
      { key: "X-Foo", value: "{{secret.A}}", enabled: true },
    ]);
    // Moved to the query: the header entry goes with it.
    expect(
      withAuthPreset(
        [...others, { key: "X-API-Key", value: "{{secret.A}}", enabled: true }],
        [],
        { type: "apiKey", in: "query", name: "X-API-Key", secretName: "A" },
        { type: "apiKey", in: "header", name: "X-API-Key", secretName: "A" },
      ),
    ).toEqual({
      headers: others,
      queryParams: [{ ...query("X-API-Key", "{{secret.A}}"), required: true }],
    });
  });

  // 2026-12-23 — 인증 탭이 정한 프리셋은 API 정의에 저장된다 (`auth`). 저장된 것은 그 항목이 요청에 쓴 그대로
  // 있는 동안 따르고, 저장된 적 없는 정의만 행에서 추측한다. 전에는 편집기를 다시 열 때마다 추측해
  // vault 참조가 둘이면 첫 행을 인증 항목으로 보았다.
  describe("the preset the request carries (`authPresetOf`)", () => {
    const key = (name: string, secret: string) => ({
      key: name,
      value: `{{secret.${secret}}}`,
      enabled: true,
    });
    const apiKey = (name: string, secretName = "A") =>
      ({ type: "apiKey", in: "header", name, secretName }) as const;
    const client = key("X-Client", "B");

    it("never stored: read from the rows — vault references under the user's own names are not a preset", () => {
      expect(authPresetOf([client, key("X-Foo", "A")], [])).toEqual({
        type: "none",
      });
      expect(authPresetOf([client, key("X-API-Key", "A")], [])).toEqual(
        apiKey("X-API-Key"),
      );
      expect(authPresetOf([], [])).toEqual({ type: "none" });
    });

    it("stored: followed while its entry is in the request as written — whichever row comes first", () => {
      expect(
        authPresetOf([client, key("X-Foo", "A")], [], apiKey("X-Foo")),
      ).toEqual(apiKey("X-Foo"));
      // (The name's case is the server's business, not the preset's.)
      expect(
        authPresetOf([client, key("x-foo", "A")], [], apiKey("X-Foo")),
      ).toEqual(apiKey("X-Foo"));
      expect(
        authPresetOf(
          [client],
          [{ ...query("api_key", "{{secret.A}}"), required: true }],
          { type: "apiKey", in: "query", name: "api_key", secretName: "A" },
        ),
      ).toMatchObject({ in: "query", name: "api_key" });
      expect(
        authPresetOf([client, bearer("T")], [], {
          type: "bearer",
          secretName: "T",
        }),
      ).toEqual({ type: "bearer", secretName: "T" });
    });

    it('stored "none": holds beside rows that look like a key — not once an Authorization header arrives', () => {
      expect(
        authPresetOf([client], [query("key", "k")], { type: "none" }),
      ).toEqual({ type: "none" });
      expect(authPresetOf([client, bearer("Z")], [], { type: "none" })).toEqual(
        { type: "bearer", secretName: "Z" },
      );
    });

    it("stored, its entry changed outside the tab: only what cannot be another row's is read", () => {
      // The entry removed (the Headers tab): no preset — another vault reference is not taken for it.
      expect(authPresetOf([client], [], apiKey("X-Foo"))).toEqual({
        type: "none",
      });
      // Renamed there: the one row that carries the preset's vault reference is the preset's —
      // read as none, the next preset chosen would leave it and carry the secret in two rows.
      const renamed = [client, key("X-Bar", "A")];
      expect(authPresetOf(renamed, [], apiKey("X-Foo"))).toEqual(
        apiKey("X-Bar"),
      );
      expect(
        withAuthPreset(
          renamed,
          [],
          { type: "bearer", secretName: "A" },
          authPresetOf(renamed, [], apiKey("X-Foo")),
        ).headers,
      ).toEqual([client, bearer("A")]);
      // (Two rows carry it: neither is taken. Another vault name under another name: not it.)
      expect(
        authPresetOf(
          [key("X-Bar", "A"), key("X-Baz", "A")],
          [],
          apiKey("X-Foo"),
        ),
      ).toEqual({ type: "none" });
      expect(authPresetOf([client], [], apiKey("X-Foo", "A"))).toEqual({
        type: "none",
      });
      // Another vault name under the preset's own name: the preset, with that name.
      expect(
        authPresetOf([client, key("X-Foo", "OTHER")], [], apiKey("X-Foo")),
      ).toEqual(apiKey("X-Foo", "OTHER"));
      // A plain value under it: not a preset's entry.
      expect(
        authPresetOf(
          [client, { key: "X-Foo", value: "abc", enabled: true }],
          [],
          apiKey("X-Foo"),
        ),
      ).toEqual({ type: "none" });
      // The Authorization header is the request's auth whatever was stored.
      expect(authPresetOf([client, bearer("Z")], [], apiKey("X-Foo"))).toEqual({
        type: "bearer",
        secretName: "Z",
      });
      expect(
        authPresetOf(
          [
            {
              key: "Authorization",
              value: "Basic {{secret.N}}",
              enabled: true,
            },
          ],
          [],
          { type: "bearer", secretName: "T" },
        ),
      ).toEqual({ type: "basic", secretName: "N" });
    });

    it("an edit after the stored preset replaces its entry alone", () => {
      const headers = [client, key("X-Foo", "A")];
      const current = authPresetOf(headers, [], apiKey("X-Foo"));
      expect(
        withAuthPreset(headers, [], apiKey("X-Bar"), current).headers,
      ).toEqual([client, key("X-Bar", "A")]);
      expect(
        withAuthPreset(headers, [], { type: "none" }, current).headers,
      ).toEqual([client]);
    });
  });

  it("no preset: only the detected entry goes", () => {
    expect(
      withAuthPreset([bearer("A")], [query("key", "k")], { type: "none" }),
    ).toEqual({ headers: [], queryParams: [query("key", "k")] });
  });
});
