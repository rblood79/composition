import { catalogOwnerDecidedProps } from "../../../../../../packages/shared/src/catalog/runtime/ownerDecidedProps";
import {
  CATALOG_CELL_LINE_PROP,
  catalogGanttLineCss,
} from "../../../../../../packages/shared/src/catalog/runtime/tableCellMerge";
import {
  catalogCanvasNodeData,
  catalogItemRowHeight,
} from "../../../builder/catalogRuntime/canvasBinding";
import { catalogItemInsertChoices } from "../../../builder/catalogRuntime/itemInsert";
import { catalogRuleShapes } from "../../../builder/catalogRuntime/ruleShapes";
import { tableTimelineShapes } from "../../../builder/catalogRuntime/tableTimelineShapes";
import type { Shape } from "@composition/rendering";
import { ganttTodayFade } from "../../../../../../packages/shared/src/catalog/runtime/ganttTrackBackground";
import { ganttTodayAlpha } from "../../../../../../packages/shared/src/catalog/rule/tableTimeline";
import { catalogDerivedRestVisual } from "../../../../../../packages/shared/src/catalog/runtime/libraryVisual";
import { setFields } from "../../../../../../packages/shared/src/catalog/commands/fields";
import { createComponent } from "../../../../../../packages/shared/src/catalog/commands";
import { detachInstances } from "../../../../../../packages/shared/src/catalog/commands/components";
import { addRecord } from "../../../../../../packages/shared/src/catalog/commands/project";
import {
  GANTT_ID,
  GANTT_TABLE_ID,
} from "../../../../../../packages/shared/src/catalog/document/ganttIdentity";
import { definitionTypeName } from "../../../../../../packages/shared/src/catalog/commands/context";
import {
  moveNodes,
  setSiteSettings,
  unlockOrigin,
} from "../../../../../../packages/shared/src/catalog/commands";
import { nodeOwnedChildren } from "../../../../../../packages/shared/src/catalog/resolution/templateOwners";
import { tableTimelineScene } from "../../../../../../packages/shared/src/catalog/runtime/tableTimelineScene";
import { catalogTimelineSourceOf } from "../../../../../../packages/shared/src/catalog/resolution/tableTimelineSource";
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
import type {
  NodeId,
  StateVariableEntry,
} from "../../../../../../packages/shared/src/catalog/document/types";
import type { CatalogCompositionRoot } from "../../../../../../packages/shared/src/catalog/runtime/compositionRoot";
import type { CatalogConsumerNode } from "../../../../../../packages/shared/src/catalog/runtime/compositionRoot";
import { openAdr280Preview } from "./support/adr280Harness";
import { ganttViewStore } from "../../../../../../packages/shared/src/catalog/runtime/ganttSlots";

