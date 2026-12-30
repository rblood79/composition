/** A vault secret goes only to the origin it was saved for. */
import { onServer } from "./__tests__/support/testApiServer";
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
  ...onServer("https://api.test"),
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
    ["another host", onServer("https://attacker.test")],
    ["another scheme", onServer("http://api.test")],
    ["a host suffix", onServer("https://api.test.attacker.test")],
    [
      "a body to another host",
      {
        ...onServer("https://attacker.test"),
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

  // (ADR-356 — a server's address holds no template and no `user@`: nothing is put into the host.)
  it.each([
    "https://attacker.test{{secret.CRM_KEY}}@api.test",
    "https://{{secret.CRM_KEY}}.attacker.test",
    "https://api.test@attacker.test",
  ])("refuses the address %s before any request", async (baseUrl) => {
    await setSecret("p", "CRM_KEY", "private-token", "https://api.test");
    const result = await run({ ...onServer(baseUrl), headers: [] });
    expect(result.calls).toBe(0);
    expect(result.record).not.toContain("private-token");
  });

  it("a query parameter's secret goes as its value, to its origin only (ADR-356)", async () => {
    await setSecret("p", "CRM_KEY", "FAKE SECRET", "https://api.test");
    const query = {
      headers: [],
      queryParams: [
        { key: "api_key", value: "{{secret.CRM_KEY}}", type: "string" },
      ],
    };
    const sent = await run(query);
    expect(sent.sent).toContain("FAKE%2BSECRET");
    expect(sent.record).not.toContain("FAKE");
    const refused = await run({ ...query, ...onServer("https://other.test") });
    expect(refused.calls).toBe(0);
    expect(refused.error).toContain("CRM_KEY");
  });

  it("follows no redirect, with a secret or without one", async () => {
    await setSecret("p", "CRM_KEY", "FAKE-SECRET", "https://api.test");
    expect((await run()).sent).toContain('"redirect":"manual"');
    expect((await run({ headers: [] })).sent).toContain('"redirect":"manual"');
  });

  it("does not put a value in the error or the run record", async () => {
    await setSecret("p", "CRM_KEY", "private-token", "https://api.test");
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
