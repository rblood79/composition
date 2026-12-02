import { catalogNamedAt } from "../../../builder/catalogRuntime/frameName";
import { insertNodes } from "../../../../../../packages/shared/src/catalog/commands";
import { GANTT_VIEW_ID } from "../../../../../../packages/shared/src/catalog/document/ganttOrigins";
import { nodeOwnedChildren } from "../../../../../../packages/shared/src/catalog/resolution/templateOwners";
import { catalogRowDisplay } from "../../../../../../packages/shared/src/catalog/document/types";
import { tableTimelineScene } from "../../../../../../packages/shared/src/catalog/runtime/tableTimelineScene";
import {
  dragGanttDraft,
  ganttBinding,
  ganttDraft,
  saveGanttTask,
} from "../../../../../../packages/shared/src/catalog/runtime/tableTimelineEditing";
import { act, fireEvent, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { catalogPaletteInsertCommand } from "../../../builder/catalogRuntime/paletteInsert";
import { catalogBindingRef } from "../../../builder/catalogRuntime/dataBinding";
import { catalogBindingCommand } from "../../../builder/catalogRuntime/dataBindingCommand";
import type { NodeId } from "../../../../../../packages/shared/src/catalog/document/types";
import { openAdr280Preview } from "./support/adr280Harness";

async function openGantt(
  count = 1,
  mode?: "tree" | "customKey",
  legacy = false,
) {
  const remembered = new Map<string, string>();
  const h = await openAdr280Preview([], {
    tableStateStorage: {
      getItem: (k) => remembered.get(k) ?? null,
      setItem: (k, v) => {
        remembered.set(k, v);
      },
      removeItem: (k) => {
        remembered.delete(k);
      },
    },
  });
  const workspace = h.workspace;
  const showRows = h.session.showRows.bind(h.session);
  vi.spyOn(h.session, "showRows").mockImplementation(() => {});
  const host = {
    graph: workspace.runtime.graph,
    get records() {
      return workspace.root.domInputs;
    },
    selection: () => workspace.session.getSnapshot().selection,
    itemOfRecord: (id: string) => workspace.itemOfRecord(id),
    pageContent: () => ({
      kind: "node" as const,
      id: "project:node:home-body" as NodeId,
    }),
    newId: workspace.newId,
  };
  const oldId = "project:node:original-gantt" as NodeId;
  const cmd = legacy
    ? insertNodes({
        parent: host.pageContent(),
        rootIds: [oldId],
        newId: host.newId,
        entries: [
          {
            kind: "node",
            id: oldId,
            definitionId: GANTT_VIEW_ID,
            children: [],
            descendantOverrides: [],
            props: {},
            visual: {},
            sizing: {},
          },
        ],
      })
    : catalogPaletteInsertCommand(host, "Table", { schedulePreset: "gantt" });
  expect(cmd).toBeDefined();
  const groupId = workspace.execute(cmd!).plan.selectAfter![0] as NodeId;
  const group = workspace.runtime.graph.getEntry(groupId);
  if (group?.kind !== "node") throw Error("Missing Gantt");
  const id = legacy ? oldId : nodeOwnedChildren(group)[1];
  if (!id) throw Error("Missing Gantt view");
  if (!legacy) {
    const layers = [groupId, ...nodeOwnedChildren(group)].map((nodeId) =>
      catalogNamedAt(workspace.runtime.graph, { kind: "node", id: nodeId }),
    );
    expect(layers).toEqual(["Gantt", "GanttNav", "GanttView"]);
  }
  act(() => {
    workspace.execute(
      catalogBindingCommand(
        [{ kind: "node", id: groupId }],
        catalogBindingRef({
          source: "dataTable",
          collectionId: "project-tasks",
          name: "Tasks",
          fieldMap: {
            value: mode === "customKey" ? "code" : "key-field",
            ...(mode === "tree" ? { parentId: "parent" } : {}),
            start: "begin-field",
            end: "end-field",
            title: "name-field",
            progress: "percent-field",
            predecessors: "deps-field",
          },
        })!,
      ),
    );
    h.declare(id, { rememberState: true });
    const entry = workspace.runtime.graph.getEntry(id);
    expect(entry?.kind === "node" && catalogRowDisplay(entry)).toEqual({
      mode: "virtual",
    });
    h.session.receive({
      type: "CATALOG_DATA",
      version: 1,
      variables: [],
      apiEndpoints: [],
      collections: [
        {
          id: "project-tasks",
          name: "Tasks",
          useMockData: true,
          schema: [
            { id: "parent", key: "parent", type: "string" },
            { id: "code", key: "code", type: "string" },
            { id: "key-field", key: "id", type: "string" },
            { id: "name-field", key: "name", type: "string" },
            { id: "begin-field", key: "begin", type: "date" },
            { id: "end-field", key: "finish", type: "date" },
            { id: "percent-field", key: "percent", type: "number" },
            { id: "deps-field", key: "before", type: "array" },
          ],
          mockData: [
            {
              id: "release",
              ...(mode === "customKey" ? { code: "r0" } : {}),
              name: "Release",
              ...(mode === "tree"
                ? {}
                : { begin: "2026-11-23", finish: "2026-11-26" }),
              percent: 50,
            },
            ...Array.from({ length: count - 1 }, (_, i) => ({
              id: "r" + i,
              ...(mode === "customKey" ? { code: "code" + i } : {}),
              ...(mode === "tree" ? { parent: "release" } : {}),
              name: "Task " + i,
              begin: "2026-11-23",
              finish: "2026-11-26",
              percent: 10,
              before: i === 1 || i === 110 ? ["release"] : [],
            })),
          ],
        },
      ],
    } as never);
    h.flush();
  });
  const table = () =>
    [...h.session.root!.domInputs.values()].find((n) => n.ruleId === "Table")!;
  const window = () =>
    [...h.session.root!.domInputs.values()].find((n) => n.rowWindow)
      ?.rowWindow!;
  return { h, id, showRows, table, window, remembered };
}

describe("Collection에 연결한 Gantt", () => {
  it.each([false, true])(
    "탐색 도구와 가상 표의 형제 구조 및 월 보기 변경 (기존 문서 %s)",
    async (legacy) => {
      const { h, id, table } = await openGantt(160, undefined, legacy);
      try {
        const toolbar = await h.view.findByRole("toolbar", {
          name: "Gantt navigation",
        });
        await waitFor(() =>
          expect(h.view.getByRole("grid").tagName).toBe("DIV"),
        );
        const grid = h.view.getByRole("grid");
        expect(toolbar.parentElement).toBe(grid.parentElement);
        expect(toolbar.parentElement?.getAttribute("aria-label")).toBe("Gantt");
        if (legacy)
          expect(table().id).toBe(`project:node:home-body/${id}::${id}`);
        expect(
          toolbar.compareDocumentPosition(grid) &
            Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
        expect(
          within(grid).queryByRole("button", { name: "Today" }),
        ).toBeNull();
        expect(
          within(toolbar).getByRole("button", { name: "Today" }),
        ).toBeTruthy();
        fireEvent.click(within(toolbar).getByRole("button", { name: "Week" }));
        fireEvent.click(
          await h.view.findByRole("menuitemradio", { name: "Month" }),
        );
        await waitFor(() =>
          expect(
            JSON.parse(String(table().props.catalogTimelineSource)).scale,
          ).toBe("month"),
        );
      } finally {
        h.view.unmount();
        vi.restoreAllMocks();
      }
    },
  );
  it("폼의 쓰기·거절·재시도가 한 행과 한 변경 이벤트에 반영된다", async () => {
    const { h, id } = await openGantt();
    try {
      const bar = await h.view.findByRole("button", { name: /Release.*50%/ });
      expect(h.view.getByRole("rowheader", { name: "Release" })).toBeTruthy();
      const current = () =>
        [...h.session.root!.domInputs.values()].find(
          (n) => n.ruleId === "Table",
        )!;
      const opened = ganttBinding(h.session.root!, current().id, h.runtime);
      const original = ganttDraft(
        {
          key: "release",
          storeKey: "release",
          title: "Release",
          start: "2026-11-23",
          end: "2026-11-26",
          progress: 50,
        },
        "UTC",
      )!;
      const baseline = h.session.collections,
        initialEdits = h.session.editSeq();
      act(() =>
        h.session.receive({
          type: "CATALOG_DATA",
          version: 1,
          variables: [],
          apiEndpoints: [],
          collections: baseline.map((c) => ({
            ...c,
            schema: c.schema?.map((f) =>
              f.key === "finish" ? { ...f, formula: "'begin-field'" } : f,
            ),
          })),
        } as never),
      );
      expect(
        saveGanttTask(
          h.session.root!,
          current().id,
          h.runtime,
          "release",
          opened,
          original,
          { ...original, start: "2026-11-24", end: "2026-11-27" },
        ),
      ).toBe(false);
      expect(h.session.editSeq()).toBe(initialEdits);
      expect(h.session.collectionItems("project-tasks")[0]).toMatchObject({
        begin: "2026-11-23",
        finish: "2026-11-26",
      });
      act(() =>
        h.session.receive({
          type: "CATALOG_DATA",
          version: 1,
          variables: [],
          apiEndpoints: [],
          collections: baseline,
        } as never),
      );

      act(() =>
        h.rule(id, "onEventChange", { opcode: "toast", message: "saved" }),
      );
      const seq = h.session.editSeq();
      fireEvent.click(bar);
      const dialog = within(await h.view.findByRole("dialog"));
      const title = dialog.getByRole("textbox", { name: "Task" });
      fireEvent.change(title, { target: { value: "Release revised" } });
      const write = vi.spyOn(h.session, "updateMany");
      write.mockReturnValueOnce({ ok: false, count: 0, refused: 1 } as never);
      fireEvent.click(dialog.getByRole("button", { name: "Save" }));
      await waitFor(() =>
        expect(dialog.getByText(/Could not save/)).toBeTruthy(),
      );
      expect(h.session.editSeq()).toBe(seq);
      expect(h.toasts).toEqual([]);
      fireEvent.click(dialog.getByRole("button", { name: "Save" }));
      await waitFor(() => expect(h.session.editSeq()).toBe(seq + 1));
      expect(h.session.collectionItems("project-tasks")[0]).toMatchObject({
        name: "Release revised",
      });
      expect(
        h.view.getByRole("rowheader", { name: "Release revised" }),
      ).toBeTruthy();
      await waitFor(() => expect(h.toasts).toEqual(["saved"]));
      write.mockRestore();
      const initial = bar.style.width;
      act(() => {
        expect(
          h.session.updateMany(
            "project-tasks",
            [{ key: "release", fields: { finish: "2026-11-27" } }],
            { atomic: true },
          ).ok,
        ).toBe(true);
      });
      await waitFor(() => expect(bar.style.width).not.toEqual(initial));
    } finally {
      h.view.unmount();
      vi.restoreAllMocks();
    }
  }, 15000);
  it("200행 창을 옮기면 겹치는 막대와 창 위아래의 의존선을 보존한다", async () => {
    const { h, showRows, table, window } = await openGantt(200);
    try {
      await h.view.findByRole("button", { name: /Release.*50%/ });
      expect(
        h.view.container.querySelector("[data-gantt-link=violated]"),
      ).not.toBeNull();
      const startKeys = JSON.parse(
        String(table().props.catalogTimelineSource),
      ).rows.map((r: { key: string }) => r.key);
      act(() => showRows(window().owner, 60, 80, 200));
      await waitFor(() => expect(window().start).toBeGreaterThan(0));
      const movedKeys = JSON.parse(
        String(table().props.catalogTimelineSource),
      ).rows.map((r: { key: string }) => r.key);
      expect(movedKeys).toEqual(
        window().keys.slice(window().start, window().start + startKeys.length),
      );
      const moved = JSON.parse(String(table().props.catalogTimelineSource));
      // r110의 선행 작업은 화면 위, 두 끝이 창 밖인 의존선은 없다.
      act(() => showRows(window().owner, 107, 119, 200));
      await waitFor(() => expect(window().start).toBeGreaterThan(60));
      const latest = JSON.parse(String(table().props.catalogTimelineSource));
      expect(latest.before.map((t: { key: string }) => t.key)).toContain(
        "release",
      );
      expect(moved.before.length + moved.after.length).toBeLessThanOrEqual(2);
      expect(movedKeys.some((k: string) => startKeys.includes(k))).toBe(true);
      expect(h.view.queryByRole("button", { name: /Planning/ })).toBeNull();
    } finally {
      h.view.unmount();
      vi.restoreAllMocks();
    }
  }, 15000);
  it("시간축 기간·scale·확대가 Remember state 저장소에 남고 잘못된 기간을 거절한다", async () => {
    const { h, table, remembered } = await openGantt();
    try {
      await h.view.findByRole("button", { name: /Release.*50%/ });
      const first = table();
      const axis = {
        scale: "week",
        start: "2026-11-22",
        end: "2026-12-06",
        zoom: 1.25,
      };
      act(() => h.session.tables.setTableState(first.id, { timeline: axis }));
      await waitFor(() =>
        expect(
          JSON.parse(String(table().props.catalogTimelineSource)).zoom,
        ).toBe(1.25),
      );
      const stored = [...remembered.values()].map((v) => JSON.parse(v));
      expect(
        stored.some(
          (value) =>
            JSON.stringify(value[first.id]?.timeline) === JSON.stringify(axis),
        ),
      ).toBe(true);
      act(() =>
        h.session.tables.setTableState(first.id, {
          timeline: { ...axis, start: "2026-02-31" },
        }),
      );
      expect(h.session.tables.tableState(first.id).timeline).toEqual(axis);
      const panned = {
        ...axis,
        scale: "month",
        start: "2028-02-01",
        end: "2028-03-01",
        anchor: "2028-02-29",
        offset: 86_400_000,
      };
      act(() => h.session.tables.setTableState(first.id, { timeline: panned }));
      await waitFor(() =>
        expect(
          JSON.parse(String(table().props.catalogTimelineSource)),
        ).toMatchObject({ start: panned.anchor, offset: panned.offset }),
      );
      expect(h.session.tables.tableState(first.id).timeline).toEqual(panned);
    } finally {
      h.view.unmount();
      vi.restoreAllMocks();
    }
  }, 15000);
});

it("접힌 부모의 요약 막대는 펼쳤을 때와 같은 기간을 표시한다", async () => {
  const { h, table } = await openGantt(2, "tree");
  try {
    await h.view.findByText("Release", { exact: true });
    const summary = () =>
      h.view.container.querySelector<HTMLElement>('[data-gantt-bar="summary"]');
    await waitFor(() => expect(summary()).toBeTruthy());
    const width = summary()!.style.width;
    expect(width).not.toBe("");
    act(() => {
      h.session.tables.setTableState(table().id, { expandedKeys: ["release"] });
      h.flush();
    });
    await h.view.findByRole("button", { name: /^Task 0,/ });
    expect(summary()?.style.width).toBe(width);
  } finally {
    h.view.unmount();
  }
});
it("열흘 작업의 일부만 표시해도 하루만큼 끌면 진행률이 10%p 증가한다", () => {
  const task = {
    key: "k",
    title: "Job",
    start: "2026-11-20",
    end: "2026-11-30",
    progress: 50,
  };
  const props = {
    catalogTimelineZone: "UTC",
    catalogTimelineSource: JSON.stringify({
      rows: [task],
      scale: "week",
      start: "2026-11-23",
      end: "2026-11-28",
    }),
  };
  const scene = tableTimelineScene(props, "en-US")!;
  const bar = scene.bars.get("k")!;
  expect(
    dragGanttDraft(scene, bar, ganttDraft(task, "UTC")!, "progress", 100, 700)
      .progress,
  ).toBe(60);
});

it("표시 key가 다른 작업의 id와 겹쳐도 선택한 작업만 바뀐다", async () => {
  const { h } = await openGantt(2, "customKey");
  try {
    fireEvent.click(
      await h.view.findByRole("button", { name: /Release.*50%/ }),
    );
    const form = within(await h.view.findByRole("dialog"));
    fireEvent.change(form.getByRole("textbox", { name: "Task" }), {
      target: { value: "Changed Release" },
    });
    fireEvent.click(form.getByRole("button", { name: "Save" }));
    expect(h.session.collectionItems("project-tasks")).toMatchObject([
      { id: "release", name: "Changed Release" },
      { id: "r0", name: "Task 0" },
    ]);
  } finally {
    h.view.unmount();
  }
});

it("DST 두 번째 01시로 끌어도 Collection에 다른 instant를 한 번 저장한다", async () => {
  const { h, table } = await openGantt();
  const zone = "America/New_York";
  try {
    await h.view.findByRole("button", { name: /^Release,/ });
    const column = [...h.workspace.root.domInputs.values()].find(
      (n) => n.ruleId === "Column" && n.props.columnKind === "timeline",
    )!;
    act(() => {
      h.declare(column.sourceId as NodeId, {
        axisScale: "day",
        axisStart: "2026-11-01",
        timeZone: zone,
      });
      h.session.updateMany(
        "project-tasks",
        [
          {
            key: "release",
            fields: {
              begin: "2026-11-01T01:15-04:00",
              finish: "2026-11-01T01:30:00.500-04:00",
            },
          },
        ],
        { atomic: true },
      );
    });
    await h.view.findByRole("button", { name: /Release.*1:15/ });
    const root = h.session.root!,
      owner = table();
    const scene = tableTimelineScene(owner.props, "en-US")!;
    const bar = scene.bars.get("release")!,
      original = ganttDraft(bar.task, zone)!;
    const after = dragGanttDraft(scene, bar, original, "move", 1, 25);
    const binding = ganttBinding(root, owner.id, h.runtime);
    const seq = h.session.editSeq();
    act(() =>
      expect(
        saveGanttTask(
          root,
          owner.id,
          h.runtime,
          "release",
          binding,
          original,
          after,
        ),
      ).toBe(true),
    );
    expect(h.session.editSeq()).toBe(seq + 1);
    expect(h.session.collectionItems("project-tasks")[0]).toMatchObject({
      begin: "2026-11-01T06:15:00.000Z",
      finish: "2026-11-01T06:30:00.500Z",
    });
  } finally {
    h.view.unmount();
    vi.restoreAllMocks();
  }
});