async function openGantt(
  count = 1,
  mode?: "tree" | "children" | "customKey" | "authored" | "resource",
  palette: string[] = [],
) {
  const remembered = new Map<string, string>();
  const h = await openAdr280Preview(palette, {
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
  // ADR-334 — the palette's Gantt is the `Gantt` type's origin: `Gantt > Toolbar + Table`.
  // (The origin's Start date — the sample tasks stay at their fixture days, not today's.)
  const cmd = catalogPaletteInsertCommand(host, "Gantt", {
    defaultDate: "2026-11-23",
  });
  expect(cmd).toBeDefined();
  const groupId = workspace.execute(cmd!).plan.selectAfter![0] as NodeId;
  const group = workspace.runtime.graph.getEntry(groupId);
  if (group?.kind !== "node") throw Error("Missing Gantt");
  const id = nodeOwnedChildren(group)[1];
  if (!id) throw Error("Missing Gantt table");
  const types = [groupId, ...nodeOwnedChildren(group).slice(0, 2)].map(
    (nodeId) => {
      const entry = workspace.runtime.graph.getEntry(nodeId);
      return entry?.kind === "node"
        ? definitionTypeName(workspace.runtime.graph, entry.definitionId)
        : undefined;
    },
  );
  expect(types).toEqual(["Gantt", "Toolbar", "Table"]);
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
            ...(mode === "resource" ? { resource: "team-field" } : {}),
          },
        })!,
      ),
    );
    h.declare(id, { rememberState: true });
    const entry = workspace.runtime.graph.getEntry(id);
    expect(entry?.kind === "node" && entry.rowDisplay).toEqual({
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
          keyField: mode === "customKey" ? "code" : "key-field",
          schema: [
            {
              id: "parent",
              key: "parent",
              type: "string",
              reference: {
                collectionId: "project-tasks",
                keyField: mode === "customKey" ? "code" : "key-field",
                hierarchy: { name: "parent", kind: "containment" },
              },
            },
            { id: "team-field", key: "team", type: "string" },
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
              ...(mode === "resource" ? { team: "Studio" } : {}),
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
              ...(mode === "resource"
                ? { team: i === 0 ? "Ops" : "Studio" }
                : {}),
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
  const window = () => {
    for (const node of h.session.root!.domInputs.values()) {
      if (node.rowWindow) return node.rowWindow;
    }
    throw new Error("Gantt row window missing");
  };
  return { h, id, gantt: groupId, showRows, table, window, remembered };
}

// ADR-335 Phase 3 (완성도 7(c)) — a ko site: the Gantt's untouched column names and scale name and
// the Table's default name are Korean (the origins' `localizedProps`, `CatalogTable`'s name).
it("ko 사이트의 Gantt 열 머리글 · 척도 이름 · 표 이름은 한국어다", async () => {
  const { h } = await openGantt(0, "authored");
  try {
    await h.view.findByRole("treegrid");
    act(() => {
      h.workspace.execute(setSiteSettings({ patch: { lang: "ko-KR" } }));
    });
    h.flush();
    await waitFor(() =>
      expect(h.view.getByRole("treegrid").getAttribute("aria-label")).toBe(
        "표",
      ),
    );
    expect(
      within(h.view.getByRole("treegrid")).getAllByRole("columnheader")[0]!
        .textContent,
    ).toContain("작업");
    expect(
      [...h.workspace.root.canvasInputs.values()].some(
        (record) =>
          record.ruleId === "Select" && record.props.placeholder === "척도",
      ),
    ).toBe(true);
  } finally {
    h.view.unmount();
    vi.restoreAllMocks();
  }
});

/**
 * The element `find` returns once it has stayed the same one (still in the document) over a pause.
 * A Gantt's rows are drawn again once after the first paint (a lazy chunk · the virtualizer's row
 * estimate settling); on a loaded machine that happens after a test found its grip, so the focus and
 * keys went to an element already gone (live: focus fell to `body`, `grip.isConnected` false).
 */
async function stableElement<T extends Element>(
  find: () => T | null | undefined,
  pause = 200,
): Promise<T> {
  let found: T | null | undefined;
  await waitFor(async () => {
    const first = find();
    expect(first).toBeTruthy();
    await new Promise((resolve) => setTimeout(resolve, pause));
    expect(first!.isConnected).toBe(true);
    expect(find()).toBe(first);
    found = first;
  });
  return found!;
}

// ADR-335 Phase 3 (완성도 7(c)) — a Gantt row's name is its task's: RAC reads its row header cell's
// `textValue` (`TableCollection.getTextValue`) — a keyboard row move says where it drops by name
// (「Insert after 」 before: the cell's children are its tree row part).
it("행 순서 키 끌기는 놓을 자리를 행 이름으로 말한다", async () => {
  const { h } = await openGantt(0, "authored");
  try {
    await h.view.findByRole("treegrid");
    const grip = await stableElement(() =>
      h.view.queryByRole("button", { name: /Reorder rows · Project brief/ }),
    );
    act(() => grip.focus());
    fireEvent.keyDown(grip, { key: "Enter" });
    fireEvent.keyUp(grip, { key: "Enter" });
    await waitFor(() =>
      expect(
        [...document.querySelectorAll("[aria-live]")]
          .map((region) => region.textContent)
          .join(" "),
      ).toMatch(/Insert (after|before|between) [A-Z]/),
    );
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
  } finally {
    h.view.unmount();
    vi.restoreAllMocks();
  }
});

// ADR-335 Phase 3 (완성도 7(c)) — a summary's name says its span as its children's do: dates only
// (before, its ISO span read as timed — 「Dec 7, 2026, 12:00 AM」).
it("요약 막대의 이름은 자식처럼 날짜만 말한다", async () => {
  const { h } = await openGantt(0, "authored");
  try {
    await h.view.findByRole("treegrid");
    const summary = await waitFor(() => {
      const bar = h.view
        .getByRole("treegrid")
        .querySelector('[data-gantt-bar="summary"][data-gantt-key="planning"]');
      expect(bar).toBeTruthy();
      return bar!;
    });
    const name = summary.getAttribute("aria-label")!;
    expect(name).toMatch(/^Planning, .*\d{4}/);
    expect(name).not.toMatch(/AM|PM|:/);
  } finally {
    h.view.unmount();
    vi.restoreAllMocks();
  }
});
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
      selector: "[data-gantt-row-key] > .table-tree-text",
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
      await doc.findByRole("button", { name: "Add task" });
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
            selector: "[data-gantt-row-key] > .table-tree-text",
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
      await doc.findByRole("button", { name: "Add task" });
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
  const { h, gantt } = await openGantt(2, "tree");
  try {
    const doc = within(document.body);
    await doc.findByRole("button", { name: "Add task" });
    fireEvent.click(await doc.findByRole("button", { name: "Add task" }));
    await doc.findByRole("dialog", { name: "Add task" });
    // (ADR-334 — Read only is the Gantt root's.)
    act(() => h.declare(gantt, { isReadOnly: true }));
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
  it("탐색 도구와 가상 표의 형제 구조 및 월 보기 변경", async () => {
    const { h, table } = await openGantt(160);
    try {
      const toolbar = await h.view.findByRole("toolbar", {
        name: "Gantt navigation",
      });
      await waitFor(() => expect(h.view.getByRole("grid").tagName).toBe("DIV"));
      const grid = h.view.getByRole("grid");
      // (The Table's box is RAC's resizable container — its task Column resizes.)
      expect(toolbar.parentElement).toBe(
        grid.closest(".react-aria-ResizableTableContainer")?.parentElement,
      );
      expect(
        toolbar.compareDocumentPosition(grid) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      expect(within(grid).queryByRole("button", { name: "Today" })).toBeNull();
      expect(
        within(toolbar).getByRole("button", { name: "Today" }),
      ).toBeTruthy();
      const today = within(toolbar).getByRole("button", { name: "Today" });
      const canvasToday = h.workspace.root.canvasInputs.get(
        today.getAttribute("data-catalog-id")!,
      );
      // (S2 Toolbar = action group — its buttons are ActionButtons, 2026-12-04.)
      expect(canvasToday?.bindingId).toBe("actionbutton");
      const todayTarget = h.workspace.itemOfRecord(canvasToday!.id)?.target;
      // (ADR-334 — a placed Gantt owns its toolbar: the button is its node.)
      expect(todayTarget?.kind).toBe("node");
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
      // (ADR-336 사용자 결정 1 — the week scale titles its week's range.)
      expect(heading.textContent).toMatch(
        /^[A-Z][a-z]{2} \d{1,2}\u2009–\u2009(?:[A-Z][a-z]{2} )?\d{1,2}, \d{4}$/,
      );
      const canvasHeading = h.workspace.root.canvasInputs.get(
        heading.getAttribute("data-catalog-id")!,
      );
      expect(canvasHeading?.bindingId).toBe("calendarheading");
      // (The Canvas's text is derived with the record — ADR-336 F5.)
      expect(canvasHeading?.derivedProps?.children).toBe(heading.textContent);
      expect(within(toolbar).queryByRole("dialog")).toBeNull();
      expect(
        within(toolbar).queryByRole("button", { name: heading.textContent! }),
      ).toBeNull();
      fireEvent.click(within(toolbar).getByRole("button", { name: /Week/ }));
      fireEvent.click(await h.view.findByRole("option", { name: "Month" }));
      await waitFor(() =>
        expect(catalogTimelineSourceOf(table().props)!.scale).toBe("month"),
      );
    } finally {
      h.view.unmount();
      vi.restoreAllMocks();
    }
  });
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
      const record = [...h.workspace.root.domInputs.values()].find(
        (node) => node.props.slot === "title",
      )!;
      expect(record.props).toEqual({ slot: "title" });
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
      ).toMatch(
        /^[A-Z][a-z]{2} \d{1,2}\u2009–\u2009(?:[A-Z][a-z]{2} )?\d{1,2}, \d{4}$/,
      );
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
      // (ADR-334 — a toolbar part is the Gantt's slot.)
      const slots: Record<string, string> = {
        period: "title",
        prev: "previous",
        next: "next",
        plus: "zoomIn",
        minus: "zoomOut",
      };
      const part = (
        root: { domInputs: ReadonlyMap<string, CatalogConsumerNode> },
        key: string,
      ) =>
        [...root.domInputs.values()].find(
          (node) => node.props.slot === slots[key],
        )!;
      // The Preview replica takes the edit as a `put` of the Column: the Table alone was the
      // region resolved again, and the toolbar beside it kept the period of a time axis that is
      // gone (2026-12-03).
      await waitFor(() =>
        expect(part(h.session.root!, "period").props).toEqual({
          slot: "title",
        }),
      );
      for (const root of [h.workspace.root, h.session.root!]) {
        expect(part(root, "period").props).toEqual({ slot: "title" });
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
    const { h, gantt } = await openGantt();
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

      // (ADR-334 §6.1 — 「일정 변경」 is the Gantt root's When.)
      act(() =>
        h.rule(gantt, "onEventChange", { opcode: "toast", message: "saved" }),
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
            !el.matches("[data-gantt-today],[data-gantt-links]"),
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
      // (ADR-334 · ADR-335 Phase 3 — the Gantt's running view: its action and scale keep their
      //  identity, so the slot values the Gantt makes from them — and RAC's consumers — stay.)
      const record = [...h.session.root!.domInputs.values()].find(
        (node) => node.ruleId === "Gantt",
      )!;
      const store = ganttViewStore(h.session.root!, record.id);
      await waitFor(() => expect(store.get()?.onAction).toBeDefined());
      const before = store.get()!;
      act(() => showRows(window().owner, 40, 50, 200));
      await waitFor(() => expect(window().start).toBeGreaterThan(0));
      expect(store.get()!.onAction).toBe(before.onAction);
      expect(store.get()!.scale).toBe(before.scale);
    } finally {
      h.view.unmount();
      vi.restoreAllMocks();
    }
  }, 15000);
  // ADR-334 Phase 4 (G4) — the axis reads every row shown, not the window's: a window move leaves
  // the Table record (and its axis) as it is, as a plain Table's — the rows change, the bars and the
  // lines over the window's edge stay (5,000 rows scrolled twice a plain Table's cost before).
  it("200행 창을 옮겨도 Table record 와 시간축은 그대로이고 창 밖과 이어진 의존선을 그린다", async () => {
    const { h, showRows, table, window } = await openGantt(200);
    try {
      await h.view.findByRole("button", { name: /Release.*50%/ });
      expect(
        h.view.container.querySelector("[data-gantt-link=violated]"),
      ).not.toBeNull();
      const record = table();
      const source = catalogTimelineSourceOf(record.props)!;
      expect(source.rows.map((r: { key: string }) => r.key)).toEqual(
        window().keys,
      );
      // (ADR-334 Phase 4 — the move resolves the Table, as a plain Table's: not the Gantt with its
      //  toolbar, which reads the axis a move leaves as it is.)
      const regions = vi.spyOn(
        h.session.root! as unknown as {
          flatten: (rootId: string, id: string, onVisit: () => void) => unknown;
        },
        "flatten",
      );
      act(() => showRows(window().owner, 60, 80, 200));
      await waitFor(() => expect(window().start).toBeGreaterThan(0));
      expect(table()).toBe(record);
      const resolved = regions.mock.calls.map((call) => call[1]);
      expect(resolved.length).toBeGreaterThan(0);
      const ganttRecord = [...h.session.root!.domInputs.values()].find(
        (n) => n.ruleId === "Gantt",
      )!;
      expect(ganttRecord).toBeDefined();
      expect(resolved).not.toContain(ganttRecord.id);
      // r110의 선행 작업 (release) 은 창 위 — 그 선은 창 안 막대에 그대로 그려진다.
      act(() => showRows(window().owner, 107, 119, 200));
      await waitFor(() => expect(window().start).toBeGreaterThan(60));
      expect(table()).toBe(record);
      await waitFor(() =>
        expect(
          h.view.container.querySelector("[data-gantt-link]"),
        ).not.toBeNull(),
      );
      expect(h.view.queryByRole("button", { name: /Planning/ })).toBeNull();
    } finally {
      h.view.unmount();
      vi.restoreAllMocks();
    }
  }, 15000);
  // ADR-334 — the axis view is apart from its tasks (`catalogTimelineView`): a view write (the
  // scale, the period) makes no task list again and writes no text of it again — the readers keep
  // their parse.
  it("척도 · 기간 쓰기는 시간축 작업을 다시 만들지 않고 view 만 바꾼다", async () => {
    const { h, table } = await openGantt(200);
    try {
      await h.view.findByRole("button", { name: /Release.*50%/ });
      const id = table().id;
      const tasks = table().props.catalogTimelineSource;
      const stringify = vi.spyOn(JSON, "stringify");
      // (The axis tasks: their rows with the Gantt root's settings — `tableTimelineTasks`.)
      const taskTexts = () =>
        stringify.mock.calls.filter(
          ([value]) =>
            typeof value === "object" &&
            value !== null &&
            "overlapPolicy" in value &&
            "rows" in value,
        ).length;
      const timeline = {
        scale: "week" as const,
        start: "2026-11-22",
        end: "2026-12-06",
        zoom: 1,
      };
      for (const next of [
        { ...timeline, barLabel: "outside" as const },
        { ...timeline, scale: "month" as const },
        { ...timeline, scale: "month" as const, start: "2026-12-01" },
      ]) {
        act(() => h.session.tables.setTableState(id, { timeline: next }));
        await waitFor(() =>
          expect(catalogTimelineSourceOf(table().props)).toMatchObject({
            scale: next.scale,
            start: next.start,
          }),
        );
      }
      expect(table().props.catalogTimelineSource).toBe(tasks);
      expect(taskTexts()).toBe(0);
    } finally {
      h.view.unmount();
      vi.restoreAllMocks();
    }
  }, 15000);
  // The task list's width is the Table's column resize (RAC `ColumnResizer` — the origin's task
  // Column `allowsResizing`, the Table's Column origin with S2's column menu): the Gantt root's
  // 「List width」 (`defaultTreeWidth`) is that Column's width on the Canvas and in the Preview, the
  // width a resize leaves is the Table state's `columnWidths` — no Gantt handle, no Gantt state.
  it("작업 열은 Table 의 열 크기 조절을 쓰고, 목록 너비 (defaultTreeWidth) 가 그 열의 너비다", async () => {
    const { h, table } = await openGantt(2);
    try {
      await h.view.findByRole("button", { name: /Release.*50%/ });
      const taskColumn = (records: Iterable<CatalogConsumerNode>) =>
        [...records].find(
          (record) => record.ruleId === "Column" && record.props.isRowHeader,
        )!;
      const drawn = taskColumn(h.session.root!.domInputs.values());
      expect(drawn.props).toMatchObject({
        allowsResizing: true,
        minWidth: 120,
        width: 200,
      });
      expect(h.view.container.querySelector("[role=separator]")).toBeNull();
      expect(
        h.view.container.querySelector(".react-aria-ResizableTableContainer"),
      ).not.toBeNull();
      expect(
        h.view.container.querySelectorAll(".react-aria-ColumnResizer"),
      ).toHaveLength(1);
      // (S2 `ColumnWithMenu` — a column that resizes has its menu: the keyboard's way to resize.)
      expect(
        h.view.container.querySelector(
          "[role=columnheader] .catalog-column-menu-button",
        ),
      ).not.toBeNull();
      const gantt = [...h.workspace.root.canvasInputs.values()].find(
        (record) => record.ruleId === "Gantt",
      )!;
      act(() => {
        h.workspace.execute(
          setFields({
            targets: [h.workspace.itemOfRecord(gantt.id)!.target],
            props: { defaultTreeWidth: { kind: "set", value: 320 } },
          }),
        );
        h.flush();
      });
      await waitFor(() =>
        expect(taskColumn(h.session.root!.domInputs.values()).props.width).toBe(
          320,
        ),
      );
      expect(
        taskColumn(h.workspace.root.canvasInputs.values()).props.width,
      ).toBe(320);
      // (A resize's width is the Table's — RAC's `onResizeEnd`, by the Column's RAC key.)
      const racKey = String(
        h.view.container
          .querySelector("[role=columnheader][data-pinned]")
          ?.getAttribute("data-key"),
      );
      act(() =>
        h.session.tables.resizeTableColumns(table().id, { [racKey]: 260 }),
      );
      expect(h.session.tables.tableColumnWidths(table().id)).toEqual({
        [racKey]: 260,
      });
      expect(h.session.tables.tableState(table().id).timeline).toBeUndefined();
    } finally {
      h.view.unmount();
      vi.restoreAllMocks();
    }
  }, 15000);
  it("트리 Gantt 의 창 이동도 Table record 를 두고, 축은 펼친 행 전부 · 접으면 요약의 자식을 읽는다 (ADR-334 Phase 4)", async () => {
    const { h, showRows, table, window } = await openGantt(200, "tree");
    try {
      await h.view.findByText("Release", { exact: true });
      const source = () =>
        catalogTimelineSourceOf(table().props)! as {
          rows: { key: string }[];
          summaryRows?: { key: string }[];
        };
      act(() => {
        h.session.tables.setTableState(table().id, {
          expandedKeys: ["release"],
        });
        h.flush();
      });
      await waitFor(() => expect(window().keys.length).toBe(200));
      expect(source().rows.map((r) => r.key)).toEqual(window().keys);
      const record = table();
      act(() => showRows(window().owner, 60, 80, 200));
      await waitFor(() => expect(window().start).toBeGreaterThan(0));
      expect(table()).toBe(record);
      act(() => {
        h.session.tables.setTableState(table().id, { expandedKeys: [] });
        h.flush();
      });
      await waitFor(() =>
        expect(source().rows.map((r) => r.key)).toEqual(["release"]),
      );
      expect(source().summaryRows).toHaveLength(199);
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
        expect(catalogTimelineSourceOf(table().props)!.zoom).toBe(1.25),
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
        expect(catalogTimelineSourceOf(table().props)!).toMatchObject({
          start: panned.anchor,
          offset: panned.offset,
        }),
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
        expect(catalogTimelineSourceOf(table().props)!.start).toBe(axis.start),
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
      expect(catalogTimelineSourceOf(table().props)!).toMatchObject({
        offset: 86_400_000,
        zoom: 2,
      });
    } finally {
      h.view.unmount();
      vi.restoreAllMocks();
    }
  }, 15000);
  // ADR-334 Phase 4 (G4 · P2) — from no view state at all: the first toolbar zoom compares with the
  // record's own view (its root's start values), not with 「no state」 — 100 pans · zooms project
  // the columns 0 times. A first write that changes what the columns show (the scale) still does.
  it("보기 상태 없이 시작한 확대 · 이동 100 회는 표 열을 한 번도 다시 투영하지 않는다", async () => {
    const { h, table } = await openGantt(3);
    try {
      await h.view.findByRole("button", { name: /Release.*50%/ });
      const id = table().id;
      expect(h.session.tables.tableState(id).timeline).toBeUndefined();
      const project = vi.spyOn(
        h.session.tables as unknown as {
          projectTableColumns(tableId: string): void;
        },
        "projectTableColumns",
      );
      const toolbar = () =>
        document.querySelector<HTMLElement>("[role=toolbar]")!;
      const zoomIn = within(toolbar()).getByRole("button", { name: "Zoom in" });
      const zoomOut = within(toolbar()).getByRole("button", {
        name: "Zoom out",
      });
      const view = () => h.session.tables.tableState(id).timeline;
      await waitFor(
        () => {
          fireEvent.click(zoomIn);
          expect(view()).toBeDefined();
        },
        { timeout: 5000 },
      );
      expect(project).not.toHaveBeenCalled();
      for (let step = 1; step < 100; step++) {
        if (step % 3 === 0)
          act(() => {
            fireEvent.click(step % 2 ? zoomIn : zoomOut);
          });
        else
          act(() =>
            h.session.tables.setTableState(id, {
              timeline: {
                ...view()!,
                offset: (view()!.offset ?? 0) + 3_600_000,
              },
            }),
          );
      }
      expect(project).not.toHaveBeenCalled();
      // (What the columns show — the scale — projects them.)
      act(() =>
        h.session.tables.setTableState(id, {
          timeline: { ...view()!, scale: "month" },
        }),
      );
      expect(project).toHaveBeenCalledTimes(1);
    } finally {
      h.view.unmount();
      vi.restoreAllMocks();
    }
  }, 20000);
  // ADR-334 Phase 4 (G4) — the Gantt root is the view's address: its named states (scale · period)
  // follow the toolbar, its When 「척도가 바뀔 때」 · 「기간이 바뀔 때」 run on the user's change, and
  // a rule's Do 「척도 바꾸기」 · 「날짜로 이동」 moves the axis — all through the root's id.
  it("Gantt 루트의 척도 · 기간: 이름 붙인 상태 · When · Do 가 루트를 가리킨다", async () => {
    const { h, table, gantt } = await openGantt(3);
    try {
      await h.view.findByRole("button", { name: /Release.*50%/ });
      const id = table().id;
      const scaleVar = "project:stateVariable:gscale";
      act(() => {
        h.workspace.execute(
          addRecord({
            entry: {
              kind: "stateVariable",
              id: scaleVar,
              ownerId: "project:page:home",
              name: "ganttScale",
              valueType: "string",
              defaultValue: "week",
              source: { nodeId: gantt, prop: "scale" },
            } as StateVariableEntry,
          }),
        );
        h.flush();
      });
      act(() =>
        h.rule(gantt, "onPeriodChange", { opcode: "toast", message: "period" }),
      );
      const ganttRecord = () =>
        [...h.session.root!.domInputs.values()].find(
          (n) => n.ruleId === "Gantt",
        )!.id;
      const view = () => h.session.tables.tableState(id).timeline;
      const toolbar = () =>
        document.querySelector<HTMLElement>("[role=toolbar]")!;
      const next = within(toolbar()).getByRole("button", {
        name: "Next period",
      });
      await waitFor(
        () => {
          fireEvent.click(next);
          expect(view()).toBeDefined();
        },
        { timeout: 5000 },
      );
      // (The toolbar's period: 「기간이 바뀔 때」 once — the scale is the same.)
      await waitFor(() => expect(h.toasts).toEqual(["period"]));
      // (`h.rule` sets the root's rule list: this one replaces the period's.)
      // (A rule's Do on the root — 「날짜로 이동」 — moves its Table's axis and runs no When.)
      act(() =>
        h.rule(gantt, "onScaleChange", [
          { opcode: "toast", message: "scale" },
          {
            opcode: "capability",
            target: { nodeId: gantt },
            capabilityId: "goToDate",
            value: "2027-03-10",
          },
        ] as never),
      );
      // The scale Select's pick (its `SelectContext` slot): 「척도가 바뀔 때」 runs, the named state
      // follows, and the rule's Do sets the period.
      // (The Select's `scale` slot passes its change to the view's action — `components/Gantt.tsx`.)
      const onAction = ganttViewStore(h.session.root!, ganttRecord()).get()!
        .onAction!;
      act(() => onAction({ unit: "month" }));
      await waitFor(() => expect(h.toasts).toEqual(["period", "scale"]));
      expect(h.session.readVariable({ variableId: scaleVar })?.value).toBe(
        "month",
      );
      expect(view()).toMatchObject({
        scale: "month",
        start: "2027-03-01",
        offset: 0,
      });
      expect(h.session.tables.ganttView(ganttRecord(), "referenceDate")).toBe(
        "2027-03-10",
      );
      // 「척도 바꾸기」 from a rule (its Do id · `scale` prop): no When of its own.
      act(() =>
        h.rule(gantt, "onScaleChange", {
          opcode: "capability",
          target: { nodeId: gantt },
          capabilityId: "setGanttScale",
          value: "quarter",
        }),
      );
      act(() => onAction({ unit: "day" }));
      await waitFor(() => expect(view()?.scale).toBe("quarter"));
      expect(h.toasts).toEqual(["period", "scale"]);
      expect(h.session.readVariable({ variableId: scaleVar })?.value).toBe(
        "quarter",
      );
    } finally {
      h.view.unmount();
      vi.restoreAllMocks();
    }
  }, 20000);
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

  // ADR-336 G4 — the shared write core: a form opened on another binding never writes (재판정),
  // and a series occurrence is saved as its exception row — the series row untouched (예외 행).
  it("폼을 연 연결과 지금 연결이 다르면 저장하지 않는다", async () => {
    const { h, table } = await openGantt();
    try {
      await h.view.findByRole("button", { name: /Release.*50%/ });
      const id = table().id;
      const current = ganttBinding(h.session.root!, id, h.runtime)!;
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
      const before = h.session.editSeq();
      let saved = true;
      act(() => {
        saved = saveGanttTask(
          h.session.root!,
          id,
          h.runtime,
          "release",
          { ...current, collectionId: "other-tasks" },
          draft,
          { ...draft, title: "Release moved" },
        );
      });
      expect(saved).toBe(false);
      expect(h.session.editSeq()).toBe(before);
      expect(h.session.collectionItems("project-tasks")[0]).toMatchObject({
        name: "Release",
      });
    } finally {
      h.view.unmount();
      vi.restoreAllMocks();
    }
  }, 15000);

  it("반복 일정의 한 회차 저장은 예외 행 하나를 더하고 반복 행은 그대로 둔다", async () => {
    const { h, table, gantt: groupId } = await openGantt();
    try {
      await h.view.findByRole("button", { name: /Release.*50%/ });
      act(() => {
        h.workspace.execute(
          catalogBindingCommand(
            [{ kind: "node", id: groupId }],
            catalogBindingRef({
              source: "dataTable",
              collectionId: "project-tasks",
              name: "Tasks",
              fieldMap: {
                value: "key-field",
                start: "begin-field",
                end: "end-field",
                title: "name-field",
                recurrence: "rule-field",
                recurringEventId: "series-field",
                originalStart: "origin-field",
              },
            })!,
          ),
        );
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
                { id: "rule-field", key: "rule", type: "string" },
                { id: "series-field", key: "seriesOf", type: "string" },
                { id: "origin-field", key: "origin", type: "date" },
              ],
              mockData: [
                {
                  id: "release",
                  name: "Release",
                  begin: "2026-11-23T09:00Z",
                  finish: "2026-11-23T10:00Z",
                  rule: "FREQ=DAILY;COUNT=3",
                },
              ],
            },
          ],
        } as never);
        h.flush();
      });
      const id = table().id;
      const occurrence = await waitFor(() => {
        const scene = tableTimelineScene(
          table().props,
          "en-US",
          Date.now(),
          undefined,
          h.session.tables.tableState(id).timeline,
        )!;
        const bar = [...scene.bars.values()].find(
          (b) =>
            b.kind !== "summary" &&
            b.task.series === "release" &&
            b.task.occurrenceStart?.startsWith("2026-11-24"),
        );
        expect(bar).toBeDefined();
        return bar!;
      });
      if (occurrence.kind === "summary") throw Error("summary");
      const opened = ganttBinding(h.session.root!, id, h.runtime);
      const draft = ganttDraft(occurrence.task, "UTC")!;
      let saved = false;
      act(() => {
        saved = saveGanttTask(
          h.session.root!,
          id,
          h.runtime,
          occurrence.key,
          opened,
          draft,
          { ...draft, title: "Moved once" },
        );
      });
      expect(saved).toBe(true);
      await waitFor(() =>
        expect(h.session.collectionItems("project-tasks")).toHaveLength(2),
      );
      const [series, exception] = h.session.collectionItems("project-tasks");
      expect(series).toMatchObject({
        id: "release",
        name: "Release",
        begin: "2026-11-23T09:00Z",
        rule: "FREQ=DAILY;COUNT=3",
      });
      expect(exception).toMatchObject({
        name: "Moved once",
        seriesOf: "release",
      });
      expect(String((exception as { origin?: unknown }).origin)).toMatch(
        /^2026-11-24/,
      );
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

