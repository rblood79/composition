/**
 * ADR-353 G1 (표본 문서) — the three sample project files (breakdown §10.1 — simple · form: put
 * together in the Builder; full palette: a synthetic file, for scale and closure only) open with
 * their own scope exactly as they open with the whole library, and the scope follows the document.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import {
  libraryScope,
  prepareDesignSystemLibrary,
} from "../../../../packages/shared/src/catalog/designSystem/library";
import { SPECTRUM2_DESIGN_SYSTEM } from "../../../../packages/shared/src/catalog/designSystem/spectrum2";
import type { CatalogLibrary } from "../../../../packages/shared/src/catalog/document/types";
import { buildDependencyTable } from "../../../../packages/shared/src/catalog/scope/buildDependencyTable";
import {
  missingOpenedOrigins,
  type CatalogDependencyTable,
} from "../../../../packages/shared/src/catalog/scope/dependencyTable";
import { requiredSetOf } from "../../../../packages/shared/src/catalog/scope/requiredSet";
import { loadWithScope } from "../../../../packages/shared/src/catalog/scope/scopedLoad";
import {
  loadedCatalogContent,
  readCatalogProjectText,
  type LoadedCatalogProject,
  type RawCatalogProject,
} from "../catalogProject";

const sample = (name: string) =>
  readFileSync(
    resolve(import.meta.dirname, "fixtures/adr353", `${name}.json`),
    "utf8",
  );

let whole: CatalogLibrary;
let table: CatalogDependencyTable;

beforeAll(async () => {
  whole = await prepareDesignSystemLibrary();
  table = buildDependencyTable(whole);
}, 120_000);

async function open(name: string) {
  const raw = await readCatalogProjectText(sample(name));
  const required = requiredSetOf(raw.content.document, table);
  const scoped = await loadWithScope<RawCatalogProject, LoadedCatalogProject>(
    raw,
    {
      scopeOf: () => required.scope,
      prepare: (scope) =>
        prepareDesignSystemLibrary(SPECTRUM2_DESIGN_SYSTEM, scope),
      checkDeclaredOrigins: (library) => {
        const missing = missingOpenedOrigins(table, required.types, library);
        if (missing.length) throw new Error("OPENED_ORIGIN_MISSING");
      },
      validate: (file, library) =>
        loadedCatalogContent(file.content, library, file.assets),
      // (no fallback: a scoped failure is the test's failure)
      recover: false,
    },
  );
  const full = loadedCatalogContent(raw.content, whole, raw.assets);
  return { required, scoped, full };
}

describe("ADR-353 — 표본 문서는 자기 범위로 전체 library 와 같게 열린다", () => {
  it.each(["simple", "form", "full-palette"])(
    "%s — 범위로 연 문서가 전체로 연 문서와 같다",
    async (name) => {
      const { scoped, full, required } = await open(name);
      expect(scoped.recovered).toBeUndefined();
      expect(libraryScope(scoped.library)).toBe(required.scope);
      expect(scoped.loaded.document).toEqual(full.document);
      expect(scoped.loaded.extras).toEqual(full.extras);
      scoped.loaded.dispose();
      full.dispose();
    },
  );

  it("범위는 문서를 따른다 — 단순 문서는 library 의 몇 % , 전체 팔레트는 대부분", async () => {
    const sizes: Record<string, { definitions: number; templates: number }> =
      {};
    for (const name of ["simple", "form", "full-palette"]) {
      const { required, scoped, full } = await open(name);
      sizes[name] = {
        definitions: required.scope.definitions.size,
        templates: required.scope.templates.size,
      };
      scoped.loaded.dispose();
      full.dispose();
    }
    const all = whole.definitions.size;
    expect(sizes.simple.definitions).toBeLessThan(all * 0.05);
    expect(sizes.form.definitions).toBeLessThan(all * 0.3);
    expect(sizes.form.definitions).toBeGreaterThan(sizes.simple.definitions);
    expect(sizes["full-palette"].definitions).toBeGreaterThan(all * 0.7);
    // (2026-12-25 실측 — 단순 9 · 폼 80 · 전체 팔레트 321 정의, breakdown §10.3 의 닫힘과 같다. 원본 template 이
    //  바뀌면 달라지는 수라 여기서는 비율만 고정한다.)
  });

  it("단순 문서의 type 은 글 · 그림 · 버튼 · 링크와 그 부품뿐이다 (표 · 간트 · 폼 필드가 없다)", async () => {
    const { required, scoped, full } = await open("simple");
    for (const type of ["Text", "Image", "Button", "Link"])
      expect(required.types.has(type), type).toBe(true);
    for (const type of ["Table", "Gantt", "TextField", "Select", "Chart"])
      expect(required.types.has(type), type).toBe(false);
    expect(required.features.has("collection")).toBe(false);
    scoped.loaded.dispose();
    full.dispose();
  });
});
