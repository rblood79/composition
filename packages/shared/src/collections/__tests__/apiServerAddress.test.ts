import { describe, expect, it } from "vitest";
import {
  ApiAddressError,
  apiServerAddressProblem,
  assertNoApiRedirect,
  joinApiAddress,
  nextApiAddress,
} from "../apiServerAddress";

const PAGE = "https://app.example/a/b/index.html";
const at = (address: string, path: string) =>
  joinApiAddress(address, path, PAGE).url.href;

describe("apiServerAddressProblem", () => {
  it.each(["", "/", "/api", "/api/", "https://erp.test/v1", "HTTP://erp.test"])(
    "takes %j",
    (address) => expect(apiServerAddressProblem(address)).toBeUndefined(),
  );
  it.each([
    ["//evil.test", "form"],
    ["api", "form"],
    ["ftp://erp.test", "form"],
    ["javascript:alert(1)", "form"],
    ["https:erp.test", "form"],
    ["https:///erp.test", "form"],
    ["https://u:p@erp.test", "userinfo"],
    ["https://erp.test?", "query"],
    ["https://erp.test/#x", "query"],
    ["/\\evil.test", "character"],
    ["/\t/evil.test", "character"],
    ["https://{{env.HOST}}", "template"],
  ] as const)("refuses %j (%s)", (address, problem) =>
    expect(apiServerAddressProblem(address)).toBe(problem),
  );
});

describe("joinApiAddress", () => {
  it.each([
    ["/", "/records", "https://app.example/records"],
    ["", "/records", "https://app.example/records"],
    ["/api", "/records", "https://app.example/api/records"],
    ["/api/", "/records", "https://app.example/api/records"],
    ["/api", "records", "https://app.example/api/records"],
    ["https://erp.test/v1", "/records", "https://erp.test/v1/records"],
    ["https://erp.test/v1/", "//records", "https://erp.test/v1/records"],
    ["https://erp.test/v1/", "", "https://erp.test/v1"],
    ["https://erp.test", "", "https://erp.test/"],
    ["/api", "?a=1", "https://app.example/api?a=1"],
    ["/api", "/x?next=/../y", "https://app.example/api/x?next=/../y"],
    ["/", "/\\evil.test/x", "https://app.example//evil.test/x"],
    [
      "/api",
      "https://evil.test/x",
      "https://app.example/api/https://evil.test/x",
    ],
  ])("%j + %j = %s", (address, path, url) =>
    expect(at(address, path)).toBe(url),
  );
  it.each(["/../x", "/%2e%2e/x", "/a/../../x", "/..\\x", "/.%2E/apix"])(
    "refuses %j out of the prefix",
    (path) =>
      expect(() => at("/api", path)).toThrow(
        expect.objectContaining({ code: "PATH_OUTSIDE" }),
      ),
  );
  it("refuses a bad server address", () =>
    expect(() => at("//evil.test", "/x")).toThrow(ApiAddressError));
});

describe("nextApiAddress", () => {
  const { url, scope } = joinApiAddress("https://erp.test/v1", "/r", PAGE);
  it.each([
    ["https://erp.test/v1/r?p=2", "https://erp.test/v1/r?p=2"],
    ["/v1/r?p=2", "https://erp.test/v1/r?p=2"],
    ["?p=2", "https://erp.test/v1/r?p=2"],
  ])("follows %j", (next, to) =>
    expect(nextApiAddress(next, url, scope).href).toBe(to),
  );
  it.each([
    "https://evil.test/v1/r",
    "//evil.test/v1/r",
    "http://erp.test/v1/r",
    "https://erp.test:8443/v1/r",
    "/v2/r",
    "/v10/r",
    "http://[",
  ])("refuses %j", (next) =>
    expect(() => nextApiAddress(next, url, scope)).toThrow(
      expect.objectContaining({ code: "NEXT_OUTSIDE" }),
    ),
  );
});

it("a redirect is an error", () => {
  expect(() =>
    assertNoApiRedirect({ type: "opaqueredirect" } as Response),
  ).toThrow(expect.objectContaining({ code: "REDIRECT" }));
  expect(() => assertNoApiRedirect({ type: "cors" } as Response)).not.toThrow();
});