it("작업 색이 CSS 색 이름이어도 작업 편집기가 열리고 그 색을 견본으로 보인다", async () => {
  const { h } = await openGantt();
  try {
    act(() => {
      h.session.receive({
        type: "CATALOG_DATA",
        version: 1,
        variables: [],
        apiEndpoints: [],
        collections: h.session.collections.map((c) => ({
          ...c,
          mockData: c.mockData?.map((row) => ({
            ...row,
            tone: "rebeccapurple",
          })),
        })),
      } as never);
      h.flush();
    });
    fireEvent.click(await h.view.findByRole("button", { name: /^Release,/ }));
    const task = within(await h.view.findByRole("dialog", { name: "Release" }));
    const option = task.getByRole("option", { name: "rebeccapurple" });
    expect(
      option.querySelector<HTMLElement>(".react-aria-ColorSwatch")!.style
        .background,
    ).toBe("rebeccapurple");
  } finally {
    h.view.unmount();
  }
});

it("작업 편집기의 달력 팝업은 종일을 끄면 시각 칸을 보인다", async () => {
  const { h } = await openGantt();
  try {
    fireEvent.click(await h.view.findByRole("button", { name: /^Release,/ }));
    const task = within(await h.view.findByRole("dialog", { name: "Release" }));
    const times = async () => {
      const [start] = task.getAllByRole("button", { name: /Calendar/ });
      fireEvent.click(start!);
      const grid = await within(document.body).findByRole("grid");
      const popover = grid.closest<HTMLElement>("[role=dialog]")!;
      const count = within(popover).queryAllByRole("spinbutton", {
        name: /hour/i,
      }).length;
      fireEvent.keyDown(popover, { key: "Escape" });
      await waitFor(() =>
        expect(within(document.body).queryByRole("grid")).toBeNull(),
      );
      return count;
    };
    expect(await times()).toBe(0);
    fireEvent.click(task.getByRole("switch", { name: "All day" }));
    expect(await times()).toBe(1);
  } finally {
    h.view.unmount();
  }
});

