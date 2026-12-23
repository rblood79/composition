/**
 * ADR-212 Phase 4 P4 — Auth 프리셋. None/Bearer/API Key(header|query)/Basic 을 헤더·쿼리 항목
 * 으로 펼치되 값은 vault 참조 `{{secret.NAME}}` (문서에 원문 없음, HC6). 기존 항목에서 프리셋을
 * 역판정한다.
 */
import { describe, expect, it } from "vitest";
import {
  authToEntries,
  currentAuthPreset,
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

// 2026-10-05 감사 — 사용자가 이름을 정한 API Key 항목도 프리셋이 소유한다 (판정 · 교체 · 해제),
// 기존 vault 참조 이름을 읽어 온다.
describe("custom API Key names and secret names", () => {
  const custom = [{ key: "X-Custom", value: "{{secret.K}}", enabled: true }];
  const other = { key: "Accept", value: "application/json", enabled: true };
  it("detects a custom-named header key and the vault name", () => {
    expect(detectAuthPreset([other, ...custom], [])).toEqual({
      type: "apiKey",
      in: "header",
      name: "X-Custom",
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
  it("replacing or clearing the preset removes the custom-named entry", () => {
    const renamed = withAuthPreset([other, ...custom], [], {
      type: "apiKey",
      in: "header",
      name: "X-Other",
      secretName: "K",
    });
    expect(renamed.headers.map((h) => h.key)).toEqual(["Accept", "X-Other"]);
    expect(
      withAuthPreset([other, ...custom], [], { type: "none" }).headers,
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

  // 이어지는 편집 — 인증 탭은 자기가 마지막으로 쓴 프리셋을 넘긴다 (요청을 다시 읽어 추측하지 않는다).
  it("given the preset applied last, only its entry is replaced", () => {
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

  describe("the preset the request carries (`currentAuthPreset`)", () => {
    const key = (name: string, secret: string) => ({
      key: name,
      value: `{{secret.${secret}}}`,
      enabled: true,
    });
    const apiKey = (name: string) =>
      ({ type: "apiKey", in: "header", name, secretName: "A" }) as const;
    const client = key("X-Client", "B");
    /** The tab's edit: `auth` applied to a request, and what the request then reads as. */
    const edit = (
      auth: Parameters<typeof withAuthPreset>[2],
      headers: Parameters<typeof withAuthPreset>[0],
      queryParams: Parameters<typeof withAuthPreset>[1] = [],
    ) => {
      const next = withAuthPreset(headers, queryParams, auth);
      return {
        next,
        applied: {
          auth,
          reads: detectAuthPreset(next.headers, next.queryParams),
        },
      };
    };

    it("the tab's edit while the request shows it; read from the request before the save is back or after a change elsewhere", () => {
      // Read alone, the first secret reference is taken for the preset's.
      expect(currentAuthPreset([client, key("X-Foo", "A")], [])).toMatchObject({
        name: "X-Client",
      });
      const renamed = {
        auth: apiKey("X-Foo"),
        reads: detectAuthPreset([client, key("X-Foo", "A")], []),
      };
      expect(
        currentAuthPreset([client, key("X-Foo", "A")], [], [renamed]),
      ).toEqual(apiKey("X-Foo"));
      expect(
        currentAuthPreset([client, key("X-API-Key", "A")], [], [renamed]),
      ).toMatchObject({ name: "X-Client" });
      expect(
        currentAuthPreset([key("X-Foo", "OTHER")], [], [renamed]),
      ).toMatchObject({ name: "X-Foo", secretName: "OTHER" });
      // An Authorization header written elsewhere beside the tab's key: as read.
      expect(
        currentAuthPreset(
          [client, key("X-Foo", "A"), bearer("Z")],
          [],
          [renamed],
        ),
      ).toEqual({ type: "bearer", secretName: "Z" });
    });

    it('"none" holds while the request reads as the edit left it — not once a preset arrives from elsewhere', () => {
      const none = edit({ type: "none" }, [bearer("A")], [query("key", "k")]);
      expect(none.next).toEqual({
        headers: [],
        queryParams: [query("key", "k")],
      });
      // (A row named like an API key was there before: it is not one for that.)
      expect(
        currentAuthPreset([], [query("key", "k")], [none.applied]),
      ).toEqual({ type: "none" });
      // The save is not back yet.
      expect(
        currentAuthPreset([bearer("A")], [query("key", "k")], [none.applied]),
      ).toEqual({ type: "bearer", secretName: "A" });
      // A pasted cURL, a row typed in the Headers tab.
      const other = edit({ type: "none" }, [key("X-API-Key", "A")]);
      expect(currentAuthPreset([bearer("Z")], [], [other.applied])).toEqual({
        type: "bearer",
        secretName: "Z",
      });
      expect(
        currentAuthPreset([key("X-Token", "T")], [], [other.applied]),
      ).toMatchObject({ type: "apiKey", name: "X-Token" });
    });

    it("an edit undone: the edit before it is the one the request shows", () => {
      const first = edit(apiKey("X-API-Key"), [client, bearer("A")]);
      const second = {
        auth: apiKey("X-Foo"),
        reads: detectAuthPreset([client, key("X-Foo", "A")], []),
      };
      expect(
        currentAuthPreset(first.next.headers, [], [first.applied, second]),
      ).toEqual(apiKey("X-API-Key"));
      expect(
        currentAuthPreset(
          [client, key("X-Foo", "A")],
          [],
          [first.applied, second],
        ),
      ).toEqual(apiKey("X-Foo"));
    });
  });

  it("no preset: only the detected entry goes", () => {
    expect(
      withAuthPreset([bearer("A")], [query("key", "k")], { type: "none" }),
    ).toEqual({ headers: [], queryParams: [query("key", "k")] });
  });
});
