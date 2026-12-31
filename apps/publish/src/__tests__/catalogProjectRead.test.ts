/**
 * ADR-353 결정 1 — 프로젝트 파일은 library 없이 읽고 (`readCatalogProject*`), library 로 검증하는 것은 그 다음이다
 * (`loadedCatalogContent`). 첫 요청은 진입 HTML 의 inline script 가 JS 와 나란히 시작해 `window` 에 걸어 둔다 —
 * 읽는 쪽은 주소가 같을 때 그것을 한 번만 쓴다.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildCatalogProjectJson,
  catalogProjectContent,
} from "../../../../packages/shared/src/catalog/runtime/exchange";
import {
  buildV2Generation,
  encodeManifest,
  packV2Zip,
  refFromHash,
  sha256Hex,
} from "@composition/shared/assets";
import { publicationFixture } from "./publicationFixture";
import {
  CATALOG_PROJECT_REQUEST_KEY,
  catalogProjectRequestUrl,
  loadCatalogProjectFile,
  loadCatalogProjectText,
  loadCatalogProjectUrl,
  loadedCatalogContent,
  readCatalogProjectFile,
  readCatalogProjectText,
  readCatalogProjectUrl,
} from "../catalogProject";

const scope = globalThis as {
  [CATALOG_PROJECT_REQUEST_KEY]?: { url: string; response: Promise<Response> };
};

/** 진입 HTML 의 inline script 가 하는 대로 건다 (거절은 따로 삼킨다 — 읽는 쪽은 원래 promise 를 기다린다). */
function hold(url: string, response: Promise<Response>) {
  response.catch(() => {});
  scope[CATALOG_PROJECT_REQUEST_KEY] = { url, response };
}

afterEach(() => {
  scope[CATALOG_PROJECT_REQUEST_KEY] = undefined;
  vi.unstubAllGlobals();
});

async function fixtureText() {
  const { library, graph } = await publicationFixture();
  const text = await buildCatalogProjectJson(
    catalogProjectContent(graph),
    async () => null,
  );
  return { library, graph, text };
}