it("작업 기간의 마지막 날을 포함해 표시하고 마일스톤을 하루 일정으로 전환한다", async () => {
  const { h } = await openGantt();
  async function open() {
    fireEvent.click(await h.view.findByRole("button", { name: /^Release,/ }));
    return within(await h.view.findByRole("dialog", { name: "Release" }));
  }
  const days = () =>
    Array.from(
      document.querySelectorAll(".react-aria-DatePicker [data-type=day]"),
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

describe("필드가 정한 규칙", () => {
  /** Release · Task 1 are Studio's (11-23 ~ 26), Task 0 Ops'; a team holds one task at a time. */
  async function openRuled() {
    const opened = await openGantt(3, "resource");
    const { h } = opened;
    act(() => {
      h.session.receive({
        type: "CATALOG_DATA",
        version: 1,
        variables: [],
        apiEndpoints: [],
        collections: [
          ...h.session.collections.map((c) => ({
            ...c,
            periods: [{ id: "span", start: "begin-field", end: "end-field" }],
            schema: c.schema?.map((field) =>
              field.key === "name"
                ? { ...field, label: "Task name", required: true }
                : field.key === "team"
                  ? {
                      ...field,
                      label: "Team",
                      type: "reference",
                      reference: {
                        collectionId: "teams",
                        keyField: "t-id",
                        constraints: { noOverlap: "span" },
                      },
                    }
                  : field,
            ),
            mockData: (c.mockData as Record<string, unknown>[]).map((row) =>
              row.id === "r1"
                ? { ...row, begin: "2026-11-27", finish: "2026-11-29" }
                : row,
            ),
          })),
          {
            id: "teams",
            name: "Teams",
            keyField: "t-id",
            useMockData: true,
            schema: [{ id: "t-id", key: "id", type: "string" }],
            mockData: [{ id: "Studio" }, { id: "Ops" }],
          },
        ],
      } as never);
      h.flush();
    });
    return opened;
  }

  it("편집 폼은 필수 이름을 비우면 저장하지 않고 필드와 이유를 보인다", async () => {
    const { h } = await openRuled();
    try {
      fireEvent.click(await h.view.findByRole("button", { name: /^Release,/ }));
      const form = within(await h.view.findByRole("dialog"));
      const name = form.getByRole("textbox", { name: "Task" });
      fireEvent.change(name, { target: { value: " " } });
      fireEvent.click(form.getByRole("button", { name: "Save" }));
      await waitFor(() =>
        expect(form.getByText("Task name: Enter a value.")).toBeTruthy(),
      );
      expect(
        h.session.itemByStoreKey("project-tasks", "release"),
      ).toMatchObject({ name: "Release" });
      fireEvent.change(name, { target: { value: "Ship" } });
      fireEvent.click(form.getByRole("button", { name: "Save" }));
      expect(
        h.session.itemByStoreKey("project-tasks", "release"),
      ).toMatchObject({ name: "Ship" });
    } finally {
      h.view.unmount();
    }
  });

  // (The series names its exceptions by the item key, `code` — the collection's key is `id`. Its
  //  color is a choice: the scene holds the color drawn, the row the choice.)
  it.each([
    ["이름을 바꿈", { title: "Moved once" }],
    ["첫 회차를 원래 기간과 겹치게 옮김", { start: "2026-11-23T09:30:00" }],
    ["필수 종료를 비움", { end: "" }],
  ])("반복 일정의 한 회차 · %s", async (_, change) => {
    const { h, id: tableNode, table } = await openGantt();
    try {
      const groupId = h.workspace.runtime.graph.ownerOf(tableNode) as NodeId;
      act(() => {
        h.workspace.execute(
          catalogBindingCommand(
            [{ kind: "node", id: groupId }],
            catalogBindingRef({
              source: "dataTable",
              collectionId: "project-tasks",
              name: "Tasks",
              fieldMap: {
                value: "code-field",
                start: "begin-field",
                end: "end-field",
                title: "name-field",
                color: "tone-field",
                resource: "team-field",
                recurrence: "rule-field",
                recurringEventId: "series-field",
                originalStart: "origin-field",
              },
            })!,
          ),
        );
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
              keyField: "key-field",
              periods: [{ id: "span", start: "begin-field", end: "end-field" }],
              schema: [
                { id: "key-field", key: "id", type: "string" },
                { id: "code-field", key: "code", type: "string" },
                { id: "name-field", key: "name", type: "string" },
                { id: "begin-field", key: "begin", type: "date" },
                {
                  id: "end-field",
                  key: "finish",
                  label: "Finish",
                  type: "date",
                  required: true,
                },
                { id: "rule-field", key: "rule", type: "string" },
                { id: "series-field", key: "seriesOf", type: "string" },
                { id: "origin-field", key: "origin", type: "date" },
                {
                  id: "tone-field",
                  key: "tone",
                  type: "string",
                  options: [{ value: "done", tone: "positive" }],
                },
                {
                  id: "team-field",
                  key: "team",
                  type: "reference",
                  reference: {
                    collectionId: "teams",
                    keyField: "t-id",
                    constraints: { noOverlap: "span" },
                  },
                },
              ],
              mockData: [
                {
                  id: "s1",
                  code: "S-1",
                  name: "Release",
                  begin: "2026-11-23T09:00Z",
                  finish: "2026-11-23T10:00Z",
                  rule: "FREQ=DAILY;COUNT=3",
                  tone: "done",
                  team: "Ops",
                },
              ],
            },
          ],
        } as never);
        h.flush();
      });
      const owner = table().id;
      const occurrence = await waitFor(() => {
        const scene = tableTimelineScene(
          table().props,
          "en-US",
          Date.now(),
          undefined,
          h.session.tables.tableState(owner).timeline,
        )!;
        const bar = [...scene.bars.values()].find(
          (b) =>
            b.kind !== "summary" &&
            b.task.series === "S-1" &&
            b.task.occurrenceStart?.startsWith("2026-11-23"),
        );
        expect(bar).toBeDefined();
        return bar!;
      });
      const draft = ganttDraft(occurrence.task, "UTC")!;
      const refused = vi.fn();
      act(() => {
        saveGanttTask(
          h.session.root!,
          owner,
          h.runtime,
          occurrence.key,
          ganttBinding(h.session.root!, owner, h.runtime),
          draft,
          { ...draft, ...change },
          refused,
        );
      });
      if ("end" in change) {
        expect(refused.mock.calls).toEqual([
          [{ code: "required", field: "Finish" }],
        ]);
        expect(h.session.collectionItems("project-tasks")).toHaveLength(1);
        return;
      }
      expect(refused).not.toHaveBeenCalled();
      expect(h.session.collectionItems("project-tasks")).toMatchObject([
        { id: "s1", name: "Release" },
        { seriesOf: "S-1", tone: "done", team: "Ops" },
      ]);
    } finally {
      h.view.unmount();
    }
  });

  it.each([
    ["같은 팀의 다른 작업과 겹치게 늘림", { end: "2026-11-28" }, false],
    ["다음 작업의 시작까지 늘림", { end: "2026-11-27" }, true],
    ["그 기간에 일이 있는 팀으로 옮김", { resource: "Ops" }, false],
  ])("%s", async (_, change, saved) => {
    const { h, table } = await openRuled();
    try {
      await h.view.findByRole("button", { name: /^Release,/ });
      const scene = tableTimelineScene(table().props, "en-US", Date.now())!;
      const draft = ganttDraft(scene.bars.get("release")!.task, scene.zone)!;
      const seq = h.session.editSeq();
      const refused = vi.fn();
      act(() =>
        expect(
          saveGanttTask(
            h.session.root!,
            table().id,
            h.runtime,
            "release",
            ganttBinding(h.session.root!, table().id, h.runtime),
            draft,
            { ...draft, instants: {}, ...change },
            refused,
          ),
        ).toBe(saved),
      );
      expect(h.session.editSeq()).toBe(seq + (saved ? 1 : 0));
      expect(refused.mock.calls).toEqual(
        saved ? [] : [[{ code: "overlap", field: "Team" }]],
      );
    } finally {
      h.view.unmount();
    }
  });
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
  const { h, table, gantt } = await openGantt();
  const zone = "America/New_York";
  try {
    await h.view.findByRole("button", { name: /^Release,/ });
    act(() => {
      // (ADR-334 — the axis start values are the Gantt root's.)
      h.declare(gantt, {
        defaultScale: "day",
        defaultDate: "2026-11-01",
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

/**
 * 2026-12-03 (사용자 「navigator 의 page, layers 처럼 react-aria 유틸을 사용해서」): a Gantt row
 * reorders by RAC `useDragAndDrop` on its Table — here by keyboard from the row's `slot="drag"`
 * grip (Enter · arrows through RAC's tree drop targets · Enter or Escape). The drop writes the
 * Table state's row moves (`ganttDropMove`).
 */
describe("Gantt 목록 머리글", () => {
  it("이름 칸이 머리글 높이 전체이고 아래 선을 그린다 — 칸 자신은 선이 없다 (Canvas · Preview 같은 record)", async () => {
    const { h } = await openGantt(1);
    try {
      await h.view.findByRole("button", { name: /Release.*50%/ });
      const label = h.view.container.querySelector<HTMLElement>(
        "[data-gantt-list-header]",
      )!;
      expect(label.style.height).toBe("100%");
      // (the theme's thin border width — the Canvas line and the engine's room read its px)
      expect(label.style.borderBottom).toBe(
        "var(--border-width-thin) solid var(--border)",
      );
      const cell = label.closest<HTMLElement>('[role="columnheader"]')!;
      for (const side of ["Top", "Right", "Bottom", "Left"] as const)
        expect(cell.style[`border${side}Width`]).toBe("0px");
      const root = h.workspace.root;
      const record = [...root.domInputs.values()].find(
        (node) => node.props.catalogGanttListHeader === true,
      )!;
      expect(record.derivedProps?.ganttListHeader).toBe("true");
      const input = JSON.parse(root.getAppliedLayoutInput(record.id) ?? "{}");
      expect([
        input.borderTop,
        input.borderRight,
        input.borderBottom,
        input.borderLeft,
      ]).toEqual(["0px", "0px", "0px", "0px"]);
      // (A width the document writes on it is the author's — kept, on both consumers.)
      act(() => {
        h.workspace.execute(
          setFields({
            targets: [h.workspace.itemOfRecord(record.id)!.target],
            visual: {
              borderBottomWidth: { kind: "set", value: 3 },
              borderRightWidth: { kind: "set", value: 3 },
            },
          }),
        );
        h.flush();
      });
      const authored = root.domInputs.get(record.id)!;
      const authoredInput = JSON.parse(
        root.getAppliedLayoutInput(authored.id) ?? "{}",
      );
      expect([authoredInput.borderRight, authoredInput.borderBottom]).toEqual([
        "3px",
        "3px",
      ]);
      await waitFor(() =>
        expect(
          h.view.container
            .querySelector<HTMLElement>("[data-gantt-list-header]")!
            .closest<HTMLElement>('[role="columnheader"]')!.style
            .borderRightWidth,
        ).toBe("3px"),
      );
      // (All four at once — the shorthand width — is the author's too.)
      act(() => {
        h.workspace.execute(
          setFields({
            targets: [h.workspace.itemOfRecord(record.id)!.target],
            visual: {
              borderBottomWidth: { kind: "remove" },
              borderRightWidth: { kind: "remove" },
              borderWidth: { kind: "set", value: 3 },
            },
          }),
        );
        h.flush();
      });
      const all = JSON.parse(root.getAppliedLayoutInput(record.id) ?? "{}");
      expect([
        all.borderTop,
        all.borderRight,
        all.borderBottom,
        all.borderLeft,
      ]).toEqual(["3px", "3px", "3px", "3px"]);
      await waitFor(() => {
        const cell = h.view.container
          .querySelector<HTMLElement>("[data-gantt-list-header]")!
          .closest<HTMLElement>('[role="columnheader"]')!.style;
        expect([
          cell.borderTopWidth,
          cell.borderRightWidth,
          cell.borderBottomWidth,
          cell.borderLeftWidth,
        ]).toEqual(["3px", "3px", "3px", "3px"]);
      });
      // (A width on a breakpoint layer only, and a Styles preview's, are the author's too — the
      // record decides, not the base document entry.)
      // (A breakpoint change builds a new root.)
      const layoutOf = () =>
        JSON.parse(h.workspace.root.getAppliedLayoutInput(record.id) ?? "{}");
      act(() => {
        h.workspace.execute(
          setFields({
            targets: [h.workspace.itemOfRecord(record.id)!.target],
            visual: { borderWidth: { kind: "remove" } },
          }),
        );
        h.workspace.execute(
          setFields({
            targets: [h.workspace.itemOfRecord(record.id)!.target],
            breakpoint: "mobile",
            visual: { borderBottomWidth: { kind: "set", value: 5 } },
          }),
        );
        h.flush();
      });
      expect(layoutOf().borderBottom).toBe("0px");
      act(() => {
        h.workspace.setBreakpoint("mobile");
        h.flush();
      });
      expect(layoutOf().borderBottom).toBe("5px");
      act(() => {
        h.workspace.setBreakpoint("desktop");
        h.flush();
      });
      expect(layoutOf().borderBottom).toBe("0px");
      act(() => {
        h.workspace.root.previewRecord(record.id, {
          visual: { borderRightWidth: 4 },
        });
        h.flush();
      });
      expect(layoutOf().borderRight).toBe("4px");
      act(() => {
        h.workspace.root.previewRecord(record.id);
        h.flush();
      });
      expect(layoutOf().borderRight).toBe("0px");
    } finally {
      h.view.unmount();
    }
  });
});

describe("Gantt 목록 · 시간축 경계선", () => {
  // 2026-12-05 (사용자 지적 「Task 머리글 칸과 그 아래 목록 칸이 세로로 1px 어긋난다」): the body's
  // line is the pinned task cell's end edge (its last pixel); the header's was the time axis's first
  // tick (the next column's first pixel). The list header now draws the end line in the same pixel,
  // and a tick at the axis's start draws none — on both consumers. Only the start side's edge
  // column (the one whose body cells draw the line) and the axis right after it: with Start · End
  // shown, Start · End draw no end line and the axis's start tick keeps its line (Codex 2026-12-05).
  it("목록 머리글이 끝 선을 그리고, 축 시작의 눈금은 선이 없다 (Canvas · Preview)", async () => {
    const { h, table: tableRecord } = await openGantt(1);
    try {
      await h.view.findByRole("button", { name: /Release.*50%/ });
      const label = h.view.container.querySelector<HTMLElement>(
        "[data-gantt-list-header]",
      )!;
      expect(label.style.borderInlineEnd).toBe(
        `${catalogGanttLineCss()} solid var(--border)`,
      );
      const ticks = () => [
        ...h.view.container.querySelectorAll<HTMLElement>("[data-gantt-tick]"),
      ];
      const startTicks = () =>
        ticks().filter((tick) => parseFloat(tick.style.left) <= 0);
      expect(startTicks().length).toBeGreaterThan(0);
      for (const tick of startTicks())
        expect(tick.style.borderInlineStart).toBe(
          `${catalogGanttLineCss()} solid transparent`,
        );
      const inside = ticks().filter((tick) => parseFloat(tick.style.left) > 0);
      expect(inside.length).toBeGreaterThan(0);
      for (const tick of inside)
        expect(tick.style.borderInlineStart).toBe(
          `${catalogGanttLineCss()} solid var(--border)`,
        );

      const w = h.workspace;
      const records = [...w.root.canvasInputs.values()];
      const listHeader = records.find(
        (node) => node.props.catalogGanttListHeader === true,
      )!;
      const headerShapes = catalogRuleShapes({
        node: listHeader,
        type: "Column",
        rule: w.runtime.graph.library.rules.get(listHeader.ruleId!)!,
        rect: { width: 200, height: 64 },
        authoredVisual: {},
      });
      expect(headerShapes).toContainEqual(
        expect.objectContaining({
          type: "rect",
          x: 199,
          y: 0,
          width: 1,
          height: 64,
        }),
      );
      const axis = records.find(
        (node) =>
          node.ruleId === "Column" &&
          node.props.catalogTimelinePart !== undefined,
      )!;
      const table = records.find(
        (node) => typeof node.props.catalogTimelineSource === "string",
      )!;
      const lines = tableTimelineShapes(
        {
          node: axis,
          type: "Column",
          rule: w.runtime.graph.library.rules.get(axis.ruleId!)!,
          rect: { width: 700, height: 64 },
          authoredVisual: {},
          paintProps: { table: table.props },
        },
        "sans-serif",
        (ref) => ref,
      ).filter(
        (shape) =>
          shape.type === "rect" &&
          shape.width === 1 &&
          Number(shape.height) > 1,
      ) as { x: number }[];
      expect(lines.length).toBeGreaterThan(0);
      expect(lines.filter((shape) => shape.x <= 0)).toEqual([]);

      // Start · End shown (after the axis — Task | Timeline | Start | End): only the task column,
      // the start side's edge, draws the end line — none between Start and End (Codex 2026-12-05).
      act(() => {
        h.session.tables.setTableState(tableRecord().id, {
          hiddenColumns: [],
        });
        h.flush();
      });
      const listLines = () =>
        [
          ...h.view.container.querySelectorAll<HTMLElement>(
            "[data-gantt-list-header]",
          ),
        ].map((el) => el.style.borderInlineEnd);
      await waitFor(() =>
        expect(listLines()).toEqual([
          `${catalogGanttLineCss()} solid var(--border)`,
          "",
          "",
        ]),
      );
      const shown = () => [...h.session.root!.domInputs.values()];
      const lists = shown().filter(
        (node) => node.props.catalogGanttListHeader === true,
      );
      for (const node of lists.filter((n) => n.props._pinnedEdge !== true))
        expect(
          catalogRuleShapes({
            node,
            type: "Column",
            rule: w.runtime.graph.library.rules.get(listHeader.ruleId!)!,
            rect: { width: 200, height: 64 },
            authoredVisual: {},
          }).filter((shape) => shape.type === "rect" && shape.x === 199),
        ).toEqual([]);

      // The task column unpinned: no edge — no end line, and the axis's start tick keeps its line.
      act(() => {
        h.session.tables.setTableState(tableRecord().id, {
          pinnedColumns: { start: [], end: [] },
        });
        h.flush();
      });
      await waitFor(() => expect(listLines()).toEqual(["", "", ""]));
      await waitFor(() => {
        expect(startTicks().length).toBeGreaterThan(0);
        for (const tick of startTicks())
          expect(tick.style.borderInlineStart).toBe(
            `${catalogGanttLineCss()} solid var(--border)`,
          );
      });
      const freeAxis = shown().find(
        (node) => node.props.catalogTimelinePart === "header",
      )!;
      expect(freeAxis.props.catalogGanttAxisAfterEdge).toBeUndefined();
      expect(
        tableTimelineShapes(
          {
            node: freeAxis,
            type: "Column",
            rule: w.runtime.graph.library.rules.get(axis.ruleId!)!,
            rect: { width: 700, height: 64 },
            authoredVisual: {},
            paintProps: { table: table.props },
          },
          "sans-serif",
          (ref) => ref,
        ).filter(
          (shape) =>
            shape.type === "rect" &&
            shape.width === 1 &&
            Number(shape.height) > 1 &&
            shape.x === 0,
        ).length,
      ).toBeGreaterThan(0);
    } finally {
      h.view.unmount();
    }
  });
});

/** A body cell's slice of the today line (`tableTimelineShapes` — the fading accent). */
const isTodayShape = (shape: Shape) =>
  shape.type === "gradient" &&
  shape.width === 1 &&
  shape.gradient.stops[0]?.color === "{color.accent}";

describe("Gantt 「Grid lines」", () => {
  // 2026-12-05 user 「day line 이 셀마다 생성하는것은 비효율 적이지 않나? task가 늘어날수록 day line
  // 늘어나며 grid lines:vertical 일때도 … 가운데 흰 dot 처럼 보이게 된다」 → 「role="presentation" dom 요소에
  // ::after 로 세로 라인을 그리게 되면 1개로 전체 높이 만큼」 · ReUI 의 색 처리 · 머리글 6px 점: the body's grid
  // and today line are drawn once by the RAC Table's body box (`Table.css` `[data-gantt-body]`) — no
  // element and no background per row; the header's axis gives the values as the Table's variables.
  // The Canvas draws each body cell's slice of the same fading line.
  it("오늘 선 · 격자는 표 본문 상자가 한 번 그리고, 행에는 요소도 배경도 없다", async () => {
    vi.spyOn(Date, "now").mockReturnValue(Date.parse("2026-11-25T18:00:00Z"));
    const { h, gantt } = await openGantt(3);
    try {
      await h.view.findByRole("button", { name: /Release.*50%/ });
      const table = h.view.container.querySelector<HTMLElement>(
        '[role="treegrid"], [role="grid"]',
      )!;
      // (The box `Table.css` draws on — RAC's virtualizer content: exactly one, holding the body.)
      const bodies = [
        ...table.querySelectorAll(
          ':scope > [role="presentation"] > [role="presentation"]',
        ),
      ].filter((box) => box.querySelector(":scope > .react-aria-TableBody"));
      expect(bodies.length).toBe(1);
      for (const value of ["vertical", "both", "none"] as const) {
        act(() => {
          h.workspace.execute(
            setFields({
              targets: [{ kind: "node", id: gantt as NodeId }],
              props: { timelineLines: { kind: "set", value } },
            }),
          );
          h.flush();
        });
        const tracks = [
          ...h.view.container.querySelectorAll<HTMLElement>(
            '[data-gantt-part="cell"]',
          ),
        ];
        expect(tracks.length).toBe(3);
        // (The header: its line and the dot; the rows: nothing.)
        expect(
          h.view.container.querySelectorAll("[data-gantt-today]").length,
        ).toBe(1);
        expect(
          h.view.container.querySelectorAll("[data-gantt-today-dot]").length,
        ).toBe(1);
        expect(
          h.view.container.querySelectorAll("[data-gantt-line-reach]").length,
        ).toBe(0);
        for (const track of tracks) {
          expect(track.style.backgroundImage).toBe("");
          expect(track.style.zIndex).toBe("1");
        }
        // The Table's variables: the body layer's — the fading today line on top of the grid.
        expect(table.hasAttribute("data-gantt-body")).toBe(true);
        expect(
          table.style
            .getPropertyValue("--gantt-grid-image")
            .startsWith(ganttTodayFade + ", "),
        ).toBe(true);
        expect(ganttTodayFade).toContain("var(--accent) 80%");
        expect(ganttTodayFade).toContain("var(--accent) 15%");
        expect(
          table.style
            .getPropertyValue("--gantt-grid-size")
            .startsWith(`${catalogGanttLineCss()} 100%, `),
        ).toBe(true);
        // Canvas: a body cell draws its slice of the fading line, into the row line pixel under it (the
        // DOM's layer is over the rows' paint — their line too).
        const tableNode = [...h.workspace.root.canvasInputs.values()].find(
          (node) => typeof node.props.catalogTimelineSource === "string",
        )!;
        const axisCell = [...h.workspace.root.canvasInputs.values()].find(
          (node) =>
            node.ruleId === "Cell" &&
            node.props.catalogTimelinePart !== undefined,
        )!;
        const rect = { width: 700, height: 40 };
        const shapes = tableTimelineShapes(
          {
            node: axisCell,
            type: "Cell",
            rule: h.workspace.runtime.graph.library.rules.get(
              axisCell.ruleId!,
            )!,
            rect,
            authoredVisual: {},
            paintProps: { table: tableNode.props, bodyY: 0, bodyHeight: 123 },
          },
          "sans-serif",
          (ref) => ref,
        );
        const at = shapes.findIndex(isTodayShape);
        const line = shapes[at] as Extract<Shape, { type: "gradient" }>;
        const span = rect.height + 1;
        expect([value, line?.height]).toEqual([value, span]);
        expect(line.gradient.stops.map((stop) => stop.alpha)).toEqual([
          ganttTodayAlpha(0),
          ganttTodayAlpha(span / 123),
        ]);
        // (Over the grid — under a group row's cell line, the links and the bars, as the DOM's body
        //  layer is under the cells. Codex 종료 리뷰 (2026-12-05): the Canvas had drawn it over the links.)
        for (const shape of shapes.slice(0, at))
          expect([
            value,
            shape.type === "gradient" ||
              shape.type === "container" ||
              (shape.type === "rect" && shape.fillAlpha !== undefined) ||
              (shape.type === "line" && shape.strokeAlpha !== undefined),
          ]).toEqual([value, true]);
      }
    } finally {
      h.view.unmount();
      vi.restoreAllMocks();
    }
  }, 20000);

  // 2026-12-05 (사용자 지적 「none 일 때도 가로줄은 항상 나타난다」): the rows' lines were the Table's
  // — every value drew them, and `both` drew a second one on the time axis. Now the rows' lines
  // show with `both` only — in the list and on the axis, once; `vertical` · `none` keep the line's
  // pixel unseen, so a row is as tall either way (사용자 「ReUI 는 높이가 동일」). The ticks:
  // `vertical` · `both`. Canvas and Preview read the same records.
  it("vertical · both · none — 가로줄은 both 에서만 한 줄, 세로 눈금은 vertical · both", async () => {
    const { h, gantt, table } = await openGantt(3);
    try {
      await h.view.findByRole("button", { name: /Release.*50%/ });
      const ticks = () =>
        (
          h.view.container
            .querySelector<HTMLElement>('[role="treegrid"], [role="grid"]')!
            .style.getPropertyValue("--gantt-grid-image")
            .match(/var\(--border\) 40%/g) ?? []
        ).length;
      for (const value of ["vertical", "both", "none"] as const) {
        act(() => {
          h.workspace.execute(
            setFields({
              targets: [{ kind: "node", id: gantt as NodeId }],
              props: { timelineLines: { kind: "set", value } },
            }),
          );
          h.flush();
        });
        const lines = value === "both";
        // Preview: the rows · cells as drawn.
        await waitFor(() => {
          const rows = [...h.session.root!.domInputs.values()].filter(
            (node) =>
              node.ruleId === "Row" &&
              [...node.children].some(
                (id) =>
                  h.session.root!.domInputs.get(id)?.props
                    .catalogTimelinePart !== undefined,
              ),
          );
          expect(rows.length).toBe(3);
          for (const row of rows) {
            expect(row.derivedProps?.cellLines).toBeUndefined();
            expect(row.derivedProps?.rowLine).toBe(lines ? undefined : "clear");
          }
        });
        // (The grid is the Table body's, under the rows — a row's unseen line pixel shows it through:
        //  no white gap under the off days · ticks (사용자 「흰색 줄이 보인다」); the track keeps its box,
        //  so the bars stand where the Canvas draws them.)
        for (const track of h.view.container.querySelectorAll<HTMLElement>(
          '[data-gantt-part="cell"]',
        )) {
          expect(track.style.inset).toMatch(/^0(px)?$/);
          expect(track.style.backgroundImage).toBe("");
        }
        if (value === "none") expect(ticks()).toBe(0);
        else expect(ticks()).toBeGreaterThan(0);
        // (No row line in the grid — the row's.)
        expect(
          h.view.container
            .querySelector<HTMLElement>('[role="treegrid"], [role="grid"]')!
            .style.getPropertyValue("--gantt-grid-size"),
        ).not.toContain("100% 1px");
        // Canvas: the same rows; their line in the layout input — 1px with `both` only.
        const canvasRows = [...h.workspace.root.canvasInputs.values()].filter(
          (node) =>
            node.ruleId === "Row" &&
            node.children.some(
              (id) =>
                h.workspace.root.canvasInputs.get(id)?.props
                  .catalogTimelinePart !== undefined,
            ),
        );
        expect(canvasRows.length).toBeGreaterThan(0);
        for (const row of canvasRows) {
          const input = JSON.parse(
            h.workspace.root.getAppliedLayoutInput(row.id) ?? "{}",
          );
          // (The line's pixel stays: a row is as tall with lines or without.)
          expect([value, input.borderBottom]).toEqual([value, "1px"]);
          expect([
            value,
            catalogDerivedRestVisual(h.workspace.root, row).borderColor,
          ]).toEqual([value, lines ? undefined : "transparent"]);
          const tableNode = [...h.workspace.root.canvasInputs.values()].find(
            (node) => typeof node.props.catalogTimelineSource === "string",
          )!;
          const axisCell = row.children
            .map((id) => h.workspace.root.canvasInputs.get(id)!)
            .find((cell) => cell.props.catalogTimelinePart !== undefined)!;
          const rect = { width: 700, height: 40 };
          // (The Canvas's grid reaches down into the row's line pixel — seen or not: the DOM's body
          //  layer is over the rows' paint, `Table.css` `[data-gantt-body]`.)
          const weekend = tableTimelineShapes(
            {
              node: axisCell,
              type: "Cell",
              rule: h.workspace.runtime.graph.library.rules.get(
                axisCell.ruleId!,
              )!,
              rect,
              authoredVisual: {},
              paintProps: { table: tableNode.props },
            },
            "sans-serif",
            (ref) => ref,
          ).find(
            (shape) => shape.type === "rect" && shape.fillAlpha !== undefined,
          ) as { height: number };
          expect([value, weekend.height]).toEqual([value, rect.height + 1]);
          // (The axis cell paints no row line of its own — `both` had drawn a second one.)
          expect(
            tableTimelineShapes(
              {
                node: axisCell,
                type: "Cell",
                rule: h.workspace.runtime.graph.library.rules.get(
                  axisCell.ruleId!,
                )!,
                rect,
                authoredVisual: {},
                paintProps: { table: tableNode.props },
              },
              "sans-serif",
              (ref) => ref,
            ).filter(
              (shape) =>
                shape.type === "rect" &&
                shape.y === rect.height - 1 &&
                shape.width === rect.width,
            ),
          ).toEqual([]);
          for (const id of row.children) {
            // (No cell carries the row's line: `both` — the row's; else none.)
            const cellInput = JSON.parse(
              h.workspace.root.getAppliedLayoutInput(id) ?? "{}",
            );
            expect([value, cellInput.borderBottom ?? "0px"]).toEqual([
              value,
              "0px",
            ]);
          }
        }
      }
      // (A running Gantt's view write — the Table state's timeline — re-projects the rows too.)
      act(() => {
        h.session.tables.setTableState(table().id, {
          timeline: {
            scale: "week",
            start: "2026-11-22",
            end: "2026-12-06",
            zoom: 1,
            timelineLines: "both",
          },
        });
        h.flush();
      });
      await waitFor(() => {
        const rows = [...h.session.root!.domInputs.values()].filter(
          (node) =>
            node.ruleId === "Row" &&
            node.children.some(
              (id) =>
                h.session.root!.domInputs.get(id)?.props.catalogTimelinePart !==
                undefined,
            ),
        );
        expect(rows.length).toBe(3);
        for (const row of rows)
          expect(row.derivedProps?.rowLine).toBeUndefined();
      });
    } finally {
      h.view.unmount();
    }
  });
  // (A tree's group rows on the Canvas carry their line by their cells — the same pixel, unseen.)
  it("묶음 Gantt 의 Canvas 묶음 행: 칸이 그리는 선도 none 에서 자리만 남는다", async () => {
    // (Today in view: the today line crosses the cells' lines.)
    vi.spyOn(Date, "now").mockReturnValue(Date.parse("2026-11-25T18:00:00Z"));
    const { h, gantt } = await openGantt(1, "authored");
    try {
      await h.view.findAllByRole("row");
      const lines = (value: "both" | "none") => {
        act(() => {
          h.workspace.execute(
            setFields({
              targets: [{ kind: "node", id: gantt as NodeId }],
              props: { timelineLines: { kind: "set", value } },
            }),
          );
          h.flush();
        });
        const root = h.workspace.root;
        const cells = [...root.canvasInputs.values()].filter(
          (node) => node.ruleId === "Cell" && node.derivedProps?.mergeLine,
        );
        // (A pinned edge's cell draws its end line in the border color — one color for every
        //  side: its unseen bottom line is none — else it showed the border color, Codex.)
        const edged = cells.filter((cell) => cell.derivedProps?.pinnedEdge);
        expect(edged.length).toBeGreaterThan(0);
        for (const cell of edged)
          expect([value, cell.derivedProps!.mergeLine]).toEqual([
            value,
            value === "both" ? "bottom" : "none",
          ]);
        const drawn = cells.filter((cell) => !cell.derivedProps?.pinnedEdge);
        const shown = cells.filter((cell) => !cell.hidden);
        const box = (id: string) => root.getGeometry([id]).get(id)!;
        const px = (text: unknown) => Number.parseFloat(String(text ?? 0)) || 0;
        const rowsOf = (row: (typeof cells)[number]) =>
          row.children
            .map((id) => root.canvasInputs.get(id)!)
            .filter((kid) => kid.ruleId === "Row");
        // (A leaf row: its line is its Row's, under its cells.)
        const leaf = [...root.canvasInputs.values()].find(
          (node) =>
            node.ruleId === "Row" &&
            !node.hidden &&
            rowsOf(node).length === 0 &&
            node.children.some(
              (id) => root.canvasInputs.get(id)?.ruleId === "Cell",
            ),
        );
        // (The group's name cell draws its own words and chevron: where their middle is.)
        const named = shown.find((cell) => cell.props._treeCell !== undefined);
        const painted = named && catalogCanvasNodeData(root, named.id);
        const words = painted?.children?.find((kid) => kid.text)?.text;
        const chevron = painted?.children?.find(
          (kid) => kid.iconPath,
        )?.iconPath;
        return {
          name: named &&
            words &&
            chevron && {
              box: box(named.id).height,
              words:
                (words.paddingTop +
                  box(named.id).height -
                  (words.paddingBottom ?? 0)) /
                2,
              chevron: chevron.cy,
            },
          kinds: [
            ...new Set(drawn.map((cell) => cell.props[CATALOG_CELL_LINE_PROP])),
          ],
          lines: [
            ...new Set(shown.map((cell) => cell.derivedProps!.mergeLine)),
          ],
          // (The line's pixel a cell keeps: its bottom line, or the room under it.)
          room: [
            ...new Set(
              shown.map((cell) => {
                const input = JSON.parse(
                  root.getAppliedLayoutInput(cell.id) ?? "{}",
                );
                return px(input.borderBottom) + px(input.marginBottom);
              }),
            ),
          ],
          heights: [...new Set(shown.map((cell) => box(cell.id).height))],
          // (A group row's first child row starts under its cells and the line's pixel.)
          steps: [
            ...new Set(
              shown.flatMap((cell) => {
                const child = rowsOf(root.canvasInputs.get(cell.parentId!)!)[0];
                return child ? [box(child.id).y - box(cell.id).y] : [];
              }),
            ),
          ],
          // (a group row's paint: its cells and the line's pixel — not its child rows)
          paints: [
            ...new Set(
              shown.flatMap((cell) => {
                const row = root.canvasInputs.get(cell.parentId!)!;
                const painted = catalogItemRowHeight(root, row);
                return painted === undefined ? [] : [painted];
              }),
            ),
          ],
          leaf: leaf && {
            row: box(leaf.id).height,
            cell: Math.max(
              ...leaf.children
                .map((id) => root.canvasInputs.get(id)!)
                .filter((kid) => kid.ruleId === "Cell" && !kid.hidden)
                .map((kid) => box(kid.id).height),
            ),
          },
        };
      };
      const both = lines("both");
      expect(both.kinds).toEqual(["bottom"]);
      expect(both.room).toEqual([1]);
      // (2026-12-24 live — the cell carries the row's line: its words and chevron sit in the
      //  middle of the box above the line, as the DOM's content box. They were half a pixel low.)
      expect(both.name).toBeDefined();
      expect([both.name!.words, both.name!.chevron]).toEqual([
        (both.name!.box - 1) / 2,
        (both.name!.box - 1) / 2,
      ]);
      // (A group row's cell line over the today line — the DOM's body layer is under the cells; Codex
      //  종료 리뷰: the Canvas cell drew its line after the today line, a 1px cut.)
      const root = h.workspace.root;
      const tableNode = [...root.canvasInputs.values()].find(
        (node) => typeof node.props.catalogTimelineSource === "string",
      )!;
      const axisCells = [...root.canvasInputs.values()].filter(
        (node) =>
          node.ruleId === "Cell" &&
          node.props.catalogTimelinePart !== undefined &&
          node.props[CATALOG_CELL_LINE_PROP] === "bottom",
      );
      expect(axisCells.length).toBeGreaterThan(0);
      for (const cell of axisCells) {
        const shapes = tableTimelineShapes(
          {
            node: cell,
            type: "Cell",
            rule: h.workspace.runtime.graph.library.rules.get(cell.ruleId!)!,
            rect: { width: 700, height: 40 },
            authoredVisual: {},
            paintProps: { table: tableNode.props },
          },
          "sans-serif",
          (ref) => ref,
        );
        const today = shapes.findIndex(isTodayShape);
        // (The row's line — the cell's whole width; a tick is a 1px-wide box of the same color.)
        const line = shapes.findIndex(
          (shape) =>
            shape.type === "rect" &&
            shape.fill === "{color.border}" &&
            shape.width === 700,
        );
        expect(today).toBeGreaterThanOrEqual(0);
        expect(line).toBeGreaterThanOrEqual(0);
        expect(today).toBeLessThan(line);
        // (The line's own pixel is the cell's last — the track ends over it, 2026-12-24.)
        expect(shapes[line]).toMatchObject({ y: 39, height: 1 });
      }
      // (2026-12-24 live — the list column's header: its label and menu button are centred
      //  above the header's bottom line, as the DOM's `[data-gantt-list-header]` span — its
      //  content box. In the whole header they sat half a pixel low.)
      const listHeads = [...root.canvasInputs.values()].filter(
        (node) =>
          node.props.catalogGanttListHeader === true &&
          !node.hidden &&
          node.children.length > 0,
      );
      expect(listHeads.length).toBeGreaterThan(0);
      for (const head of listHeads) {
        const boxOf = (id: string) => root.getGeometry([id]).get(id)!;
        const inside = head.children
          .map((id) => root.canvasInputs.get(id)!)
          .filter((kid) => !kid.hidden)
          .map((kid) => boxOf(kid.id));
        expect(inside.length).toBeGreaterThan(0);
        for (const kid of inside)
          expect(kid.y + kid.height / 2).toBe((boxOf(head.id).height - 1) / 2);
      }
      // (2026-12-24 — without row lines the pixel is under the cell, not in it: no line of its
      //  own (the Cell rule's `none`), and every cell — the pinned edge's too — is as tall as a
      //  leaf row's, whose line is its Row's. In the cell, the pinned edge's end line ran through
      //  the pixel, its text sat half a pixel low and the time axis drew a pixel into the next row.)
      const none = lines("none");
      expect(none.kinds).toEqual(["gap"]);
      expect(none.lines).toEqual(["none"]);
      expect(none.room).toEqual(both.room);
      expect(none.leaf).toBeDefined();
      expect(none.heights).toEqual([none.leaf!.cell]);
      expect(none.steps).toEqual([none.leaf!.row]);
      expect(none.paints).toEqual([none.leaf!.row]);
      // (no line in the cell: the middle of its whole box)
      expect([none.name!.words, none.name!.chevron]).toEqual([
        none.name!.box / 2,
        none.name!.box / 2,
      ]);
    } finally {
      h.view.unmount();
      vi.restoreAllMocks();
    }
  });
});

describe("Gantt 행 끌기 — RAC useDragAndDrop", () => {
  const rowKeys = () =>
    [...document.querySelectorAll<HTMLElement>("[data-gantt-row-key]")].map(
      (element) => element.dataset.ganttRowKey!,
    );
  const levelOf = (key: string) =>
    document
      .querySelector(`[data-gantt-row-key="${key}"]`)
      ?.closest('[role="row"]')
      ?.getAttribute("aria-level");
  const settle = () =>
    act(() => new Promise((resolve) => setTimeout(resolve, 50)));
  /** Drags the row of `key` by keyboard: Enter on its grip, `arrows` × ↓, then `end`. */
  async function drag(key: string, arrows: number, end = "Enter") {
    const grip = await stableElement(() =>
      document.querySelector<HTMLElement>(
        `[data-gantt-row-key="${key}"] > .catalog-row-drag-handle`,
      ),
    );
    // (Keyboard modality — RAC keeps a pointer-focused cell child's focus on its row.)
    fireEvent.keyDown(document.body, { key: "Tab" });
    fireEvent.keyUp(document.body, { key: "Tab" });
    act(() => grip.focus());
    const press = async (target: Element, k: string) => {
      fireEvent.keyDown(target, { key: k });
      fireEvent.keyUp(target, { key: k });
      await settle();
    };
    await press(grip, "Enter");
    expect(document.querySelector('[role="row"][data-dragging]')).toBeTruthy();
    for (let i = 0; i < arrows; i++)
      await press(document.activeElement!, "ArrowDown");
    await press(document.activeElement!, end);
  }

  it("샘플: Planning 을 Design 묶음 아래로 옮기면 하위 작업이 같이 간다", async () => {
    const { h, table } = await openGantt(0, "authored");
    try {
      const before = await waitFor(() => {
        const keys = rowKeys();
        expect(keys).toContain("review");
        return keys;
      });
      const planning = before.slice(0, before.indexOf("design"));
      expect(planning[0]).toBe("planning");
      expect(planning.length).toBeGreaterThan(1);
      const moved = [
        ...before.slice(before.indexOf("design"), before.indexOf("review")),
        ...planning,
        "review",
      ];
      // ↓ × 4 — before Review: right below the Design group, at the top level.
      await drag("planning", 4);
      expect(h.session.tables.tableState(table().id).timeline?.moves).toEqual([
        { key: "planning", before: "review" },
      ]);
      await waitFor(() => expect(rowKeys()).toEqual(moved));
      expect(levelOf("planning")).toBe("1");
    } finally {
      h.view.unmount();
    }
  });

  it("샘플: Planning 을 Design 묶음 행 위에 놓으면 Design 의 마지막 작업이 된다", async () => {
    const { h, table } = await openGantt(0, "authored");
    try {
      const before = await waitFor(() => {
        const keys = rowKeys();
        expect(keys).toContain("review");
        return keys;
      });
      const planning = before.slice(0, before.indexOf("design"));
      expect(levelOf("planning")).toBe("1");
      // On the Design row — RAC's first target after Planning's group.
      await drag("planning", 0);
      expect(h.session.tables.tableState(table().id).timeline?.moves).toEqual([
        { key: "planning", before: "design", into: true },
      ]);
      await waitFor(() => expect(levelOf("planning")).toBe("2"));
      expect(rowKeys()).toEqual([
        ...before.slice(before.indexOf("design"), before.indexOf("review")),
        ...planning,
        "review",
      ]);
    } finally {
      h.view.unmount();
    }
  });

  it("Escape 로 끌기를 취소하면 순서가 그대로다", async () => {
    const { h, table } = await openGantt(0, "authored");
    try {
      const before = await waitFor(() => {
        const keys = rowKeys();
        expect(keys).toContain("review");
        return keys;
      });
      await drag("planning", 2, "Escape");
      expect(
        h.session.tables.tableState(table().id).timeline?.moves ?? [],
      ).toEqual([]);
      expect(rowKeys()).toEqual(before);
    } finally {
      h.view.unmount();
    }
  });

  it("막대 · 시간축에서 시작한 끌기는 행 끌기가 아니다 — 작업 이름 칸에서 시작한 것만 행을 끈다", async () => {
    const { h } = await openGantt(0, "authored");
    try {
      const bar = await waitFor(() => {
        const found = document.querySelector<HTMLElement>(
          '[data-gantt-bar][data-gantt-key="wireframes"]',
        );
        expect(found).toBeTruthy();
        return found!;
      });
      const row = bar.closest<HTMLElement>('[role="row"]')!;
      const label = row.querySelector<HTMLElement>("[data-gantt-row-key]")!;
      // (jsdom has no pointer capture — the bar's own drag takes it.)
      Object.assign(bar, {
        hasPointerCapture: () => false,
        setPointerCapture: () => {},
        releasePointerCapture: () => {},
      });
      // (Read after the Gantt's own listener, then kept from RAC's row — jsdom has no DataTransfer.)
      const seen: boolean[] = [];
      const after = (e: Event) => {
        seen.push(e.defaultPrevented);
        e.stopPropagation();
      };
      document.addEventListener("dragstart", after, true);
      try {
        const dragFrom = (target: HTMLElement) => {
          fireEvent.pointerDown(target, { button: 0, isPrimary: true });
          row.dispatchEvent(
            new Event("dragstart", { bubbles: true, cancelable: true }),
          );
          fireEvent.pointerUp(target);
        };
        dragFrom(bar);
        dragFrom(label);
      } finally {
        document.removeEventListener("dragstart", after, true);
      }
      expect(seen).toEqual([true, false]);
    } finally {
      h.view.unmount();
    }
  });

  it("행을 누르는 동안 grip 은 RAC 의 칸 focus 이동에서 빠진다 — 놓으면 키보드로 다시 닿는다", async () => {
    // (RAC moves a pressed cell's focus to its first focusable child a frame later; that focus
    //  move cost Chrome the press's native drag — live 2026-12-03, the first mouse drag of a row.)
    const { h } = await openGantt(0, "authored");
    try {
      const label = await waitFor(() => {
        const found = document.querySelector<HTMLElement>(
          '[data-gantt-row-key="planning"]',
        );
        expect(found).toBeTruthy();
        return found!;
      });
      const grip = label.querySelector<HTMLElement>(
        ":scope > .catalog-row-drag-handle",
      )!;
      const out = () => grip.hasAttribute("data-react-aria-prevent-focus");
      fireEvent.pointerDown(label, { button: 0, isPrimary: true });
      expect(out()).toBe(true);
      fireEvent.pointerUp(label);
      expect(out()).toBe(false);
      fireEvent.pointerDown(label, { button: 0, isPrimary: true });
      // (On the document, past RAC's row — jsdom's drag events have no DataTransfer.)
      document.dispatchEvent(new Event("dragend"));
      expect(out()).toBe(false);
    } finally {
      h.view.unmount();
    }
  });

  it("작성자 끌기 규칙이 있는 Gantt: 행마다 drag 버튼은 S2 drag 열의 하나 — 끌면 행이 옮겨지고 규칙도 실행된다", async () => {
    const { h, id, table } = await openGantt(0, "authored");
    try {
      h.rule(id, "onReorder", { opcode: "toast", message: "Reordered" });
      const rows = await waitFor(() => {
        const found = [
          ...document.querySelectorAll<HTMLElement>(
            '[role="treegrid"] [role="row"]:has([data-gantt-row-key])',
          ),
        ];
        expect(found.length).toBeGreaterThan(3);
        expect(
          found.every(
            (row) => row.querySelectorAll('[slot="drag"]').length === 1,
          ),
        ).toBe(true);
        return found;
      });
      expect(document.querySelector(".catalog-row-drag-handle")).toBeNull();
      const planning = rows.find((row) =>
        row.querySelector('[data-gantt-row-key="planning"]'),
      )!;
      const button = planning.querySelector<HTMLElement>('[slot="drag"]')!;
      fireEvent.keyDown(document.body, { key: "Tab" });
      fireEvent.keyUp(document.body, { key: "Tab" });
      act(() => button.focus());
      const press = async (target: Element, k: string) => {
        fireEvent.keyDown(target, { key: k });
        fireEvent.keyUp(target, { key: k });
        await settle();
      };
      await press(button, "Enter");
      expect(
        document.querySelector('[role="row"][data-dragging]'),
      ).toBeTruthy();
      for (let i = 0; i < 4; i++)
        await press(document.activeElement!, "ArrowDown");
      await press(document.activeElement!, "Enter");
      const moves = h.session.tables.tableState(table().id).timeline?.moves;
      expect(moves).toHaveLength(1);
      expect(moves![0]!.key).toBe("planning");
      await waitFor(() => expect(h.toasts).toContain("Reordered"));
    } finally {
      h.view.unmount();
    }
  });

  it.each(["tree", "customKey", "children"] as const)(
    "Collection 에 연결한 %s Gantt 도 RAC 행 key 를 작업 key 로 옮긴다",
    async (mode) => {
      const { h, table } = await openGantt(3, mode);
      try {
        if (mode === "tree")
          act(() => {
            h.session.tables.expandTableRows(table().id, ["release"]);
            h.flush();
          });
        const shape = () => rowKeys().map((key) => key + ":" + levelOf(key));
        const before = await waitFor(() => {
          const keys = rowKeys();
          expect(keys.length).toBe(3);
          return keys;
        });
        const shaped = shape();
        const last = before.at(-1)!;
        await drag(last, 0);
        const move = h.session.tables
          .tableState(table().id)
          .timeline?.moves?.at(-1);
        expect(move?.key).toBe(last);
        expect(before).toContain(move?.before);
        await waitFor(() => expect(shape()).not.toEqual(shaped));
      } finally {
        h.view.unmount();
      }
    },
  );
});

it("GanttNav 의 Toolbar 속성 (size · orientation · density · quiet) 이 툴바와 그 ActionButton 에 닿는다", async () => {
  // 사용자 보고 2026-12-04: 「GanttNav 프로퍼티 size, orientation, density 등 모두 동작하지 않음」 — DOM 이
  // RAC Toolbar 를 horizontal 고정으로 그렸고 (그룹 context 없음), 버튼은 Button 이라 그룹 값을 받지 않았다.
  const { h, id } = await openGantt(2, "authored");
  try {
    const graph = h.workspace.runtime.graph;
    const group = graph.getEntry(graph.ownerOf(id)!);
    if (group?.kind !== "node") throw Error("Missing Gantt");
    const navId = nodeOwnedChildren(group)[0]!;
    const toolbar = () =>
      document.querySelector<HTMLElement>("[role=toolbar]")!;
    const actions = () =>
      ["Today", "Zoom out", "Zoom in", "Add task"].map((name) =>
        within(toolbar()).getByRole("button", { name }),
      );
    await within(document.body).findByRole("button", { name: "Add task" });
    expect(actions().map((b) => b.getAttribute("data-size"))).toEqual([
      "M",
      "M",
      "M",
      "M",
    ]);
    act(() => {
      h.workspace.execute(
        setFields({
          targets: [{ kind: "node", id: navId }],
          props: {
            size: { kind: "set", value: "L" },
            orientation: { kind: "set", value: "vertical" },
            density: { kind: "set", value: "compact" },
            isQuiet: { kind: "set", value: true },
          },
        }),
      );
      h.flush();
    });
    await waitFor(() =>
      expect(toolbar().getAttribute("aria-orientation")).toBe("vertical"),
    );
    expect(toolbar().getAttribute("data-size")).toBe("L");
    expect(toolbar().getAttribute("data-density")).toBe("compact");
    expect(actions().map((b) => b.getAttribute("data-size"))).toEqual([
      "L",
      "L",
      "L",
      "L",
    ]);
    expect(actions().every((b) => b.hasAttribute("data-quiet"))).toBe(true);
    // Canvas: the same group values on the ActionButton records (size propagation).
    const record = (el: Element) =>
      h.workspace.root.canvasInputs.get(el.getAttribute("data-catalog-id")!);
    expect(actions().map((b) => record(b)?.props.size)).toEqual([
      "L",
      "L",
      "L",
      "L",
    ]);
    // The scale Select follows the GanttNav size too — its trigger and list through the Select
    // (사용자 보고 2026-12-04 — 「size 변경에 select 는 M 고정」): the resolver sizes the Select, so the
    // trigger's box is the L control height, not only its `data-size`.
    const trigger = toolbar().querySelector("button[data-picker]")!;
    expect(trigger.getAttribute("data-size")).toBe("L");
    expect(record(trigger)?.props.size).toBe("L");
    // (Its value text is the group projection's — still the scale's name after the size step.)
    expect(trigger.textContent).toContain("Week");
    expect(
      record(trigger)!
        .children.map((id) => h.workspace.root.canvasInputs.get(id))
        .find((r) => r?.bindingId === "selectvalue")?.derivedProps?.children,
    ).toBe("Week");
    const triggerId = trigger.getAttribute("data-catalog-id")!;
    expect(
      h.workspace.root.getGeometry([triggerId]).get(triggerId)?.height,
    ).toBe(40);
    // Previous · next period: S2 `CalendarButton`s (quiet ActionButtons) at the GanttNav's size —
    // the header lays them out, so they stay squares in a vertical GanttNav (사용자 답 2026-12-04).
    const periodButtons = ["Previous period", "Next period"].map((name) =>
      within(toolbar()).getByRole("button", { name }),
    );
    expect(periodButtons.map((b) => b.getAttribute("data-size"))).toEqual([
      "L",
      "L",
    ]);
    const periodIds = periodButtons.map((b) =>
      b.getAttribute("data-catalog-id")!,
    );
    const periodGeometry = h.workspace.root.getGeometry(periodIds);
    for (const periodId of periodIds) {
      expect(periodGeometry.get(periodId)?.width).toBe(40);
      expect(periodGeometry.get(periodId)?.height).toBe(40);
    }
    // −/+ are the size's icon-only square — no authored side padding holds them at one width
    // (사용자 보고 2026-12-04 — 「today 는 되고 −, + 는 안 된다」).
    const zoomIn = within(toolbar()).getByRole("button", { name: "Zoom in" });
    expect(record(zoomIn)?.visual.paddingLeft).toBeUndefined();
    // Vertical: the GanttNav is as wide as its buttons and an icon-only button keeps the control
    // height at the group's width (S2) — not a square of the Gantt's width (Codex 종료 리뷰
    // 2026-12-04).
    const zoomId = zoomIn.getAttribute("data-catalog-id")!;
    const toolbarId = toolbar().getAttribute("data-catalog-id")!;
    const geometry = h.workspace.root.getGeometry([zoomId, toolbarId]);
    expect(geometry.get(zoomId)?.height).toBe(40);
    expect(geometry.get(toolbarId)?.width).toBe(geometry.get(zoomId)?.width);
    expect(zoomIn.style.aspectRatio).not.toBe("1 / 1");
    // (…and stays so when another prop changes alone — the value plan re-resolves the toolbar.)
    act(() => {
      h.workspace.execute(
        setFields({
          targets: [{ kind: "node", id: navId }],
          props: { isQuiet: { kind: "set", value: false } },
        }),
      );
    });
    const after = h.workspace.root.getGeometry([zoomId, toolbarId]);
    expect(after.get(toolbarId)?.width).toBe(after.get(zoomId)?.width);
    expect(after.get(zoomId)?.height).toBe(40);
    // (A width the author writes — `100%` too — stays over the vertical default.)
    act(() => {
      h.workspace.execute(
        setFields({
          targets: [{ kind: "node", id: navId }],
          visual: { width: { kind: "set", value: "100%" } },
        }),
      );
    });
    const groupRecord = [...h.workspace.root.canvasInputs.values()].find((r) =>
      r.children.includes(toolbarId),
    )!;
    const full = h.workspace.root.getGeometry([toolbarId, groupRecord.id]);
    expect(full.get(toolbarId)?.width).toBe(full.get(groupRecord.id)?.width);
    // (…and removed, the copied origin width yields again.)
    act(() => {
      h.workspace.execute(
        setFields({
          targets: [{ kind: "node", id: navId }],
          visual: { width: { kind: "remove" } },
        }),
      );
    });
    expect(
      h.workspace.root.getGeometry([toolbarId]).get(toolbarId)?.width,
    ).toBe(h.workspace.root.getGeometry([zoomId]).get(zoomId)?.width);
    // (Unlocking the Library copies the origins — a copy's width is not the author's.)
    act(() => h.workspace.setLibraryUnlocked(true));
    const unlocked = [...h.workspace.root.canvasInputs.values()].find(
      (r) => r.props.catalogScheduleNavigation === "Gantt",
    )!;
    const unlockedZoom = [...h.workspace.root.canvasInputs.values()].find(
      (r) => r.props.slot === "zoomIn",
    )!;
    expect(
      h.workspace.root.getGeometry([unlocked.id]).get(unlocked.id)?.width,
    ).toBe(
      h.workspace.root.getGeometry([unlockedZoom.id]).get(unlockedZoom.id)
        ?.width,
    );
    act(() => h.workspace.setLibraryUnlocked(false));
  } finally {
    h.view.unmount();
  }
});

it("Gantt 루트에 적은 Size · Density 가 툴바 (버튼 · Select) 와 표에 닿고, 적지 않으면 툴바 자기 값", async () => {
  // 2026-12-05 live: 루트 Size XL 에 툴바 버튼 · Select 가 M (32px · 14px) 그대로 — ADR-334 「size · density —
  // 루트의 값이 툴바와 표로 내려간다」 가 연결되지 않았다 (놓인 Gantt 는 접힌 context 라 owner 를 못 찾음).
  const { h, id } = await openGantt(2, "authored");
  try {
    const graph = h.workspace.runtime.graph;
    const ganttId = graph.ownerOf(id) as NodeId;
    const group = graph.getEntry(ganttId);
    if (group?.kind !== "node") throw Error("Missing Gantt");
    const navId = nodeOwnedChildren(group)[0]!;
    const toolbar = () =>
      document.querySelector<HTMLElement>("[role=toolbar]")!;
    const record = (el: Element) =>
      h.workspace.root.canvasInputs.get(el.getAttribute("data-catalog-id")!);
    const sizes = () => {
      const buttons = ["Today", "Previous period", "Zoom in", "Add task"].map(
        (name) => within(toolbar()).getByRole("button", { name }),
      );
      const trigger = toolbar().querySelector("button[data-picker]")!;
      return [...buttons, trigger].flatMap((b) => [
        b.getAttribute("data-size"),
        record(b)?.props.size,
      ]);
    };
    const table = () =>
      document.querySelector<HTMLElement>("[role=treegrid], [role=grid]")!;
    await within(document.body).findByRole("button", { name: "Add task" });
    expect(new Set(sizes())).toEqual(new Set(["M"]));
    // The toolbar's own Size, with nothing on the root: the toolbar's.
    act(() => {
      h.workspace.execute(
        setFields({
          targets: [{ kind: "node", id: navId }],
          props: { size: { kind: "set", value: "L" } },
        }),
      );
      h.flush();
    });
    await waitFor(() => expect(new Set(sizes())).toEqual(new Set(["L"])));
    // The root's Size · Density: the toolbar's buttons · Select and the Table follow it.
    act(() => {
      h.workspace.execute(
        setFields({
          targets: [{ kind: "node", id: ganttId }],
          props: {
            size: { kind: "set", value: "XL" },
            density: { kind: "set", value: "compact" },
          },
        }),
      );
      h.flush();
    });
    await waitFor(() => expect(new Set(sizes())).toEqual(new Set(["XL"])));
    expect(toolbar().getAttribute("data-size")).toBe("XL");
    expect(toolbar().getAttribute("data-density")).toBe("compact");
    expect(record(table())?.props.density).toBe("compact");
    // The Design panel: the toolbar's Size · Density and the Table's Density are the Gantt's.
    const decided = (el: Element) =>
      catalogOwnerDecidedProps(h.workspace.root, record(el)!);
    expect(decided(toolbar())?.owner).toBe("Gantt");
    expect([...decided(toolbar())!.keys].sort()).toEqual(["density", "size"]);
    expect(decided(table())?.owner).toBe("Gantt");
    expect([...decided(table())!.keys]).toEqual(["density"]);
    const triggerId = toolbar()
      .querySelector("button[data-picker]")!
      .getAttribute("data-catalog-id")!;
    expect(
      h.workspace.root.getGeometry([triggerId]).get(triggerId)?.height,
    ).toBe(48);
    // Removed from the root, the toolbar's own value again.
    act(() => {
      h.workspace.execute(
        setFields({
          targets: [{ kind: "node", id: ganttId }],
          props: { size: { kind: "remove" }, density: { kind: "remove" } },
        }),
      );
      h.flush();
    });
    await waitFor(() => expect(new Set(sizes())).toEqual(new Set(["L"])));
    expect(record(table())?.props.density).not.toBe("compact");
    expect(decided(toolbar())?.keys.has("size")).not.toBe(true);
    expect(decided(table())).toBeUndefined();
  } finally {
    h.view.unmount();
  }
});

it("분리한 Gantt 에 적은 Size · Density 도 툴바와 표에 닿는다", async () => {
  // Codex 종료 리뷰 2026-12-05: 분리한 Gantt 는 원본 instance 가 아니다 — 그 루트의 작성 키도 읽는다.
  const { h, id } = await openGantt(2, "authored");
  try {
    const graph = h.workspace.runtime.graph;
    const ganttId = graph.ownerOf(id) as NodeId;
    act(() => {
      h.workspace.execute(
        detachInstances({ ids: [ganttId], newId: h.workspace.newId }),
      );
      h.flush();
    });
    const toolbar = () =>
      document.querySelector<HTMLElement>("[role=toolbar]")!;
    const table = () =>
      document.querySelector<HTMLElement>("[role=treegrid], [role=grid]")!;
    await waitFor(() => expect(toolbar()).toBeTruthy());
    expect(toolbar().getAttribute("data-size")).toBe("M");
    act(() => {
      h.workspace.execute(
        setFields({
          targets: [{ kind: "node", id: ganttId }],
          props: {
            size: { kind: "set", value: "XL" },
            density: { kind: "set", value: "compact" },
          },
        }),
      );
      h.flush();
    });
    await waitFor(() => expect(toolbar().getAttribute("data-size")).toBe("XL"));
    expect(
      within(toolbar())
        .getByRole("button", { name: "Today" })
        .getAttribute("data-size"),
    ).toBe("XL");
    expect(table().getAttribute("data-density")).toBe("compact");
    // …and made into a component: the instance's written Size · Density, then the main's.
    act(() => {
      h.workspace.execute(
        setFields({
          targets: [{ kind: "node", id: ganttId }],
          props: { size: { kind: "remove" }, density: { kind: "remove" } },
        }),
      );
      h.workspace.execute(
        createComponent({
          id: ganttId,
          name: "Detached",
          newId: h.workspace.newId,
        }),
      );
      h.flush();
    });
    const body = graph.getEntry("project:node:home-body" as NodeId);
    if (body?.kind !== "node") throw Error("Missing body");
    const instanceId = body.children.find((child) => {
      const entry = graph.getEntry(child);
      return (
        entry?.kind === "node" && entry.definitionId.startsWith("project:")
      );
    }) as NodeId;
    await waitFor(() => expect(toolbar().getAttribute("data-size")).toBe("M"));
    act(() => {
      h.workspace.execute(
        setFields({
          targets: [{ kind: "node", id: instanceId }],
          props: {
            size: { kind: "set", value: "L" },
            density: { kind: "set", value: "compact" },
          },
        }),
      );
      h.flush();
    });
    await waitFor(() => expect(toolbar().getAttribute("data-size")).toBe("L"));
    expect(table().getAttribute("data-density")).toBe("compact");
    const instance = graph.getEntry(instanceId);
    if (instance?.kind !== "node") throw Error("Missing instance");
    const main = (
      graph.getEntry(instance.definitionId) as { templateRootId: NodeId }
    ).templateRootId;
    act(() => {
      h.workspace.execute(
        setFields({
          targets: [{ kind: "node", id: instanceId }],
          props: { size: { kind: "remove" }, density: { kind: "remove" } },
        }),
      );
      h.workspace.execute(
        setFields({
          targets: [{ kind: "node", id: main }],
          props: { size: { kind: "set", value: "XL" } },
        }),
      );
      h.flush();
    });
    await waitFor(() => expect(toolbar().getAttribute("data-size")).toBe("XL"));
  } finally {
    h.view.unmount();
  }
});

it("컴포넌트로 만든 Gantt 의 instance 에 적은 Size 도 툴바에 닿는다", async () => {
  const { h, id } = await openGantt(2, "authored");
  try {
    const graph = h.workspace.runtime.graph;
    const ganttId = graph.ownerOf(id) as NodeId;
    act(() => {
      h.workspace.execute(
        createComponent({
          id: ganttId,
          name: "My Gantt",
          newId: h.workspace.newId,
        }),
      );
      h.flush();
    });
    const body = graph.getEntry("project:node:home-body" as NodeId);
    if (body?.kind !== "node") throw Error("Missing body");
    const instanceId = body.children.find((child) => {
      const entry = graph.getEntry(child);
      return (
        entry?.kind === "node" && entry.definitionId.startsWith("project:")
      );
    }) as NodeId;
    expect(instanceId).toBeDefined();
    const toolbar = () =>
      document.querySelector<HTMLElement>("[role=toolbar]")!;
    await waitFor(() => expect(toolbar()).toBeTruthy());
    expect(toolbar().getAttribute("data-size")).toBe("M");
    act(() => {
      h.workspace.execute(
        setFields({
          targets: [{ kind: "node", id: instanceId }],
          props: { size: { kind: "set", value: "XL" } },
        }),
      );
      h.flush();
    });
    await waitFor(() => expect(toolbar().getAttribute("data-size")).toBe("XL"));
    expect(
      within(toolbar())
        .getByRole("button", { name: "Today" })
        .getAttribute("data-size"),
    ).toBe("XL");
    // Written on the component's own Gantt (its main), with nothing on the instance: the main's.
    const instance = graph.getEntry(instanceId);
    if (instance?.kind !== "node") throw Error("Missing instance");
    const main = (
      graph.getEntry(instance.definitionId) as { templateRootId: NodeId }
    ).templateRootId;
    act(() => {
      h.workspace.execute(
        setFields({
          targets: [{ kind: "node", id: instanceId }],
          props: { size: { kind: "remove" } },
        }),
      );
      h.workspace.execute(
        setFields({
          targets: [{ kind: "node", id: main }],
          props: { size: { kind: "set", value: "L" } },
        }),
      );
      h.flush();
    });
    await waitFor(() => expect(toolbar().getAttribute("data-size")).toBe("L"));
  } finally {
    h.view.unmount();
  }
});

/**
 * The task dialogs' parts are the catalog's own (사용자 보고 2026-12-04 「add task popover 의 컴포넌트들이
 * 부모와 다른 스타일」): bare RAC parts took the generated sheet's defaults — the Parent task picker
 * a primary pill with no chevron, every button primary, labels 500 · dark, the list inset twice.
 * They carry the catalog Select · TextField · Button · ListBox attributes at M (the palette's DOM).
 */
describe("Gantt task dialogs — catalog parts", () => {
  function expectField(dialog: HTMLElement, palette: HTMLElement | null) {
    // (A toggle's text is its button's own label — the all-day Switch, ADR-336 사용자 결정 5.)
    for (const label of dialog.querySelectorAll(
      ".react-aria-Label:not(.react-aria-SwitchButton > *)",
    ))
      expect(label.parentElement?.classList).toContain("react-aria-FieldLabel");
    for (const field of dialog.querySelectorAll(
      ".react-aria-TextField, .react-aria-NumberField, .react-aria-Select",
    ))
      expect(field.getAttribute("data-size")).toBe("M");
    const reference = palette?.querySelector(".react-aria-Input");
    expect(reference).toBeTruthy();
    for (const input of dialog.querySelectorAll(".react-aria-Input"))
      for (const name of ["data-variant", "data-size"])
        expect(input.getAttribute(name)).toBe(reference!.getAttribute(name));
  }
  it("Add task: picker · fields · actions · open list", async () => {
    const { h } = await openGantt(2, "tree", ["TextField"]);
    try {
      const doc = within(document.body);
      // (A cold run's toolbar button is drawn before its lazy press handler — press until it opens.)
      await waitFor(
        () => {
          fireEvent.click(doc.getAllByRole("button", { name: "Add task" })[0]!);
          expect(doc.getByRole("dialog", { name: "Add task" })).toBeTruthy();
        },
        { timeout: 5000 },
      );
      const dialog = doc.getByRole("dialog", { name: "Add task" });
      expectField(dialog, h.element(h.ids[0]!));
      const trigger = within(dialog).getByRole("button", {
        name: /Parent task/,
      });
      expect(trigger.getAttribute("data-variant")).toBe("secondary");
      expect(trigger.getAttribute("data-picker")).toBe("true");
      expect(trigger.getAttribute("data-size")).toBe("M");
      expect(trigger.querySelector("svg")).not.toBeNull();
      // (The value is the item's text alone — no selection mark in the trigger.)
      expect(
        trigger.querySelector(".react-aria-SelectValue")?.textContent,
      ).toBe("Top level");
      expect(
        trigger.querySelector('.react-aria-SelectValue [slot="selection"]'),
      ).toBeNull();
      const submit = within(dialog).getByRole("button", { name: "Add task" });
      const close = within(dialog).getByRole("button", { name: "Close" });
      expect(submit.getAttribute("data-variant")).toBe("accent");
      expect(close.getAttribute("data-variant")).toBe("secondary");
      expect(submit.parentElement).toBe(close.parentElement);
      fireEvent.click(trigger);
      const listbox = await doc.findByRole("listbox", { name: /Parent task/ });
      expect(listbox.getAttribute("data-size")).toBe("M");
      expect(
        listbox.closest(".react-aria-Popover")?.getAttribute("data-size"),
      ).toBe("M");
      const options = within(listbox).getAllByRole("option");
      for (const option of options) {
        expect(option.getAttribute("data-size")).toBe("M");
        expect(option.getAttribute("data-variant")).toBe("default");
        expect(option.hasAttribute("data-selection-mark")).toBe(true);
      }
      // (Every option keeps the mark's column — shown on the selected one only, as a palette Select.)
      const marks = options.map(
        (option) =>
          (option.querySelector('[slot="selection"]') as SVGElement | null)
            ?.style.visibility,
      );
      const selected = within(listbox).getByRole("option", { selected: true });
      expect(marks).toEqual(
        options.map((option) => (option === selected ? "visible" : "hidden")),
      );
    } finally {
      h.view.unmount();
    }
  });
  it("Edit task: fields · actions", async () => {
    const { h } = await openGantt(1, "tree", ["TextField"]);
    try {
      const doc = within(document.body);
      act(() => {
        h.session.updateMany("project-tasks", [
          {
            key: "release",
            fields: { begin: "2026-11-23", finish: "2026-11-25" },
          },
        ]);
      });
      fireEvent.click(await doc.findByRole("button", { name: /^Release,/ }));
      const dialog = await doc.findByRole("dialog", { name: "Release" });
      expectField(dialog, h.element(h.ids[0]!));
      const save = within(dialog).getByRole("button", { name: "Save" });
      const close = within(dialog).getByRole("button", { name: "Close" });
      expect(save.getAttribute("data-variant")).toBe("accent");
      expect(close.getAttribute("data-variant")).toBe("secondary");
      expect(save.parentElement).toBe(close.parentElement);
    } finally {
      h.view.unmount();
    }
  });
});

/**
 * ADR-334 §6.3 (G2) — two Gantts bound to different collections that share task keys: a schedule
 * written in the first changes only its collection, and 「일정 변경」 runs once, on the first Gantt
 * root's rule. A refused write changes nothing and runs no rule.
 */
it("두 Gantt 의 같은 작업 키 — 쓰기는 자기 컬렉션만, 일정 변경 When 은 그 Gantt 루트에 한 번", async () => {
  const { h, gantt } = await openGantt(1);
  try {
    await h.view.findByRole("button", { name: /Release.*50%/ });
    const workspace = h.workspace;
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
    const second = workspace.execute(
      catalogPaletteInsertCommand(host, "Gantt", {})!,
    ).plan.selectAfter![0] as NodeId;
    const schema = [
      { id: "key-field", key: "id", type: "string" },
      { id: "name-field", key: "name", type: "string" },
      { id: "begin-field", key: "begin", type: "date" },
      { id: "end-field", key: "finish", type: "date" },
    ];
    const rows = [
      {
        id: "release",
        name: "Release",
        begin: "2026-11-23",
        finish: "2026-11-26",
      },
    ];
    act(() => {
      workspace.execute(
        catalogBindingCommand(
          [{ kind: "node", id: second }],
          catalogBindingRef({
            source: "dataTable",
            collectionId: "other-tasks",
            name: "Other",
            fieldMap: {
              value: "key-field",
              title: "name-field",
              start: "begin-field",
              end: "end-field",
            },
          })!,
        ),
      );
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
              ...schema,
              { id: "percent-field", key: "percent", type: "number" },
            ],
            mockData: [{ ...rows[0], percent: 50 }],
          },
          {
            id: "other-tasks",
            name: "Other",
            useMockData: true,
            schema,
            mockData: rows,
          },
        ],
      } as never);
      h.rule(gantt, "onEventChange", { opcode: "toast", message: "first" });
      h.rule(second, "onEventChange", { opcode: "toast", message: "second" });
      h.flush();
    });
    const root = h.session.root!;
    const tableOf = (ganttId: string) =>
      [...root.domInputs.values()].find(
        (record) =>
          record.ruleId === "Table" &&
          root.domInputs.get(record.parentId)?.sourceId === ganttId,
      )!;
    const owner = tableOf(gantt);
    expect(tableOf(second).id).not.toBe(owner.id);
    const scene = tableTimelineScene(owner.props, "en-US")!;
    const bar = scene.bars.get("release")!;
    const original = ganttDraft(bar.task, "UTC")!;
    const after = dragGanttDraft(scene, bar, original, "move", 1, 1);
    const binding = ganttBinding(root, owner.id, h.runtime);
    expect(binding?.collectionId).toBe("project-tasks");
    // A refused write: no row, no rule.
    const write = vi.spyOn(h.session, "updateMany");
    write.mockReturnValueOnce({ ok: false, count: 0, refused: 1 } as never);
    act(() => {
      saveGanttTask(
        root,
        owner.id,
        h.runtime,
        "release",
        binding,
        original,
        after,
      );
    });
    write.mockRestore();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(h.toasts).toEqual([]);
    expect(h.session.collectionItems("other-tasks")[0]).toMatchObject({
      begin: "2026-11-23",
    });
    // The write: the first collection only, the first root's rule once.
    act(() => {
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
      ).toBe(true);
    });
    await waitFor(() => expect(h.toasts).toEqual(["first"]));
    expect(h.session.collectionItems("project-tasks")[0]).not.toMatchObject({
      begin: "2026-11-23",
    });
    expect(h.session.collectionItems("other-tasks")[0]).toMatchObject({
      begin: "2026-11-23",
      finish: "2026-11-26",
    });
  } finally {
    h.view.unmount();
    vi.restoreAllMocks();
  }
}, 20000);

