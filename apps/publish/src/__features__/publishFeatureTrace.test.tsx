// @vitest-environment jsdom
/**
 * ADR-353 Phase 4 — which feature modules does each library definition call?
 *
 * Run by the manifest's generator (`PUBLISH_FEATURES_TRACE_OUT` — skipped otherwise) on the Publish
 * graph with every candidate behind a stand-in and every unit installed: the stand-ins record the
 * modules they were called for (`featureSlots.ts`). One project per library definition, under each of
 * its prop choices, and the sample projects.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, it } from "vitest";
import {
  documentOf,
  draw,
  type DrawTools,
} from "../__tests__/support/adr353Documents";

const OUT = process.env.PUBLISH_FEATURES_TRACE_OUT;
const SAMPLES = ["simple", "form", "full-palette"] as const;

it.skipIf(!OUT)(
  "records the feature modules each definition calls",
  async () => {
    const trace = new Set<number>();
    (
      globalThis as { __compositionFeatureTrace?: Set<number> }
    ).__compositionFeatureTrace = trace;
    const { FEATURE_UNIT_LOADERS } =
      await import("../../../../packages/shared/src/catalog/scope/featureUnits");
    await Promise.all(
      Object.values(FEATURE_UNIT_LOADERS).map((load) => load()),
    );
    await import("../../../../packages/shared/src/catalog/runtime/domFullInstall");
    const tools: DrawTools = {
      ...(await import("../../../../packages/shared/src/catalog/runtime/catalogPreviewSession")),
      ...(await import("../../../../packages/shared/src/catalog/runtime/domBinding.runtime")),
      ...(await import("../../../../packages/shared/src/catalog/runtime/nullLayoutEngine")),
      ...(await import("../../../../packages/shared/src/catalog/runtime/theme")),
      ...(await import("react-dom/server")),
    };
    const project = await import("../catalogProject");
    const library = await (
      await import("../../../../packages/shared/src/catalog/designSystem/library")
    ).prepareDesignSystemLibrary();
    const { generatePublishDefinitionData } =
      await import("../../../../packages/shared/src/catalog/scope/publishDefinitionData");
    const { documentDefinitionNeeds } =
      await import("../../../../packages/shared/src/catalog/scope/definitionGroups");
    const { featureUnitsOf } =
      await import("../../../../packages/shared/src/catalog/scope/featureNeeds");
    const { table } = await generatePublishDefinitionData();
    // (what the modules call while they load, and to make the library and the build's data)
    const load = [...trace].sort((a, b) => a - b);
    const manifest = JSON.parse(
      readFileSync(process.env.PUBLISH_FEATURES_MANIFEST!, "utf8"),
    ) as { units: Record<string, string[]> };
    /** module number (the manifest's modules, sorted) → its unit. */
    const unitOf = new Map<string, string>();
    for (const [unit, modules] of Object.entries(manifest.units))
      for (const path of modules) unitOf.set(path, unit);
    const numbered = [...unitOf.keys()].sort();
    /** module number → the definitions that called it in a project that does not install its unit. */
    const violations: Record<number, string[]> = {};
    const called: Record<number, number> = {};
    const threw: string[] = [];
    for (const definition of library.definitions.values()) {
      const choices: Readonly<Record<string, unknown>>[] = [{}];
      for (const [prop, values] of Object.entries(definition.propChoices ?? {}))
        for (const value of values) choices.push({ [prop]: value });
      for (const [prop, type] of Object.entries(definition.accepts))
        if (type === "boolean") choices.push({ [prop]: true });
      trace.clear();
      for (const props of choices) {
        const markup = draw(tools, documentOf(definition.id, props), library);
        if (markup.startsWith("threw:") && /ADR-353/.test(markup))
          threw.push(`${definition.id} ${markup.slice(0, 160)}`);
      }
      // (a project of this one definition: no data entry, no rule — its units are its families')
      const units = new Set<string>(
        featureUnitsOf(
          new Set(),
          documentDefinitionNeeds(documentOf(definition.id), table).domFamilies,
        ),
      );
      for (const number of trace) {
        called[number] = (called[number] ?? 0) + 1;
        if (!units.has(unitOf.get(numbered[number]!)!))
          (violations[number] ??= []).push(definition.id);
      }
    }
    const samples: Record<string, number[]> = {};
    for (const name of SAMPLES) {
      const text = readFileSync(
        resolve(
          import.meta.dirname,
          "../__tests__/fixtures/adr353",
          `${name}.json`,
        ),
        "utf8",
      );
      const loaded = project.loadedCatalogContent(
        (await project.readCatalogProjectText(text)).content,
        library,
      );
      trace.clear();
      try {
        draw(tools, loaded.document, library);
      } finally {
        loaded.dispose();
      }
      samples[name] = [...trace].sort((a, b) => a - b);
    }
    expect(threw).toEqual([]);
    writeFileSync(OUT!, JSON.stringify({ load, violations, called, samples }));
    expect(library.definitions.size).toBeGreaterThan(400);
  },
  900_000,
);
