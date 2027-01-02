/**
 * ADR-359 Phase 2 (§3.7) — who a value comes from, over any order of edits.
 *
 * Model: an instance shows its own value; else the project's default for its origin; else what the
 * library gives. Panel, Canvas and DOM say the same, and a graph opened from the export says what
 * the live one does. Unlocking the Library changes nothing; an edit of an unlocked origin's copy root
 * is that default.
 */
import "fake-indexeddb/auto";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  openAdr296,
  type Adr296Harness,
} from "@/preview/catalog/__tests__/support/adr296Harness";
import {
  setFields,
  setLibraryDefault,
  unlockOrigins,
} from "../../../../../../packages/shared/src/catalog/commands";
import { createCatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import type {
  AuthoredValue,
  LibraryDefinitionId,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { readPropSource } from "../../../../../../packages/shared/src/catalog/resolution/fieldSource";
import { catalogEditContract } from "../editContract";
import { catalogOriginEditCommand } from "../originView";
import { catalogPaletteDefinitionId } from "../paletteInsert";
import { CatalogStorage } from "../storage";
import { catalogThemeState } from "../theme";
import { CatalogWorkspace } from "../workspace";
import { NullLayoutEngine } from "../nullLayoutEngine";

/** Keys a root holds in each way: bound to it, written literally, not written at all. */
const CASES = [
  ["Button", "size", ["S", "M", "L"]],
  ["Button", "isDisabled", [true, false]],
  ["Button", "variant", ["primary", "secondary"]],
  ["ToggleButton", "isQuiet", [true, false]],
  ["TextField", "type", ["text", "email"]],
  ["ActionButton", "staticColor", ["auto", "white"]],
  ["AssetCard", "size", ["S", "M", "L"]],
  ["Carousel", "showIndicators", [true, false]],
] as const;

type Op =
  | { kind: "default"; value: number; onLibraryPage: boolean }
  | { kind: "state"; node: 0 | 1; value: number }
  | { kind: "reset"; node: 0 | 1 }
  | { kind: "unlock" }
  | { kind: "editCopy"; value: number }
  | { kind: "undo" }
  | { kind: "redo" };

const index = fc.nat({ max: 2 });
const node = fc.constantFrom(0 as const, 1 as const);
const op: fc.Arbitrary<Op> = fc.oneof(
  fc.record({
    kind: fc.constant("default" as const),
    value: index,
    onLibraryPage: fc.boolean(),
  }),
  fc.record({ kind: fc.constant("state" as const), node, value: index }),
  fc.record({ kind: fc.constant("reset" as const), node }),
  fc.record({ kind: fc.constant("unlock" as const) }),
  fc.record({ kind: fc.constant("editCopy" as const), value: index }),
  fc.record({ kind: fc.constant("undo" as const) }),
  fc.record({ kind: fc.constant("redo" as const) }),
);

interface State {
  project?: AuthoredValue;
  own: [AuthoredValue?, AuthoredValue?];
  unlocked: boolean;
}

const json = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

function shownBy(workspace: CatalogWorkspace, id: NodeId, key: string) {
  const record = workspace.recordsOfNode(id)[0]!;
  return {
    panel: catalogEditContract(workspace.runtime.graph, workspace.readModel, {
      kind: "node",
      id,
    }).fields.find((field) => field.key === key && field.origin === "semantic")
      ?.currentValue,
    canvas: workspace.root.canvasInputs.get(record)?.props[key],
    dom: workspace.root.domInputs.get(record)?.props[key],
  };
}

/** Which positions the element draws (a default may decide presence — `showIndicators`). */
function positionsOf(workspace: CatalogWorkspace, id: NodeId): string[] {
  const walk = (record: string): string[] => {
    const input = workspace.root.canvasInputs.get(record)!;
    return [input.sourceId, ...input.children.flatMap(walk)];
  };
  // (An unlocked copy's ids are the graph's own: the count and the library ids are what compare.)
  return walk(workspace.recordsOfNode(id)[0]!);
}

const reopened = (h: Adr296Harness) =>
  new CatalogWorkspace(
    createCatalogGraph(json(h.graph().exportDocument()), h.library),
    new CatalogStorage(indexedDB, `adr359-inherit-${Math.random()}`),
    {
      engine: new NullLayoutEngine(),
      viewport: { width: 1000, height: 800 },
      autosaveSchedule: () => {},
      theme: catalogThemeState,
    },
  );

describe("ADR-359 — an origin's value and an instance's own", () => {
  for (const [type, key, values] of CASES) {
    it(`${type}.${key}`, async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.array(op, { minLength: 1, maxLength: 8 }),
          async (ops) => {
            const h = await openAdr296();
            try {
              const origin = catalogPaletteDefinitionId(h.library, type);
              const nodes = [h.add(type), h.add(type)] as const;
              const rest = shownBy(h.workspace, nodes[0], key).panel;
              let now: State = { own: [], unlocked: false };
              const past: State[] = [];
              let future: State[] = [];
              const step = (next: State) => {
                past.push(now);
                future = [];
                now = next;
              };
              const pick = (at: number) => values[at % values.length]!;
              const copyRoot = () =>
                h.graph().getDefinitionOverride(origin as LibraryDefinitionId)
                  ?.templateRootId;
              for (const item of ops) {
                if (item.kind === "default") {
                  const value = pick(item.value);
                  if (now.project === value) continue;
                  const command = setLibraryDefault({
                    definitionId: origin as LibraryDefinitionId,
                    scope: "defaults",
                    key,
                    write: { kind: "set", value },
                    newId: h.workspace.newId,
                  });
                  h.run(
                    item.onLibraryPage
                      ? catalogOriginEditCommand(
                          h.graph(),
                          command,
                          h.workspace.newId,
                        )
                      : command,
                  );
                  step({ ...now, project: value });
                } else if (item.kind === "state") {
                  const value = pick(item.value);
                  if (now.own[item.node] === value) continue;
                  h.declare(nodes[item.node], { [key]: value });
                  const own = [...now.own] as State["own"];
                  own[item.node] = value;
                  step({ ...now, own });
                } else if (item.kind === "reset") {
                  if (now.own[item.node] === undefined) continue;
                  h.run(
                    setFields({
                      targets: [{ kind: "node", id: nodes[item.node] }],
                      props: { [key]: { kind: "remove" } },
                    }),
                  );
                  const own = [...now.own] as State["own"];
                  own[item.node] = undefined;
                  step({ ...now, own });
                } else if (item.kind === "unlock") {
                  if (now.unlocked) continue;
                  h.run(
                    unlockOrigins({
                      newId: h.workspace.newId,
                      definitionIds: [origin as LibraryDefinitionId],
                    }),
                  );
                  step({ ...now, unlocked: true });
                } else if (item.kind === "editCopy") {
                  const root = copyRoot();
                  if (!root) continue;
                  const value = pick(item.value);
                  if (now.project === value) continue;
                  h.run(
                    catalogOriginEditCommand(
                      h.graph(),
                      setFields({
                        targets: [{ kind: "node", id: root }],
                        props: { [key]: { kind: "set", value } },
                      }),
                      h.workspace.newId,
                    ),
                  );
                  step({ ...now, project: value });
                } else if (item.kind === "undo") {
                  if (!past.length) continue;
                  h.workspace.undo();
                  future.push(now);
                  now = past.pop()!;
                } else {
                  if (!future.length) continue;
                  h.workspace.redo();
                  past.push(now);
                  now = future.pop()!;
                }
                const again = reopened(h);
                try {
                  nodes.forEach((id, at) => {
                    const expected = now.own[at] ?? now.project ?? rest;
                    const shown = shownBy(h.workspace, id, key);
                    expect(shown.panel).toEqual(expected);
                    // (A consumer that holds no such prop draws the type's own resting value.)
                    for (const side of [shown.canvas, shown.dom])
                      if (side !== undefined) expect(side).toEqual(expected);
                      else expect(expected).toEqual(rest);
                    expect(shownBy(again, id, key)).toEqual(shown);
                    expect(positionsOf(h.workspace, id)).toEqual(
                      positionsOf(again, id),
                    );
                  });
                  const root = copyRoot();
                  if (root)
                    expect(
                      readPropSource(h.graph(), { kind: "node", id: root }, key)
                        .value ?? rest,
                    ).toEqual(now.project ?? rest);
                } finally {
                  again.dispose();
                }
              }
            } finally {
              h.workspace.dispose();
            }
          },
        ),
        {
          numRuns: 25,
          // (The default turned back after an unlock aborted the step — ADR-359 Phase 2 review.)
          examples: [
            [
              [
                { kind: "default", value: 0, onLibraryPage: false },
                { kind: "unlock" },
                { kind: "default", value: 1, onLibraryPage: false },
              ],
            ],
          ],
        },
      );
    });
  }

  // (A copy root left with its own value — an edit made before the Library page kept such values as
  //  the origin's default: the default written next is what shows, on either path.)
  for (const [type, key, stale, value] of [
    ["InlineAlert", "variant", "negative", "positive"],
    ["Button", "size", "S", "L"],
    ["Carousel", "showIndicators", true, false],
  ] as const) {
    it(`${type}.${key}: a Library page default over a copy's own value`, async () => {
      const h = await openAdr296();
      try {
        const origin = catalogPaletteDefinitionId(
          h.library,
          type,
        ) as LibraryDefinitionId;
        const id = h.add(type);
        h.run(
          unlockOrigins({
            newId: h.workspace.newId,
            definitionIds: [origin],
          }),
        );
        const root = h.graph().getDefinitionOverride(origin)!.templateRootId!;
        h.run(
          setFields({
            targets: [{ kind: "node", id: root }],
            props: { [key]: { kind: "set", value: stale } },
          }),
        );
        h.run(
          catalogOriginEditCommand(
            h.graph(),
            setLibraryDefault({
              definitionId: origin,
              scope: "defaults",
              key,
              write: { kind: "set", value },
              newId: h.workspace.newId,
            }),
            h.workspace.newId,
          ),
        );
        expect(shownBy(h.workspace, id, key).panel).toEqual(value);
        expect(
          readPropSource(h.graph(), { kind: "node", id: root }, key).value,
        ).toEqual(value);
      } finally {
        h.workspace.dispose();
      }
    });
  }
});
