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
  // (Not data to fill: a site's set was judged by the Builder that published it — ADR-359.)
  [resolve(SHARED, "designSystem/storedContractSource.ts")]: resolve(
    SHARED,
    "scope/publishedContractSource.ts",
  ),
  // (Not data: whether a root makes the layout engine's input — Publish draws DOM only.)
  [resolve(SHARED, "runtime/rootLayoutSource.ts")]: resolve(
    SHARED,
    "scope/domOnlyRootLayoutSource.ts",
  ),
};

export function publishDefinitionSeams(): Plugin {
  return {
    name: "composition:publish-definition-seams",
    enforce: "pre",
    async resolveId(source, importer, options) {
      if (
        !importer ||
        !/(?:defaultRuleTableSource|originLibrarySource|primitiveBindingSource|rootLayoutSource|storedContractSource)$/.test(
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

interface AstNode {
  type: string;
  start: number;
  end: number;
  [key: string]: unknown;
}

/** What only the Builder's Property panel reads of a prop's contract (`outputs/inspectorFields.ts`). */
const PANEL_ONLY = new Set([
  "label",
  "section",
  "visibleWhen",
  "defaultWhen",
  "editorHidden",
  "min",
  "max",
  "step",
  "unit",
]);

/**
 * A binding module without the Property panel's part of its contracts (an object with a `kind`): Publish shows no panel, and
 * the whole definition data is one of its largest files. The names a contract is checked by (`kind` · `options` · defaults)
 * stay, a choice's value too; its name is the panel's. (ADR-352 Phase 3 · 4 · 7 — the Chart's options took the full palette
 * over ADR-353's limit.)
 */
export function withoutPanelContracts(code: string, ast: unknown): string {
  const cuts: [number, number][] = [];
  /** The choices written in a contract (`kind` … `options: [{ value, label }]`). */
  const choices = new Set<unknown>();
  const visit = (value: unknown): void => {
    if (Array.isArray(value)) {
      value.forEach(visit);
      return;
    }
    if (!value || typeof value !== "object") return;
    const node = value as AstNode;
    if (node.type === "ObjectExpression") {
      const properties = node.properties as AstNode[];
      const nameOf = (own: AstNode) => {
        const key = own.key as { name?: string; value?: unknown } | undefined;
        return own.type === "Property" && own.computed !== true
          ? (key?.name ?? key?.value)
          : undefined;
      };
      const names = new Set(properties.map(nameOf));
      // (An option's `visibleWhen` too — the panel offers it or not; a stored value is valid either way.)
      if (names.has("kind"))
        for (const own of properties) {
          const list = own.value as AstNode | undefined;
          if (nameOf(own) === "options" && list?.type === "ArrayExpression")
            for (const choice of list.elements as unknown[])
              choices.add(choice);
        }
      const only = names.has("kind")
        ? PANEL_ONLY
        : names.has("value") && names.has("label")
          ? new Set(
              choices.has(node)
                ? ["visibleWhen", "label", "aliases"]
                : ["visibleWhen"],
            )
          : null;
      if (only)
        properties.forEach((own, index) => {
          if (!only.has(String(nameOf(own)))) return;
          // (Up to the next property — its comma goes with it; the last one takes the text before the brace.)
          cuts.push([own.start, properties[index + 1]?.start ?? node.end - 1]);
        });
    }
    for (const [key, child] of Object.entries(node))
      if (key !== "type" && typeof child === "object") visit(child);
  };
  visit(ast);
  let out = "";
  let at = 0;
  for (const [start, end] of cuts.sort((a, b) => a[0] - b[0])) {
    if (start < at) continue;
    out += code.slice(at, start);
    at = end;
  }
  return out + code.slice(at);
}

/** The Publish build's binding modules — {@link withoutPanelContracts}. */
export function publishBindingContracts(): Plugin {
  return {
    name: "composition:publish-binding-contracts",
    apply: "build",
    enforce: "post",
    transform(code, id) {
      // (and the contracts the bindings share — `s2RacProps.ts` · `dateLocaleProps.ts` …)
      if (!/\/catalog\/bindings\/\w+(?:\.binding|Props?)\.ts$/.test(id))
        return null;
      const next = withoutPanelContracts(code, this.parse(code));
      return next === code ? null : { code: next, map: null };
    },
  };
}

/**
 * The compressed size of the whole definition data's chunk (the rule table · the binding table ·
 * the origin library as modules — measured 2026-12-27). A document whose bundles add up to more takes that chunk
 * (`publishFirstLoad.build.test.ts` keeps this near the built chunk's size).
 */
export const WHOLE_DEFINITION_BYTES = 86_000;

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

/** `base` — `./`: the app asks for the files from its entry HTML's folder (`fetch` resolves it there). */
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
