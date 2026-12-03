import { catalogNamedAt } from "../../../builder/catalogRuntime/frameName";
import { catalogItemInsertChoices } from "../../../builder/catalogRuntime/itemInsert";
import { catalogRuleShapes } from "../../../builder/catalogRuntime/ruleShapes";
import { setFields } from "../../../../../../packages/shared/src/catalog/commands/fields";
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
  deleteGanttSchedule,
} from "../../../../../../packages/shared/src/catalog/runtime/tableTimelineEditing";
import { CatalogCalendarHeading } from "../../../../../../packages/shared/src/catalog/runtime/domBinding.components";
import {
  act,
  fireEvent,
  render,
  waitFor,
  within,
} from "@testing-library/react";
import { createElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { catalogPaletteInsertCommand } from "../../../builder/catalogRuntime/paletteInsert";
import { catalogBindingRef } from "../../../builder/catalogRuntime/dataBinding";
import { catalogBindingCommand } from "../../../builder/catalogRuntime/dataBindingCommand";
import type { NodeId } from "../../../../../../packages/shared/src/catalog/document/types";
import type { CatalogCompositionRoot } from "../../../../../../packages/shared/src/catalog/runtime/compositionRoot";
import type { CatalogConsumerNode } from "../../../../../../packages/shared/src/catalog/runtime/compositionRoot";
import { openAdr280Preview } from "./support/adr280Harness";

// Counts the Gantt toolbar's control wiring (`withRuntime` called from `ganttNavigation.components` —
// once per control a toolbar render draws). The original runs.
const toolbarWires = vi.hoisted(() => ({ count: 0 }));
vi.mock(
  "../../../../../../packages/shared/src/catalog/runtime/domBinding.runtime",
  async (importOriginal) => {
    const original =
      await importOriginal<
        typeof import("../../../../../../packages/shared/src/catalog/runtime/domBinding.runtime")
      >();
    return {
      ...original,
      withRuntime: (...args: Parameters<typeof original.withRuntime>) => {
        if (new Error().stack?.includes("ganttNavigation.components"))
          toolbarWires.count += 1;
        return original.withRuntime(...args);
      },
    };
  },
);

async function openGantt(
  count = 1,
  mode?: "tree" | "children" | "customKey" | "authored",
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
    if (mode === "authored") {
      h.flush();
      return;
    }
    workspace.execute(
      catalogBindingCommand(
        [{ kind: "node", id: groupId }],
        catalogBindingRef({
          source: "dataTable",
          collectionId: "project-tasks",
          name: "Tasks",
          fieldMap: {
            value: mode === "customKey" ? "code" : "key-field",
            ...(mode === "tree" || mode === "customKey"
              ? { parentId: "parent" }
              : {}),
            ...(mode === "children" ? { children: "subtasks" } : {}),
            start: "begin-field",
            end: "end-field",
            title: "name-field",
            progress: "percent-field",
            color: "tone-field",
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
            { id: "tone-field", key: "tone", type: "string" },
            { id: "subtasks", key: "subtasks", type: "array" },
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

it("그룹을 모두 접어도 요약을 유지하며, 일반 작업에 하위 행을 추가해 그룹으로 편집할 수 있다", async () => {
  const { h, table } = await openGantt(0, "authored");
  try {
    await h.view.findByRole("treegrid");
    const grid = () => h.view.getByRole("treegrid");
    const planning = () =>
      within(grid()).getByText("Planning", { exact: true });
    const summary = () =>
      grid().querySelector<HTMLElement>(
        '[data-gantt-bar="summary"][data-gantt-key="planning"]',
      )!;
    await waitFor(() => expect(summary()).toBeTruthy());
    const width = summary().style.width;
    expect(width).not.toBe("");
    expect(
      planning().closest('[role="row"]')?.getAttribute("aria-expanded"),
    ).toBe("true");
    act(() => {
      h.session.tables.expandTableRows(table().id, []);
      h.flush();
    });
    await waitFor(() =>
      expect(
        within(grid()).queryByText("Project brief", { exact: true }),
      ).toBeNull(),
    );
    expect(summary().style.width).toBe(width);
    const w = h.workspace;
    const leaf = [...w.root.canvasInputs.values()].find(
      (r) => r.props.catalogGanttTreeRow === "brief",
    )!;
    const taskLabelX = (key: string) => {
      const node = [...w.root.canvasInputs.values()].find(
        (r) => r.props.catalogGanttTreeRow === key,
      )!;
      const bounds = w.root.getGeometry([node.id]).get(node.id)!;
      const shapes = catalogRuleShapes({
        node,
        type: "Cell",
        rule: w.runtime.graph.library.rules.get(node.ruleId!)!,
        rect: bounds,
        authoredVisual: {},
      });
      return Number(shapes.find((shape) => shape.type === "text")?.x);
    };
    expect(taskLabelX("planning")).toBeGreaterThan(30);
    expect(taskLabelX("brief") - taskLabelX("planning")).toBe(16);
    const host = {
      graph: w.runtime.graph,
      readModel: w.readModel,
      newId: w.newId,
    };
    const add = catalogItemInsertChoices(
      host,
      w.positionOfRecord(leaf.parentId)!,
    ).find((choice) => choice.type === "Row")!;
    act(() => {
      w.execute(add.build());
      h.flush();
    });
    const groups = ["planning", "brief"];
    act(() => {
      h.session.tables.expandTableRows(table().id, groups);
      h.flush();
    });
    const child = await within(grid()).findByText("Task", {
      exact: true,
      selector: "[data-gantt-row-key]",
    });
    expect(child.closest('[role="row"]')?.getAttribute("aria-level")).toBe("3");
  } finally {
    h.view.unmount();
  }
});

it.each(["authored", "tree", "customKey", "children"] as const)(
  "실행 중인 %s Gantt에서 최상위 작업을 만들고 그 아래에 작업을 넣는다",
  async (mode) => {
    const { h } = await openGantt(2, mode);
    try {
      const doc = within(document.body);
      await waitFor(() =>
        expect(document.querySelector("[data-gantt-create=task]")).toBeTruthy(),
      );
      async function create(title: string, parent?: string) {
        fireEvent.click(await doc.findByRole("button", { name: "Add task" }));
        const modal = within(
          await doc.findByRole("dialog", { name: "Add task" }),
        );
        fireEvent.change(modal.getByRole("textbox", { name: "Task" }), {
          target: { value: title },
        });
        if (parent) {
          fireEvent.click(modal.getByRole("button", { name: /Parent task/ }));
          fireEvent.click(await doc.findByRole("option", { name: parent }));
        }
        fireEvent.click(modal.getByRole("button", { name: "Add task" }));
        return (
          await doc.findByText(title, {
            exact: true,
            selector: "[data-gantt-row-key]",
          })
        ).closest('[role="row"]')!;
      }
      const qa = await create("Quality assurance");
      expect(qa.getAttribute("aria-level")).toBe("1");
      const child = await create("Regression tests", "Quality assurance");
      expect(child.getAttribute("aria-level")).toBe("2");
      const grandchild = await create("Browser checks", "Regression tests");
      expect(grandchild.getAttribute("aria-level")).toBe("3");
      if (mode === "children") {
        expect(h.session.collectionItems("project-tasks")).toContainEqual(
          expect.objectContaining({
            name: "Quality assurance",
            subtasks: [
              expect.objectContaining({
                name: "Regression tests",
                subtasks: [expect.objectContaining({ name: "Browser checks" })],
              }),
            ],
          }),
        );
      }
      if (mode === "tree" || mode === "customKey") {
        const rows = h.session.collectionItems("project-tasks") as {
          id: string;
          name: string;
          parent?: string;
          code?: string;
        }[];
        const root = rows.find((r) => r.name === "Quality assurance")!;
        const key = mode === "customKey" ? root.code : root.id;
        expect(key).toBeTruthy();
        expect(rows.find((r) => r.name === "Regression tests")?.parent).toBe(
          key,
        );
      }
    } finally {
      h.view.unmount();
    }
  },
  15000,
);

it.each(["authored", "tree"] as const)(
  "작업 생성 색상을 일정 폼에 이어주고, 저장한 색만 막대와 진행률에 반영한다 (%s)",
  async (mode) => {
    const { h } = await openGantt(2, mode);
    const doc = within(document.body);
    try {
      async function choose(modal: ReturnType<typeof within>, name: string) {
        const grid = within(modal.getByRole("listbox", { name: "Color" }));
        fireEvent.click(grid.getByRole("option", { name }));
      }
      await waitFor(() =>
        expect(document.querySelector("[data-gantt-create=task]")).toBeTruthy(),
      );
      fireEvent.click(await doc.findByRole("button", { name: "Add task" }));
      const add = within(await doc.findByRole("dialog", { name: "Add task" }));
      fireEvent.change(add.getByRole("textbox", { name: "Task" }), {
        target: { value: "QA checks" },
      });
      await choose(add, "Purple");
      fireEvent.click(add.getByRole("button", { name: "Add task" }));
      const slot = await doc.findByRole("button", {
        name: "Create schedule · QA checks",
      });
      fireEvent.click(slot);
      const create = within(
        await doc.findByRole("dialog", { name: "QA checks" }),
      );
      expect(
        create.getByRole("option", { name: "Purple", selected: true }),
      ).toBeTruthy();
      await choose(create, "Orange");
      fireEvent.click(create.getByRole("button", { name: "Save" }));
      const bar = await doc.findByRole("button", { name: /^QA checks,/ });
      expect(bar.getAttribute("style")).toContain("--hue-orange");
      fireEvent.click(bar);
      const edit = within(
        await doc.findByRole("dialog", { name: "QA checks" }),
      );
      await choose(edit, "Blue");
      fireEvent.click(edit.getByRole("button", { name: "Close" }));
      expect(bar.getAttribute("style")).toContain("--hue-orange");
      fireEvent.click(bar);
      const reopened = within(
        await doc.findByRole("dialog", { name: "QA checks" }),
      );
      await choose(reopened, "Green");
      fireEvent.click(reopened.getByRole("button", { name: "Save" }));
      await waitFor(() =>
        expect(bar.getAttribute("style")).toContain("--hue-green"),
      );
      expect(
        bar.querySelector("[data-gantt-progress]")?.getAttribute("style"),
      ).toContain("--hue-green");
      if (mode === "tree")
        expect(h.session.collectionItems("project-tasks")).toContainEqual(
          expect.objectContaining({ name: "QA checks", tone: "green" }),
        );
    } finally {
      h.view.unmount();
    }
  },
  15000,
);

it("계산식으로 바뀐 색상 필드에 열려 있던 폼의 선택을 저장하지 않는다", async () => {
  const { h, table } = await openGantt(1);
  try {
    const opened = ganttBinding(h.session.root!, table().id, h.runtime);
    const scene = tableTimelineScene(table().props, "en-US", Date.now())!;
    const draft = ganttDraft(scene.bars.get("release")!.task, scene.zone)!;
    const before = h.session.editSeq();
    act(() =>
      h.session.receive({
        type: "CATALOG_DATA",
        version: 1,
        variables: [],
        apiEndpoints: [],
        collections: h.session.collections.map((c) => ({
          ...c,
          schema: c.schema?.map((field) =>
            field.key === "tone"
              ? { ...field, formula: "'name-field'" }
              : field,
          ),
        })),
      } as never),
    );
    expect(
      saveGanttTask(
        h.session.root!,
        table().id,
        h.runtime,
        "release",
        opened,
        draft,
        {
          ...draft,
          color: "purple",
        },
      ),
    ).toBe(false);
    expect(h.session.editSeq()).toBe(before);
    const doc = within(document.body);
    fireEvent.click(await doc.findByRole("button", { name: "Add task" }));
    const add = within(await doc.findByRole("dialog", { name: "Add task" }));
    expect(add.queryByRole("listbox", { name: "Color" })).toBeNull();
  } finally {
    h.view.unmount();
  }
});

it("읽기 전용으로 바뀐 Gantt에서는 열려 있던 작업 추가 폼으로 쓸 수 없다", async () => {
  const { h } = await openGantt(2, "tree");
  try {
    const doc = within(document.body);
    await waitFor(() =>
      expect(document.querySelector("[data-gantt-create=task]")).toBeTruthy(),
    );
    fireEvent.click(await doc.findByRole("button", { name: "Add task" }));
    await doc.findByRole("dialog", { name: "Add task" });
    const column = [...h.workspace.root.domInputs.values()].find(
      (n) => n.ruleId === "Column" && n.props.columnKind === "timeline",
    )!;
    act(() => h.declare(column.sourceId as NodeId, { isReadOnly: true }));
    await waitFor(() =>
      expect(doc.queryByRole("dialog", { name: "Add task" })).toBeNull(),
    );
    expect(doc.queryByRole("button", { name: "Add task" })).toBeNull();
    expect(h.session.collectionItems("project-tasks")).toHaveLength(2);
  } finally {
    h.view.unmount();
  }
});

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
        const today = within(toolbar).getByRole("button", { name: "Today" });
        const canvasToday = h.workspace.root.canvasInputs.get(
          today.getAttribute("data-catalog-id")!,
        );
        expect(canvasToday?.bindingId).toBe("button");
        const todayTarget = h.workspace.itemOfRecord(canvasToday!.id)?.target;
        expect(todayTarget?.kind).toBe("descendant");
        act(() => {
          h.workspace.execute(
            setFields({
              targets: [todayTarget!],
              props: { label: { kind: "set", value: "Jump to today" } },
            }),
          );
          h.flush();
        });
        await within(toolbar).findByRole("button", { name: "Jump to today" });
        const labelId = within(toolbar)
          .getByText("Jump to today")
          .getAttribute("data-catalog-id")!;
        expect(h.workspace.root.canvasInputs.get(labelId)?.props.children).toBe(
          "Jump to today",
        );
        expect(within(grid).queryAllByRole("checkbox")).toHaveLength(0);
        // The period is a Calendar's header (사용자 결정 2026-12-03): previous · heading · next in
        // its heading group, the heading the Gantt's period — no date popover button.
        const month = toolbar.querySelector<HTMLElement>("header > .month")!;
        expect([...month.children].map((part) => part.tagName)).toEqual([
          "BUTTON",
          "H2",
          "BUTTON",
        ]);
        expect(
          within(month).getByRole("button", { name: "Previous period" }),
        ).toBe(month.firstElementChild);
        expect(within(month).getByRole("button", { name: "Next period" })).toBe(
          month.lastElementChild,
        );
        const heading = within(month).getByRole("heading");
        expect(heading.className).toBe("react-aria-CalendarHeading");
        expect(heading.textContent).toMatch(/^[A-Z][a-z]+ \d{4}$/);
        const canvasHeading = h.workspace.root.canvasInputs.get(
          heading.getAttribute("data-catalog-id")!,
        );
        expect(canvasHeading?.bindingId).toBe("calendarheading");
        expect(canvasHeading?.props.children).toBe(heading.textContent);
        expect(within(toolbar).queryByRole("dialog")).toBeNull();
        expect(
          within(toolbar).queryByRole("button", { name: heading.textContent! }),
        ).toBeNull();
        fireEvent.click(within(toolbar).getByRole("button", { name: /Week/ }));
        fireEvent.click(await h.view.findByRole("option", { name: "Month" }));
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
  it("시간축 열을 Text 로 바꾼 Gantt 의 기간 제목은 일반 Heading 으로 그려진다 (Calendar 밖)", async () => {
    const { h } = await openGantt(2);
    try {
      const toolbar = await h.view.findByRole("toolbar", {
        name: "Gantt navigation",
      });
      const column = [...h.workspace.root.canvasInputs.values()].find(
        (record) => record.props.columnKind === "timeline",
      )!;
      act(() => {
        h.workspace.execute(
          setFields({
            targets: [h.workspace.itemOfRecord(column.id)!.target],
            props: { columnKind: { kind: "set", value: "text" } },
          }),
        );
        h.flush();
      });
      await waitFor(() =>
        expect(
          [...h.workspace.root.canvasInputs.values()].some(
            (record) => record.props.columnKind === "timeline",
          ),
        ).toBe(false),
      );
      // Without a timeline column the toolbar's parts are not projected: the heading record has
      // no period text and no Gantt mark — what a reloaded Preview · Publish draws. RAC's own
      // `CalendarHeading` throws there (no calendar state); ours is the plain Heading.
      const record = [...h.workspace.root.domInputs.values()].find((node) =>
        /gantt-nav__period$/.test(node.sourceId ?? ""),
      )!;
      expect(record.props).toEqual({});
      const drawn = render(
        createElement(CatalogCalendarHeading, { node: record, style: {} }),
      );
      try {
        const heading = within(drawn.container).getByRole("heading", {
          level: 2,
        });
        expect(heading.className).toBe("react-aria-CalendarHeading");
        expect(heading.textContent).toBe("");
      } finally {
        drawn.unmount();
      }
      expect(toolbar.isConnected).toBe(true);
    } finally {
      h.view.unmount();
      vi.restoreAllMocks();
    }
  });
  it("시간축 열을 Text 로 바꾸면 Preview 의 탐색 도구도 다시 해석된다 — 기간 글자가 남지 않고 버튼 이름은 그대로", async () => {
    const { h } = await openGantt(2);
    try {
      const toolbar = await h.view.findByRole("toolbar", {
        name: "Gantt navigation",
      });
      expect(
        within(toolbar).getByRole("heading", { level: 2 }).textContent,
      ).toMatch(/^[A-Z][a-z]+ \d{4}$/);
      const column = [...h.workspace.root.canvasInputs.values()].find(
        (record) => record.props.columnKind === "timeline",
      )!;
      act(() => {
        h.workspace.execute(
          setFields({
            targets: [h.workspace.itemOfRecord(column.id)!.target],
            props: { columnKind: { kind: "set", value: "text" } },
          }),
        );
        h.flush();
      });
      const part = (
        root: { domInputs: ReadonlyMap<string, CatalogConsumerNode> },
        key: string,
      ) =>
        [...root.domInputs.values()].find((node) =>
          node.sourceId.endsWith(`gantt-nav__${key}`),
        )!;
      // The Preview replica takes the edit as a `put` of the Column: the Table alone was the
      // region resolved again, and the toolbar beside it kept the period of a time axis that is
      // gone (2026-12-03).
      await waitFor(() =>
        expect(part(h.session.root!, "period").props).toEqual({}),
      );
      for (const root of [h.workspace.root, h.session.root!]) {
        expect(part(root, "period").props).toEqual({});
        // (An icon-only button's name is not the time axis' — it stays without one.)
        expect(part(root, "prev").ariaLabel).toBe("Previous period");
        expect(part(root, "next").ariaLabel).toBe("Next period");
        expect(part(root, "plus").ariaLabel).toBe("Zoom in");
        expect(part(root, "minus").ariaLabel).toBe("Zoom out");
      }
      await waitFor(() =>
        expect(
          within(toolbar).getByRole("heading", { level: 2 }).textContent,
        ).toBe(""),
      );
      within(toolbar).getByRole("button", { name: "Previous period" });
      within(toolbar).getByRole("button", { name: "Next period" });
    } finally {
      h.view.unmount();
      vi.restoreAllMocks();
    }
  });
  it("Table 선택 모드에서 전용 선택 열을 사용하고 작업 이름 셀을 보존한다", async () => {
    const { h, id } = await openGantt(2);
    try {
      await h.view.findByRole("grid");
      act(() => {
        h.workspace.execute(
          setFields({
            targets: [{ kind: "node", id }],
            props: { selectionMode: { kind: "set", value: "multiple" } },
          }),
        );
        h.flush();
      });
      const grid = await h.view.findByRole("grid");
      const checkboxes = await within(grid).findAllByRole("checkbox");
      expect(checkboxes).toHaveLength(3);
      expect(checkboxes[0]!.closest('[role="columnheader"]')).toBeTruthy();
      expect(
        within(grid)
          .getByRole("rowheader", { name: "Release" })
          .querySelector("input"),
      ).toBeNull();
      fireEvent.click(checkboxes[1]!);
      await waitFor(() =>
        expect(
          checkboxes[1]!.closest('[role="row"]')?.getAttribute("aria-selected"),
        ).toBe("true"),
      );
    } finally {
      h.view.unmount();
      vi.restoreAllMocks();
    }
  });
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
  // 2026-12-03: the off days, minor ticks and row divider were nine elements in every row's cell —
  // restyled at each row a scroll brought in. A body cell draws them as its track's background.
  it("본문 칸은 주말·눈금·행 구분선을 요소 없이 그린다", async () => {
    const { h } = await openGantt(3);
    try {
      await h.view.findByRole("button", { name: /Release.*50%/ });
      const cells = [
        ...h.view.container.querySelectorAll<HTMLElement>(
          '[data-gantt-part="cell"]',
        ),
      ];
      expect(cells.length).toBe(3);
      for (const cell of cells) {
        const decor = [...cell.children].filter(
          (el) =>
            el.getAttribute("aria-hidden") === "true" &&
            !el.matches("[data-gantt-today],[data-gantt-link]"),
        );
        expect(decor).toEqual([]);
      }
    } finally {
      h.view.unmount();
      vi.restoreAllMocks();
    }
  }, 15000);
  // 2026-12-03: a drop wrote one row and re-read every bound list of the page (`refreshRows()` with
  // no collection — 400 ms at 4x CPU in the production build with a second 950-row Table on it).
  it("작업 한 행을 고치면 그 collection 을 읽는 목록만 다시 읽는다", async () => {
    const { h } = await openGantt(3);
    try {
      await h.view.findByRole("button", { name: /Release.*50%/ });
      const root = (
        h.session as unknown as { currentRoot: CatalogCompositionRoot }
      ).currentRoot;
      const refresh = vi.spyOn(root, "refreshRows");
      act(() => {
        h.session.updateMany("project-tasks", [
          { key: "release", fields: { percent: 60 } },
        ]);
      });
      expect(refresh).toHaveBeenCalledTimes(1);
      expect([...(refresh.mock.calls[0]![0] ?? ["every list"])]).toEqual([
        "data:collection:project-tasks",
      ]);
      await h.view.findByRole("button", { name: /Release.*60%/ });
    } finally {
      h.view.unmount();
      vi.restoreAllMocks();
    }
  }, 15000);
  // …and of those rows only the one written is resolved again: the others keep their records.
  it("작업 한 행을 고치면 창의 다른 행 record 는 그대로 둔다", async () => {
    const { h } = await openGantt(200);
    try {
      await h.view.findByRole("button", { name: /Release.*50%/ });
      const root = (
        h.session as unknown as { currentRoot: CatalogCompositionRoot }
      ).currentRoot;
      const rowRecords = () =>
        new Map(
          [...root.domInputs.values()]
            .filter((record) => record.rowIndex !== undefined)
            .map((record) => [record.id, record] as const),
        );
      const before = rowRecords();
      expect(before.size).toBeGreaterThan(20);
      act(() => {
        h.session.updateMany("project-tasks", [
          { key: "r5", fields: { percent: 70 } },
        ]);
      });
      await h.view.findByRole("button", { name: /Task 5.*70%/ });
      const after = rowRecords();
      const resolved = [...after].filter(
        ([id, record]) => before.get(id) !== record,
      );
      expect(after.size).toBe(before.size);
      expect(resolved.map(([, record]) => record.rowIndex)).toEqual([6]);
    } finally {
      h.view.unmount();
      vi.restoreAllMocks();
    }
  }, 15000);
  // A window move changes the record's timeline source (its rows), not the view the toolbar draws.
  it("행 창이 움직여도 툴바 컨트롤은 다시 그리지 않는다", async () => {
    const { h, showRows, window } = await openGantt(200);
    try {
      await h.view.findByRole("button", { name: /Release.*50%/ });
      toolbarWires.count = 0;
      act(() => showRows(window().owner, 40, 50, 200));
      await waitFor(() => expect(window().start).toBeGreaterThan(0));
      expect(toolbarWires.count).toBe(0);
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
  // 2026-12-03 user report (Gantt is slow next to ReUI): every wheel step projected the Table's
  // columns again — the whole Table resolved (1,033 of 1,057 ms in a pan's profile).
  it("가로 이동 · 확대는 표 열을 다시 투영하지 않고 시간축 칸만 다시 그린다", async () => {
    const { h, table, remembered } = await openGantt(3);
    try {
      await h.view.findByRole("button", { name: /Release.*50%/ });
      const id = table().id;
      const axis = {
        scale: "week",
        start: "2026-11-22",
        end: "2026-11-29",
        zoom: 1,
      } as const;
      act(() => h.session.tables.setTableState(id, { timeline: axis }));
      await waitFor(() =>
        expect(
          JSON.parse(String(table().props.catalogTimelineSource)).start,
        ).toBe(axis.start),
      );
      const barLeft = () =>
        h.view.getByRole("button", { name: /Release.*50%/ }).style.left;
      const resting = barLeft();
      const project = vi.spyOn(
        h.session.tables as unknown as {
          projectTableColumns(tableId: string): void;
        },
        "projectTableColumns",
      );
      const record = table();
      act(() =>
        h.session.tables.setTableState(id, {
          timeline: { ...axis, offset: 86_400_000 },
        }),
      );
      act(() =>
        h.session.tables.setTableState(id, {
          timeline: { ...axis, offset: 86_400_000, zoom: 2 },
        }),
      );
      expect(project).not.toHaveBeenCalled();
      expect(table()).toBe(record);
      await waitFor(() => expect(barLeft()).not.toBe(resting));
      const stored = [...remembered.values()].map((v) => JSON.parse(v));
      expect(
        stored.some(
          (value) =>
            value[id]?.timeline?.offset === 86_400_000 &&
            value[id]?.timeline?.zoom === 2,
        ),
      ).toBe(true);
      // A change of what the columns show projects them, the axis at the view the cells drew.
      act(() =>
        h.session.tables.setTableState(id, {
          timeline: {
            ...axis,
            offset: 86_400_000,
            zoom: 2,
            barLabel: "outside",
          },
        }),
      );
      expect(project).toHaveBeenCalledTimes(1);
      expect(
        JSON.parse(String(table().props.catalogTimelineSource)),
      ).toMatchObject({ offset: 86_400_000, zoom: 2 });
    } finally {
      h.view.unmount();
      vi.restoreAllMocks();
    }
  }, 15000);
  // Codex stop review 2026-12-03: the edit paths read the record's axis — a bar a pan brought into
  // view was not in it, and its save · delete were refused.
  it("가로 이동으로 보이게 된 막대도 편집을 저장하고 일정을 지운다", async () => {
    const { h, table } = await openGantt();
    try {
      await h.view.findByRole("button", { name: /Release.*50%/ });
      const id = table().id;
      const later = {
        scale: "week",
        start: "2026-12-06",
        end: "2026-12-13",
        zoom: 1,
      } as const;
      act(() => h.session.tables.setTableState(id, { timeline: later }));
      await waitFor(() =>
        expect(
          h.view.queryByRole("button", { name: /Release.*50%/ }),
        ).toBeNull(),
      );
      act(() =>
        h.session.tables.setTableState(id, {
          timeline: { ...later, offset: -14 * 86_400_000 },
        }),
      );
      await h.view.findByRole("button", { name: /Release.*50%/ });
      const opened = ganttBinding(h.session.root!, id, h.runtime);
      const draft = ganttDraft(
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
      let saved = false;
      act(() => {
        saved = saveGanttTask(
          h.session.root!,
          id,
          h.runtime,
          "release",
          opened,
          draft,
          { ...draft, title: "Release moved" },
        );
      });
      expect(saved).toBe(true);
      await waitFor(() =>
        expect(h.session.collectionItems("project-tasks")[0]).toMatchObject({
          name: "Release moved",
        }),
      );
      const bar = tableTimelineScene(
        table().props,
        "en-US",
        Date.now(),
        undefined,
        h.session.tables.tableState(id).timeline,
      )!.bars.get("release")!;
      let removed = false;
      act(() => {
        removed = deleteGanttSchedule(
          h.session.root!,
          id,
          h.runtime,
          bar,
          opened,
        );
      });
      expect(removed).toBe(true);
    } finally {
      h.view.unmount();
      vi.restoreAllMocks();
    }
  }, 15000);
});

it("첫 자식을 추가하면 열린 일정 편집이 닫히고, 마지막 자식을 지우면 부모 일정을 다시 편집한다", async () => {
  const { h, table } = await openGantt(1, "tree");
  const doc = within(document.body);
  try {
    act(() => {
      h.session.updateMany("project-tasks", [
        {
          key: "release",
          fields: { begin: "2026-11-23", finish: "2026-11-25" },
        },
      ]);
    });
    const leaf = await doc.findByRole("button", { name: /^Release,/ });
    const owner = table().id;
    const original = tableTimelineScene(table().props, "en-US")!.bars.get(
      "release",
    )!;
    const draft = ganttDraft(original.task, "UTC")!;
    const binding = ganttBinding(h.session.root!, owner, h.runtime);
    fireEvent.click(leaf);
    await doc.findByRole("dialog", { name: "Release" });
    act(() => {
      h.session.append("project-tasks", {
        id: "first-child",
        parent: "release",
        name: "Checks",
        begin: "2026-11-24",
        finish: "2026-11-26",
      });
    });
    const summary = await doc.findByRole("img", { name: /^Release,/ });
    expect(doc.queryByRole("dialog")).toBeNull();
    expect(doc.queryByRole("button", { name: /^Release,/ })).toBeNull();
    expect(summary.querySelector("[data-gantt-handle]")).toBeNull();
    fireEvent.click(summary);
    expect(doc.queryByRole("dialog")).toBeNull();
    const seq = h.session.editSeq();
    expect(
      saveGanttTask(
        h.session.root!,
        owner,
        h.runtime,
        "release",
        binding,
        draft,
        { ...draft, title: "Stale edit" },
      ),
    ).toBe(false);
    expect(h.session.editSeq()).toBe(seq);
    act(() => h.session.tables.expandTableRows(owner, ["release"]));
    expect(await doc.findByRole("button", { name: /^Checks,/ })).toBeTruthy();
    act(() => {
      h.session.remove("project-tasks", ["first-child"], { storeKeys: true });
    });
    fireEvent.click(await doc.findByRole("button", { name: /^Release,/ }));
    expect(await doc.findByRole("dialog", { name: "Release" })).toBeTruthy();
  } finally {
    h.view.unmount();
  }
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

it("작업 기간의 마지막 날을 포함해 표시하고 마일스톤을 하루 일정으로 전환한다", async () => {
  const { h } = await openGantt();
  async function open() {
    fireEvent.click(await h.view.findByRole("button", { name: /^Release,/ }));
    return within(await h.view.findByRole("dialog", { name: "Release" }));
  }
  const days = () =>
    Array.from(
      document.querySelectorAll(".gantt-period-input [data-type=day]"),
      (segment) => segment.textContent,
    );
  try {
    const task = await open();
    expect(days()).toEqual(["23", "25"]);
    fireEvent.click(task.getByRole("button", { name: "Remove end date" }));
    fireEvent.click(task.getByRole("button", { name: "Save" }));
    expect(h.session.collectionItems("project-tasks")[0]).toMatchObject({
      begin: "2026-11-23",
      finish: null,
    });
    const milestone = await open();
    fireEvent.click(milestone.getByRole("button", { name: "Add end date" }));
    expect(days()).toEqual(["23", "23"]);
    fireEvent.click(milestone.getByRole("button", { name: "Save" }));
    expect(h.session.collectionItems("project-tasks")[0]).toMatchObject({
      begin: "2026-11-23",
      finish: "2026-11-24",
    });
  } finally {
    h.view.unmount();
  }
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