describe("프로젝트 파일 읽기는 library 없이 된다", () => {
  it("JSON — 읽은 것을 library 로 검증하면 기존 한 번에 여는 경로와 같다", async () => {
    const { library, graph, text } = await fixtureText();
    const raw = await readCatalogProjectText(text);
    expect(raw.content.document).toEqual(graph.exportDocument());
    expect(raw.assets.size).toBe(0);
    const split = loadedCatalogContent(raw.content, library, raw.assets);
    const whole = await loadCatalogProjectText(text, library);
    expect(split.document).toEqual(whole.document);
    expect(split.extras).toEqual(whole.extras);
    expect(split.icons).toEqual(whole.icons);
    split.dispose();
    whole.dispose();
  });

  it("문서 검증은 읽기가 아니라 library 단계에서 난다", async () => {
    const { library, text } = await fixtureText();
    // library 에 없는 정의를 쓰는 문서 — 파일 모양은 맞다.
    const unknown = JSON.parse(text);
    unknown.document.entries["project:node:body"].definitionId =
      "lib:definition:type-no-such-definition";
    const changed = JSON.stringify(unknown);
    const raw = await readCatalogProjectText(changed);
    expect(raw.content.document).toEqual(unknown.document);
    // (the reason is the validation's own — stated here, not read back from the other path)
    let refusal: unknown;
    try {
      loadedCatalogContent(raw.content, library, raw.assets);
    } catch (cause) {
      refusal = cause;
    }
    expect(refusal).toMatchObject({ code: "DANGLING_DEFINITION" });
    await expect(
      loadCatalogProjectText(changed, library),
    ).rejects.toMatchObject({ code: "DANGLING_DEFINITION" });
  });

  it("형식 · 자산 오류는 읽기 단계에서 지금 문구 그대로 난다", async () => {
    const { text } = await fixtureText();
    await expect(
      readCatalogProjectText(
        JSON.stringify({ version: "1.0", document: { children: [] } }),
      ),
    ).rejects.toThrow("UNSUPPORTED_PROJECT_FORMAT");
    const ref = refFromHash(await sha256Hex(new TextEncoder().encode("a")));
    const corrupt = JSON.parse(text);
    corrupt.assets = { [ref]: "data:font/woff2;base64,Y29ycnVwdA==" };
    await expect(
      readCatalogProjectText(JSON.stringify(corrupt)),
    ).rejects.toThrow(`CORRUPT_ASSET:${ref}`);
  });

  it("v2 폴더 — manifest 기준으로 part 를 읽고, 검증 결과가 기존 경로와 같다", async () => {
    const { library, graph } = await publicationFixture();
    const generation = await buildV2Generation(
      catalogProjectContent(graph),
      async () => null,
      { revision: 1, previousRevision: null },
    );
    generation.files.set("manifest.json", encodeManifest(generation.manifest));
    const base = "https://example.test/site/";
    const fetched: string[] = [];
    const fetcher: typeof fetch = async (input) => {
      const url = String(input);
      fetched.push(url);
      const bytes = generation.files.get(url.slice(base.length));
      return new Response(bytes ? (bytes as BodyInit) : null, {
        status: bytes ? 200 : 404,
      });
    };
    const raw = await readCatalogProjectUrl(base, fetcher);
    expect(fetched[0]).toBe(`${base}manifest.json`);
    expect(fetched.length).toBeGreaterThan(1);
    expect(fetched.every((url) => url.startsWith(base))).toBe(true);
    const split = loadedCatalogContent(raw.content, library, raw.assets);
    const whole = await loadCatalogProjectUrl(base, library, fetcher);
    expect(split.document).toEqual(graph.exportDocument());
    expect(split.document).toEqual(whole.document);
    expect(split.extras).toEqual(whole.extras);
    split.dispose();
    whole.dispose();
  });

  it("ZIP 파일 — 자산 bytes 가 읽기 결과에 있고 검증 뒤 같은 주소로 풀린다", async () => {
    const { library, graph } = await publicationFixture();
    const bytes = new TextEncoder().encode("fixture font bytes");
    const hash = await sha256Hex(bytes);
    const ref = refFromHash(hash);
    const content = catalogProjectContent(graph, {
      fontRegistry: {
        version: 2,
        faces: [
          {
            id: "font",
            family: "Fixture",
            source: { type: "project-asset", url: ref },
            createdAt: "",
            updatedAt: "",
          },
        ],
      },
    });
    const zipped = await packV2Zip(
      await buildV2Generation(
        content,
        async () => ({ bytes, mime: "font/woff2" }),
        { revision: 1, previousRevision: null },
      ),
    );
    const file = new File([zipped], "project.zip");
    const raw = await readCatalogProjectFile(file);
    expect(raw.assets.get(hash)?.bytes).toEqual(bytes);
    const split = loadedCatalogContent(raw.content, library, raw.assets);
    const whole = await loadCatalogProjectFile(file, library);
    expect(split.document).toEqual(whole.document);
    expect(split.extras).toEqual(whole.extras);
    expect(
      new Uint8Array(
        await (await fetch(split.resolver.resolveSync(ref)!)).arrayBuffer(),
      ),
    ).toEqual(bytes);
    split.dispose();
    whole.dispose();
  });
});

describe("요청 주소", () => {
  const href = "https://site.test/composition/publish/?project=x#/about";
  it.each([
    ["/manifest.json", "https://site.test/manifest.json"],
    ["project.json", "https://site.test/composition/publish/project.json"],
    ["../sites/a/", "https://site.test/composition/sites/a/manifest.json"],
    ["https://cdn.test/x/site.zip", "https://cdn.test/x/site.zip"],
    ["https://cdn.test/x/", "https://cdn.test/x/manifest.json"],
    [
      "blob:https://site.test/0b0e6a7c-1f1c-4d1e-9a52-3c7f0a1d2e3f",
      "blob:https://site.test/0b0e6a7c-1f1c-4d1e-9a52-3c7f0a1d2e3f",
    ],
  ])("%s → %s", (source, expected) => {
    expect(catalogProjectRequestUrl(source, href)).toBe(expected);
  });
});

