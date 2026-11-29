import {
  ganttBinding,
  ganttDraft,
  saveGanttTask,
} from "../../../../../../packages/shared/src/catalog/runtime/tableTimelineEditing";
import { setRowDisplay } from "../../../../../../packages/shared/src/catalog/commands/rowDisplay";
import { act, fireEvent, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { catalogPaletteInsertCommand } from "../../../builder/catalogRuntime/paletteInsert";
import { catalogBindingRef } from "../../../builder/catalogRuntime/dataBinding";
import { catalogBindingCommand } from "../../../builder/catalogRuntime/dataBindingCommand";
import type { NodeId } from "../../../../../../packages/shared/src/catalog/document/types";
import { openAdr280Preview } from "./support/adr280Harness";

async function openGantt(count = 1) {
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
  const cmd = catalogPaletteInsertCommand(host, "Table", {
    schedulePreset: "gantt",
  });
  expect(cmd).toBeDefined();
  const id = workspace.execute(cmd!).plan.selectAfter![0] as NodeId;
  act(() => {
    workspace.execute(
      catalogBindingCommand(
        [{ kind: "node", id }],
        catalogBindingRef({
          source: "dataTable",
          collectionId: "project-tasks",
          name: "Tasks",
          fieldMap: {
            value: "key-field",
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
    workspace.execute(setRowDisplay(id, { mode: "virtual" }));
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
              name: "Release",
              begin: "2026-11-23",
              finish: "2026-11-26",
              percent: 50,
            },
            ...Array.from({ length: count - 1 }, (_, i) => ({
              id: "r" + i,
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
    } finally {
      h.view.unmount();
      vi.restoreAllMocks();
    }
  }, 15000);
});
