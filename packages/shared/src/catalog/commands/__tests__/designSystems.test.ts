/**
 * ADR-345 Phase 4 (4a · 4b) — project-stored design system sets: the entry kind, its shape checks,
 * the commands (add · edit · remove) and their one-step undo.
 */
import { describe, expect, it } from "vitest";
import { SHADCN_DESIGN_SYSTEM } from "../../designSystem/shadcn";
import type { DesignSystemDefinition } from "../../designSystem/types";
import { CatalogGraph } from "../../document/graph";
import type {
  DesignSystemEntry,
  EntryId,
  ProjectEntry,
  ThemeEntry,
} from "../../document/types";
import { validateCatalogEntry } from "../../document/validation";
import {
  createDesignSystem,
  removeDesignSystem,
  updateDesignSystem,
} from "../designSystems";
import { applyCatalogTransaction } from "../../transactions/transaction";
import { graphOf, PROJECT, run, snapshot, text, undo } from "./fixture";

const stored = (id: string, set = "mine"): DesignSystemEntry => ({
  kind: "designSystem",
  id: `project:designSystem:${id}` as EntryId<"designSystem">,
  definition: { ...structuredClone(SHADCN_DESIGN_SYSTEM), id: set, name: set },
});
const project = (graph: CatalogGraph) =>
  graph.getEntry(PROJECT) as ProjectEntry;
const base = () => graphOf([text("a", "A")], ["a"]);
const refused = (fn: () => unknown, code: string) => {
  let failure: unknown;
  try {
    fn();
  } catch (error) {
    failure = error;
  }
  expect((failure as { code?: string })?.code).toBe(code);
};

describe("ADR-345 4a — the designSystem entry's shape (document validation)", () => {
  it("a stored set is accepted", () => {
    expect(validateCatalogEntry(stored("a")).kind).toBe("designSystem");
  });
  it.each([
    ["an extra key", { ...stored("a"), extra: 1 }],
    ["a reserved id (built-in shadcn)", stored("a", "shadcn")],
    ["the default id", stored("a", "spectrum2")],
    ["an id outside the pattern", stored("a", "Not Valid")],
    [
      "a non-object definition",
      { ...stored("a"), definition: "x" } as unknown as DesignSystemEntry,
    ],
    [
      "an entry id outside the kind prefix",
      { ...stored("a"), id: "project:theme:a" } as unknown as DesignSystemEntry,
    ],
  ])("refuses %s", (_, entry) => {
    expect(() => validateCatalogEntry(entry)).toThrow();
  });
});

describe("ADR-345 4b — commands", () => {
  it("create adds the entry and lists it; undo is one step", () => {
    const graph = base();
    const before = snapshot(graph);
    const entry = stored("a");
    const { result } = run(graph, createDesignSystem({ entry }));
    expect(graph.getEntry(entry.id)).toEqual(entry);
    expect(project(graph).designSystemIds).toEqual([entry.id]);
    undo(graph, result.inverse);
    expect(snapshot(graph)).toBe(before);
  });

  it("create refuses a reserved id, a taken set id and a definition the validator refuses", () => {
    const graph = base();
    refused(
      () => run(graph, createDesignSystem({ entry: stored("r", "shadcn") })),
      "DESIGN_SYSTEM_ID_RESERVED",
    );
    run(graph, createDesignSystem({ entry: stored("a") }));
    refused(
      () => run(graph, createDesignSystem({ entry: stored("b") })),
      "DESIGN_SYSTEM_ID_TAKEN",
    );
    const bad = stored("c", "other");
    (bad.definition.tokens as { radius: unknown }).radius = { sm: -1 };
    refused(
      () => run(graph, createDesignSystem({ entry: bad })),
      "INVALID_DESIGN_SYSTEM",
    );
    expect(project(graph).designSystemIds).toHaveLength(1);
  });

  it("update replaces the content, keeps the set id, and is validated", () => {
    const graph = base();
    const entry = stored("a");
    run(graph, createDesignSystem({ entry }));
    const next: DesignSystemDefinition = {
      ...entry.definition,
      name: "Renamed",
    };
    const { result } = run(
      graph,
      updateDesignSystem({ id: entry.id, definition: next }),
    );
    expect(
      (graph.getEntry(entry.id) as DesignSystemEntry).definition.name,
    ).toBe("Renamed");
    undo(graph, result.inverse);
    expect(
      (graph.getEntry(entry.id) as DesignSystemEntry).definition.name,
    ).toBe("mine");
    refused(
      () =>
        run(
          graph,
          updateDesignSystem({
            id: entry.id,
            definition: { ...next, id: "other" },
          }),
        ),
      "DESIGN_SYSTEM_ID_FIXED",
    );
    refused(
      () =>
        run(
          graph,
          updateDesignSystem({
            id: entry.id,
            definition: { ...next, name: "" },
          }),
        ),
      "INVALID_DESIGN_SYSTEM",
    );
  });

  it("remove deletes the entry and puts the themes that named it back to the default — one undo restores both", () => {
    const graph = base();
    const entry = stored("a");
    run(graph, createDesignSystem({ entry }));
    const theme: ThemeEntry = {
      kind: "theme",
      id: "project:theme:t",
      name: "T",
      tokenIds: [],
      preset: {
        tint: "blue",
        neutral: "neutral",
        radius: "md",
        darkMode: "light",
        designSystem: "mine",
      },
    };
    // (a theme naming a set is written by `createTheme`, which needs the set prepared in the
    //  Builder — here the document carries it as a saved project would)
    const withTheme = new CatalogGraph(
      {
        ...graph.exportDocument(),
        entries: {
          ...graph.exportDocument().entries,
          [theme.id]: theme,
          [PROJECT]: {
            ...project(graph),
            themeIds: [theme.id],
          },
        },
      },
      graph.library,
    );
    const before = snapshot(withTheme);
    const { result } = run(withTheme, removeDesignSystem({ id: entry.id }));
    expect(withTheme.getEntry(entry.id)).toBeUndefined();
    expect(project(withTheme).designSystemIds).toBeUndefined();
    expect(
      (withTheme.getEntry(theme.id) as ThemeEntry).preset.designSystem,
    ).toBeUndefined();
    undo(withTheme, result.inverse);
    expect(snapshot(withTheme)).toBe(before);
  });

  it("the graph refuses two stored sets with one set id", () => {
    const graph = base();
    const a = stored("a");
    run(graph, createDesignSystem({ entry: a }));
    const b = stored("b");
    refused(
      () =>
        new CatalogGraph(
          {
            ...graph.exportDocument(),
            entries: {
              ...graph.exportDocument().entries,
              [b.id]: b,
              [PROJECT]: {
                ...project(graph),
                designSystemIds: [a.id, b.id],
              },
            },
          },
          graph.library,
        ),
      "DUPLICATE_DESIGN_SYSTEM_ID",
    );
  });

  it("a step that lists two stored sets with one set id is refused at commit (the command's own check is not the only one)", () => {
    const graph = base();
    const a = stored("a", "same");
    const b = stored("b", "same");
    const plan = {
      ops: [
        { kind: "put" as const, entry: a },
        { kind: "put" as const, entry: b },
        {
          kind: "put" as const,
          entry: { ...project(graph), designSystemIds: [a.id, b.id] },
        },
      ],
    };
    refused(
      () =>
        applyCatalogTransaction(graph, {
          projectId: graph.projectId,
          expectedRevision: graph.revision,
          history: { kind: "record", label: "x" },
          ops: plan.ops,
        }),
      "DUPLICATE_DESIGN_SYSTEM_ID",
    );
  });
});
