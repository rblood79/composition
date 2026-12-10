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
  setDataEntries,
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
import { CatalogCanvasScene } from "../canvasScene";
import { catalogBindingRef } from "../dataBinding";
import { catalogBindingCommand } from "../dataBindingCommand";
import { catalogOverlayDescriptor } from "../../../../../../packages/shared/src/catalog/runtime/overlayLayout";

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

describe("Gantt in a Korean site", () => {
  it("reads its tasks' dates whatever the column headers say", async () => {
    const language = vi
      .spyOn(navigator, "language", "get")
      .mockReturnValue("ko-KR");
    try {
      const workspace = await placedGantt();
      const root = workspace.root;
      const table = [...root.canvasInputs.values()].find(
        (n) => root.typeOf(n) === "Table",
      )!;
      const { rows } = JSON.parse(String(table.props.catalogTimelineSource));
      expect(
        rows.find((task: { key: string }) => task.key === "brief"),
      ).toMatchObject({ title: "Project brief", start: "2026-11-23" });
    } finally {
      language.mockRestore();
    }
  });
});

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
        below(trigger.id).filter((id) => props(id).catalogDialogHidden === true)
          .length,
      ).toBeGreaterThan(0);
      // (Its parts too, the sample's code already loaded by the trigger — the task's title, a
      //  date-only task's all-day Switch on by value.)
      const part = (name: string) =>
        below(editor.id)
          .map((id) => root.canvasInputs.get(id)!)
          .find((n) => n.sourceId.endsWith(`__${name}`))!;
      await vi.waitFor(() =>
        expect(part("title").props.value).toBe("Project brief"),
      );
      const allDay = part("allDay");
      expect([allDay.props.isSelected, allDay.displayState]).toEqual([
        true,
        undefined,
      ]);
      // (A task with a range: its start · end, not the single date.)
      expect(
        ["date", "start", "end"].map(
          (name) => part(name).props.catalogDialogHidden,
        ),
      ).toEqual([true, false, false]);
      // (Loaded, neither is left with the placeholder of the first pass.)
      expect(props(trigger.id).catalogDialogUnavailable).toBeUndefined();
      expect(props(editor.id).catalogDialogUnavailable).toBeUndefined();
    });
});

/**
 * 사용자 보고 2026-12-05 — the Add task dialog saved Open with its Parent task Select Open: Canvas
 * drew the Select origin's sample items (Aardvark …) at a place left of the field by the toolbar
 * trigger's offset. The list is the DOM's choices (`GanttAddTaskOrigin`) under its field.
 */
describe("Gantt Add task — the Parent task Select saved Open", () => {
  async function openParent(flat = false) {
    const workspace = await placedGantt();
    if (flat) {
      // (Tasks with no parent field: no task can take a new one under it — the DOM drops the field.)
      workspace.execute(
        setDataEntries({
          puts: [
            {
              kind: "collection",
              id: "data:collection:flat",
              name: "Flat",
              schema: ["id", "name", "begin", "end"].map((key) => ({
                id: "f-" + key,
                key,
                type: key === "begin" || key === "end" ? "date" : "string",
              })),
              useMockData: true,
              mockData: [
                { id: "a", name: "A", begin: "2026-11-23", end: "2026-11-25" },
              ],
            },
          ] as never,
        }),
      );
      workspace.execute(
        catalogBindingCommand(
          [{ kind: "node", id: GANTT }],
          catalogBindingRef({
            source: "dataTable",
            collectionId: "flat",
            name: "Flat",
            fieldMap: {
              value: "f-id",
              title: "f-name",
              start: "f-begin",
              end: "f-end",
            },
          })!,
        ),
      );
    }
    const root = workspace.root;
    const records = () => [...root.canvasInputs.values()];
    const open = (id: string) =>
      workspace.execute(
        setFields({
          targets: [workspace.positionOfRecord(id)!.target],
          props: { isOpen: { kind: "set", value: true } },
        }),
      );
    const trigger = records().find(
      (n) =>
        root.typeOf(n) === "DialogTrigger" &&
        n.children.some(
          (id) => root.canvasInputs.get(id)?.props.slot === "addTask",
        ),
    )!;
    open(trigger.id);
    await vi.waitFor(() =>
      expect(root.canvasInputs.get(trigger.id)!.props.catalogDialogTarget).toBe(
        "create",
      ),
    );
    const select = () =>
      records().find(
        (n) =>
          root.typeOf(n) === "Select" && /Parent/.test(String(n.props.label)),
      )!;
    open(select().id);
    const popover = () =>
      select()
        .children.map((id) => root.canvasInputs.get(id)!)
        .find((n) => root.typeOf(n) === "Popover")!;
    return { workspace, root, select, popover };
  }

  it("lists 「Top level」 and the tasks, not the Select origin's sample items", async () => {
    const { root, select, popover } = await openParent();
    const below = (id: string): string[] =>
      root.canvasInputs
        .get(id)!
        .children.flatMap((child) => [child, ...below(child)]);
    const items = below(popover().id)
      .map((id) => root.canvasInputs.get(id)!)
      .filter((n) => root.typeOf(n) === "ListBoxItem");
    const labels = items.map((item) =>
      below(item.id)
        .map((id) => root.canvasInputs.get(id)!)
        .filter((n) => n.props.slot === "label")
        .map((n) => String(n.props.children))
        .join(""),
    );
    // (The DOM's list: 「Top level」, then every task a new one may go under — each once.)
    expect(labels).toEqual([
      "Top level",
      "Planning",
      "Project brief",
      "Scope review",
      "Design",
      "Wireframes",
      "Visual design",
      "Review",
    ]);
    expect(new Set(items.map((item) => item.id)).size).toBe(items.length);
    for (const sample of ["Aardvark", "Cat", "Dog", "Kangaroo"])
      expect(labels).not.toContain(sample);
    expect(items.map((item) => item.props.id)[0]).toBe("root");
    // (The field shows the DOM's start — 「Top level」 chosen.)
    expect(select().props.value).toBe("root");
    const value = below(select().id)
      .map((id) => root.canvasInputs.get(id)!)
      .find((n) => root.typeOf(n) === "SelectValue")!;
    expect(value.props.children).toBe("Top level");
  });

  it("drops the field when no task can take a new one under it (no parent field — the DOM's)", async () => {
    const { select } = await openParent(true);
    expect(select().props.catalogDialogHidden).toBe(true);
  });

  it("places the list under its field (the Modal's trigger is offset in the toolbar)", async () => {
    const { root, popover } = await openParent();
    const pop = popover();
    const descriptor = catalogOverlayDescriptor(
      pop,
      (id) => root.canvasInputs.get(id),
      root.typeOf,
    )!;
    const scene = new CatalogCanvasScene(root);
    try {
      const anchor = scene.stream.boundsMap.get(descriptor.anchor!.id)!;
      const list = scene.stream.boundsMap.get(pop.id)!;
      // (S2 Picker — `bottom start`: the list's start edge is the field's, just below it.)
      expect(Math.abs(list.x - anchor.x)).toBeLessThan(1);
      expect(list.y).toBeGreaterThanOrEqual(anchor.y + anchor.height);
      expect(list.y - (anchor.y + anchor.height)).toBeLessThan(16);
    } finally {
      scene.dispose();
    }
  });
});
