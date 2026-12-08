/** A vault secret goes only to the origin it was saved for. */
import "fake-indexeddb/auto";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../lib/db", () => ({
  getDB: async () => ({ collection_runtime: { put: async () => {} } }),
}));

import { createExecuteApiEndpointAction } from "./dataActions";
import {
  secretOrigin,
  setSecret,
} from "../../panels/datatable/utils/secretVault";

const endpoint = (over: Record<string, unknown>) => ({
  id: "e",
  name: "CRM",
  project_id: "p",
  method: "POST",
  baseUrl: "https://api.test",
  path: "/c",
  headers: [
    { key: "Authorization", value: "Bearer {{secret.CRM_KEY}}", enabled: true },
  ],
  queryParams: [],
  bodyType: "none",
  timeout: 1000,
  retryCount: 0,
  responseMapping: { dataPath: "" },
  ...over,
});

async function run(
  over: Record<string, unknown> = {},
  failure?: (url: string, init: RequestInit) => Error,
) {
  const ep = endpoint(over);
  const fetch = vi.fn(async (url: string, init: RequestInit) => {
    if (failure) throw failure(url, init);
    return {
      ok: true,
      status: 200,
      statusText: "OK",
      headers: new Headers(),
      text: async () => "[]",
    };
  });
  vi.stubGlobal("fetch", fetch);
  const state: Record<string, unknown> = {
    apiEndpoints: new Map([[ep.name, ep]]),
    collections: new Map(),
    loadingApis: new Set(),
    apiRuns: new Map(),
    errors: new Map(),
  };
  const set = (p: unknown) =>
    Object.assign(state, typeof p === "function" ? p(state) : p);
  let error = "";
  await createExecuteApiEndpointAction(
    set as never,
    (() => state) as never,
  )(ep.id).catch((e: Error) => (error = e.message));
  const run0 = (state.apiRuns as Map<string, unknown>).get(ep.id);
  return {
    record: JSON.stringify(run0) + error,
    sent: JSON.stringify(fetch.mock.calls),
    calls: fetch.mock.calls.length,
    error,
  };
}

describe("endpoint secrets are bound to an origin", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("sends the secret to the origin it was saved for, any path", async () => {
    await setSecret("p", "CRM_KEY", "FAKE-SECRET", "https://api.test/v1");
    const result = await run({ path: "/other" });
    expect(result.sent).toContain("FAKE-SECRET");
  });

  it.each([
    ["another host", { baseUrl: "https://attacker.test" }],
    ["another scheme", { baseUrl: "http://api.test" }],
    ["a host suffix", { baseUrl: "https://api.test.attacker.test" }],
    ["userinfo", { baseUrl: "https://api.test@attacker.test" }],
    [
      "a body to another host",
      {
        baseUrl: "https://attacker.test",
        headers: [],
        bodyType: "json",
        bodyTemplate: '{"k":"{{secret.CRM_KEY}}"}',
      },
    ],
  ])("refuses to run for %s", async (_, over) => {
    await setSecret("p", "CRM_KEY", "FAKE-SECRET", "https://api.test");
    const result = await run(over);
    expect(result.calls).toBe(0);
    expect(result.error).toContain("CRM_KEY");
  });

  it("checks where the request goes after the value is put in", async () => {
    await setSecret("p", "CRM_KEY", "/private-token", "https://api.test");
    const result = await run({
      baseUrl: "https://attacker.test{{secret.CRM_KEY}}@api.test",
      headers: [],
    });
    expect(result.calls).toBe(0);
  });

  it("follows no redirect with a secret, and redirects without one", async () => {
    await setSecret("p", "CRM_KEY", "FAKE-SECRET", "https://api.test");
    expect((await run()).sent).toContain('"redirect":"error"');
    expect((await run({ headers: [] })).sent).not.toContain("redirect");
  });

  it("does not put a value in the error or the run record", async () => {
    await setSecret("p", "CRM_KEY", "private-token", "https://api.test");
    const refused = await run({
      baseUrl: "https://{{secret.CRM_KEY}}.attacker.test",
      headers: [],
    });
    expect(refused.calls).toBe(0);
    expect(refused.record).not.toContain("private-token");
    const failed = await run(
      {},
      (_url, init) => new TypeError(JSON.stringify(init.headers)),
    );
    expect(failed.calls).toBe(1);
    expect(failed.record).not.toContain("private-token");
  });

  it("has no origin for a relative or non-http URL", () => {
    for (const url of ["", "/api/proxy?url=https://x.test", "data:,a"])
      expect(secretOrigin(url)).toBe("");
  });

  it("refuses a secret saved without an origin", async () => {
    await setSecret("p", "CRM_KEY", "FAKE-SECRET", "");
    expect((await run()).calls).toBe(0);
  });
});
