// @vitest-environment jsdom
/**
 * A Select's chosen option on the Canvas (2026-12-28): the trigger shows what the Preview's RAC
 * `SelectValue` shows — the option's label, from two options up S2's count, the placeholder while
 * nothing (or a key no option has) is chosen. The value's record held its `{placeholder}` text only,
 * so the Canvas kept the placeholder (twice before too — 2026-08-22, ADR-238 G3: each new render path
 * lost it). Every case reads both consumers from one document.
 */
import "fake-indexeddb/auto";
import { act } from "react";
import { cleanup, render } from "@testing-library/react";
import { I18nProvider } from "react-aria-components/I18nProvider";
import { afterEach, describe, expect, it } from "vitest";
import {
  removeTargets,
  setFields,
} from "../../../../../../packages/shared/src/catalog/commands";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  DataBindingRef,
  EntryId,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import type { CatalogBoundRow } from "../../../../../../packages/shared/src/catalog/resolution/resolver";
import type { CatalogTextMeasure } from "../compositionRoot";
import { bindCatalogCanvas } from "../canvasBinding";
import { catalogBindingCommand } from "../dataBindingCommand";
import { renderCatalogDom } from "../domBinding";
import { catalogPaletteInsertCommand } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { getSkiaNode } from "../../workspace/canvas/skia/useSkiaNode";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

const BODY = "project:node:home-body" as NodeId;
const set = <T,>(value: T) => ({ kind: "set" as const, value });
const measure: CatalogTextMeasure = (value, font) => ({
  width: value.length * font.fontSize * 0.5,
  exactWidth: value.length * font.fontSize * 0.5,
  minWidth: value.length * font.fontSize * 0.5,
  height: font.fontSize * (font.lineHeight || 1.2),
});
const rowsOf = (count: number): CatalogBoundRow[] =>
  Array.from({ length: count }, (_, index) => ({
    key: `r${index}`,
    values: {
      id: `r${index}`,
      label: `Row ${index}`,
      description: `About ${index}`,
      icon: "",
      value: `r${index}`,
      name: `Row ${index}`,
    },
  }));

afterEach(cleanup);

