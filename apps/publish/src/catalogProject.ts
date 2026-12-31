import type {
  CatalogDocument,
  CatalogLibrary,
} from "../../../packages/shared/src/catalog/document/types";
import {
  readCatalogProjectContent,
  readCatalogProjectJson,
  type CatalogProjectFileExtras,
} from "../../../packages/shared/src/catalog/runtime/exchange";
import {
  findAssetRefs,
  hashFromRef,
} from "../../../packages/shared/src/assets/assetBytes";
import { readCatalogProjectIcons } from "../../../packages/shared/src/catalog/runtime/projectIcons";
import type { AssetRef, AssetUrlResolver } from "@composition/shared";
import type { ProjectContentV2 } from "@composition/shared/assets";
import { readProjectPart } from "./projectParts";

export interface LoadedCatalogProject {
  document: CatalogDocument;
  extras: CatalogProjectFileExtras;
  /** 파일이 싣고 온 아이콘 (이름 → path 데이터) — 세션을 만들기 전에 설치한다. 없으면 빈 표. */
  icons: ReturnType<typeof readCatalogProjectIcons>;
  resolver: AssetUrlResolver;
  dispose(): void;
}

/** 파일 전체 검증이 끝나기 전에는 현재 프로젝트나 전역 자산 해석기를 바꾸지 않는다. */
export function loadedCatalogContent(
  content: ProjectContentV2,
  library: CatalogLibrary,
  assets: RawCatalogProject["assets"],
): LoadedCatalogProject {
  const { document, extras } = readCatalogProjectContent(content, library);
  // (ADR-286: the data definitions are the document's entries — validated with it.)
  const fonts = extras.fontRegistry as
    { version?: unknown; faces?: unknown } | undefined;
  if (
    fonts !== undefined &&
    (!fonts ||
      fonts.version !== 2 ||
      !Array.isArray(fonts.faces) ||
      fonts.faces.some(
        (face) =>
          !face ||
          typeof face.family !== "string" ||
          typeof face.source?.url !== "string",
      ))
  ) {
    throw new Error("INVALID_PROJECT_DATA:fontRegistry");
  }
  const icons = readCatalogProjectIcons(extras.icons);
  const refs = findAssetRefs(content);
  for (const ref of refs) {
    if (!assets.has(hashFromRef(ref) ?? ""))
      throw new Error(`MISSING_ASSET:${ref}`);
  }
  const urls = new Map<AssetRef, string>();
  const made: string[] = [];
  const revoke = () => {
    for (const url of made.splice(0)) URL.revokeObjectURL(url);
  };
  try {
    for (const ref of refs) {
      const asset = assets.get(hashFromRef(ref)!)!;
      if ("url" in asset) {
        urls.set(ref as AssetRef, asset.url);
        continue;
      }
      const url = URL.createObjectURL(
        new Blob([asset.bytes as BlobPart], { type: asset.mime }),
      );
      made.push(url);
      urls.set(ref as AssetRef, url);
    }
  } catch (error) {
    revoke();
    throw error;
  }
  return {
    document,
    extras,
    icons,
    resolver: {
      resolveSync: (ref) => urls.get(ref) ?? null,
      ensure: async () => {},
      subscribe: () => () => {},
    },
    dispose: () => {
      revoke();
      urls.clear();
    },
  };
}

/**
 * ADR-353 결정 1 — a project file as read, before any library has seen it: the content and its asset
 * bytes (by hash). Reading needs no library, so the file is asked for first and what it holds can
 * decide what is installed; `loadedCatalogContent` checks it with a library afterwards.
 */
export interface RawCatalogProject {
  content: ProjectContentV2;
  /** Bytes the file held, or — a project folder's — the address each is asked for at when it is drawn. */
  assets: ReadonlyMap<
    string,
    { bytes: Uint8Array; mime: string } | { url: string }
  >;
}

/**
 * ADR-356 결정 17 — the mark in the entry HTML of a delivered folder (before the inline script, which reads
 * it too): `<meta name="composition-bundle" content="1">`. The folder opens its own project only.
 */
export const BUNDLE_MARK = "composition-bundle";

/** Whether this page is a delivered folder's (`false`: opened by the Builder's publish button · a dev server). */
export function isDeliveredBundle(page: ParentNode = document): boolean {
  return page.querySelector(`meta[name="${BUNDLE_MARK}"]`) !== null;
}

/** The project beside the entry HTML — a delivered folder's one project, the default of any other page. */
export const DEFAULT_PROJECT_SOURCE = "project/manifest.json";

/**
 * What the page opens: the address's `?project=`, else the project beside the entry HTML. A delivered folder
 * never reads the address — another document opened there would call the customer's API with the visitor's
 * session.
 */
export function publishedProjectSource(
  search: string,
  delivered: boolean,
): string {
  return (
    (delivered ? null : new URLSearchParams(search).get("project")) ??
    DEFAULT_PROJECT_SOURCE
  );
}

