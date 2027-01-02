/**
 * ADR-359 Phase 3 (I5 · I9) — a closed list refuses a new unlisted value and keeps an old one.
 * What must not be refused: anything the builder itself writes (every palette component placed,
 * duplicated, detached) and anything a document already holds.
 */
import "fake-indexeddb/auto";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { openAdr296 } from "@/preview/catalog/__tests__/support/adr296Harness";
import { getPaletteItems } from "../../panels/components/paletteItems";
import {
  copyNodes,
  duplicateNodes,
  duplicatePage,
  pasteNodes,
  removeTargets,
  setFields,
} from "../../../../../../packages/shared/src/catalog/commands";
import { detachInstances } from "../../../../../../packages/shared/src/catalog/commands/components";
import type {
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { catalogClosedChoices } from "../newValueCheck";

const set = <T>(value: T) => ({ kind: "set" as const, value });
const code = (run: () => unknown) => {
  try {
    run();
    return "ok";
  } catch (error) {
    return (error as { code?: string }).code ?? (error as Error).message;
  }
};

describe("ADR-359 — new values of closed lists", () => {
  it("places, duplicates and detaches every palette component", async () => {
    const h = await openAdr296();
    const refused: string[] = [];
    try {
      const types = [
        ...new Set(
          getPaletteItems()
            .filter((item) => !item.libraryOnly && !item.layoutOnly)
            .map((item) => item.componentType ?? item.type),
        ),
      ];
      expect(types.length).toBeGreaterThan(90);
      for (const type of types) {
        let id: NodeId | undefined;
        const placed = code(() => (id = h.add(type)));
        if (placed.startsWith("VALUE_")) refused.push(`${type}: ${placed}`);
        if (!id) continue;
        for (const [step, command] of [
          [
            "duplicate",
            duplicateNodes({ ids: [id], newId: h.workspace.newId }),
          ],
          ["detach", detachInstances({ ids: [id], newId: h.workspace.newId })],
        ] as const) {
          const result = code(() => h.workspace.execute(command));
          if (result.startsWith("VALUE_"))
            refused.push(`${type} ${step}: ${result}`);
        }
      }
      expect(refused).toEqual([]);
    } finally {
      h.workspace.dispose();
    }
  }, 300_000);

  it("moves a value it holds: a detach, cut and paste of an old one", async () => {
    const h = await openAdr296();
    try {
      const listed = h.add("Button");
      h.declare(listed, { size: "XL" });
      expect(
        code(() =>
          h.workspace.execute(
            detachInstances({ ids: [listed], newId: h.workspace.newId }),
          ),
        ),
      ).toBe("ok");
      const button = h.add("Button");
      // (An old value, as a stored file holds it.)
      h.workspace.root.execute(
        setFields({
          targets: [{ kind: "node", id: button }],
          props: { size: set("XXL") },
        }),
      );
      const clipboard = copyNodes(h.graph(), [button]);
      h.workspace.execute(
        removeTargets({ targets: [{ kind: "node", id: button }] }),
      );
      const paste = (from: typeof clipboard) =>
        pasteNodes({
          clipboard: from,
          parent: { kind: "node", id: "project:node:home-body" as NodeId },
          newId: h.workspace.newId,
        });
      expect(
        code(() =>
          h.workspace.execute(
            paste({
              ...clipboard,
              sourceProjectId: "project:project:other" as never,
            }),
          ),
        ),
      ).toBe("VALUE_NOT_LISTED");
      expect(code(() => h.workspace.execute(paste(clipboard)))).toBe("ok");
      // (The page that holds the old value is copied whole.)
      expect(
        code(() =>
          h.workspace.execute(
            duplicatePage({
              id: "project:page:home" as never,
              route: "/copy",
              name: "Copy",
              newId: h.workspace.newId,
            }),
          ),
        ),
      ).toBe("ok");
    } finally {
      h.workspace.dispose();
    }
  });

  it("takes a listed value, refuses another and writes nothing", async () => {
    const h = await openAdr296();
    try {
      const button = h.add("Button");
      const definition = (h.graph().getEntry(button) as NodeEntry).definitionId;
      const keys = ["variant", "size", "fillStyle", "staticColor", "type"];
      fc.assert(
        fc.property(
          fc.constantFrom(...keys),
          fc.oneof(
            fc
              .string({ minLength: 1, maxLength: 8 })
              .filter((v) => !v.includes("{")),
            fc.constantFrom("XXL", "huge", "primary", "M", "submit"),
          ),
          (key, value) => {
            const choices = catalogClosedChoices(
              h.graph().commandReader,
              definition,
              key,
            )!;
            const before = JSON.stringify(h.graph().exportDocument().entries);
            const result = code(() =>
              h.workspace.execute(
                setFields({
                  targets: [{ kind: "node", id: button }],
                  props: { [key]: set(value) },
                }),
              ),
            );
            if (choices.has(value)) expect(result).not.toBe("VALUE_NOT_LISTED");
            else {
              expect(result).not.toBe("ok");
              expect(JSON.stringify(h.graph().exportDocument().entries)).toBe(
                before,
              );
            }
          },
        ),
        { numRuns: 60 },
      );
    } finally {
      h.workspace.dispose();
    }
  });
});
