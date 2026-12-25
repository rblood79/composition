/**
 * ADR-353 Phase 3 — the Publish build's definition data.
 *
 * 1. `publishDefinitionSeams()` — the Publish build reads the default rule table and the origin library
 *    through their Publish bodies (`scope/scopedRuleTableSource.ts` · `scope/scopedOriginLibrarySource.ts`
 *    — filled by installing what a document needs), not through the whole modules. Builder · Preview ·
 *    tests read the whole modules.
 * 2. `publishDefinitionData()` — makes the data from the whole library before the build
 *    (`scope/publishDefinitionData.ts`, run in Node by a module runner over the same sources), ships it
 *    as JSON files beside the chunks (`assets/definitions-<hash>/scope.json` · `<n>.json` — one per
 *    definition that has a bundle) and tells the app where they are
 *    (`__COMPOSITION_DEFINITION_DATA__`). Data, not code: the rule table file stays as it is (ADR-912).
 */
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { gzipSync } from "node:zlib";
import { createServer, isRunnableDevEnvironment, type Plugin } from "vite";
import { sharedAlias } from "./vite.shared.ts";

const SHARED = resolve(
  import.meta.dirname,
  "../../packages/shared/src/catalog",
);

/** Seam module → its Publish body (absolute paths). */
export const PUBLISH_DEFINITION_SEAMS: Readonly<Record<string, string>> = {
  [resolve(SHARED, "designSystem/defaultRuleTableSource.ts")]: resolve(
    SHARED,
    "scope/scopedRuleTableSource.ts",
  ),
  [resolve(SHARED, "bindings/primitiveBindingSource.ts")]: resolve(
    SHARED,
    "scope/scopedBindingSource.ts",
  ),
  [resolve(SHARED, "document/originLibrarySource.ts")]: resolve(
    SHARED,
    "scope/scopedOriginLibrarySource.ts",
  ),
};

export function publishDefinitionSeams(): Plugin {
  return {
    name: "composition:publish-definition-seams",
    enforce: "pre",
    async resolveId(source, importer, options) {
      if (
        !importer ||
        !/(?:defaultRuleTableSource|originLibrarySource|primitiveBindingSource)$/.test(
          source,
        )
      )
        return null;
      const resolved = await this.resolve(source, importer, {
        ...options,
        skipSelf: true,
      });
      const body = resolved && PUBLISH_DEFINITION_SEAMS[resolved.id];
      return body ? { id: body } : null;
    },
  };
}

/**
 * The compressed size of the whole definition data's chunk (the rule table · the binding table ·
 * the origin library as modules — measured 2026-12-25). A document whose bundles add up to more takes that chunk
 * (`publishFirstLoad.build.test.ts` keeps this near the built chunk's size).
 */
export const WHOLE_DEFINITION_BYTES = 97_000;

interface GeneratedData {
  table: { ids: string[]; bundles: number[] } & Record<string, unknown>;
  core: unknown;
  bundles: Record<string, unknown>;
  lists: unknown;
}

/** Run the generator over the sources, in Node (a module runner — the same transforms as the build). */
async function generate(): Promise<GeneratedData> {
  const server = await createServer({
    configFile: false,
    root: import.meta.dirname,
    logLevel: "silent",
    appType: "custom",
    resolve: { alias: sharedAlias },
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true, include: [] },
  });
  try {
    const environment = server.environments.ssr;
    if (!isRunnableDevEnvironment(environment))
      throw new Error(
        "[ADR-353] no runnable environment to make the definition data",
      );
    const module = (await environment.runner.import(
      resolve(SHARED, "scope/publishDefinitionData.ts"),
    )) as { generatePublishDefinitionData(): Promise<GeneratedData> };
    return await module.generatePublishDefinitionData();
  } finally {
    await server.close();
  }
}

export function publishDefinitionData(base: string): Plugin {
  const files = new Map<string, string>();
  let directory = "";
  return {
    name: "composition:publish-definition-data",
    apply: "build",
    async config() {
      const data = await generate();
      const gzip = (text: string) => gzipSync(text, { level: 9 }).length;
      const bundles = new Map<number, string>();
      data.table.ids.forEach((id, index) => {
        const bundle = data.bundles[`lib:definition:${id}`];
        if (bundle) bundles.set(index, JSON.stringify(bundle));
      });
      // (the table tells the app what each bundle costs to receive)
      data.table.bundles = data.table.ids.map((_, index) => {
        const text = bundles.get(index);
        return text ? gzip(text) : 0;
      });
      const scope = JSON.stringify({
        table: data.table,
        lists: data.lists,
        core: data.core,
      });
      const hash = createHash("sha256");
      hash.update(scope);
      for (const [index, text] of bundles) hash.update(`${index}:${text}`);
      directory = `assets/definitions-${hash.digest("hex").slice(0, 10)}/`;
      files.set("scope.json", scope);
      for (const [index, text] of bundles) files.set(`${index}.json`, text);
      return {
        define: {
          __COMPOSITION_DEFINITION_DATA__: JSON.stringify({
            base: `${base}${directory}`,
            wholeBytes: WHOLE_DEFINITION_BYTES,
          }),
        },
      };
    },
    generateBundle() {
      for (const [name, source] of files)
        this.emitFile({
          type: "asset",
          fileName: `${directory}${name}`,
          source,
        });
    },
  };
}
