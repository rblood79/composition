import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";

/** Resolve the installed RAC dependency even if pnpm changes its patch hash. */
export function readInstalledReactAria(file: string): string {
  const require = createRequire(import.meta.url);
  const fromRac = createRequire(
    require.resolve("react-aria-components/package.json"),
  );
  const root = dirname(fromRac.resolve("react-aria/package.json"));
  return readFileSync(resolve(root, file), "utf8");
}
