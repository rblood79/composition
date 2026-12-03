/**
 * 고친 버그를 속성으로 — Reset all (ADR-262).
 *
 * - e371fbd83 (review Round 3 m1): resetInstance 가 시작 시점의 교체 (swap) 목록만 돌아, 바깥
 *   교체를 되접으며 instance 로 옮겨 온 안쪽 교체가 남았다.
 *   → 교체 · 안쪽 교체를 어떤 순서 · 깊이로 쌓아도 Reset all 뒤의 instance 는 새 instance 와 같게
 *     그려지고 교체가 하나도 남지 않으며, 그 한 step 의 undo 는 문서를 그대로 되돌린다.
 *
 * Card.icon (Star | Heart) > Glyph (A | B) — `instanceOverrides.test.ts` 「folds a swap the outer
 * fold-back exposes」 와 같은 정의.
 */
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import type {
  BreakpointName,
  DefinitionEntry,
  NodeEntry,
  NodeId,
} from "../../document/types";
import {
  resolveCatalogNode,
  type ResolvedCatalogNode,
} from "../../resolution/resolver";
import { resetInstance } from "../instanceOverrides";
import { setInstanceProperty } from "../instanceProperty";
import { addComponentProperty } from "../properties";
import { allocator, graphOf, node, run, snapshot, text, undo } from "./fixture";

const id = (name: string) => `project:node:${name}` as NodeId;
const defId = (name: string) =>
  `project:definition:${name}` as DefinitionEntry["id"];
const definition = (name: string, root: string): DefinitionEntry => ({
  kind: "definition",
  id: defId(name),
  name,
  mode: "composite",
  accepts: {},
  defaults: {},
  stateRules: {},
  visual: {},
  templateRootId: id(root) as DefinitionEntry["templateRootId"],
});

const shown = (record: ResolvedCatalogNode): unknown => ({
  definitionId: record.definitionId,
  props: record.props,
  visual: record.visual,
  children: record.children.map(shown),
});
const BREAKPOINTS: readonly BreakpointName[] = ["desktop", "tablet", "mobile"];
const displays = (graph: ReturnType<typeof graphOf>, owner: NodeId) =>
  BREAKPOINTS.map((bp) =>
    resolveCatalogNode(graph, owner, undefined, undefined, bp).children.map(
      shown,
    ),
  );

function scene() {
  const graph = graphOf(
    [
      text("a", "A"),
      text("b", "B"),
      node("star", "lib:definition:section", { children: [id("sGlyph")] }),
      node("sGlyph", defId("A"), { name: "Glyph" }),
      node("heart", "lib:definition:section", { children: [id("hGlyph")] }),
      node("hGlyph", defId("A"), { name: "Glyph" }),
      node("card", "lib:definition:section", { children: [id("icon")] }),
      node("icon", defId("Star")),
      node("ci", defId("Card")),
      node("cj", defId("Card")),
    ],
    ["ci", "cj"],
    [
      definition("A", "a"),
      definition("B", "b"),
      definition("Star", "star"),
      definition("Heart", "heart"),
      definition("Card", "card"),
    ],
  );
  for (const [name, target, key] of [
    ["Card", "icon", "icon"],
    ["Heart", "hGlyph", "glyph"],
    ["Star", "sGlyph", "glyph"],
  ] as const)
    run(
      graph,
      addComponentProperty({
        definitionId: defId(name),
        key,
        name: key,
        kind: "instance",
        target: { id: id(target) },
      }),
    );
  return graph;
}

type Step =
  { kind: "icon"; to: "Star" | "Heart" } | { kind: "glyph"; to: "A" | "B" };
const step: fc.Arbitrary<Step> = fc.oneof(
  fc.record({
    kind: fc.constant("icon" as const),
    to: fc.constantFrom("Star" as const, "Heart" as const),
  }),
  fc.record({
    kind: fc.constant("glyph" as const),
    to: fc.constantFrom("A" as const, "B" as const),
  }),
);

describe("Reset all — no swap survives, at any depth (e371fbd83)", () => {
  it("any stack of outer · inner swaps resets to a fresh instance, and its undo restores", () => {
    fc.assert(
      fc.property(fc.array(step, { minLength: 1, maxLength: 6 }), (steps) => {
        const graph = scene();
        const ci = id("ci");
        const fresh = displays(graph, id("cj"));
        const newId = allocator();
        /** A swap to what is already there is no change (the transaction refuses an empty step). */
        const apply = (command: Parameters<typeof run>[1]) => {
          try {
            run(graph, command);
          } catch (error) {
            if ((error as { code?: string }).code !== "EMPTY_TRANSACTION")
              throw error;
          }
        };
        for (const s of steps) {
          const outer = (
            graph.getEntry(ci) as NodeEntry
          ).descendantOverrides.find(
            (item) =>
              item.kind === "replace" &&
              [defId("Star"), defId("Heart")].some(
                (outerId) =>
                  outerId ===
                  (graph.getEntry(item.replacementId) as NodeEntry)
                    .definitionId,
              ),
          );
          if (s.kind === "icon")
            apply(
              setInstanceProperty({
                ownerId: ci,
                instances: [ci],
                key: "icon",
                definitionId: defId(s.to),
                newId,
              }),
            );
          else if (outer?.kind === "replace")
            // The glyph swap lives on the outer replacement (a Star · Heart instance of its own).
            apply(
              setInstanceProperty({
                ownerId: outer.replacementId,
                instances: [outer.replacementId],
                key: "glyph",
                definitionId: defId(s.to),
                newId,
              }),
            );
        }
        if (
          (graph.getEntry(ci) as NodeEntry).descendantOverrides.length === 0
        ) {
          expect(displays(graph, ci)).toEqual(fresh);
          return;
        }
        const start = snapshot(graph);
        const { result } = run(graph, resetInstance({ id: ci }));
        expect((graph.getEntry(ci) as NodeEntry).descendantOverrides).toEqual(
          [],
        );
        expect(displays(graph, ci)).toEqual(fresh);
        undo(graph, result.inverse);
        expect(snapshot(graph)).toBe(start);
      }),
      { numRuns: 150 },
    );
  });
});