describe("걸어 둔 첫 요청", () => {
  // (이 파일은 node 환경이다 — `location` 이 없어 기준 주소는 `http://localhost/`.)
  const target = "http://localhost/manifest.json";

  it("주소가 같으면 fetch 를 더 부르지 않고 그 응답을 쓰며, 한 번 쓰면 지운다", async () => {
    const { graph, text } = await fixtureText();
    const fetcher = vi.fn(async () => new Response(text));
    vi.stubGlobal("fetch", fetcher);
    hold(target, Promise.resolve(new Response(text)));
    const raw = await readCatalogProjectUrl("/manifest.json");
    expect(raw.content.document).toEqual(graph.exportDocument());
    expect(fetcher).not.toHaveBeenCalled();
    expect(scope[CATALOG_PROJECT_REQUEST_KEY]).toBeUndefined();
    // 두 번째 읽기 (다시 시도) 는 새로 요청한다.
    await readCatalogProjectUrl("/manifest.json");
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher).toHaveBeenCalledWith(target, { cache: "no-store" });
  });

  it("`/` 로 끝나는 주소는 manifest.json 을 붙인 주소로 맞춘다", async () => {
    const { text } = await fixtureText();
    const fetcher = vi.fn(async () => new Response(text));
    vi.stubGlobal("fetch", fetcher);
    hold(
      "http://localhost/site/manifest.json",
      Promise.resolve(new Response(text)),
    );
    await readCatalogProjectUrl("/site/");
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("주소가 다르면 쓰지 않는다", async () => {
    const { text } = await fixtureText();
    const fetcher = vi.fn(async () => new Response(text));
    vi.stubGlobal("fetch", fetcher);
    const other = new Response(text);
    hold("http://localhost/other.json", Promise.resolve(other));
    await readCatalogProjectUrl("/manifest.json");
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher).toHaveBeenCalledWith(target, { cache: "no-store" });
    expect(other.bodyUsed).toBe(false);
  });

  it("fetcher 를 주입하면 쓰지 않는다", async () => {
    const { library, text } = await fixtureText();
    const held = new Response(text);
    const fetcher = vi.fn(async () => new Response(text));
    hold(target, Promise.resolve(held));
    await readCatalogProjectUrl("/manifest.json", fetcher);
    expect(fetcher).toHaveBeenCalledTimes(1);
    const loaded = await loadCatalogProjectUrl(
      "/manifest.json",
      library,
      fetcher,
    );
    loaded.dispose();
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(held.bodyUsed).toBe(false);
    expect(scope[CATALOG_PROJECT_REQUEST_KEY]?.url).toBe(target);
  });

  it("기존 한 번에 여는 경로 (fetcher 없음) 도 걸어 둔 요청을 쓴다", async () => {
    const { library, graph, text } = await fixtureText();
    const fetcher = vi.fn(async () => new Response(text));
    vi.stubGlobal("fetch", fetcher);
    hold(target, Promise.resolve(new Response(text)));
    const loaded = await loadCatalogProjectUrl("/manifest.json", library);
    expect(loaded.document).toEqual(graph.exportDocument());
    expect(fetcher).not.toHaveBeenCalled();
    loaded.dispose();
  });

  it("걸어 둔 요청이 거절되면 fetch 가 거절됐을 때와 같은 오류로 실패한다 (다시 요청하지 않는다)", async () => {
    const fetcher = vi.fn(async () => new Response("{}"));
    vi.stubGlobal("fetch", fetcher);
    const failure = new TypeError("Failed to fetch");
    hold(target, Promise.reject(failure));
    await expect(readCatalogProjectUrl("/manifest.json")).rejects.toBe(failure);
    expect(fetcher).not.toHaveBeenCalled();
    expect(scope[CATALOG_PROJECT_REQUEST_KEY]).toBeUndefined();
  });

  it("걸어 둔 응답이 404 · HTML 이면 지금 문구 그대로다", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("{}")),
    );
    hold(target, Promise.resolve(new Response("", { status: 404 })));
    await expect(readCatalogProjectUrl("/manifest.json")).rejects.toThrow(
      "PROJECT_HTTP_404",
    );
    hold(
      target,
      Promise.resolve(
        new Response("<!doctype html>", {
          headers: { "content-type": "text/html; charset=utf-8" },
        }),
      ),
    );
    await expect(readCatalogProjectUrl("/manifest.json")).rejects.toThrow(
      "PROJECT_NOT_FOUND",
    );
  });
});
