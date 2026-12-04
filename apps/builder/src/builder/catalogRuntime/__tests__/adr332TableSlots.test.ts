// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { dialogPrototypeLibrary } from "../../../../scripts/adr332PrototypeLibrary";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { catalogPartSource } from "../../../../../../packages/shared/src/catalog/document/originFork";
import {
  duplicateNodes,
  moveNodes,
  insertNodes,
  insertTableColumns,
  removeTargets,
  setWholeField,
  unlockOrigin,
  setFields,
} from "../../../../../../packages/shared/src/catalog/commands";
import type {
  CatalogLibrary,
  EntryId,
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { newCatalogProjectDocument } from "../project";
import { CatalogWorkspace } from "../workspace";
import { CatalogStorage } from "../storage";
import { countedNodeLayoutEngine } from "./support/nodeLayoutEngine";

const TABLE = "lib:definition:origin-component-table";
const GANTT = "lib:definition:origin-component-gantt";

async function open(library: CatalogLibrary) {
  const graph = new CatalogGraph(
    newCatalogProjectDocument({
      projectId: "project:project:slots" as EntryId<"project">,
      name: "Slots",
    }),
    library,
  );
  const { engine, takeSolveVisits } = await countedNodeLayoutEngine();
  const ws = new CatalogWorkspace(
    graph,
    new CatalogStorage(indexedDB, "adr332-p4"),
    {
      engine,
      viewport: { width: 1200, height: 900 },
      autosaveSchedule: () => {},
    },
  );
  const entries: NodeEntry[] = Array.from({ length: 10 }, (_, i) => ({
    kind: "node",
    id: `project:node:table-${i}` as NodeId,
    definitionId: TABLE,
    children: [],
    props: {},
    visual: {},
    sizing: {},
    descendantOverrides: [],
  }));
  ws.execute(
    insertNodes({
      parent: { kind: "node", id: "project:node:home-body" as NodeId },
      entries,
      rootIds: entries.map((e) => e.id),
      newId: ws.newId,
    }),
  );
  const table = entries[0]!.id;
  const column = (owner: NodeId, key?: string) =>
    [...ws.root.domInputs.values()].find(
      (n) =>
        n.id.includes(owner + "/") &&
        n.ruleId === "Column" &&
        (key ? n.props.columnKind === key : n.props.children === "Name"),
    )!;
  const set = (
    id: string,
    props: Record<string, { kind: "set"; value: string | boolean }>,
  ) =>
    ws.execute(
      setFields({ targets: [ws.positionOfRecord(id)!.target], props }),
    );
  const count = (part: string) =>
    [...ws.root.domInputs.values()].filter((n) =>
      n.sourceId.endsWith("__" + part),
    ).length;
  return { ws, table, column, set, count, takeSolveVisits };
}

describe("ADR-332 Table 조건부 원본 자리", () => {
  it("작업 추가 버튼은 원본 잠금 전후에 삭제를 거절하고 가시성과 라벨 편집을 허용한다", async () => {
    const { ws } = await open(await buildCodeCatalogLibrary());
    const nav = "project:node:nav" as NodeId;
    const navDef = "lib:definition:gantt-nav" as const;
    const add = "lib:template:gantt-nav__addTask" as const;
    try {
      ws.execute(
        insertNodes({
          parent: { kind: "node", id: "project:node:home-body" as NodeId },
          rootIds: [nav],
          newId: ws.newId,
          entries: [
            {
              kind: "node",
              id: nav,
              definitionId: navDef,
              children: [],
              props: {},
              visual: {},
              sizing: {},
              descendantOverrides: [],
            },
          ],
        }),
      );
      for (const unlocked of [false, true]) {
        if (unlocked)
          ws.execute(unlockOrigin({ definitionId: navDef, newId: ws.newId }));
        const source =
          ws.runtime.graph.getDefinitionOverride(navDef)?.templateMap?.[add] ??
          add;
        const button = [...ws.root.domInputs.values()].find(
          (node) => node.sourceId === source,
        )!;
        const target = ws.positionOfRecord(button.id)!.target;
        expect(() => ws.execute(removeTargets({ targets: [target] }))).toThrow(
          expect.objectContaining({ code: "REQUIRED_PART_NOT_REMOVABLE" }),
        );
        if (unlocked)
          expect(() =>
            ws.execute(
              removeTargets({
                targets: [{ kind: "node", id: source as NodeId }],
              }),
            ),
          ).toThrow(
            expect.objectContaining({ code: "REQUIRED_PART_NOT_REMOVABLE" }),
          );
        ws.execute(
          setFields({
            targets: [target],
            props: { label: { kind: "set", value: "New task" } },
          }),
        );
        ws.execute(
          setWholeField({
            targets: [target],
            field: "visibility",
            value: { desktop: false },
          }),
        );
        expect(ws.root.canvasInputs.has(button.id)).toBe(false);
        ws.undo();
        const restored = ws.root.domInputs.get(button.id)!;
        expect(restored).toBeDefined();
        const text = restored.children.map(
          (id) => ws.root.domInputs.get(id)?.props.children,
        );
        expect(text).toContain("New task");
      }
    } finally {
      ws.dispose();
    }
  });
  it("고정 닫기 버튼의 이동·삭제를 막고, 독립 복사본과 달력 전체의 삭제는 허용한다", async () => {
    const { ws } = await open(await buildCodeCatalogLibrary());
    const calendar = "project:node:fixture-calendar" as NodeId;
    const parent = {
      kind: "node" as const,
      id: "project:node:home-body" as NodeId,
    };
    try {
      ws.execute(
        insertNodes({
          parent,
          rootIds: [calendar],
          newId: ws.newId,
          entries: [
            {
              kind: "node",
              id: calendar,
              definitionId: "lib:definition:origin-component-eventcalendar",
              children: [],
              props: {},
              visual: {},
              sizing: {},
              descendantOverrides: [],
            },
          ],
        }),
      );
      const graph = ws.runtime.graph;
      const close = Object.values(graph.exportDocument().entries).find(
        (entry): entry is NodeEntry =>
          entry.kind === "node" &&
          entry.fixedPartOf === "lib:template:component-event-editor__close",
      )!;
      expect(close).toBeDefined();
      const target = { kind: "node" as const, id: close.id };
      expect(() =>
        ws.execute(moveNodes({ ids: [close.id], parent, newId: ws.newId })),
      ).toThrow(
        expect.objectContaining({ code: "REQUIRED_PART_NOT_REMOVABLE" }),
      );
      expect(() => ws.execute(removeTargets({ targets: [target] }))).toThrow(
        expect.objectContaining({ code: "REQUIRED_PART_NOT_REMOVABLE" }),
      );
      const copied = ws.execute(
        duplicateNodes({ ids: [close.id], newId: ws.newId }),
      ).plan.selectAfter![0] as NodeId;
      expect(graph.getEntry(copied)).not.toHaveProperty("fixedPartOf");
      ws.execute(removeTargets({ targets: [{ kind: "node", id: copied }] }));
      ws.execute(
        removeTargets({ targets: [{ kind: "node", id: calendar }, target] }),
      );
      expect(graph.getEntry(calendar)).toBeUndefined();
      expect(graph.getEntry(close.id)).toBeUndefined();
    } finally {
      ws.dispose();
    }
  });
  it("이전 버전 문서가 새 작업 부품 주소로 잘못 열리지 않는다", async () => {
    const library = await buildCodeCatalogLibrary();
    const document = newCatalogProjectDocument({
      projectId: "project:project:gantt" as EntryId<"project">,
      name: "Gantt",
    });
    expect(library.contractVersion).toBe(97);
    expect(
      () =>
        new CatalogGraph(
          {
            ...document,
            libraryContractVersion: 96,
          } as unknown as typeof document,
          library,
        ),
    ).toThrow();
    expect(new CatalogGraph(document, library)).toBeDefined();
  });
  it("G2 작업 편집기는 시간축이 없는 표에 record를 추가하지 않고 조건부 편집의 G0 상한을 지킨다", async () => {
    const base = await buildCodeCatalogLibrary();
    const h = await open(base);
    try {
      const before = h.ws.root.domInputs.size;
      const column = h.column(h.table);
      h.set(column.id, {
        columnKind: { kind: "set", value: "timeline" },
        allowsFiltering: { kind: "set", value: true },
      });
      const after = h.ws.root.domInputs.size;
      h.takeSolveVisits();
      h.set(column.id, { children: { kind: "set", value: "Edited" } });
      const visits = h.takeSolveVisits();
      console.info("G2 일반 표 10개", { before, after, visits });
      expect(before).toBe(421);
      expect(after).toBeLessThanOrEqual(605);
      expect(visits).toEqual(1);
    } finally {
      h.ws.dispose();
    }
  });
  it("일반 표 10개는 record와 편집 비용을 보존하고 열 종류에 따라 편집기를 하나만 제공한다", async () => {
    const library = await buildCodeCatalogLibrary();
    const metrics = [];
    const eligible = [];
    for (const enabled of [false, true]) {
      const h = await open(enabled ? dialogPrototypeLibrary(library) : library);
      try {
        const column = h.column(h.table);
        h.takeSolveVisits();
        const before = h.ws.root.domInputs.size;
        h.set(column.id, { children: { kind: "set", value: "Renamed" } });
        metrics.push({ records: before, visits: h.takeSolveVisits() });
        expect(h.count("task-editor") + h.count("column-filter")).toBe(0);
        h.set(column.id, {
          allowsFiltering: { kind: "set", value: true },
          columnKind: { kind: "set", value: "timeline" },
        });
        h.takeSolveVisits();
        h.set(column.id, { children: { kind: "set", value: "Edited" } });
        eligible.push({
          records: h.ws.root.domInputs.size,
          visits: h.takeSolveVisits(),
        });
        if (!enabled) continue;
        h.set(column.id, { columnKind: { kind: "set", value: "text" } });
        h.set(column.id, { allowsFiltering: { kind: "set", value: true } });
        expect(h.count("column-filter")).toBe(1);
        const surface = [...h.ws.root.domInputs.values()].find(
          (n) => n.props.catalogColumnFilter,
        )!;
        expect(surface.children).toHaveLength(0);
        h.ws.root.setDialogBodyExpanded(surface.id, true);
        const endField = [...h.ws.root.domInputs.values()].find((n) =>
          n.sourceId.endsWith("__to"),
        )!;
        h.set(endField.id, { label: { kind: "set", value: "Upper limit" } });
        expect(h.ws.root.domInputs.get(endField.id)?.props.label).toBe(
          "Upper limit",
        );
        h.set(column.id, { columnKind: { kind: "set", value: "timeline" } });
        expect(h.count("task-editor")).toBe(1);
        h.set(column.id, {
          allowsFiltering: { kind: "set", value: false },
          columnKind: { kind: "set", value: "text" },
        });
        expect(h.count("task-editor") + h.count("column-filter")).toBe(0);
        const insertAxis = (header: string) => {
          const build = (type: "Column" | "Cell") => {
            const id = h.ws.newId("node") as NodeId;
            const entry: NodeEntry = {
              kind: "node",
              id,
              definitionId: `lib:definition:type-${type}`,
              props:
                type === "Column"
                  ? {
                      columnKind: { kind: "set", value: "timeline" },
                      allowsFiltering: { kind: "set", value: true },
                    }
                  : {},
              children: [],
              visual: {},
              sizing: {},
              descendantOverrides: [],
            };
            return { rootId: id, entries: [entry] };
          };
          h.ws.execute(
            insertTableColumns({
              header: h.ws.positionOfRecord(header)!.target,
              buildColumn: () => build("Column"),
              buildCell: () => build("Cell"),
              newId: h.ws.newId,
            }),
          );
        };
        insertAxis(column.parentId);
        expect(h.count("task-editor")).toBe(1);
        expect(h.count("column-filter")).toBe(1);
        h.ws.undo();
        expect(h.count("task-editor") + h.count("column-filter")).toBe(0);
        const view = "project:node:gantt" as NodeId;
        h.ws.execute(
          insertNodes({
            parent: { kind: "node", id: "project:node:home-body" as NodeId },
            entries: [
              {
                kind: "node",
                id: view,
                definitionId: GANTT,
                children: [],
                props: {},
                sizing: {},
                visual: {},
                descendantOverrides: [],
              },
            ],
            rootIds: [view],
            newId: h.ws.newId,
          }),
        );
        expect(h.count("task-editor")).toBe(1);
        const axis = h.column(view, "timeline");
        h.set(axis.id, {
          columnKind: { kind: "set", value: "text" },
          allowsFiltering: { kind: "set", value: true },
        });
        expect(h.count("task-editor")).toBe(0);
        expect(h.count("column-filter")).toBe(1);
        insertAxis(axis.parentId);
        expect(h.count("task-editor")).toBe(1);
        h.ws.undo();
        expect(h.count("task-editor")).toBe(0);
        h.set(axis.id, {
          columnKind: { kind: "set", value: "timeline" },
          allowsFiltering: { kind: "set", value: false },
        });
        expect(h.count("task-editor")).toBe(1);
        expect(h.count("column-filter")).toBe(0);
      } finally {
        h.ws.dispose();
      }
    }
    expect(metrics[1]).toEqual(metrics[0]);
    expect(eligible[1]!.visits).toBe(eligible[0]!.visits);
    console.info(
      "Table 10개 기준/시제품",
      metrics,
      "시간축·필터를 켠 표 1개 포함",
      eligible,
    );
  });
  it("잠금 해제한 원본에서도 Open 대화상자가 표본 대상을 받는다 (작업 추가 · 작업 편집기)", async () => {
    // 잠금 해제한 원본의 record 는 사본 id (`project:node:…`) 를 source 로 갖는다.
    // 대화상자 판정은 사본을 원래 template id 로 읽어야 한다.
    const { ws } = await open(await buildCodeCatalogLibrary());
    const group = "project:node:gantt-group" as NodeId;
    try {
      ws.execute(
        insertNodes({
          parent: { kind: "node", id: "project:node:home-body" as NodeId },
          rootIds: [group],
          newId: ws.newId,
          entries: [
            {
              kind: "node",
              id: group,
              definitionId: "lib:definition:origin-component-gantt-chart",
              children: [],
              props: {},
              visual: {},
              sizing: {},
              descendantOverrides: [],
            },
          ],
        }),
      );
      const targets = async () => {
        const result: Record<string, unknown> = {};
        for (const part of ["gantt-nav__create", "__task-editor"]) {
          const record = [...ws.root.domInputs.values()].find(
            (n) =>
              n.id.includes(group) &&
              catalogPartSource(ws.runtime.graph.library, n.sourceId).endsWith(
                part,
              ),
          )!;
          const target = ws.positionOfRecord(record.id)!.target;
          ws.execute(
            setFields({
              targets: [target],
              props: { isOpen: { kind: "set", value: true } },
            }),
          );
          // 표본 모듈은 lazy 로 받는다 — 받은 뒤 owner 를 다시 해석한다.
          for (let i = 0; i < 20; i++)
            await new Promise((done) => setTimeout(done, 10));
          const opened = ws.root.domInputs.get(record.id)!;
          const surface = ws.root.domInputs.get(opened.children[0]!);
          result[part] =
            opened.props.catalogDialogTarget ??
            surface?.props.catalogDialogTarget;
          ws.execute(
            setFields({
              targets: [target],
              props: { isOpen: { kind: "set", value: false } },
            }),
          );
        }
        return result;
      };
      const locked = await targets();
      expect(locked).toEqual({
        "gantt-nav__create": "create",
        "__task-editor": expect.any(String),
      });
      for (const definitionId of [
        "lib:definition:gantt-nav",
        "lib:definition:origin-component-gantt",
      ] as const)
        ws.execute(unlockOrigin({ definitionId, newId: ws.newId }));
      const nav = [...ws.root.domInputs.values()].find(
        (n) =>
          n.id.includes(group) &&
          catalogPartSource(ws.runtime.graph.library, n.sourceId) ===
            "lib:template:gantt-nav__create",
      )!;
      expect(nav.sourceId).toMatch(/^project:node:/);
      expect(await targets()).toEqual(locked);
    } finally {
      ws.dispose();
    }
  });
});
