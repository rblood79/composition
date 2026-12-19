// @vitest-environment jsdom
/**
 * S2 1.8.2 `ButtonGroup.tsx` `buttongroup`: `align` places the buttons of a vertical group (`alignItems` ·
 * `justifyContent`); a horizontal group does not read it. A Dialog puts its group at the end with the group's own
 * margin (`Dialog.tsx` `buttonGroup` — `marginStart: auto`), so the composition Dialog · Sheet do the same.
 */
import "fake-indexeddb/auto";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it } from "vitest";
import { setFields } from "../../../../../../packages/shared/src/catalog/commands";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  EntryId,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { renderCatalogDom } from "../domBinding";
import { catalogPaletteInsertCommand } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

const BODY = "project:node:home-body" as NodeId;

class NoopObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return [];
  }
}
(globalThis as Record<string, unknown>).IntersectionObserver ??= NoopObserver;

async function open(type: string, props?: Record<string, unknown>) {
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:button-group-align" as EntryId<"project">,
        name: "ButtonGroup align",
      }),
      await buildCodeCatalogLibrary(),
    ),
    new CatalogStorage(indexedDB, `bg-align-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1200, height: 900 },
      autosaveSchedule: () => {},
    },
  );
  const command = catalogPaletteInsertCommand(
    {
      graph: workspace.runtime.graph,
      get records() {
        return workspace.root.domInputs;
      },
      selection: () => workspace.session.getSnapshot().selection,
      itemOfRecord: (identity: string) => workspace.itemOfRecord(identity),
      pageContent: () => ({ kind: "node" as const, id: BODY }),
      newId: workspace.newId,
    },
    type,
    props,
  );
  if (!command) throw new Error(`no place for ${type}`);
  const node = workspace.execute(command).plan.selectAfter![0] as NodeId;
  const root = workspace.root;
  const group = () =>
    [...root.canvasInputs.values()].find(
      (record) => root.typeOf(record) === "ButtonGroup",
    )!;
  const write = (values: {
    orientation?: string;
    align?: string;
    width?: number;
  }) => {
    const { width, ...rest } = values;
    workspace.execute(
      setFields({
        targets: [{ kind: "node", id: node }],
        props: Object.fromEntries(
          Object.entries(rest).map(([key, value]) => [
            key,
            { kind: "set" as const, value: value as string },
          ]),
        ),
        ...(width === undefined
          ? {}
          : { visual: { width: { kind: "set" as const, value: width } } }),
      }),
    );
  };
  /** The engine's boxes of the group and its two buttons. */
  const boxes = () => {
    const owner = group();
    const buttons = [...root.canvasInputs.values()].filter(
      (record) => record.bindingId === "button" && record.parentId === owner.id,
    );
    const geometry = root.getGeometry([
      owner.id,
      ...buttons.map((button) => button.id),
    ]);
    return {
      group: geometry.get(owner.id)!,
      first: geometry.get(buttons[0]!.id)!,
      second: geometry.get(buttons[1]!.id)!,
    };
  };
  /** The group element the DOM renderer draws. */
  const element = async () => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    const host = document.body.appendChild(document.createElement("div"));
    const reactRoot = createRoot(host);
    await act(async () => reactRoot.render(renderCatalogDom(root, group().id)));
    const style = host.querySelector<HTMLElement>('[role="group"]')!.style;
    const result = {
      flexDirection: style.flexDirection,
      alignItems: style.alignItems,
      justifyContent: style.justifyContent,
      marginLeft: style.marginLeft,
    };
    await act(async () => reactRoot.unmount());
    host.remove();
    return result;
  };
  return { group, write, boxes, element };
}

describe("ButtonGroup orientation · align (S2)", () => {
  it("stacks its buttons when vertical, and returns to a row", async () => {
    const { group, write, boxes } = await open("ButtonGroup");
    expect(boxes().second.y).toBe(boxes().first.y);

    write({ orientation: "vertical" });
    expect(group().layout?.flexDirection).toBe("column");
    const column = boxes();
    expect(column.second.y).toBeGreaterThanOrEqual(
      column.first.y + column.first.height,
    );

    write({ orientation: "horizontal" });
    expect(boxes().second.y).toBe(boxes().first.y);
  });

  it.each([
    ["start", "flex-start", 0],
    ["center", "center", 0.5],
    ["end", "flex-end", 1],
  ] as const)(
    "a vertical group places its buttons by align=%s (Canvas · DOM)",
    async (align, css, share) => {
      const { write, boxes, element } = await open("ButtonGroup");
      write({ orientation: "vertical", align });
      const { first, second } = boxes();
      expect(second.width).toBeLessThan(first.width);
      expect(second.x - first.x).toBeCloseTo(
        (first.width - second.width) * share,
        0,
      );
      expect(await element()).toMatchObject({
        flexDirection: "column",
        alignItems: css,
        justifyContent: css,
      });
    },
  );

  it("a horizontal group does not read align, however wide it is (Canvas · DOM)", async () => {
    const { write, boxes, element } = await open("ButtonGroup");
    write({ align: "end", width: 400 });
    const { group, first } = boxes();
    expect(group.width).toBe(400);
    expect(first.x).toBe(group.x);
    expect(await element()).toMatchObject({
      alignItems: "center",
      justifyContent: "flex-start",
    });
  });

  it.each([
    ["Dialog", undefined],
    ["Sheet", { isOpen: true }],
  ] as const)(
    "a %s puts its ButtonGroup at the end with the group's margin",
    async (type, props) => {
      const { group, element } = await open(type, props);
      expect(group().layout?.marginLeft).toBe("auto");
      expect((await element()).marginLeft).toBe("auto");
    },
  );
});
