/**
 * ADR-356 G0 · G2 — the sample files the runtime is opened with hold every catalog type between them:
 * the full palette (ADR-353's) and a file of the types the palette does not place. A type added to the
 * library and placed by neither is named here — the browser run (`adr356-publish-live.mjs`) would not
 * ask for its chunk, and a chunk missing from the delivered folder would go unseen.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, it } from "vitest";
import { prepareDesignSystemLibrary } from "../../../../packages/shared/src/catalog/designSystem/library";
import { buildDependencyTable } from "../../../../packages/shared/src/catalog/scope/buildDependencyTable";
import { requiredSetOf } from "../../../../packages/shared/src/catalog/scope/requiredSet";
import {
  loadedCatalogContent,
  readCatalogProjectText,
} from "../catalogProject";

const read = (path: string) =>
  readFileSync(resolve(import.meta.dirname, "fixtures", path), "utf8");

it("표본 문서 둘이 library 의 모든 type 을 담고, 둘 다 검증을 통과한다", async () => {
  const library = await prepareDesignSystemLibrary();
  const table = buildDependencyTable(library);
  const used = new Set<string>();
  for (const path of ["adr353/full-palette.json", "adr356/other-types.json"]) {
    const raw = await readCatalogProjectText(read(path));
    const loaded = loadedCatalogContent(raw.content, library, raw.assets);
    for (const type of requiredSetOf(loaded.document, table).types)
      used.add(type);
    loaded.dispose();
  }
  const types = [...library.definitions.values()]
    .filter((definition) => definition.bindingId || definition.ruleId)
    .map((definition) => definition.name);
  expect(types.length).toBeGreaterThan(150);
  // (TabPanels: a part of Tabs that draws only inside one — the palette's Tabs asks for the same chunk)
  expect(types.filter((type) => !used.has(type))).toEqual(["TabPanels"]);
}, 60_000);
