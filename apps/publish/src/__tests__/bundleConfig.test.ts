/** ADR-356 §6.2 (G3) — the environment file of a delivered folder. */
import { afterEach, describe, expect, it, vi } from "vitest";
import type { CatalogDocument } from "../../../../packages/shared/src/catalog/document/types";
import {
  checkBundleConfig,
  parseBundleConfig,
  readBundleConfig,
} from "../bundleConfig";

const file = (apiServers: unknown, formatVersion: unknown = 1) =>
  JSON.stringify({ formatVersion, apiServers });
const problem = (problem: string, detail = "") =>
  expect.objectContaining({ problem, detail });
const documentOf = (...keys: string[]) =>
  ({
    entries: Object.fromEntries(
      keys.map((key) => [`data:apiServer:${key}`, { kind: "apiServer", key }]),
    ),
  }) as unknown as CatalogDocument;

describe("parseBundleConfig", () => {
  it("reads each server's address and cookies rule; a key it does not know stays out", () => {
    const environment = parseBundleConfig(
      JSON.stringify({
        formatVersion: 1,
        login: "/sso",
        apiServers: {
          main: { baseUrl: "https://erp.test/api", credentials: "include" },
          page: { baseUrl: "/api", note: "x" },
        },
      }),
    );
    expect({ ...environment }).toEqual({
      main: { baseUrl: "https://erp.test/api", credentials: "include" },
      page: { baseUrl: "/api" },
    });
  });

  it.each(["", "<!doctype html>", "[]", "null", file({}, 2), file([])])(
    "refuses %j",
    (text) => expect(() => parseBundleConfig(text)).toThrow(problem("format")),
  );

  it.each([
    { baseUrl: "//evil.test" },
    { baseUrl: "javascript:alert(1)" },
    { baseUrl: "https://u:p@erp.test" },
    { baseUrl: "https://erp.test?x" },
    { baseUrl: 1 },
    {},
    { baseUrl: "/", credentials: "omit" },
    null,
  ])("names the server whose settings are not valid: %j", (server) =>
    expect(() => parseBundleConfig(file({ main: server }))).toThrow(
      problem("server", "main"),
    ),
  );
});

describe("checkBundleConfig", () => {
  it("every server of the document is needed — an inherited name is not one", () => {
    const environment = parseBundleConfig(file({ main: { baseUrl: "/" } }));
    expect(() =>
      checkBundleConfig(environment, documentOf("main")),
    ).not.toThrow();
    expect(() =>
      checkBundleConfig(environment, documentOf("main", "constructor")),
    ).toThrow(problem("absent", "constructor"));
  });

  it("one the document does not have is told, not refused", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    checkBundleConfig(
      parseBundleConfig(file({ old: { baseUrl: "/" } })),
      documentOf(),
    );
    expect(warn.mock.calls[0]![0]).toContain("old");
    warn.mockRestore();
  });
});

describe("readBundleConfig", () => {
  afterEach(() => vi.unstubAllGlobals());
  const answers = (response: () => Response) => {
    const fetch = vi.fn(async (_url: string, _init: RequestInit) => response());
    vi.stubGlobal("fetch", fetch);
    vi.stubGlobal("location", { href: "https://site.test/a/b/index.html" });
    return fetch;
  };

  it("asks beside the entry HTML, past the cache", async () => {
    const fetch = answers(() => new Response(file({})));
    await readBundleConfig();
    expect(fetch).toHaveBeenCalledWith("https://site.test/a/b/config.json", {
      cache: "no-store",
    });
  });

  it.each([
    () => new Response("", { status: 404 }),
    () =>
      new Response(file({}), {
        headers: { "content-type": "text/html; charset=utf-8" },
      }),
    () => {
      throw new TypeError("network");
    },
  ])(
    "no file, the server's own page or no answer is a missing file %#",
    async (r) => {
      answers(r);
      await expect(readBundleConfig()).rejects.toThrow(problem("missing"));
    },
  );
});
