// @vitest-environment jsdom
/**
 * A Fit content Select is as wide as its value (사용자 답 2026-12-04 「버그라면 고쳐」 — the GanttNav
 * scale Select clipped 「Week」 at XL): the SelectValue is a `span` in the trigger, one line, so in
 * Chrome its text is both its min- and max-content (a palette Select, XL, Fit content: 274 = 274,
 * value 216). The Canvas measured the value for its height only, so the engine saw a value of no
 * width — the Select was its padding and chevron (58). A sized Select still clips it: the value is
 * `overflow: hidden`, its automatic minimum 0.
 */
import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import {
  insertNodes,
  setFields,
} from "../../../../../../packages/shared/src/catalog/commands";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import type { CatalogTextMeasure } from "../compositionRoot";
import { catalogPaletteDefinitionId } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

const BODY = "project:node:home-body" as NodeId;
const SELECT = "project:node:select" as NodeId;
/** A fixed-advance text measure (no fonts here). */
const measure: CatalogTextMeasure = (value, font) => ({
  width: value.length * font.fontSize * 0.5,
  exactWidth: value.length * font.fontSize * 0.5,
  minWidth: value.length * font.fontSize * 0.5,
  height: font.fontSize * (font.lineHeight || 1.2),
});
const set = <T>(value: T) => ({ kind: "set" as const, value });

async function open(selectWidth: number | "fit-content", placeholder: string) {
  const library = await buildCodeCatalogLibrary();
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:select-fit" as const,
        name: "Select fit",
      }),
      library,
    ),
    new CatalogStorage(indexedDB, `select-fit-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1000, height: 800 },
      autosaveSchedule: () => {},
      textMeasure: measure,
    },
  );
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: BODY },
      entries: [
        {
          kind: "node",
          id: SELECT,
          definitionId: catalogPaletteDefinitionId(library, "Select"),
          children: [],
          props: { placeholder: set(placeholder), size: set("XL") },
          visual: { width: set(selectWidth) },
          sizing: {},
          descendantOverrides: [],
        } as unknown as NodeEntry,
      ],
      rootIds: [SELECT],
      newId: workspace.newId,
    }),
  );
  const root = workspace.root;
  const records = [...root.canvasInputs.values()];
  const select = records.find((record) => record.sourceId === SELECT)!;
  const value = records.find(
    (record) =>
      root.typeOf(record) === "SelectValue" &&
      root.typeOf(
        root.canvasInputs.get(
          root.canvasInputs.get(record.parentId!)!.parentId!,
        )!,
      ) === "Select",
  )!;
  const trigger = root.canvasInputs.get(value.parentId!)!;
  const width = (id: string) => root.getGeometry([id]).get(id)!.width;
  return { workspace, select, value, trigger, width };
}

describe("Fit content Select", () => {
  it("is as wide as its value text — the value is not clipped", async () => {
    const short = await open("fit-content", "Week");
    const long = await open("fit-content", "Choose a fairly long option");
    for (const { value, trigger, width } of [short, long]) {
      // The value keeps its whole text width (its measured advance — XL 18px × 0.5 per char).
      const text = String(value.props.children ?? "");
      expect(text.length).toBeGreaterThan(3);
      expect(width(value.id)).toBeCloseTo(text.length * 18 * 0.5, 0);
      expect(width(trigger.id)).toBeGreaterThan(width(value.id));
    }
    expect(long.width(long.select.id)).toBeGreaterThan(
      short.width(short.select.id),
    );
  });

  it("a sized Select still clips its value (automatic minimum 0)", async () => {
    const { select, value, width, workspace } = await open(
      120,
      "Choose a fairly long option",
    );
    expect(width(select.id)).toBe(120);
    expect(width(value.id)).toBeLessThan(120);
    // (And back to Fit content: the edit re-measures it to the value's width.)
    workspace.execute(
      setFields({
        targets: [{ kind: "node", id: SELECT }],
        visual: { width: set("fit-content") },
      }),
    );
    expect(width(select.id)).toBeGreaterThan(120);
  });
});
