import { describe, expect, it } from "vitest";
import { catalogAuthoredFontFamilies } from "../catalogFontUse";

/** ADR-307 — the fonts a document's page nodes write, read without the records. */
const set = <T>(value: T) => ({ kind: "set" as const, value });
const node = (
  id: string,
  fields: Record<string, unknown> = {},
  children: string[] = [],
) => ({
  kind: "node",
  id,
  children,
  props: {},
  visual: {},
  descendantOverrides: [],
  ...fields,
});
const graphOf = (entries: Record<string, unknown>) =>
  ({
    projectId: "project",
    getEntry: (id: string) => entries[id],
  }) as unknown as Parameters<typeof catalogAuthoredFontFamilies>[0];

describe("catalogAuthoredFontFamilies", () => {
  it("is empty when no page node writes a family", () => {
    const graph = graphOf({
      project: { kind: "project", pageIds: ["page"] },
      page: { kind: "page", children: ["body"] },
      body: node("body", { visual: { fontWeight: set(700) } }, ["a"]),
      a: node("a", { visual: { fontFamily: { kind: "remove" } } }),
    });
    expect([...catalogAuthoredFontFamilies(graph)]).toEqual([]);
  });

  it("reads every page: base and breakpoint layers, slot contents, replacements", () => {
    const graph = graphOf({
      project: { kind: "project", pageIds: ["p1", "p2"] },
      p1: { kind: "page", children: ["b1"] },
      p2: { kind: "page", children: ["b2"] },
      b1: node("b1", { visual: { fontFamily: set("Base") } }),
      b2: node("b2", {
        responsive: { mobile: { visual: { fontFamily: set("Mobile") } } },
        descendantOverrides: [
          { kind: "fillSlot", childIds: ["slotted"] },
          { kind: "replace", replacementId: "swapped" },
        ],
      }),
      slotted: node("slotted", { visual: { fontFamily: set("Slotted") } }),
      swapped: node("swapped", { visual: { fontFamily: set("Swapped") } }),
      // A node no page holds is not read.
      stray: node("stray", { visual: { fontFamily: set("Stray") } }),
    });
    expect([...catalogAuthoredFontFamilies(graph)].sort()).toEqual([
      "Base",
      "Mobile",
      "Slotted",
      "Swapped",
    ]);
  });
});
