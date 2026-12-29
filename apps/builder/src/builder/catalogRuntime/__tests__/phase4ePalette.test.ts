import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { ownedChildren } from "../../../../../../packages/shared/src/catalog/document/graph";
import { setFields } from "../../../../../../packages/shared/src/catalog/commands";
import { readDefinitionProp } from "../../../../../../packages/shared/src/catalog/resolution/fieldSource";
import type {
  EntryId,
  LibraryDefinitionId,
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { getPaletteItems } from "../../panels/components/paletteItems";
import {
  catalogPaletteDefinitionId,
  catalogPaletteInsertCommand,
} from "../paletteInsert";
import { catalogListPlace } from "../insertParent";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * ADR-248 Phase 4e-4 Components palette and History: a palette item is one insert of its library
 * definition — into the selection, or the nearest ancestor that can hold it, or the page body —
 * and the new node is selected; every palette item has a definition the body accepts. History
 * lists the single stack's labels; jumping to an entry undoes/redoes to it; clear drops entries.
 */
const PROJECT = "project:project:palette" as EntryId<"project">;
const BODY = "project:node:home-body" as NodeId;

async function open() {
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({ projectId: PROJECT, name: "Palette" }),
      await buildCodeCatalogLibrary(),
    ),
    new CatalogStorage(indexedDB, `adr248-phase4e-palette-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1920, height: 1080 },
      autosaveSchedule: () => {},
    },
  );
  const host = {
    graph: workspace.runtime.graph,
    get records() {
      return workspace.root.domInputs;
    },
    selection: () => workspace.session.getSnapshot().selection,
    itemOfRecord: (identity: string) => workspace.itemOfRecord(identity),
    pageContent: () => ({ kind: "node" as const, id: BODY }),
    newId: workspace.newId,
  };
  const add = (type: string, props?: Record<string, unknown>) => {
    const command = catalogPaletteInsertCommand(host, type, props);
    if (!command) throw new Error(`no place for ${type}`);
    return workspace.execute(command).plan.selectAfter![0];
  };
  const children = (id: NodeId) => {
    const entry = workspace.runtime.graph.getEntry(id);
    return entry?.kind === "node" ? entry.children : [];
  };
  const selected = () =>
    workspace.session.getSnapshot().selection.map((item) => item.target);
  return { workspace, host, add, children, selected };
}

describe("ADR-248 Phase 4e-4 Components palette", () => {
  it("inserts into the page body, into a selected container, and past a selected leaf", async () => {
    const { workspace, add, children, selected } = await open();
    const frame = add("frame");
    expect(children(BODY)).toEqual([frame]);
    expect(selected()).toEqual([{ kind: "node", id: frame }]);
    // The selected frame holds the next item: an instance of its reusable origin, owning only
    // the initial props that differ from the origin's defaults.
    const icon = add("Button", { label: "Save", variant: "primary" });
    expect(children(frame)).toEqual([icon]);
    expect(workspace.runtime.graph.getEntry(icon)).toMatchObject({
      definitionId: "lib:definition:origin-component-button",
      props: { label: { kind: "set", value: "Save" } },
    });
    expect(
      Object.keys(
        (workspace.runtime.graph.getEntry(icon) as { props: object }).props,
      ),
    ).toEqual(["label"]);
    workspace.session.select(workspace.itemsOfNode(frame, 1));
    const button = add("Button");
    expect(children(frame)).toEqual([icon, button]);
    // A selected Button cannot hold a Button: the frame (its nearest accepting ancestor) does.
    const second = add("Button");
    expect(children(frame)).toEqual([icon, button, second]);
    workspace.session.clearSelection();
    add("Heading");
    expect(children(BODY)).toHaveLength(2);
  });

  it("a selected field holds only its parts: the next TextField · NumberField go beside it (2026-11-09)", async () => {
    const { workspace, add, children } = await open();
    const frame = add("frame");
    const field = add("TextField");
    expect(children(frame)).toEqual([field]);
    // The palette selects the new TextField; a TextField aimed at it is relocated to the frame.
    const second = add("TextField");
    expect(children(frame)).toEqual([field, second]);
    expect(children(field)).toEqual([]);
    // Relocated past the selection, it lands right after the selected field (not at the end).
    workspace.session.select(workspace.itemsOfNode(field, 1));
    const number = add("NumberField");
    expect(children(frame)).toEqual([field, number, second]);
    expect(children(field)).toEqual([]);
    // A group still takes its items (ToggleButtonGroup ⊃ ToggleButton — free content, group "+").
    workspace.session.select(workspace.itemsOfNode(frame, 1));
    const group = add("ToggleButtonGroup");
    const toggle = add("ToggleButton");
    // (Among its items — the list of its slot, after them — not in a list of its own.)
    const place = catalogListPlace(workspace.runtime.graph, toggle);
    expect(place).toMatchObject({
      parent: { kind: "descendant", ownerId: group },
      index: 2,
    });
    // Beside a selected item: right after it.
    const items = () => {
      const entry = workspace.runtime.graph.getEntry(group) as NodeEntry;
      const fill = entry.descendantOverrides.find(
        (item) => item.kind === "fillSlot",
      );
      return fill?.kind === "fillSlot" ? fill.childIds : [];
    };
    const [first, next] = items();
    workspace.session.select(workspace.itemsOfNode(first!, 1));
    const beside = add("ToggleButton");
    expect(items()).toEqual([first, beside, next, toggle]);
  });

  it("a new node starts with the type's creation props (the old palette's defaults)", async () => {
    const { workspace, add } = await open();
    const graph = workspace.runtime.graph;
    const own = (id: NodeId) =>
      (graph.getEntry(id) as { props: Record<string, { value?: unknown }> })
        .props;
    // A Text shows text and an Icon a glyph (the definition defaults have neither).
    expect(typeof own(add("Text")).children?.value).toBe("string");
    expect(typeof own(add("Icon")).iconName?.value).toBe("string");
    // Keys the definition does not accept (factory style …) stay out.
    expect(own(add("Text"))).not.toHaveProperty("style");
  });

  it("a Gantt starts at the day it is placed on the page (사용자 2026-12-06)", async () => {
    const { workspace, add } = await open();
    const id = add("Gantt");
    const props = (
      workspace.runtime.graph.getEntry(id) as {
        props: Record<string, { value?: unknown }>;
      }
    ).props;
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    expect(props.defaultDate?.value).toBe(today);
    // The sample tasks move with it — the first screen shows their bars (Codex 종료 리뷰).
    const graph = workspace.runtime.graph;
    const dates: string[] = [];
    const stack = [id];
    while (stack.length) {
      const entry = graph.getEntry(stack.pop()!);
      if (entry?.kind !== "node") continue;
      const text = (entry.props.children as { value?: unknown } | undefined)
        ?.value;
      if (typeof text === "string" && /^\d{4}-\d{2}-\d{2}$/.test(text))
        dates.push(text);
      stack.push(...ownedChildren(entry));
    }
    const days = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / 86_400_000;
    expect(dates.length).toBeGreaterThan(0);
    expect(dates.toSorted()[0]).toBe(today);
    // (The origin's tasks span 2026-11-23 … 11-28 — the same five days from the placed day.)
    expect(days(dates.toSorted().at(-1)!) - days(today)).toBe(5);
  });

  it("a Gantt placed while the Library is unlocked owns the origin's rows, moved by its days from the origin's Start date", async () => {
    const { workspace, add } = await open();
    const graph = workspace.runtime.graph;
    const dayCells = (rootId: NodeId) => {
      const cells: { id: NodeId; day: string }[] = [];
      const stack = [rootId];
      while (stack.length) {
        const entry = graph.getEntry(stack.pop()!);
        if (entry?.kind !== "node") continue;
        const text = (entry.props.children as { value?: unknown } | undefined)
          ?.value;
        if (typeof text === "string" && /^\d{4}-\d{2}-\d{2}$/.test(text))
          cells.push({ id: entry.id, day: text });
        stack.push(...ownedChildren(entry));
      }
      return cells;
    };
    const plus = (iso: string, n: number) =>
      new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86_400_000)
        .toISOString()
        .slice(0, 10);
    // The user moves the origin a week and a day later — its Start date and its tasks.
    workspace.setLibraryUnlocked(true);
    const origin = graph.getDefinitionOverride(
      "lib:definition:origin-component-gantt" as never,
    )!.templateRootId! as NodeId;
    workspace.execute(
      setFields({
        targets: [{ kind: "node", id: origin }],
        props: { defaultDate: { kind: "set", value: "2026-12-01" } },
        label: "Start date",
      }),
    );
    // (The sample tasks are the Gantt's table origin's — unlocked too, a copy of its own.)
    const rows = graph.getDefinitionOverride(
      "lib:definition:origin-component-gantt-table" as never,
    )!.templateRootId! as NodeId;
    expect(dayCells(rows).length).toBeGreaterThan(0);
    for (const { id, day } of dayCells(rows))
      workspace.execute(
        setFields({
          targets: [{ kind: "node", id }],
          props: { children: { kind: "set", value: plus(day, 8) } },
          label: "Cell",
        }),
      );
    // The placed Gantt owns the unlocked origin's rows (`librarySlotAddresses` walks its copy) and
    // moves them by the days from the origin's Start date to the placed day.
    const originDays = dayCells(rows).map((cell) => cell.day);
    const placedId = add("Gantt");
    const own = graph.getEntry(placedId) as {
      definitionId: LibraryDefinitionId;
      props: Record<string, unknown>;
    };
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    expect(own.props.defaultDate).toEqual({ kind: "set", value: today });
    expect(readDefinitionProp(graph, own.definitionId, "defaultDate")).toBe(
      "2026-12-01",
    );
    const shift =
      (Date.parse(`${today}T00:00:00Z`) - Date.parse("2026-12-01T00:00:00Z")) /
      86_400_000;
    const placed = dayCells(placedId);
    expect(placed.map((cell) => cell.day).sort()).toEqual(
      originDays.map((day) => plus(day, shift)).sort(),
    );
    // The origin's own cells keep their days.
    expect(dayCells(rows).map((cell) => cell.day)).toEqual(originDays);
  });

  it("every palette item has a library definition the page body accepts", async () => {
    const { host, workspace } = await open();
    const refused: string[] = [];
    for (const item of getPaletteItems()) {
      const type = item.componentType ?? item.type;
      if (item.layoutOnly) continue;
      if (
        !workspace.runtime.graph.library.definitions.has(
          catalogPaletteDefinitionId(workspace.runtime.graph.library, type),
        )
      ) {
        refused.push(`${type}: no definition`);
        continue;
      }
      workspace.session.clearSelection();
      const command = catalogPaletteInsertCommand(
        host,
        type,
        item.initialProps,
      );
      if (!command) {
        refused.push(`${type}: refused`);
        continue;
      }
      // The commit's document validation is the gate the palette click meets (a dry-run alone
      // let Chart's old `style: { width }` initial prop through).
      try {
        workspace.execute(command);
      } catch (error) {
        refused.push(`${item.type}: ${(error as Error).message}`);
      }
    }
    expect(refused).toEqual([]);
    // 팔레트 항목 수에 비례한다 (항목당 ≈ 47 ms — ADR-306 Phase 5 의 Chart 6 항목 뒤 단독 3.4 초, 전체
    //   실행 부하에서 기본 5 초를 넘었다). 상한을 명시한다. 2026-12-03 4 core 클라우드 컨테이너: 단독 41 ~ 44 초
    //   (12-01 커밋 241d7fb 에서도 41 초 — 회귀 아님). 한 번 넣기가 그 페이지의 노드 수에 비례해 (첫 항목 7 ms →
    //   144 번째 500 ms) 전체는 항목 수의 제곱으로 는다.
  }, 120_000);

  it("a Chart palette item writes no width — the rule's 16:9 box (width 100%) sizes it", async () => {
    const { workspace, add } = await open();
    const item = getPaletteItems().find((entry) => entry.type === "chart-bar")!;
    const id = add("Chart", item.initialProps);
    const entry = workspace.runtime.graph.getEntry(id) as {
      props: Record<string, unknown>;
      sizing: Record<string, unknown>;
      visual: Record<string, unknown>;
    };
    expect(entry.props).not.toHaveProperty("style");
    // (2026-11-16: the kind the origin already is — bar — is not written; the origin carries it.)
    expect(entry.props.chartType).toBeUndefined();
    // (2026-11-13: the old creation width 320 is gone — 「width 100%, min-width 320, aspect-ratio 16/9」.)
    expect(entry.sizing.width).toBeUndefined();
    expect(entry.visual.width).toBeUndefined();
  });
});

describe("ADR-248 Phase 4e-4 History", () => {
  it("lists the labels, jumps by undo/redo, and clears", async () => {
    const { workspace, add, children } = await open();
    const history = workspace.history;
    expect(history.getSnapshot()).toMatchObject({ labels: [], applied: 0 });
    let notified = 0;
    history.subscribe(() => notified++);
    add("frame");
    add("Heading");
    add("Button");
    expect(history.getSnapshot()).toMatchObject({
      labels: ["Add element", "Add element", "Add element"],
      applied: 3,
    });
    expect(notified).toBe(3);

    history.goTo(1);
    expect(history.getSnapshot().applied).toBe(1);
    expect(children(BODY)).toHaveLength(1);
    expect(workspace.runtime.historyDepth).toEqual({ undo: 1, redo: 2 });
    history.goTo(3);
    expect(history.getSnapshot().applied).toBe(3);

    history.goTo(2);
    history.clear();
    expect(history.getSnapshot()).toMatchObject({ labels: [], applied: 0 });
    expect(workspace.runtime.historyDepth).toEqual({ undo: 0, redo: 0 });
    // The document stays as it was when cleared.
    expect(children(children(BODY)[0])).toHaveLength(1);
  });
});
