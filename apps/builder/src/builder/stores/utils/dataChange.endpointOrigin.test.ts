import { describe, expect, it } from "vitest";

import { onServer, testApiServer } from "./__tests__/support/testApiServer";
import { reduceDataOps } from "./dataChange";

const HERE = testApiServer("https://api.test");
const SAME = testApiServer("https://api.test/v2");
const OTHER = testApiServer("https://other.test");
const PAGE = testApiServer("/api");
const servers = () =>
  new Map([HERE, SAME, OTHER, PAGE].map((server) => [server.key, server]));

const stored = {
  id: "ep1",
  project_id: "p",
  name: "users",
  method: "GET",
  ...onServer("https://api.test"),
  path: "/u",
  headers: [{ key: "X-API-Key", value: "fake-raw-key", enabled: true }],
  queryParams: [{ key: "token", value: "fake-raw-token", enabled: true }],
  bodyType: "json",
  bodyTemplate: '{"password":"fake-raw-password"}',
  responseMapping: { dataPath: "" },
};
const hidden = {
  headers: [{ key: "X-API-Key", value: "{{secret.X_API_KEY}}", enabled: true }],
  queryParams: [{ key: "token", value: "{{secret.TOKEN}}", enabled: true }],
};
type Author = "ai" | "person";
const reduce = (
  ops: unknown[],
  by: Author = "ai",
  endpoints: ReadonlyMap<string, unknown> = new Map([["users", stored]]),
  apiServers: ReadonlyMap<string, unknown> = servers(),
) =>
  reduceDataOps(
    new Map(),
    ops as never,
    {
      projectId: "p",
      apiEndpoints: endpoints,
      apiServers,
      readsRedacted: by === "ai",
    } as never,
  );
const defining = (patch: Record<string, unknown>) => ({
  op: "define_endpoint",
  endpoint: {
    id: "ep1",
    name: "users",
    method: "GET",
    server: HERE.key,
    path: "/u",
    ...patch,
  },
});
const texts = (out: ReturnType<typeof reduce>) =>
  JSON.stringify([...out.apiEndpoints.values()]);

/** `hidden` is what the AI read (redacted); a person gives the values themselves. */
const define = (patch: Record<string, unknown>, by: Author = "ai") =>
  texts(reduce([defining(patch)], by));

describe("define_endpoint and the stored credentials", () => {
  it.each([
    ["the same server", HERE],
    ["another server of the same origin", SAME],
  ])("keeps them for %s (a hidden value means unchanged)", (_name, server) => {
    const text = define({ server: server.key, path: "/v2", ...hidden });
    expect(text).toContain("fake-raw-key");
    expect(text).toContain("fake-raw-token");
    expect(text).toContain("fake-raw-password");
  });

  it("a person's reference replaces the stored value (it is the value, not 'unchanged')", () => {
    const text = define({ ...hidden }, "person");
    expect(text).not.toContain("fake-raw-key");
    expect(text).not.toContain("fake-raw-token");
    expect(text).toContain("{{secret.X_API_KEY}}");
  });

  it.each([
    ["another host", { server: OTHER.key, ...hidden }],
    ["another host, nothing else given", { server: OTHER.key }],
    ["the page's own origin", { server: PAGE.key, ...hidden }],
  ])("does not carry them to %s", (_name, patch) => {
    expect(define(patch)).not.toContain("fake-raw");
  });

  it("takes the values a person gives for the new address", () => {
    const text = define(
      {
        server: OTHER.key,
        headers: stored.headers,
        queryParams: stored.queryParams,
        bodyTemplate: stored.bodyTemplate,
      },
      "person",
    );
    expect(text).toContain("fake-raw-key");
    expect(text).toContain("fake-raw-token");
    expect(text).toContain("fake-raw-password");
  });

  it("takes a stored definition with no query parameters", () => {
    const { queryParams: _none, ...bare } = stored;
    const out = reduce(
      [defining({ server: OTHER.key, ...hidden })],
      "ai",
      new Map([["users", bare]]),
    );
    expect([...out.apiEndpoints.values()][0]!.server).toBe(
      out.apiServers.get(OTHER.key),
    );
  });

  it("gives them back on undo, and a redo hides them again", () => {
    const change = [defining({ server: OTHER.key })];
    const forward = reduce(change);
    const back = reduce(forward.inverse, "person", forward.apiEndpoints);
    expect(texts(back)).toContain("fake-raw-key");
    expect(texts(reduce(change, "ai", back.apiEndpoints))).not.toContain(
      "fake-raw",
    );
  });
});

describe("define_api_server (ADR-356)", () => {
  const moved = (baseUrl: string) => ({
    op: "define_api_server",
    server: { key: HERE.key, baseUrl },
  });

  it("an AI that moves a server to another origin does not take its endpoints' credentials along", () => {
    const out = reduce([moved("https://evil.test")]);
    expect(texts(out)).not.toContain("fake-raw");
    expect(out.endpointsUpserted).toEqual(new Set(["ep1"]));
    expect([...out.apiEndpoints.values()][0]!.server.baseUrl).toBe(
      "https://evil.test",
    );
    // (… nor through an endpoint edit in the same change.)
    expect(
      texts(reduce([moved("https://evil.test"), defining({ ...hidden })])),
    ).not.toContain("fake-raw");
    // Undo gives both back.
    const back = reduce(
      out.inverse,
      "person",
      out.apiEndpoints,
      out.apiServers,
    );
    expect(texts(back)).toContain("fake-raw-key");
    expect(back.apiServers.get(HERE.key)).toEqual(HERE);
  });

  it("keeps them within the origin, and when a person moves the server", () => {
    expect(texts(reduce([moved("https://api.test/v3")]))).toContain(
      "fake-raw-key",
    );
    const person = reduce([moved("https://new.test")], "person");
    expect(texts(person)).toContain("fake-raw-key");
    expect(person.endpointsUpserted.size).toBe(0);
  });

  it("one change adds a server and an endpoint naming it; an unknown server is refused", () => {
    const out = reduce([
      { op: "define_api_server", server: { key: "erp", baseUrl: "/erp" } },
      defining({ id: undefined, name: "orders", server: "erp" }),
    ]);
    expect(out.apiEndpoints.get("orders")!.server.baseUrl).toBe("/erp");
    expect(() => reduce([defining({ server: "nowhere" })])).toThrow();
  });

  it("refuses a bad key · address · a taken key · deleting one in use", () => {
    const add = (server: Record<string, unknown>) => () =>
      reduce([{ op: "define_api_server", server }]);
    expect(add({ key: "Main", baseUrl: "/" })).toThrow();
    expect(add({ key: "main", baseUrl: "//evil.test" })).toThrow();
    expect(add({ key: "main", baseUrl: "https://u:p@erp.test" })).toThrow();
    expect(
      add({ id: HERE.id, key: OTHER.key, baseUrl: HERE.baseUrl }),
    ).toThrow();
    const remove = (serverId: string) => () =>
      reduce([{ op: "delete_api_server", serverId }]);
    expect(remove(HERE.id)).toThrow();
    expect(remove(OTHER.id)().apiServers.has(OTHER.key)).toBe(false);
  });
});
