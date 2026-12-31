import { describe, expect, it } from "vitest";
import { testApiServer } from "../../builder/stores/utils/__tests__/support/testApiServer";
import { apiServerAt, pickApiServer, requestEndpoint } from "./apiServer";
import { suggestApiName } from "./apiUrl";

describe("suggestApiName (리서치 U2)", () => {
  it("이름은 host 2단계 라벨 · 마지막 세그먼트", () => {
    expect(suggestApiName("https://jsonplaceholder.typicode.com/users")).toBe(
      "typicode · users",
    );
    expect(suggestApiName("https://api.shop.example/v1/orders/")).toBe(
      "shop · orders",
    );
    expect(suggestApiName("https://localhost:3000")).toBe("localhost");
    expect(suggestApiName("not a url")).toBe("not a url");
    // (A path: never its query — the name is in the public document.)
    expect(suggestApiName("/v1/items?token=MOCK-1#x")).toBe("items");
  });
});

describe("pickApiServer (ADR-356)", () => {
  const root = testApiServer("https://erp.test", { key: "erp" });
  const v1 = testApiServer("https://erp.test/v1", { key: "erp-v1" });
  const page = testApiServer("/api", { key: "page" });
  const all = [root, v1, page];

  it.each([
    ["https://erp.test/v1/orders?limit=5", "erp-v1", "/orders?limit=5"],
    ["https://erp.test/v1", "erp-v1", "/"],
    ["https://erp.test/v10/orders", "erp", "/v10/orders"],
    ["HTTPS://ERP.test/x/{{ id }}", "erp", "/x/{{ id }}"],
    ["https://erp.test", "erp", "/"],
    ["/api/orders", "page", "/orders"],
  ])("%s is under a server of the project", (input, key, path) =>
    expect(pickApiServer(input, all)).toEqual({ key, path }),
  );

  it("an address of no server names the one to add — never a made-up host", () => {
    expect(pickApiServer("https://api.shop.example:8443/v1/o", all)).toEqual({
      key: "shop",
      path: "/v1/o",
      create: {
        key: "shop",
        name: "api.shop.example:8443",
        baseUrl: "https://api.shop.example:8443",
        credentials: "same-origin",
      },
    });
    expect(pickApiServer("/orders", all)).toMatchObject({
      path: "/orders",
      create: { baseUrl: "/" },
    });
    // The user's name · password stay out of the server's address.
    expect(pickApiServer("https://u:p@new.test/x", [])!.create!.baseUrl).toBe(
      "https://new.test",
    );
  });

  it.each(["users", "", "//evil.test/x", "ftp://erp.test/x", "https://"])(
    "%j is not an address",
    (input) => expect(pickApiServer(input, all)).toBeUndefined(),
  );

  it("a taken key gets a number", () =>
    expect(pickApiServer("https://api.erp.net/x", all)!.key).toBe("erp-2"));

  it("apiServerAt: the same address is the same server; an unusable one is the page's origin", () => {
    expect(apiServerAt("https://erp.test/v1/", all)).toEqual({ key: "erp-v1" });
    expect(apiServerAt("https://erp.test/v2", all).create?.baseUrl).toBe(
      "https://erp.test/v2",
    );
    expect(apiServerAt("https://{env}.erp.test", []).create?.baseUrl).toBe("/");
    expect(apiServerAt("", []).create?.baseUrl).toBe("/");
  });

  it("OpenAPI reuses a normalized origin but preserves the server path's case", () => {
    const existing = testApiServer("https://erp.test/app", {
      key: "app",
      credentials: "include",
    });
    const servers = [existing, page];
    for (const baseUrl of ["https://erp.test/App", "/API"]) {
      expect(apiServerAt(baseUrl, servers).create).toMatchObject({
        baseUrl,
        credentials: "same-origin",
      });
    }
    expect(apiServerAt("HTTPS://ERP.test:443/app/", servers)).toEqual({
      key: "app",
    });
    expect(apiServerAt("http://localhost/api", servers).create?.baseUrl).toBe(
      "http://localhost/api",
    );
  });

  it("requestEndpoint resolves the server and keeps nothing else of it", () =>
    expect(
      requestEndpoint({
        id: "e",
        path: "/x",
        serverId: v1.id,
        server: { ...v1, credentials: "include" },
      } as never),
    ).toEqual({
      id: "e",
      path: "/x",
      baseUrl: "https://erp.test/v1",
      credentials: "include",
    }));
});