/**
 * The address a project source is asked at: resolved against the page, and a directory address
 * (ending `/`) is its `manifest.json`. The entry HTML's inline script holds this same expression
 * (`projectRequestScript.static.test.ts` compares the two) — it starts the first request beside the JS.
 */
export function catalogProjectRequestUrl(source: string, href: string): string {
  const base = new URL(source, href);
  return (base.pathname.endsWith("/") ? new URL("manifest.json", base) : base)
    .href;
}

/** Where the entry HTML's inline script leaves the request it started: `{ url, response }`. */
export const CATALOG_PROJECT_REQUEST_KEY = "__compositionProjectRequest";

/**
 * The request the entry HTML started for this address, taken once: a retry · another file asks again.
 * The promise is the script's own `fetch` — a failed request rejects here as a `fetch` of ours would.
 */
function takeStartedRequest(url: string): Promise<Response> | undefined {
  const scope = globalThis as {
    [CATALOG_PROJECT_REQUEST_KEY]?: {
      url: string;
      response: Promise<Response>;
    };
  };
  const started = scope[CATALOG_PROJECT_REQUEST_KEY];
  if (started?.url !== url) return undefined;
  scope[CATALOG_PROJECT_REQUEST_KEY] = undefined;
  return started.response;
}

export async function readCatalogProjectText(
  text: string,
): Promise<RawCatalogProject> {
  const { content, assets } = await readCatalogProjectJson(text);
  return {
    content,
    assets: new Map(assets.map((asset) => [hashFromRef(asset.ref)!, asset])),
  };
}

export async function readCatalogProjectFile(
  file: File,
): Promise<RawCatalogProject> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const { isZipBytes, openV2Zip, readV2Generation } =
    await import("@composition/shared/assets");
  if (!isZipBytes(bytes))
    return readCatalogProjectText(new TextDecoder().decode(bytes));
  const read = await readV2Generation(await openV2Zip(bytes));
  return { content: read.content, assets: read.assets };
}

/**
 * v2 part와 자산은 manifest 위치 기준으로 읽는다. old JSON fallback은 없다. 폴더의 자산은 미리 받지 않고 주소로 가리킨다
 * (ADR-356 결정 5 — 온전함은 묶음 기록의 해시가 맡는다). manifest 는 이름이 고정이라 캐시 없이 읽는다 (§9).
 * `fetcher` 를 주지 않으면 진입 HTML 이 같은 주소로 시작해 둔 요청을 먼저 쓴다 (한 번).
 */
export async function readCatalogProjectUrl(
  url: string,
  fetcher?: typeof fetch,
): Promise<RawCatalogProject> {
  const target = catalogProjectRequestUrl(
    url,
    globalThis.location?.href ?? "http://localhost/",
  );
  const request = fetcher ?? fetch;
  const started = fetcher ? undefined : takeStartedRequest(target);
  const response = await (started ?? request(target, { cache: "no-store" }));
  if (!response.ok) throw new Error(`PROJECT_HTTP_${response.status}`);
  if (response.headers.get("content-type")?.includes("text/html"))
    throw new Error("PROJECT_NOT_FOUND");
  const bytes = new Uint8Array(await response.arrayBuffer());
  const { assetPath, isZipBytes, openV2Zip, readV2Generation } =
    await import("@composition/shared/assets");
  if (isZipBytes(bytes)) {
    const read = await readV2Generation(await openV2Zip(bytes));
    return { content: read.content, assets: read.assets };
  }
  const text = new TextDecoder().decode(bytes);
  if (JSON.parse(text)?.formatVersion === "2.0.0") {
    const read = await readV2Generation(
      {
        read: (path) =>
          path === "manifest.json"
            ? Promise.resolve(bytes)
            : readProjectPart(new URL(path, target).href, fetcher),
      },
      { assetBytes: false },
    );
    return {
      content: read.content,
      assets: new Map(
        read.manifest.assets.map((entry) => [
          entry.hash,
          { url: new URL(assetPath(entry), target).href },
        ]),
      ),
    };
  }
  return readCatalogProjectText(text);
}

// 읽기와 검증을 이은 것 — 파일을 받기 전에 library 가 이미 있는 곳 (테스트) 이 쓴다. 앱은 둘을 따로 부른다
// (`App.tsx` `load`: 파일 → library → 검증).

export async function loadCatalogProjectText(
  text: string,
  library: CatalogLibrary,
): Promise<LoadedCatalogProject> {
  const raw = await readCatalogProjectText(text);
  return loadedCatalogContent(raw.content, library, raw.assets);
}

export async function loadCatalogProjectFile(
  file: File,
  library: CatalogLibrary,
): Promise<LoadedCatalogProject> {
  const raw = await readCatalogProjectFile(file);
  return loadedCatalogContent(raw.content, library, raw.assets);
}

export async function loadCatalogProjectUrl(
  url: string,
  library: CatalogLibrary,
  fetcher?: typeof fetch,
): Promise<LoadedCatalogProject> {
  const raw = await readCatalogProjectUrl(url, fetcher);
  return loadedCatalogContent(raw.content, library, raw.assets);
}
