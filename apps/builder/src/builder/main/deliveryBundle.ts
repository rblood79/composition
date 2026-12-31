/**
 * ADR-356 §8 — 「납품 묶음 내보내기」: the open project as a folder a customer's web server opens. The dialog and
 * the agent command run these two steps: `prepareDelivery` makes the public content and checks it (nothing is
 * written), `exportDelivery` makes the bundle and gives it as a zip or writes it into a folder.
 *
 * Loaded on first use.
 */
import {
  findAssetRefs,
  hashFromRef,
  type ProjectContentV2,
} from "@composition/shared/assets";
import type { FontRegistryV2 } from "@composition/shared";
import { withDerivedEngine } from "../../../../../packages/shared/src/catalog/document/graph";
import { readCatalogProjectContent } from "../../../../../packages/shared/src/catalog/runtime/exchange";
import { buildBundle, type Bundle } from "../../lib/delivery/buildBundle";
import {
  checkBundle,
  type BundleChecks,
} from "../../lib/delivery/bundleChecks";
import {
  type BundleFolderResult,
  type BundleFolderTarget,
  writeBundleFolder,
} from "../../lib/delivery/bundleFolder";
import { readBundleRuntime } from "../../lib/delivery/bundleRuntime";
import { bundleZip } from "../../lib/delivery/bundleZip";
import type { CatalogWorkspace } from "../catalogRuntime/workspace";
import { publishEntryUrl } from "./openCatalogPublish";
import { publishedContent } from "./publishedContent";

/** (The asset store is its own chunk: read when a bundle needs a file — ADR-235 HC2.) */
const readAssetRecords = async (hashes: string[]) =>
  (await import("../../lib/assets/assetDb")).readAssetRecords(hashes);

export interface PreparedDelivery {
  content: ProjectContentV2;
  checks: BundleChecks;
}

export type DeliveryStage = "runtime" | "write";

export interface DeliveryResult {
  files: number;
  bytes: number;
  fonts: { name: string; bytes: number }[];
  zip?: Blob;
  folder?: BundleFolderResult;
}

export async function prepareDelivery(
  collected: ProjectContentV2,
  workspace: CatalogWorkspace,
): Promise<PreparedDelivery> {
  const published = await publishedContent(collected, workspace);
  const { content } = published;
  const refs = [...findAssetRefs(content)];
  const records = await readAssetRecords(refs.map((ref) => hashFromRef(ref)!));
  let documentError: string | undefined;
  try {
    withDerivedEngine(() =>
      readCatalogProjectContent(content, workspace.runtime.graph.library),
    );
  } catch (error) {
    documentError = error instanceof Error ? error.message : String(error);
  }
  return {
    content,
    checks: checkBundle({
      content,
      missingAssets: new Set(
        refs.filter((ref) => !records.has(hashFromRef(ref)!)),
      ),
      outsideFonts: published.outsideFonts,
      unsetRules: published.unsetRules,
      ...(documentError !== undefined ? { documentError } : {}),
    }),
  };
}

export async function exportDelivery(
  prepared: PreparedDelivery,
  options: {
    /** Absent = a zip. */
    folder?: BundleFolderTarget;
    onProgress?: (stage: DeliveryStage, done: number, total: number) => void;
  } = {},
): Promise<DeliveryResult> {
  const runtime = await readBundleRuntime(
    publishEntryUrl(import.meta.env.BASE_URL, window.location.origin),
    (done, total) => options.onProgress?.("runtime", done, total),
  );
  const bundle = await buildBundle({
    ...prepared,
    runtime,
    readAsset: async (hash) => {
      const record = (await readAssetRecords([hash])).get(hash);
      return record
        ? {
            bytes: new Uint8Array(await record.blob.arrayBuffer()),
            mime: record.mime,
            ext: record.ext,
            // (the file's own name on the author's computer is not the customer's to see)
          }
        : null;
    },
  });
  const summary = {
    files: bundle.files.size + 2,
    bytes: bundle.record.files.reduce((sum, file) => sum + file.bytes, 0),
    fonts: bundleFonts(bundle, prepared.content),
  };
  if (!options.folder) return { ...summary, zip: await bundleZip(bundle) };
  return {
    ...summary,
    folder: await writeBundleFolder(options.folder, bundle, (done, total) =>
      options.onProgress?.("write", done, total),
    ),
  };
}

/** The product's own font files by the names an author knows them by. */
const OWN_FONTS: Readonly<Record<string, string>> = {
  InterVariable: "Inter",
  "MonoplexKR-Regular": "Monoplex KR",
  PretendardVariable: "Pretendard",
};

function bundleFonts(bundle: Bundle, content: ProjectContentV2) {
  const families = new Map(
    ((content.fontRegistry as FontRegistryV2 | undefined)?.faces ?? []).map(
      (face) => [
        hashFromRef(face.source.url) ?? "",
        [face.family, face.weight].filter(Boolean).join(" "),
      ],
    ),
  );
  return bundle.record.files
    .filter(({ path }) => /\.(?:woff2?|ttf|otf)$/i.test(path))
    .map(({ path, bytes }) => {
      const file = path.slice(path.lastIndexOf("/") + 1);
      const own = file.replace(/-[\w-]{8}\.\w+$/, "");
      return {
        name: families.get(file.slice(0, 64)) ?? OWN_FONTS[own] ?? own,
        bytes,
      };
    });
}

/** The zip's file name: the project's, without what a file system refuses. */
export const deliveryFileName = (name: string): string =>
  // eslint-disable-next-line no-control-regex
  `${name.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "-").trim() || "site"}.delivery.zip`;