// ADR-334 Phase 3 — the Gantt root gives its parts their values through RAC contexts (slot), not a
// toolbar wrapper: a part works wherever it sits in the Gantt, outside its Table.
describe("Gantt 루트의 slot Provider", () => {
  it("다음 기간 버튼을 툴바 밖 Gantt 바로 아래로 옮겨도 루트의 slot 값으로 기간을 넘긴다", async () => {
    const { h, gantt, table } = await openGantt(3);
    try {
      const toolbar = await h.view.findByRole("toolbar", {
        name: "Gantt navigation",
      });
      // (A month view: the next period is another month — the heading's text changes.)
      act(() => {
        h.workspace.execute(
          setFields({
            targets: [{ kind: "node", id: gantt as NodeId }],
            props: { defaultScale: { kind: "set", value: "month" } },
          }),
        );
        h.flush();
      });
      const heading = () =>
        toolbar.querySelector<HTMLElement>(".react-aria-CalendarHeading")!
          .textContent;
      await waitFor(() => expect(heading()).toBe("November 2026"));
      const next = within(toolbar)
        .getByRole("button", { name: "Next period" })
        .getAttribute("data-catalog-id")!;
      const target = h.workspace.itemOfRecord(next)!.target;
      expect(target.kind).toBe("node");
      // (Into the Gantt's parts — its origin root's `Parts` slot, beside the toolbar.)
      const entry = h.workspace.runtime.graph.getEntry(gantt as NodeId);
      const parts =
        entry?.kind === "node"
          ? entry.descendantOverrides.find(
              (item) =>
                item.kind === "fillSlot" &&
                item.address.templatePath.length === 1,
            )
          : undefined;
      expect(parts).toBeDefined();
      act(() => {
        h.workspace.execute(
          moveNodes({
            ids: [target.kind === "node" ? target.id : ("" as NodeId)],
            parent: {
              kind: "descendant",
              ownerId: gantt as NodeId,
              address: parts!.address,
            },
            newId: h.workspace.newId,
          }),
        );
        h.flush();
      });
      const moved = await h.view.findByRole("button", { name: "Next period" });
      expect(toolbar.contains(moved)).toBe(false);
      const view = () =>
        JSON.stringify(h.session.tables.tableState(table().id).timeline);
      const before = view();
      await waitFor(
        () => {
          fireEvent.click(moved);
          expect(view()).not.toBe(before);
        },
        { timeout: 5000 },
      );
      // (The period heading is the Gantt's `title` slot: the live period, not its resolved text.)
      await waitFor(() => expect(heading()).toBe("December 2026"));
      // (A pan — a view-only write: no resolve — moves the heading through the slot alone; the
      //  record keeps the projected period.)
      const timeline = h.session.tables.tableState(table().id).timeline!;
      act(() => {
        h.session.tables.setTableState(table().id, {
          timeline: { ...timeline, offset: 31 * 86_400_000 },
        });
      });
      await waitFor(() => expect(heading()).toBe("January 2027"));
      const headingRecord = toolbar
        .querySelector(".react-aria-CalendarHeading")!
        .getAttribute("data-catalog-id")!;
      expect(
        h.session.root!.domInputs.get(headingRecord)?.derivedProps?.children,
      ).toBe("December 2026");
      // (Canvas names the moved button too — the resolver's projection covers the Gantt's parts.)
      expect(
        h.workspace.root.domInputs.get(moved.getAttribute("data-catalog-id")!)
          ?.ariaLabel,
      ).toBe("Next period");
    } finally {
      h.view.unmount();
      vi.restoreAllMocks();
    }
  });
  it("scale Select 는 루트 보기를 보인다 — 루트 시작값 · 바깥 쓰기 · 고르기 한 번", async () => {
    const { h, gantt, table } = await openGantt(3);
    try {
      const toolbar = await h.view.findByRole("toolbar", {
        name: "Gantt navigation",
      });
      act(() => {
        h.workspace.execute(
          setFields({
            targets: [{ kind: "node", id: gantt as NodeId }],
            props: { defaultScale: { kind: "set", value: "month" } },
          }),
        );
        h.flush();
      });
      await within(toolbar).findByRole("button", { name: /Month/ });
      act(() => {
        h.session.tables.setTableState(table().id, {
          timeline: {
            scale: "week",
            start: "2026-11-23",
            end: "2026-11-29",
            zoom: 1,
          },
        });
        h.flush();
      });
      await within(toolbar).findByRole("button", { name: /Week/ });
      // (A restore — the remembered month view written back — shows again.)
      act(() => {
        h.session.tables.setTableState(table().id, {
          timeline: {
            scale: "month",
            start: "2026-11-01",
            end: "2026-12-01",
            zoom: 1,
          },
        });
        h.flush();
      });
      await within(toolbar).findByRole("button", { name: /Month/ });
      act(() => {
        h.session.tables.setTableState(table().id, {
          timeline: {
            scale: "week",
            start: "2026-11-23",
            end: "2026-11-29",
            zoom: 1,
          },
        });
        h.flush();
      });
      await within(toolbar).findByRole("button", { name: /Week/ });
      const writes = vi.spyOn(h.session.tables, "setTableState");
      fireEvent.click(within(toolbar).getByRole("button", { name: /Week/ }));
      fireEvent.click(await h.view.findByRole("option", { name: "Day" }));
      await within(toolbar).findByRole("button", { name: /Day/ });
      expect(catalogTimelineSourceOf(table().props)!.scale).toBe("day");
      expect(writes).toHaveBeenCalledTimes(1);
    } finally {
      h.view.unmount();
      vi.restoreAllMocks();
    }
  });
  it("「zoomControl」 을 숨기면 Canvas 와 Preview 모두 확대 · 축소 버튼이 없다", async () => {
    const { h, gantt } = await openGantt(3);
    try {
      const toolbar = await h.view.findByRole("toolbar", {
        name: "Gantt navigation",
      });
      await within(toolbar).findByRole("button", { name: "Zoom in" });
      act(() => {
        h.workspace.execute(
          setFields({
            targets: [{ kind: "node", id: gantt as NodeId }],
            props: {
              hiddenFeatures: { kind: "set", value: ["zoomControl"] },
            },
          }),
        );
        h.flush();
      });
      await waitFor(() =>
        expect(
          within(toolbar).queryByRole("button", { name: "Zoom in" }),
        ).toBeNull(),
      );
      expect(
        within(toolbar).queryByRole("button", { name: "Zoom out" }),
      ).toBeNull();
      expect(
        within(toolbar).getByRole("button", { name: "Today" }),
      ).toBeTruthy();
      const canvas = [...h.workspace.root.canvasInputs.values()];
      expect(
        canvas.filter((record) =>
          ["zoomIn", "zoomOut"].includes(String(record.props.slot)),
        ),
      ).toEqual([]);
    } finally {
      h.view.unmount();
      vi.restoreAllMocks();
    }
  });
  for (const definitionId of [GANTT_ID, GANTT_TABLE_ID] as const)
    it(`Unlock 한 원본 (${definitionId}) 에서도 작업 추가 · 편집 대화상자가 열린다`, async () => {
      const { h } = await openGantt(1, "tree", ["TextField"]);
      try {
        act(() => {
          h.workspace.execute(
            unlockOrigin({ definitionId, newId: h.workspace.newId }),
          );
          h.flush();
        });
        const doc = within(document.body);
        await waitFor(
          () => {
            fireEvent.click(
              doc.getAllByRole("button", { name: "Add task" })[0]!,
            );
            expect(doc.getByRole("dialog", { name: "Add task" })).toBeTruthy();
          },
          { timeout: 5000 },
        );
        const dialog = doc.getByRole("dialog", { name: "Add task" });
        expect(
          within(dialog).getByRole("button", { name: /Parent task/ }),
        ).toBeTruthy();
        fireEvent.click(within(dialog).getByRole("button", { name: "Close" }));
        await waitFor(() =>
          expect(doc.queryByRole("dialog", { name: "Add task" })).toBeNull(),
        );
        // (The task editor: a bar's press opens the Gantt root's editor part.)
        act(() => {
          h.session.updateMany("project-tasks", [
            {
              key: "release",
              fields: { begin: "2026-11-23", finish: "2026-11-25" },
            },
          ]);
        });
        fireEvent.click(await doc.findByRole("button", { name: /^Release,/ }));
        const editor = await doc.findByRole("dialog", { name: "Release" });
        expect(
          within(editor).getByRole("button", { name: "Save" }),
        ).toBeTruthy();
      } finally {
        h.view.unmount();
        vi.restoreAllMocks();
      }
    });
});

