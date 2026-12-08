import { describe, expect, it, vi } from "vitest";

import {
  buildEndpointRequest,
  endpointRequestKey,
} from "../executeCollectionEndpoint";

const endpoint = (path: string, query = "") =>
  ({
    id: "e",
    name: "e",
    baseUrl: "https://api.test",
    path,
    method: "GET",
    headers: [],
    queryParams: query ? [{ key: "q", value: query }] : [],
  }) as never;

/** The Preview's resolver, shaped: every template reads `value`. */
const reads = (value: string) => (text: string) =>
  text.replace(/\{\{[^}]*\}\}/g, value);

const url = (path: string, value: string, query = "") => {
  vi.stubGlobal("window", { location: { href: "https://site.test/" } });
  return buildEndpointRequest(
    endpoint(path, query),
    new AbortController().signal,
    reads(value),
  ).url;
};

describe("a route param in an endpoint path", () => {
  it("stays one path segment", () => {
    const made = url("/users/{{ params.id }}/posts", "../admin?role=1#x");
    expect(made.pathname).toBe("/users/..%2Fadmin%3Frole%3D1%23x/posts");
    expect(made.search).toBe("");
  });

  it.each([".", ".."])("refuses a %s segment", (value) => {
    expect(() => url("/users/{{params.id}}", value)).toThrow();
    expect(
      endpointRequestKey(endpoint("/users/{{params.id}}"), reads(value)),
    ).toBeUndefined();
  });

  it("leaves a query value to the query encoding", () => {
    const made = url("/users", "a b/c", "{{ params.id }}");
    expect(made.searchParams.get("q")).toBe("a b/c");
  });

  it("leaves another value's own segments", () => {
    expect(url("/{{ base }}/users", "v1/api").pathname).toBe("/v1/api/users");
  });

  it("keeps a template that holds a slash whole", () => {
    expect(url("/n/{{ total / 2 }}", "5").pathname).toBe("/n/5");
  });
});
