/**
 * ADR-356 결정 5 · §9 · R11 — a project folder: its assets are named by address and asked for when drawn, its
 * parts are requested once by whoever is first (the boot module or the app), and a delivered folder keeps
 * its own browser storage.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildV2Generation,
  encodeManifest,
  refFromHash,
  sha256Hex,
} from "@composition/shared/assets";
import { catalogProjectContent } from "../../../../packages/shared/src/catalog/runtime/exchange";
import { publicationFixture } from "./publicationFixture";
import { loadedCatalogContent, readCatalogProjectUrl } from "../catalogProject";
import { folderStorage } from "../catalogSession";
import { startProjectPart } from "../projectParts";

afterEach(() => vi.unstubAllGlobals());

const BASE = "https://site.test/a/b/project/";

async function folder() {
  const { library, graph } = await publicationFixture();
  const bytes = new TextEncoder().encode("font");
  const ref = refFromHash(await sha256Hex(bytes));
  const { manifest, files } = await buildV2Generation(
    catalogProjectContent(graph, {
      fontRegistry: {
        version: 2,
        faces: [
          { id: "f", family: "Own", source: { type: "asset", url: ref } },
        ],
      },
    }),
    async () => ({ bytes, mime: "font/woff2", ext: "woff2" }),
  );
  files.set("manifest.json", encodeManifest(manifest));
  const requested: string[] = [];
  const fetcher = vi.fn(async (url: string) => {
    requested.push(url);
    const file = files.get(url.slice(BASE.length));
    return new Response((file as BodyInit) ?? null, {
      status: file ? 200 : 404,
    });
  });
  vi.stubGlobal("fetch", fetcher);
  return { library, manifest, files, ref, requested };
}

describe("프로젝트 폴더", () => {
  it("자산은 받지 않고 묶음 안의 주소로 가리킨다", async () => {
    const { library, manifest, ref, requested } = await folder();
    const raw = await readCatalogProjectUrl(`${BASE}manifest.json`);
    expect(requested.filter((url) => url.includes("/assets/"))).toEqual([]);
    const loaded = loadedCatalogContent(raw.content, library, raw.assets);
    expect(loaded.resolver.resolveSync(ref)).toBe(
      `${BASE}assets/${manifest.assets[0]!.hash}.woff2`,
    );
    loaded.dispose();
  });

  it("manifest 에 없는 자산을 가리키는 문서는 열리지 않는다", async () => {
    const { library } = await folder();
    const raw = await readCatalogProjectUrl(`${BASE}manifest.json`);
    expect(() => loadedCatalogContent(raw.content, library, new Map())).toThrow(
      "MISSING_ASSET",
    );
  });

  it("부팅 모듈이 시작한 part 요청을 앱이 이어 쓴다 — 한 번만 나간다", async () => {
    const { manifest, requested } = await folder();
    const part = `${BASE}${manifest.parts.document.path}`;
    await startProjectPart(part);
    await readCatalogProjectUrl(`${BASE}manifest.json`);
    expect(requested.filter((url) => url === part)).toHaveLength(1);
    // (다시 열면 새로 묻는다)
    await readCatalogProjectUrl(`${BASE}manifest.json`);
    expect(requested.filter((url) => url === part)).toHaveLength(2);
  });

  it("먼저 시작한 part 요청이 실패했으면 앱이 다시 묻는다", async () => {
    const { manifest } = await folder();
    const part = `${BASE}${manifest.parts.document.path}`;
    const good = globalThis.fetch;
    vi.stubGlobal("fetch", () => Promise.reject(new Error("offline")));
    expect(await startProjectPart(part)).toBeNull();
    vi.stubGlobal("fetch", good);
    await expect(
      readCatalogProjectUrl(`${BASE}manifest.json`),
    ).resolves.toBeTruthy();
  });
});

it("같은 서버의 두 폴더는 저장한 것을 나눠 쓰지 않는다", () => {
  const kept = new Map<string, string>();
  const browser = {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
    removeItem: (key: string) => void kept.delete(key),
  } as Storage;
  const one = folderStorage(browser, "/test/")!;
  const two = folderStorage(browser, "/live/")!;
  one.setItem("k", "1");
  expect(two.getItem("k")).toBeNull();
  two.setItem("k", "2");
  two.removeItem("k");
  expect(one.getItem("k")).toBe("1");
  expect(folderStorage(null, "/x/")).toBeNull();
});