/**
 * ADR-334 §6.3 (G3) — resource rows on the Gantt's own Table, read from the tree: a locked origin
 * and an unlocked one (the Gantt origin, the Table origin) give the same two resource rows with
 * the same task store keys, and a row move (Ops before Studio) holds — written, cleared, and
 * restored from the remembered view. A palette Table bound to the same tasks shows three rows.
 */
describe("Gantt 리소스 행 — 잠긴 원본과 Unlock 원본", () => {
  const RESOURCES = [
    ["gantt-resource:Studio", ["release", "r1"]],
    ["gantt-resource:Ops", ["r0"]],
  ];
  for (const definitionId of [undefined, GANTT_ID, GANTT_TABLE_ID] as const)
    it(`리소스 2행 · 작업 키 · Ops 먼저 이동이 보기 복원 뒤에도 같다 (${definitionId ?? "잠김"})`, async () => {
      const { h, table, remembered } = await openGantt(3, "resource");
      try {
        await waitFor(() =>
          expect(
            catalogTimelineSourceOf(table()?.props ?? {})?.rows.length,
          ).toBe(2),
        );
        if (definitionId)
          act(() => {
            h.workspace.execute(
              unlockOrigin({ definitionId, newId: h.workspace.newId }),
            );
            h.flush();
          });
        const rows = () =>
          (
            catalogTimelineSourceOf(table().props)!.rows as {
              key: string;
              events?: { key: string; storeKey?: string }[];
            }[]
          ).map((row) => [
            row.key,
            (row.events ?? []).map((event) => event.storeKey ?? event.key),
          ]);
        expect(rows()).toEqual(RESOURCES);
        const axis = h.session.tables.tableState(table().id).timeline ?? {
          scale: "week" as const,
          start: "2026-11-23",
          end: "2026-11-29",
          zoom: 1,
        };
        const moved = {
          ...axis,
          moves: [
            { key: "gantt-resource:Ops", before: "gantt-resource:Studio" },
          ],
        };
        act(() => {
          h.session.tables.setTableState(table().id, { timeline: moved });
          h.flush();
        });
        await waitFor(() => expect(rows()).toEqual([...RESOURCES].reverse()));
        const saved = [...remembered.values()]
          .map((value) => JSON.parse(value)[table().id]?.timeline)
          .find((timeline) => timeline?.moves?.length);
        expect(saved?.moves).toEqual(moved.moves);
        act(() => {
          h.session.tables.setTableState(table().id, {
            timeline: { ...axis, moves: [] },
          });
          h.flush();
        });
        await waitFor(() => expect(rows()).toEqual(RESOURCES));
        act(() => {
          h.session.tables.setTableState(table().id, { timeline: saved });
          h.flush();
        });
        await waitFor(() => expect(rows()).toEqual([...RESOURCES].reverse()));
      } finally {
        h.view.unmount();
        vi.restoreAllMocks();
      }
    });
  it("같은 작업을 연결한 팔레트 Table 은 작업 3행이다 (대조군)", async () => {
    const { h } = await openGantt(3, "resource");
    try {
      const workspace = h.workspace;
      const host = {
        graph: workspace.runtime.graph,
        get records() {
          return workspace.root.domInputs;
        },
        // (Nothing selected: the Table goes to the page, not into the Gantt.)
        selection: () => [] as never,
        itemOfRecord: (id: string) => workspace.itemOfRecord(id),
        pageContent: () => ({
          kind: "node" as const,
          id: "project:node:home-body" as NodeId,
        }),
        newId: workspace.newId,
      };
      act(() => {
        const plain = workspace.execute(
          catalogPaletteInsertCommand(host, "Table", {})!,
        ).plan.selectAfter![0] as NodeId;
        workspace.execute(
          catalogBindingCommand(
            [{ kind: "node", id: plain }],
            catalogBindingRef({
              source: "dataTable",
              collectionId: "project-tasks",
              name: "Tasks",
              fieldMap: { value: "key-field" },
            })!,
          ),
        );
        h.flush();
      });
      await waitFor(() => {
        const plainGrid = h.view
          .getAllByRole("grid")
          .find((grid) => !grid.closest(".react-aria-Gantt"));
        expect(plainGrid).toBeDefined();
        expect(
          within(plainGrid!)
            .getAllByRole("row")
            .filter((row) => !row.querySelector('[role="columnheader"]')),
        ).toHaveLength(3);
      });
    } finally {
      h.view.unmount();
      vi.restoreAllMocks();
    }
  });
});
