// @vitest-environment jsdom
/**
 * ADR-353 Phase 4 · G2 — a tab that installed only the units a document uses draws what a tab with
 * every unit draws. (`vitest.features.config.ts` — the module graph of the Publish build: the
 * manifest's modules behind their stand-ins. A call into a unit that was not installed throws.)
 *
 * The definitions that install no unit are drawn first, with nothing installed; then the ones whose
 * DOM families take a unit; then all of them again with every unit — the two drawings are compared.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, it, vi } from "vitest";
import {
  documentOf,
  draw,
  type DrawTools,
} from "../__tests__/support/adr353Documents";

/** A tab's own module graph — nothing installed, nothing drawn yet. */
async function tab() {
  vi.resetModules();
  const [units, loaders, needs] = await Promise.all([
    import("../../../../packages/shared/src/catalog/scope/featureNeeds"),
    import("../../../../packages/shared/src/catalog/scope/featureUnits"),
    import("../../../../packages/shared/src/catalog/scope/definitionGroups"),
  ]);
  await import("../../../../packages/shared/src/catalog/runtime/domFullInstall");
  const tools: DrawTools = {
    ...(await import("../../../../packages/shared/src/catalog/runtime/catalogPreviewSession")),
    ...(await import("../../../../packages/shared/src/catalog/runtime/domBinding.runtime")),
    ...(await import("../../../../packages/shared/src/catalog/runtime/nullLayoutEngine")),
    ...(await import("../../../../packages/shared/src/catalog/runtime/theme")),
    ...(await import("react-dom/server")),
  };
  const library = await (
    await import("../../../../packages/shared/src/catalog/designSystem/library")
  ).prepareDesignSystemLibrary();
  const install = async (names: readonly string[]) => {
    for (const name of names) await loaders.FEATURE_UNIT_LOADERS[name]!();
  };
  return { units, loaders, needs, tools, library, install };
}

it("every library definition — and each of its prop choices — draws the same with only the units it installs", async () => {
  const scopedTab = await tab();
  const { table } = await (
    await import("../../../../packages/shared/src/catalog/scope/publishDefinitionData")
  ).generatePublishDefinitionData();
  const cases = [...scopedTab.library.definitions.values()].map(
    (definition) => {
      const choices: Readonly<Record<string, unknown>>[] = [{}];
      for (const [prop, values] of Object.entries(definition.propChoices ?? {}))
        for (const value of values) choices.push({ [prop]: value });
      for (const [prop, type] of Object.entries(definition.accepts))
        if (type === "boolean") choices.push({ [prop]: true });
      const installs = scopedTab.units.featureUnitsOf(
        new Set(),
        scopedTab.needs.documentDefinitionNeeds(
          documentOf(definition.id),
          table,
        ).domFamilies,
      );
      return { id: definition.id, choices, installs };
    },
  );
  const bare = cases.filter((item) => !item.installs.length);
  const taking = cases.filter((item) => item.installs.length);
  const unitNames = Object.keys(scopedTab.loaders.FEATURE_UNIT_LOADERS);
  // (vacuity guards — the build splits units, and most definitions install none of them)
  expect([...unitNames].sort()).toEqual(["data", "edit", "rules"]);
  expect(bare.length).toBeGreaterThan(300);
  expect(taking.length).toBeGreaterThan(10);
  expect(cases.length).toBeGreaterThan(400);

  const drawAll = (
    graph: Awaited<ReturnType<typeof tab>>,
    selected: typeof cases,
    into: Map<string, string>,
  ) => {
    for (const { id, choices } of selected)
      for (const props of choices)
        into.set(
          `${id} ${JSON.stringify(props)}`,
          draw(graph.tools, documentOf(id, props), graph.library),
        );
    return into;
  };
  // (nothing installed, then the data unit: a call into a unit that is not there throws)
  const scoped = drawAll(scopedTab, bare, new Map());
  await scopedTab.install(["data"]);
  drawAll(scopedTab, taking, scoped);
  // (the same drawings in the same order — what a tab drew before stays in it — with every unit)
  const wholeTab = await tab();
  await wholeTab.install(unitNames);
  const whole = drawAll(wholeTab, taking, drawAll(wholeTab, bare, new Map()));

  const different = [...whole].filter(
    ([key, value]) => scoped.get(key) !== value,
  );
  expect(
    different.map(
      ([key]) => `${key} — ${(scoped.get(key) ?? "").slice(0, 120)}`,
    ),
  ).toEqual([]);
  expect(scoped.size).toBe(whole.size);
}, 900_000);

