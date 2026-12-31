/** ADR-356 §6.3 (R18) — an upload's bytes go nowhere outside the endpoint's API server. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { createUploadQueue } from "@composition/upload";
import { apiScopeOf } from "../../collections/apiServerAddress";
import { createApiServerUploadDriver } from "../apiServerUploadDriver";

const scope = apiScopeOf("https://erp.test/api");
const answer = (status: number, headers: Record<string, string> = {}) =>
  new Response(null, {
    status,
    headers: { "Tus-Resumable": "1.0.0", ...headers },
  });
const redirect = () =>
  Object.defineProperty(new Response(), "type", { value: "opaqueredirect" });

async function upload(
  server: (method: string, url: string) => Response,
  resume?: string,
) {
  const sent: { method: string; url: string; init: RequestInit }[] = [];
  vi.stubGlobal("fetch", async (url: URL, init: RequestInit) => {
    sent.push({ method: init.method!, url: url.href, init });
    return server(init.method!, url.href);
  });
  const kept = new Map<string, { url: string }>();
  const queue = createUploadQueue({
    endpoint: "https://erp.test/api/files",
    driver: createApiServerUploadDriver(scope),
    withCredentials: false,
    retryDelays: [0],
    checksum: false,
    storage: {
      get: (key) => kept.get(key) ?? (resume ? { url: resume } : null),
      set: (key, record) => void kept.set(key, record),
      remove: (key) => {
        kept.delete(key);
        resume = undefined;
      },
    },
  });
  queue.add([new File(["abcdef"], "a.txt")]);
  await vi.waitFor(() =>
    expect(["done", "error"]).toContain(queue.getItems()[0]!.status),
  );
  const [item] = queue.getItems();
  queue.destroy();
  return { sent, item: item! };
}

afterEach(() => vi.unstubAllGlobals());

describe("createApiServerUploadDriver", () => {
  const good = (method: string) =>
    method === "POST"
      ? answer(201, { Location: "/api/files/1" })
      : method === "PATCH"
        ? answer(204, { "Upload-Offset": "6" })
        : answer(204);

  it("uploads inside the server, never following a redirect, cookies as the server says", async () => {
    const { sent, item } = await upload(good);
    expect(item.status).toBe("done");
    expect(sent.map(({ method, url }) => `${method} ${url}`)).toEqual([
      "OPTIONS https://erp.test/api/files",
      "POST https://erp.test/api/files",
      "PATCH https://erp.test/api/files/1",
    ]);
    for (const { init } of sent) {
      expect(init.redirect).toBe("manual");
      expect(init.credentials).toBe("same-origin");
      expect(init.cache).toBe("no-store");
    }
  });

  it.each(["https://evil.test/files/1", "/other/1", "//evil.test/1"])(
    "sends nothing to a Location outside: %s",
    async (Location) => {
      const { sent, item } = await upload((method) =>
        method === "POST" ? answer(201, { Location }) : good(method),
      );
      expect(item.lastError?.code).toBe("E_OUTSIDE_SERVER");
      expect(
        sent.every(({ url }) => url.startsWith("https://erp.test/api")),
      ).toBe(true);
      expect(sent.some(({ method }) => method === "PATCH")).toBe(false);
    },
  );

  it.each(["POST", "PATCH"])("a redirect of %s fails, once", async (at) => {
    const { sent, item } = await upload((method) =>
      method === at ? redirect() : good(method),
    );
    expect(item).toMatchObject({
      status: "error",
      lastError: { code: "E_REDIRECTED", retryable: false },
    });
    expect(sent.filter(({ method }) => method === at)).toHaveLength(1);
  });

  it("a kept resume address outside is dropped and the upload made anew", async () => {
    const { sent, item } = await upload(good, "https://evil.test/files/9");
    expect(item.status).toBe("done");
    expect(sent.some(({ url }) => url.includes("evil"))).toBe(false);
    expect(sent.some(({ method }) => method === "POST")).toBe(true);
  });
});
