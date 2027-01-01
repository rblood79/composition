/**
 * ADR-359 §8.5 — which of the 14 entries load when one package is not there. A process of its own per
 * setting (`boundary.test.ts` starts it): `node --import tsx loadEntries.mts none|react|rac`.
 */
import { registerHooks } from "node:module";

const ENTRIES = [
  "app:builder/components/reusablePropsSchemas",
  "app:builder/catalogRuntime/editContract",
  "app:builder/catalogRuntime/creationContract",
  "app:services/ai/catalog/componentCatalog",
  "document/graph",
  "document/codeCatalogLibrary",
  "resolution/resolver",
  "resolution/dialogSample",
  "runtime/presence",
  "runtime/runtimeStateProps",
  "runtime/valueBindings",
  "runtime/compositionRoot",
  "bindings/index",
  "document/types",
];
const without = process.argv[2];
const gone = (name: string) =>
  without === "react"
    ? name === "react" || name.startsWith("react/")
    : without === "rac"
      ? name.startsWith("react-aria-components")
      : false;
registerHooks({
  resolve(specifier, context, next) {
    if (gone(specifier)) {
      const from = context.parentURL ?? "";
      // (A package by its name: its folder carries the lockfile's hash.)
      const by =
        /\/node_modules\/((?:@[^/]+\/)?[^/]+)\/(?!.*\/node_modules\/)/.exec(
          from,
        )?.[1] ?? from.split("/src/").at(-1);
      throw new Error(`${by} -> ${specifier}`);
    }
    return next(specifier, context);
  },
});

const results: Record<string, string> = {};
for (const entry of ENTRIES) {
  const url = new URL(
    entry.startsWith("app:")
      ? `../../src/${entry.slice(4)}.ts`
      : `../../../../packages/shared/src/catalog/${entry}.ts`,
    import.meta.url,
  );
  try {
    const loaded = (await import(url.href)) as {
      buildCodeCatalogLibrary?: () => Promise<unknown>;
    };
    if (entry === "document/codeCatalogLibrary")
      await loaded.buildCodeCatalogLibrary!();
    results[entry] = "loads";
  } catch (error) {
    results[entry] = (error as Error).message.slice(0, 200);
  }
}
console.log(`RESULT ${JSON.stringify(results)}`);
