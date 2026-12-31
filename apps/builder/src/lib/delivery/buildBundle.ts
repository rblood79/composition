/**
 * ADR-356 §8 — a delivered folder's files, in memory: the runtime, the project (v2), the entry HTML with the
 * site's head, the environment file, the guide and the record. A zip and a folder are both written from this
 * one result. The same input gives the same bytes, `bundle.json`'s `exportedAt` aside.
 */
import {
  buildV2Generation,
  encodeManifest,
  assetPath,
  type ProjectContentV2,
  type V2AssetBytes,
} from "@composition/shared/assets";
import type {
  CatalogDocument,
  ProjectEntry,
} from "../../../../../packages/shared/src/catalog/document/types";
import { countItems, type BundleChecks } from "./bundleChecks";
import { bundleEntryHtml } from "./bundleEntry";
import { bundleReadme } from "./bundleReadme";
import {
  BUNDLE_CONFIG_EXAMPLE,
  bundleFile,
  encodeJson,
  type BundleRecord,
} from "./bundleRecord";
import type { BundleRuntime } from "./bundleRuntime";

export interface Bundle {
  /** Every file but the two below. */
  files: Map<string, Uint8Array>;
  record: BundleRecord;
  /** `config.json` — written where there is none. */
  config: Uint8Array;
  /** The keys `config.json` must hold. */
  serverKeys: string[];
}

/** The v2 manifest has a save time; a delivered one is the same for the same document. */
const NO_TIME = "1970-01-01T00:00:00.000Z";

export async function buildBundle(input: {
  content: ProjectContentV2;
  readAsset: (hash: string) => Promise<V2AssetBytes | null>;
  runtime: BundleRuntime;
  checks: BundleChecks;
  exportedAt?: string;
}): Promise<Bundle> {
  const { content, runtime, checks } = input;
  if (checks.blocked.length) throw new Error("BUNDLE_BLOCKED");
  const document = content.document as CatalogDocument;
  const project = document.entries[document.projectId] as ProjectEntry;
  const files = new Map(runtime.files);
  const put = (path: string, bytes: Uint8Array) => {
    if (files.has(path)) throw new Error(`BUNDLE_PATH_TWICE:${path}`);
    files.set(path, bytes);
  };

  const generation = await buildV2Generation(
    // (which page the author has open is not the site's: it opens at Home)
    { ...content, currentPageId: null },
    input.readAsset,
    { revision: document.revision, previousRevision: null, savedAt: NO_TIME },
  );
  for (const [path, bytes] of generation.files) put(`project/${path}`, bytes);
  put("project/manifest.json", encodeManifest(generation.manifest));

  const assets = new Map(
    generation.manifest.assets.map((entry) => [
      entry.hash,
      `project/${assetPath(entry)}`,
    ]),
  );
  files.set(
    "index.html",
    new TextEncoder().encode(
      bundleEntryHtml(
        new TextDecoder().decode(runtime.files.get("index.html")),
        {
          title: project.site?.title || content.project.name,
          site: project.site,
          assetPath: (hash) => assets.get(hash),
        },
      ),
    ),
  );

  const apiServers: Record<string, unknown> = {};
  for (const id of project.apiServerIds ?? []) {
    const server = document.entries[id];
    if (server?.kind === "apiServer")
      apiServers[server.key] = {
        baseUrl: server.baseUrl,
        credentials: server.credentials,
      };
  }
  const config = encodeJson({ formatVersion: 1, apiServers });
  put(BUNDLE_CONFIG_EXAMPLE, config);
  put(
    "README.txt",
    new TextEncoder().encode(bundleReadme(content.project.name)),
  );

  const listed = await Promise.all(
    [...files].map(([path, bytes]) => bundleFile(path, bytes)),
  );
  return {
    files,
    config,
    serverKeys: Object.keys(apiServers),
    record: {
      formatVersion: 1,
      exportedAt: input.exportedAt ?? new Date().toISOString(),
      runtime: { buildId: runtime.buildId },
      project: {
        id: document.projectId,
        name: content.project.name,
        revision: document.revision,
      },
      checks: { blocked: 0, notices: countItems(checks.notices) },
      files: listed.sort((a, b) => (a.path < b.path ? -1 : 1)),
    },
  };
}
