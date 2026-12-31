/** ADR-356 §6.4 (G3) — a pasted request leaves no credential in the document. */
import { describe, expect, it } from "vitest";
import { buildPasteProposal } from "../../services/ai/data/pasteProposal";
import { substituteBodySecrets } from "../../builder/panels/datatable/utils/secretVault";
import { vaultCredentials, writtenCredentials } from "./vaultAuth";

const paste = (curl: string) => {
  const built = buildPasteProposal(curl, { collections: [], name: "orders" });
  if (built.kind !== "endpoint") throw new Error(built.kind);
  const define = built.ops.find((op) => op.op === "define_endpoint")!;
  return { built, text: JSON.stringify(built.ops), endpoint: define.endpoint };
};

describe("a pasted cURL", () => {
  it.each([
    [`-H 'Authorization: Bearer MOCK-1'`, "MOCK-1"],
    [`-H 'X-Auth-Token: MOCK-2'`, "MOCK-2"],
    [`-H 'x-api-key: MOCK-3'`, "MOCK-3"],
    [`-b 'sid=MOCK-4'`, "sid=MOCK-4"],
    [`-u 'user:MOCK-5'`, btoa("user:MOCK-5")],
    [`-d '{"password":"MOCK-6","a":1}'`, "MOCK-6"],
    [`-d 'password=MOCK-7&a=1'`, "MOCK-7"],
    [`-H 'X-Trace: Bearer MOCK-8'`, "MOCK-8"],
    [`-d '"Bearer MOCK-STRING"'`, "MOCK-STRING"],
    [`-d 'Bearer MOCK-TEXT'`, "MOCK-TEXT"],
    [`-d 'Basic MOCK+PAD=='`, "MOCK+PAD=="],
  ])("%s goes to the vault", (part, secret) => {
    const { built, text } = paste(`curl https://erp.test/o ${part}`);
    expect(text).not.toContain("MOCK");
    expect(text).not.toContain(secret);
    expect(text).toContain("{{secret.");
    expect(built.secrets.map((item) => item.value)).toEqual([secret]);
  });

  it.each([
    "https://erp.test/o?api_key=MOCK-1",
    "https://erp.test/o?token=MOCK-1&a=1",
    "https://user:MOCK-1@erp.test/o",
  ])("%s goes to the vault", (url) => {
    const { built, text } = paste(`curl '${url}'`);
    expect(text).not.toContain("MOCK");
    expect(built.secrets).toHaveLength(1);
  });

  it("keeps the scheme, the plain rows and the Auth setting", () => {
    const { endpoint, built } = paste(
      `curl https://erp.test/o -H 'Authorization: Bearer MOCK-1' -H 'Accept: application/json'`,
    );
    expect(endpoint.headers).toEqual([
      {
        key: "Authorization",
        value: "Bearer {{secret.ORDERS_AUTHORIZATION}}",
        enabled: true,
      },
      { key: "Accept", value: "application/json", enabled: true },
    ]);
    expect(endpoint.auth).toEqual({
      type: "bearer",
      secretName: "ORDERS_AUTHORIZATION",
    });
    expect(built.ops[0]).toMatchObject({
      op: "define_api_server",
      server: { baseUrl: "https://erp.test" },
    });
  });
});

describe("a body's credential comes back as it was written", () => {
  const roundTrip = (body: string, type: string) => {
    const { request, secrets } = vaultCredentials({
      path: "/o",
      bodyType: type as "json",
      bodyTemplate: body,
    });
    expect(secrets).toHaveLength(1);
    expect(request.bodyTemplate).not.toContain(secrets[0]!.value);
    return substituteBodySecrets(
      request.bodyTemplate!,
      type,
      new Map(secrets.map(({ name, value }) => [name, value])),
    );
  };
  it.each([
    ['  "Bearer a\\"b\\\\c"  ', "json"],
    ["Basic MOCK+PAD==", "x-www-form-urlencoded"],
    [`{"password":"a\\"b\\\\c","id":9007199254740993, "n": 1.0}`, "json"],
    [`{"a":[{"token":"x&y=z"}],"b":"token"}`, "json"],
    [`{"password":123456,"id":1}`, "json"],
    [
      "client_secret=ab%2Bc%2Fd%3D%3D%26x&grant_type=a",
      "x-www-form-urlencoded",
    ],
  ])("%s", (body, type) => expect(roundTrip(body, type)).toBe(body));
});

describe("vaultCredentials", () => {
  it("checks decoded JSON strings and never treats references as new credentials", () => {
    const request = {
      path: "/o",
      bodyTemplate: '"\\u0042earer MOCK-STRING"',
      bodyType: "json" as const,
    };
    expect(writtenCredentials(request).credentials).toHaveLength(1);
    const moved = vaultCredentials(request);
    expect(moved.request.bodyTemplate).toBe('"Bearer {{secret.SECRET}}"');
    expect(writtenCredentials(moved.request).credentials).toEqual([]);
    expect(vaultCredentials(moved.request).secrets).toEqual([]);
    expect(
      writtenCredentials({ ...request, bodyTemplate: '"an ordinary string"' })
        .credentials,
    ).toEqual([]);
  });

  it("a credential in the path moves to the query rows; the rest of the path stays as written", () => {
    const { request, secrets } = vaultCredentials(
      { path: "/o/{{ id }}?a=x%20y&token=MOCK%2D1#h", queryParams: [] },
      { name: "o" },
    );
    expect(request.path).toBe("/o/{{ id }}?a=x%20y#h");
    expect(request.queryParams).toEqual([
      {
        key: "token",
        value: "{{secret.O_TOKEN}}",
        type: "string",
        required: true,
      },
    ]);
    expect(secrets).toEqual([{ name: "O_TOKEN", value: "MOCK-1" }]);
  });

  it("never takes a name the vault has; references and templates are not text", () => {
    const row = (key: string, value: string) => ({ key, value, enabled: true });
    const { request, secrets } = vaultCredentials(
      {
        path: "/o",
        headers: [row("X-Api-Key", "MOCK-1"), row("Cookie", "{{secret.OLD}}")],
        queryParams: [
          { key: "token", value: "{{ t }}", type: "string", required: false },
        ],
      },
      { taken: ["X_API_KEY"] },
    );
    expect(secrets).toEqual([{ name: "X_API_KEY_2", value: "MOCK-1" }]);
    expect(request.headers![1]!.value).toBe("{{secret.OLD}}");
    expect(request.queryParams![0]!.value).toBe("{{ t }}");
  });

  it("a suspect is told, and moved only when asked", () => {
    const request = {
      path: "/o",
      headers: [{ key: "X-Session-Id", value: "abc", enabled: true }],
    };
    expect(writtenCredentials(request)).toEqual({
      credentials: [],
      suspects: ["X-Session-Id"],
    });
    expect(vaultCredentials(request).secrets).toEqual([]);
    expect(vaultCredentials(request, { suspects: true }).secrets).toEqual([
      { name: "X_SESSION_ID", value: "abc" },
    ]);
  });

  it("a request without credentials comes back the same object", () => {
    const request = { path: "/o", bodyTemplate: '{ "a" : 1 }' };
    expect(vaultCredentials(request).request).toBe(request);
  });
});
