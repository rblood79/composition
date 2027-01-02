/**
 * ADR-359 Phase 2 — every key of every placed origin: after a project default is written (and
 * written again), the live graph draws the same records as the one opened from its export. An
 * instance resolved on its own record kept the parts bound to the key on the first value.
 */
import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import {
  openAdr296,
  type Adr296Harness,
} from "@/preview/catalog/__tests__/support/adr296Harness";
import {
  pushInstanceOverrides,
  resetOrigins,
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

const json = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const reopened = (h: Adr296Harness) =>
  new CatalogWorkspace(
    createCatalogGraph(json(h.graph().exportDocument()), h.library),
    new CatalogStorage(indexedDB, `sweep-${Math.random()}`),
    {
      engine: new NullLayoutEngine(),
      viewport: { width: 1000, height: 800 },
      autosaveSchedule: () => {},
      theme: catalogThemeState,
    },
  );
const tree = (workspace: CatalogWorkspace, id: NodeId) => {
  const walk = (record: string): string[] => {
    const input = workspace.root.canvasInputs.get(record)!;
    const lib = input.sourceId.startsWith("lib:") ? input.sourceId : "node";
    return [
      `${lib} ${JSON.stringify(input.props, Object.keys(input.props).sort())}`,
      ...input.children.flatMap(walk),
    ];
  };
  return walk(workspace.recordsOfNode(id)[0]!);
};

describe("ADR-359 — a project default draws what the reopened graph draws", () => {
  it("every origin key", async () => {
    const out: string[] = [];
    const h0 = await openAdr296();
    const types = [...h0.library.definitions.values()]
      .filter(
        (d) =>
          d.id.startsWith("lib:definition:origin-") || d.id.startsWith("lib:"),
      )
      .map((d) => d.name);
    h0.workspace.dispose();
    let cases = 0;
    for (const type of [...new Set(types)]) {
      let definitionId: LibraryDefinitionId;
      const h = await openAdr296();
      try {
        let id: NodeId;
        try {
          definitionId = catalogPaletteDefinitionId(
            h.library,
            type,
          ) as LibraryDefinitionId;
          id = h.add(type);
        } catch {
          continue;
        }
        const compare = (label: string, node: NodeId) => {
          const again = reopened(h);
          try {
            const live = tree(h.workspace, node);
            const fresh = tree(again, node);
            if (JSON.stringify(live) !== JSON.stringify(fresh)) {
              const at = live.findIndex((line, i) => line !== fresh[i]);
              out.push(
                `${label} DIFF ${live.length}/${fresh.length} @${at} ${live[at]?.slice(0, 80)} || ${fresh[at]?.slice(0, 80)}`,
              );
            }
          } finally {
            again.dispose();
          }
        };
        const definition = h.library.definitions.get(definitionId)!;
        const fields = catalogEditContract(h.graph(), h.workspace.readModel, {
          kind: "node",
          id,
        }).fields;
        for (const [key, valueType] of Object.entries(definition.accepts)) {
          const field = fields.find(
            (f) => f.key === key && f.origin === "semantic",
          );
          const options = (
            field?.options as { value: unknown }[] | undefined
          )?.map((o) => o.value);
          const values: unknown[] = options?.length
            ? options
            : valueType === "boolean"
              ? [true, false]
              : valueType === "number"
                ? [1, 3]
                : valueType === "string"
                  ? ["2027-03-05", "x"]
                  : [];
          for (const value of values.slice(0, 4)) {
            cases++;
            try {
              h.run(
                setLibraryDefault({
                  definitionId,
                  scope: "defaults",
                  key,
                  write: { kind: "set", value: value as never },
                  newId: h.workspace.newId,
                }),
              );
            } catch (e) {
              out.push(
                `${type}.${key}=${String(value)} THROW ${(e as Error).message.slice(0, 70)}`,
              );
              continue;
            }
            compare(`${type}.${key}=${String(value)}`, id);
          }
          // (Taken back, and brought back — the other directions of the same write.)
          if (!values.length) continue;
          h.run(
            setLibraryDefault({
              definitionId,
              scope: "defaults",
              key,
              write: { kind: "remove" },
              newId: h.workspace.newId,
            }),
          );
          compare(`${type}.${key} removed`, id);
          h.workspace.undo();
          compare(`${type}.${key} undone`, id);
          h.workspace.redo();
          compare(`${type}.${key} redone`, id);
        }
      } finally {
        h.workspace.dispose();
      }
    }
    expect(cases).toBeGreaterThan(800);
    expect(out).toEqual([]);
  }, 600000);

  // (The other writers of a default: 「Push changes to component」 and the Library page's reset.)
  it("a push of an instance's values, then the reset of the origins", async () => {
    const h = await openAdr296();
    try {
      const origin = catalogPaletteDefinitionId(
        h.library,
        "Button",
      ) as LibraryDefinitionId;
      const from = h.add("Button");
      const other = h.add("Button");
      const same = () => {
        const again = reopened(h);
        try {
          expect(tree(h.workspace, other)).toEqual(tree(again, other));
        } finally {
          again.dispose();
        }
        return tree(h.workspace, other).join("\n");
      };
      h.run(
        unlockOrigins({ newId: h.workspace.newId, definitionIds: [origin] }),
      );
      const rest = same();
      // (A value the copy root holds of its own — a push gives it up: `copyRootRestore`.)
      h.run(
        setFields({
          targets: [
            {
              kind: "node",
              id: h.graph().getDefinitionOverride(origin)!.templateRootId!,
            },
          ],
          props: { size: { kind: "set", value: "S" } },
        }),
      );
      expect(same()).toContain('"size":"S"');
      for (const size of ["L", "XL"]) {
        h.declare(from, { size });
        h.run(pushInstanceOverrides({ id: from, newId: h.workspace.newId }));
        expect(same()).toContain(`"size":"${size}"`);
      }
      h.run(resetOrigins());
      expect(same()).not.toContain('"size":"XL"');
      expect(tree(h.workspace, other)).toHaveLength(rest.split("\n").length);
    } finally {
      h.workspace.dispose();
    }
  });
});