async function open(
  type: "Select" | "ComboBox",
  props: Record<string, unknown> = {},
  rows?: CatalogBoundRow[],
) {
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:select-value" as EntryId<"project">,
        name: "Select value",
      }),
      await buildCodeCatalogLibrary(),
    ),
    new CatalogStorage(indexedDB, `select-value-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1200, height: 800 },
      autosaveSchedule: () => {},
      textMeasure: measure,
      root: rows ? { rowSample: true, rows: () => rows } : {},
    },
  );
  const command = catalogPaletteInsertCommand(
    {
      graph: workspace.runtime.graph,
      records: workspace.root.domInputs,
      selection: () => [],
      itemOfRecord: (id) => workspace.itemOfRecord(id),
      pageContent: () => ({ kind: "node", id: BODY }),
      newId: workspace.newId,
    },
    type,
    props,
  )!;
  const id = workspace.execute(command).plan.selectAfter![0] as NodeId;
  if (rows)
    workspace.execute(
      catalogBindingCommand([{ kind: "node", id }], {
        collectionId: "data:collection:c1" as DataBindingRef["collectionId"],
        fieldMap: {},
      }),
    );
  const canvas = bindCatalogCanvas(
    workspace.root,
    workspace.root.pageRootRecords(),
  );
  const root = () => workspace.root;
  const records = () => [...root().canvasInputs.values()];
  const field = () => records().find((r) => root().typeOf(r) === type)!;
  const valueRecord = () =>
    records().find((r) => root().typeOf(r) === "SelectValue")!;
  /** The text the Canvas draws in the trigger. */
  const drawn = (): string => {
    canvas.update();
    const texts = (node: ReturnType<typeof getSkiaNode>): string[] => [
      ...(node?.text ? [node.text.content] : []),
      ...(node?.children ?? []).flatMap((child) => texts(child)),
    ];
    return texts(getSkiaNode(valueRecord().id)).join("");
  };
  /** The text the DOM shows in the trigger. */
  const shown = async (locale = "en-US"): Promise<string> => {
    const view = render(
      <I18nProvider locale={locale}>
        {renderCatalogDom(root(), field().id)}
      </I18nProvider>,
    );
    await act(async () => {});
    const text =
      view.container.querySelector(".react-aria-SelectValue")?.textContent ??
      view.container.querySelector("input")?.value ??
      "";
    view.unmount();
    return text;
  };
  const write = (values: Record<string, unknown>) =>
    workspace.execute(
      setFields({
        targets: [{ kind: "node", id }],
        props: Object.fromEntries(
          Object.entries(values).map(([key, value]) => [key, set(value)]),
        ) as never,
      }),
    );
  /** The option whose label is `label`, and that label's Text. */
  const option = (label: string) => {
    const text = records().find(
      (r) =>
        r.props.slot === "label" &&
        r.props.children === label &&
        root().typeOf(root().canvasInputs.get(r.parentId)!) === "ListBoxItem",
    )!;
    return { text, item: root().canvasInputs.get(text.parentId)! };
  };
  const target = (recordId: string) =>
    workspace.itemOfRecord(recordId)!.target as never;
  const width = () => root().getGeometry([field().id]).get(field().id)!.width;
  return {
    workspace,
    canvas,
    id,
    records,
    field,
    valueRecord,
    drawn,
    shown,
    write,
    option,
    target,
    width,
  };
}

describe("a Select's chosen option on the Canvas", () => {
  it("shows the option the Preview shows; cleared · undone, the placeholder", async () => {
    const h = await open("Select");
    const placeholder = await h.shown();
    expect(h.drawn()).toBe(placeholder);
    h.write({ value: "cat" });
    expect(h.drawn()).toBe("Cat");
    expect(await h.shown()).toBe("Cat");
    h.write({ value: "dog" });
    expect(h.drawn()).toBe("Dog");
    h.workspace.undo();
    expect(h.drawn()).toBe("Cat");
    h.workspace.undo();
    expect(h.drawn()).toBe(placeholder);
  });

  it("the Preview's chosen text takes the trigger's color (a disabled Select's gray)", async () => {
    const h = await open("Select", { value: "cat", isDisabled: true });
    const view = render(
      <>{renderCatalogDom(h.workspace.root, h.field().id)}</>,
    );
    await act(async () => {});
    const text = view.container.querySelector<HTMLElement>(
      ".react-aria-SelectValue .react-aria-Text",
    )!;
    expect(text.textContent).toBe("Cat");
    expect(text.style.color).toBe("inherit");
  });

  it("`defaultValue` · a key no option has read as the Preview's", async () => {
    const start = await open("Select", { defaultValue: "dog" });
    expect(start.drawn()).toBe("Dog");
    expect(await start.shown()).toBe("Dog");
    const none = await open("Select", { value: "no-such-key" });
    expect(none.drawn()).toBe(await none.shown());
    expect(none.drawn()).toMatch(/option/i);
  });

  it("several: one shows its text, two their count (only the options that exist)", async () => {
    const h = await open("Select", { selectionMode: "multiple" });
    h.write({ value: ["cat"] });
    expect(h.drawn()).toBe("Cat");
    h.write({ value: ["cat", "no-such-key"] });
    expect(h.drawn()).toBe("Cat");
    expect(await h.shown()).toBe("Cat");
    h.write({ value: ["cat", "dog"] });
    expect(h.drawn()).toBe("2 items selected");
    expect(await h.shown()).toBe("2 items selected");
  });

  it("follows the chosen option: its label · its key edited, the option deleted, undone", async () => {
    const h = await open("Select", { value: "cat" });
    const { text, item } = h.option("Cat");
    h.workspace.execute(
      setFields({
        targets: [h.target(text.id)],
        props: { children: set("Lynx") },
      }),
    );
    expect(h.drawn()).toBe("Lynx");
    expect(await h.shown()).toBe("Lynx");
    h.workspace.undo();
    expect(h.drawn()).toBe("Cat");

    h.workspace.execute(
      setFields({ targets: [h.target(item.id)], props: { id: set("lynx") } }),
    );
    expect(h.drawn()).toBe(await h.shown());
    expect(h.drawn()).not.toBe("Cat");
    h.workspace.undo();
    expect(h.drawn()).toBe("Cat");

    h.workspace.execute(removeTargets({ targets: [h.target(item.id)] }));
    expect(h.drawn()).toBe(await h.shown());
    expect(h.drawn()).not.toBe("Cat");
    h.workspace.undo();
    expect(h.drawn()).toBe("Cat");
  });

  it("a Fit content Select is as wide as the chosen text, and back", async () => {
    const h = await open("Select");
    h.workspace.execute(
      setFields({
        targets: [{ kind: "node", id: h.id }],
        visual: { width: set("fit-content") },
      }),
    );
    const rest = h.width();
    h.write({ value: "cat" });
    const cat = h.width();
    expect(cat).toBeLessThan(rest);
    h.write({ value: "kangaroo" });
    expect(h.width()).toBeGreaterThan(cat);
    h.workspace.undo();
    h.workspace.undo();
    expect(h.width()).toBe(rest);
  });
});

describe("a bound picker's chosen row past the Canvas's sample", () => {
  it("Select: the row's text, however far down it stands", async () => {
    const h = await open("Select", {}, rowsOf(90));
    const built = () =>
      h.records().filter((r) => h.workspace.root.typeOf(r) === "ListBoxItem")
        .length;
    // (The sample is cut: not every row is a record.)
    expect(built()).toBeLessThan(90);
    const counts = () => {
      const list = h
        .records()
        .find((r) => h.workspace.root.typeOf(r) === "ListBox")!;
      return [list.rowCount, list.rowsShown];
    };
    expect(counts()).toEqual([90, 90]);
    h.write({ value: "r2" });
    expect(h.drawn()).toBe("Row 2");
    h.write({ value: "r88" });
    expect(h.drawn()).toBe("Row 88");
    expect(built()).toBeLessThan(90);
    // (The kept row takes nothing from the list's counts — its "+N more" and height.)
    expect(counts()).toEqual([90, 90]);
    h.write({ selectionMode: "multiple", value: ["r1", "r87", "r88"] });
    expect(h.drawn()).toBe("3 items selected");
    h.workspace.undo();
    expect(h.drawn()).toBe("Row 88");
  });

  it("ComboBox: its input shows the row's text", async () => {
    const h = await open("ComboBox", {}, rowsOf(90));
    const input = () =>
      h.records().find((r) => h.workspace.root.typeOf(r) === "Input")!
        .derivedProps?.placeholder;
    h.write({ defaultSelectedKey: "r88" });
    expect(input()).toBe("Row 88");
  });
});
