/**
 * ADR-356 결정 3 — the list of the Publish runtime's files, made by the build: `runtime.json` beside the
 * entry HTML. The Builder's export reads it to know what the runtime is (a file not listed never goes into
 * a delivered folder), so nobody writes it by hand.
 *
 * It is made after every other plugin has written its last word (`order: "post"` and last in the config:
 * the HTML, the preload lists and `entryImportedFirst` rewrite what they emit). The list is checked against
 * the folder from outside — `scripts/verify-deploy-entries.mjs` · `scripts/adr356-publish-live.mjs`.
 */
import { createHash } from "node:crypto";
import type { Plugin } from "vite";

export const RUNTIME_FILES_NAME = "runtime.json";

export interface RuntimeFile {
  /** From the entry HTML's folder. */
  readonly path: string;
  readonly bytes: number;
  readonly sha256: string;
}

export interface RuntimeFiles {
  readonly formatVersion: 1;
  /** The digest of the list itself: the same files are the same runtime. */
  readonly buildId: string;
  readonly files: readonly RuntimeFile[];
}

const sha256 = (data: string | Uint8Array) =>
  createHash("sha256").update(data).digest("hex");

export function runtimeFilesOf(
  outputs: Iterable<{ path: string; data: string | Uint8Array }>,
): RuntimeFiles {
  const files = [...outputs]
    .map(({ path, data }) => ({
      path,
      bytes: Buffer.byteLength(data),
      sha256: sha256(data),
    }))
    .sort((a, b) => (a.path < b.path ? -1 : 1));
  return {
    formatVersion: 1,
    buildId: sha256(
      files.map((file) => `${file.sha256} ${file.path}\n`).join(""),
    ).slice(0, 16),
    files,
  };
}

export function publishRuntimeFiles(): Plugin {
  return {
    name: "composition:publish-runtime-files",
    apply: "build",
    enforce: "post",
    generateBundle: {
      order: "post",
      handler(_options, bundle) {
        const list = runtimeFilesOf(
          Object.values(bundle).map((item) => ({
            path: item.fileName,
            data: item.type === "chunk" ? item.code : item.source,
          })),
        );
        this.emitFile({
          type: "asset",
          fileName: RUNTIME_FILES_NAME,
          source: `${JSON.stringify(list, null, 1)}\n`,
        });
      },
    },
  };
}
