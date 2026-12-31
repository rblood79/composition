/**
 * ADR-356 Phase 3 (G3) — an endpoint's requests go where its API server says: the document's
 * address or the environment's, inside it only, with the server's cookies and no stored secret.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiServerEntry } from "../../commands/__tests__/apiServerFixture";
import {
  code as refusal,
  graphOf,
  run,
  text,
  undo,
} from "../../commands/__tests__/fixture";
import {
  removeApiServer,
  setApiServer,
  setDataEntries,
} from "../../commands/data";
import type { ApiServerEntry, EndpointEntry } from "../../document/types";
import {
  endpointRequestKey,
  loadCollectionEndpoint,
  submitCollectionEndpoint,
} from "../../../collections/executeCollectionEndpoint";
import { catalogRuntimeData, type CatalogApiEnvironment } from "../catalogData";

const SERVER = apiServerEntry("https://dev.test/api", { key: "main" });
const ENDPOINT = {
  kind: "endpoint",
  id: "data:endpoint:records",
  name: "records",
  method: "GET",
  serverId: SERVER.id,
  path: "/records",
  headers: [],
  queryParams: [],
  bodyType: "none",
  responseMapping: { dataPath: "items", cursorPath: "next" },
  executionMode: "client",
} as unknown as EndpointEntry;

const site = (
  endpoint: Partial<EndpointEntry> = {},
  server: Partial<ApiServerEntry> = {},
) => {
  const graph = graphOf([text("a", "A")], ["a"]);
  run(
    graph,
    setDataEntries({
      puts: [
        { ...SERVER, ...server },
        { ...ENDPOINT, ...endpoint },
      ],
    }),
  );
  return graph;
};
const endpointIn = (
  graph: ReturnType<typeof site>,
  environment?: CatalogApiEnvironment,
) =>
  catalogRuntimeData(graph, undefined, {
    standalone: true,
    ...(environment ? { environment } : {}),
  }).apiEndpoints[0]!;

const signal = new AbortController().signal;
let sent: { url: string; init: RequestInit }[];
let answer: (url: string) => Response;
beforeEach(() => {
  sent = [];
  answer = () => Response.json({ items: [{ id: 1 }] });
  vi.stubGlobal("window", { location: { href: "https://site.test/a/b/" } });
  vi.stubGlobal("fetch", async (url: URL, init: RequestInit) => {
    sent.push({ url: url.href, init });
    return answer(url.href);
  });
});
afterEach(() => vi.unstubAllGlobals());

describe("the address", () => {
  it.each([
    ["/", "https://site.test/records"],
    ["/api", "https://site.test/api/records"],
    ["/api/", "https://site.test/api/records"],
    ["https://erp.test/v1", "https://erp.test/v1/records"],
  ])("the environment's %s → %s", async (baseUrl, url) => {
    await loadCollectionEndpoint(
      endpointIn(site(), { main: { baseUrl } }),
      signal,
    );
    expect(sent.map((item) => item.url)).toEqual([url]);
  });

  it("is the document's without one, and follows the server's edit and its undo", () => {
    const graph = site();
    const at = () =>
      endpointRequestKey(endpointIn(graph), undefined)!.split(" ")[1];
    expect(at()).toBe("https://dev.test/api/records");
    const step = run(
      graph,
      setApiServer({ entry: { ...SERVER, baseUrl: "https://new.test" } }),
    );
    expect(at()).toBe("https://new.test/records");
    undo(graph, step.result.inverse);
    expect(at()).toBe("https://dev.test/api/records");
  });

  it("a path out of the server's prefix sends nothing", async () => {
    await expect(
      loadCollectionEndpoint(endpointIn(site({ path: "/../admin" })), signal),
    ).rejects.toMatchObject({ code: "PATH_OUTSIDE" });
    expect(sent).toEqual([]);
  });
});

describe("the next page and a redirect", () => {
  const environment = { main: { baseUrl: "https://erp.test/v1" } };

  it("an address inside the environment's server is followed", async () => {
    await loadCollectionEndpoint(
      endpointIn(site(), environment),
      signal,
      undefined,
      "/v1/records?page=2",
    );
    expect(sent[0]!.url).toBe("https://erp.test/v1/records?page=2");
  });

  it.each([
    "https://evil.test/v1/records",
    "https://dev.test/api/records?page=2",
    "//evil.test/v1/records",
    "/v2/records",
  ])("one outside is an error, not a request: %s", async (cursor) => {
    await expect(
      loadCollectionEndpoint(
        endpointIn(site(), environment),
        signal,
        undefined,
        cursor,
      ),
    ).rejects.toMatchObject({ code: "NEXT_OUTSIDE" });
    expect(sent).toEqual([]);
  });

  it("a redirect is not followed: an error of a read and of a submit", async () => {
    answer = () =>
      Object.defineProperty(new Response(), "type", {
        value: "opaqueredirect",
      });
    await expect(
      loadCollectionEndpoint(endpointIn(site()), signal),
    ).rejects.toMatchObject({ code: "REDIRECT" });
    await expect(
      submitCollectionEndpoint(
        endpointIn(site({ method: "POST" })),
        { a: 1 },
        signal,
      ),
    ).rejects.toMatchObject({ code: "REDIRECT" });
    expect(sent.map((item) => item.init.redirect)).toEqual([
      "manual",
      "manual",
    ]);
  });
});

describe("cookies", () => {
  it("go as the server says; the environment's rule wins, and is another request", async () => {
    const graph = site({}, { credentials: "include" });
    const authored = endpointIn(graph);
    const plain = endpointIn(graph, {
      main: { baseUrl: "https://dev.test/api", credentials: "same-origin" },
    });
    const kept = endpointIn(graph, {
      main: { baseUrl: "https://dev.test/api" },
    });
    for (const endpoint of [authored, plain, kept])
      await loadCollectionEndpoint(endpoint, signal);
    expect(sent.map((item) => item.init.credentials)).toEqual([
      "include",
      "same-origin",
      "include",
    ]);
    // An HTTP cache may reuse the earlier response for the same URL across cookie modes.
    expect(sent.map((item) => item.init.cache)).toEqual([
      "no-store",
      "no-store",
      "no-store",
    ]);
    expect(endpointRequestKey(authored, undefined)).not.toBe(
      endpointRequestKey(plain, undefined),
    );
  });
});

describe("a stored secret's reference", () => {
  const rows = {
    headers: [
      {
        key: "Authorization",
        value: "Bearer {{secret.MOCK_TOKEN}}",
        enabled: true,
      },
      { key: "Accept", value: "application/json", enabled: true },
    ],
    queryParams: [
      {
        key: "api_key",
        value: "{{secret.MOCK_KEY}}",
        type: "string" as const,
        required: true,
      },
    ],
  };

  it("stays in the document and out of the request (address · headers)", async () => {
    const graph = site(rows);
    const endpoint = endpointIn(graph);
    await loadCollectionEndpoint(endpoint, signal);
    expect(JSON.stringify(sent)).not.toContain("secret");
    expect(sent[0]!.url).toBe("https://dev.test/api/records");
    expect(sent[0]!.init.headers).toEqual({ Accept: "application/json" });
    expect(endpoint.vaultEntries).toEqual(["Authorization", "api_key"]);
    expect(JSON.stringify(graph.getEntry(ENDPOINT.id))).toContain("MOCK_KEY");
  });

  it("in a body sends nothing", async () => {
    const endpoint = endpointIn(
      site({
        method: "POST",
        bodyType: "json",
        bodyTemplate: '{"password":"{{secret.MOCK_KEY}}"}',
      }),
    );
    await expect(loadCollectionEndpoint(endpoint, signal)).rejects.toThrow();
    expect(sent).toEqual([]);
  });
});

describe("the document", () => {
  it("refuses a bad address · key · cookies rule, a key twice, an endpoint without its server", () => {
    const add = (patch: object) =>
      refusal(() =>
        run(
          site(),
          setApiServer({
            entry: {
              ...SERVER,
              id: "data:apiServer:two",
              key: "two",
              ...patch,
            } as ApiServerEntry,
          }),
        ),
      );
    expect(add({})).toBe("ACCEPTED");
    expect(add({ baseUrl: "//evil.test" })).toBe("INVALID_API_SERVER_ADDRESS");
    expect(add({ baseUrl: "https://{{env.H}}" })).toBe(
      "INVALID_API_SERVER_ADDRESS",
    );
    expect(add({ key: "Main" })).toBe("INVALID_API_SERVER_KEY");
    expect(add({ credentials: "omit" })).toBe("INVALID_API_CREDENTIALS");
    expect(add({ key: "main" })).toBe("DUPLICATE_API_SERVER_KEY");
    expect(
      refusal(() => site({ serverId: "data:apiServer:none" as never })),
    ).toBe("DANGLING_API_SERVER");
  });

  it("keeps a server in use; it goes with its last endpoint", () => {
    const graph = site();
    expect(refusal(() => run(graph, removeApiServer({ id: SERVER.id })))).toBe(
      "API_SERVER_IN_USE",
    );
    run(graph, setDataEntries({ removeIds: [ENDPOINT.id, SERVER.id] }));
    expect(graph.getEntry(SERVER.id)).toBeUndefined();
  });
});
