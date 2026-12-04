import "fake-indexeddb/auto";
import { describe, expect, it, vi } from "vitest";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import {
  GANTT_ID,
  GANTT_TABLE_ID,
} from "../../../../../../packages/shared/src/catalog/document/ganttIdentity";
import {
  insertNodes,
  moveNodes,
  setFields,
  unlockOrigin,
} from "../../../../../../packages/shared/src/catalog/commands";
import type {
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import type { CatalogTextMeasure } from "../compositionRoot";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

const measure: CatalogTextMeasure = (text, font) => ({
  width: text.length * font.fontSize * 0.5,
  exactWidth: text.length * font.fontSize * 0.5,
  minWidth: text.length * font.fontSize * 0.5,
  height: font.fontSize * (font.lineHeight || 1.2),
});

const BODY = "project:node:home-body" as NodeId;
const GANTT = "project:node:gantt-open" as NodeId;

async function placedGantt() {
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:gantt-open",
        name: "Gantt open",
      }),
      await buildCodeCatalogLibrary(),
    ),
    new CatalogStorage(indexedDB, `gantt-open-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1920, height: 1080 },
      autosaveSchedule: () => {},
      textMeasure: measure,
    },
  );
  const entry: NodeEntry = {
    kind: "node",
    id: GANTT,
    definitionId: GANTT_ID,
    children: [],
    props: {},
    visual: {},
    sizing: {},
    descendantOverrides: [],
  };
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: BODY },
      entries: [entry],
      rootIds: [GANTT],
      newId: workspace.newId,
    }),
  );
  return workspace;
}

/**
 * ADR-334 × ADR-332 — a saved Open shows its dialog's first state on Canvas. The Gantt root owns
 * the task editor (its first task), and the add-task trigger is found by its button's `addTask`
 * slot (a new task) wherever it sits outside the Table — not by the origin's template id. The
 * same for a locked origin and an unlocked one (the Gantt's · the Table's).
 */
describe("Gantt dialogs saved Open", () => {
  for (const variant of [
    "locked",
    GANTT_ID,
    GANTT_TABLE_ID,
    "moved add-task",
  ] as const)
    it(`projects the editor's first task and a new task (${variant})`, async () => {
      const workspace = await placedGantt();
      const root = workspace.root;
      const records = () => [...root.canvasInputs.values()];
      const triggerOf = () =>
        records().find(
          (n) =>
            root.typeOf(n) === "DialogTrigger" &&
            n.children.some(
              (id) => root.canvasInputs.get(id)?.props.slot === "addTask",
            ),
        );
      if (variant === GANTT_ID || variant === GANTT_TABLE_ID)
        workspace.execute(
          unlockOrigin({ definitionId: variant, newId: workspace.newId }),
        );
      if (variant === "moved add-task") {
        // (Out of the toolbar, straight into the Gantt's parts — its origin root's `Parts` slot.)
        const target = workspace.itemOfRecord(triggerOf()!.id)!.target;
        const entry = workspace.runtime.graph.getEntry(GANTT);
        const parts =
          entry?.kind === "node"
            ? entry.descendantOverrides.find(
                (item) =>
                  item.kind === "fillSlot" &&
                  item.address.templatePath.length === 1,
              )
            : undefined;
        expect(target.kind).toBe("node");
        workspace.execute(
          moveNodes({
            ids: [target.kind === "node" ? target.id : ("" as NodeId)],
            parent: {
              kind: "descendant",
              ownerId: GANTT,
              address: parts!.address,
            },
            newId: workspace.newId,
          }),
        );
      }
      const trigger = triggerOf()!;
      expect(trigger).toBeDefined();
      const gantt = records().find((n) => root.typeOf(n) === "Gantt")!;
      if (variant === "moved add-task")
        expect(gantt.children).toContain(trigger.id);
      else expect(gantt.children).not.toContain(trigger.id);
      // (The editor composite's record is its Modal — the template root.)
      const editor = gantt.children
        .map((id) => root.canvasInputs.get(id)!)
        .find((n) => root.typeOf(n) === "Modal")!;
      expect(editor).toBeDefined();
      const open = (id: string) =>
        workspace.execute(
          setFields({
            targets: [workspace.positionOfRecord(id)!.target],
            props: { isOpen: { kind: "set", value: true } },
          }),
        );
      const props = (id: string) => root.canvasInputs.get(id)!.props;
      // (One at a time: the add-task trigger re-resolved alone — its children left out — and then,
      //  the sample module loaded, the editor re-resolved alone — its Table left out of the body.)
      open(trigger.id);
      await vi.waitFor(() =>
        expect(props(trigger.id).catalogDialogTarget).toBe("create"),
      );
      open(editor.id);
      await vi.waitFor(() =>
        expect(String(props(editor.id).catalogDialogTarget ?? "")).toMatch(
          /\S/,
        ),
      );
      expect(props(editor.id).catalogDialogTarget).not.toBe("create");
      // (The modal's parts take the sample by their part name — its error message hidden: the
      //  part prefix maps an unlocked copy back to the origin's part.)
      const below = (id: string): string[] =>
        root.canvasInputs
          .get(id)!
          .children.flatMap((child) => [child, ...below(child)]);
      expect(
        below(trigger.id).filter(
          (id) => props(id).catalogDialogHidden === true,
        ).length,
      ).toBeGreaterThan(0);
      // (Loaded, neither is left with the placeholder of the first pass.)
      expect(props(trigger.id).catalogDialogUnavailable).toBeUndefined();
      expect(props(editor.id).catalogDialogUnavailable).toBeUndefined();
    });
});
