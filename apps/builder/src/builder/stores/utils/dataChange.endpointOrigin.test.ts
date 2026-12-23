import { describe, expect, it } from "vitest";

import { reduceDataOps } from "./dataChange";

const stored = {
  id: "ep1",
  project_id: "p",
  name: "users",
  method: "GET",
  baseUrl: "https://api.test",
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

/** `hidden` is what the AI read (redacted); a person gives the values themselves. */
const define = (patch: Record<string, unknown>, by: "ai" | "person" = "ai") =>
  JSON.stringify([
    ...reduceDataOps(
      new Map(),
      [
        {
          op: "define_endpoint",
          endpoint: {
            id: "ep1",
            name: "users",
            method: "GET",
            baseUrl: "https://api.test",
            path: "/u",
            ...patch,
          },
        },
      ] as never,
      {
        projectId: "p",
        apiEndpoints: new Map([["users", stored]]),
        readsRedacted: by === "ai",
      } as never,
    ).apiEndpoints.values(),
  ]);

describe("define_endpoint and the stored credentials", () => {
  it("keeps them for the same address (a hidden value means unchanged)", () => {
    const text = define({ path: "/v2", ...hidden });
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
    ["another host", { baseUrl: "https://other.test", ...hidden }],
    ["another host, nothing else given", { baseUrl: "https://other.test" }],
    ["a host from the path", { baseUrl: "", path: "https://other.test/u" }],
    ["a host nothing can tell", { baseUrl: "https://{{host}}", ...hidden }],
  ])("does not carry them to %s", (_name, patch) => {
    expect(define(patch)).not.toContain("fake-raw");
  });

  it("takes the values a person gives for the new address", () => {
    const text = define(
      {
        baseUrl: "https://other.test",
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
    const out = reduceDataOps(
      new Map(),
      [
        {
          op: "define_endpoint",
          endpoint: { ...bare, baseUrl: "https://other.test", ...hidden },
        },
      ] as never,
      { projectId: "p", apiEndpoints: new Map([["users", bare]]) } as never,
    );
    expect([...out.apiEndpoints.values()][0].baseUrl).toBe(
      "https://other.test",
    );
  });

  it("gives them back on undo, and a redo hides them again", () => {
    const context = (endpoints: Map<string, unknown>) =>
      ({ projectId: "p", apiEndpoints: endpoints }) as never;
    const change = [
      {
        op: "define_endpoint",
        endpoint: {
          id: "ep1",
          name: "users",
          method: "GET",
          baseUrl: "https://other.test",
          path: "/u",
        },
      },
    ] as never;
    const forward = reduceDataOps(
      new Map(),
      change,
      context(new Map([["users", stored]])),
    );
    const back = reduceDataOps(
      new Map(),
      forward.inverse,
      context(forward.apiEndpoints),
    );
    expect(JSON.stringify([...back.apiEndpoints.values()])).toContain(
      "fake-raw-key",
    );
    const again = reduceDataOps(new Map(), change, context(back.apiEndpoints));
    expect(JSON.stringify([...again.apiEndpoints.values()])).not.toContain(
      "fake-raw",
    );
  });
});