/**
 * Rows without a binding: a static Select's value shape repeats per item of the Select, and a
 * Meter · ProgressBar under a row reads the field's limit (a function of the data unit). Drawing
 * each definition alone does not reach this nesting.
 */
it("a value shape repeated in a static Select draws with only the units it installs", async () => {
  const node = (id: string, type: string, children: string[], props = {}) => ({
    kind: "node",
    id,
    definitionId: `lib:definition:type-${type}`,
    children,
    props: Object.fromEntries(
      Object.entries(props).map(([key, value]) => [
        key,
        { kind: "set", value },
      ]),
    ),
    visual: {},
    sizing: {},
    descendantOverrides: [],
  });
  const selectWith = (inner: string) => {
    const document = documentOf("lib:definition:type-Select");
    const entries = document.entries as unknown as Record<string, object>;
    Object.assign(entries["project:node:one"]!, {
      children: ["project:node:button", "project:node:list"],
    });
    for (const entry of [
      node("project:node:button", "Button", ["project:node:value"]),
      node("project:node:value", "SelectValue", ["project:node:shape"]),
      { ...node("project:node:shape", inner, []), repeat: true },
      node("project:node:list", "ListBox", ["project:node:item"]),
      node("project:node:item", "ListBoxItem", [], {
        id: "a",
        children: "A",
      }),
    ])
      entries[entry.id] = entry;
    return document;
  };
  const scopedTab = await tab();
  const { documentFeatures } =
    await import("../../../../packages/shared/src/catalog/scope/requiredSet");
  const { table } = await (
    await import("../../../../packages/shared/src/catalog/scope/publishDefinitionData")
  ).generatePublishDefinitionData();
  const documents = ["Meter", "ProgressBar"].map(selectWith);
  const scoped: string[] = [];
  for (const document of documents) {
    await scopedTab.install(
      scopedTab.units.featureUnitsOf(
        documentFeatures(document),
        scopedTab.needs.documentDefinitionNeeds(document, table).domFamilies,
      ),
    );
    scoped.push(draw(scopedTab.tools, document, scopedTab.library));
  }
  const wholeTab = await tab();
  await wholeTab.install(Object.keys(wholeTab.loaders.FEATURE_UNIT_LOADERS));
  const whole = documents.map((document) =>
    draw(wholeTab.tools, document, wholeTab.library),
  );
  expect(whole.filter((markup) => markup.startsWith("threw"))).toEqual([]);
  expect(scoped).toEqual(whole);
}, 600_000);

/**
 * The order the app opens a file in: the units before the document's checks (they read functions of
 * the data unit — a browser hid a wrong order behind the boot's early request, 2026-12-25). The
 * fallback is off: a call into a unit that is not there fails the open.
 */
it("opens the sample files with their units installed before the checks", async () => {
  const flags = globalThis as { __compositionScopeRecovery?: boolean };
  flags.__compositionScopeRecovery = false;
  try {
    for (const name of ["full-palette", "form", "simple"]) {
      vi.resetModules();
      const project = await import("../catalogProject");
      const open = await import("../openProject");
      const text = readFileSync(
        resolve(
          import.meta.dirname,
          "../__tests__/fixtures/adr353",
          `${name}.json`,
        ),
        "utf8",
      );
      const opened = await open.openCatalogProject(
        await project.readCatalogProjectText(text),
        () => false,
      );
      expect(opened.recovered, name).toBeUndefined();
      opened.loaded.dispose();
    }
  } finally {
    delete flags.__compositionScopeRecovery;
  }
}, 600_000);
