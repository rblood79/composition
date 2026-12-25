// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import "fake-indexeddb/auto";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it } from "vitest";
import { CAPABILITY_REGISTRY } from "../../../../../../packages/shared/src/interactions/capabilityRegistryWhole";
import {
  insertNodes,
  setFields,
} from "../../../../../../packages/shared/src/catalog/commands";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  EntryId,
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { bindCatalogCanvas } from "../canvasBinding";
import { renderCatalogDom } from "../domBinding";
import { getSkiaNode } from "../../workspace/canvas/skia/useSkiaNode";
import { catalogPaletteDefinitionId } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * 2026-11-08 (사용자 「SelectBoxGroup 이 레퍼런스와 display 부터 다르며 boxShadow 등 스타일이 차이가
 * 난다」 — react-spectrum.adobe.com/SelectBoxGroup): S2 `SelectBoxGroup.tsx` lays the boxes on a grid
 * of equal columns (`repeat(auto-fit, minmax(144, 170))` vertical · `minmax(188, 368)` horizontal),
 * centred, the orientation on the ListBox; a box's elevation is its state tree (`emphasized` at rest,
 * `elevated` hovered or selected). The group was a flex wrap with no orientation, and the Canvas drew
 * no box shadow (it read only `containerStyles.boxShadow`).
 */
const GROUP = "project:node:group" as NodeId;

async function open() {
  const library = await buildCodeCatalogLibrary();
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:select-box" as EntryId<"project">,
        name: "Select box",
      }),
      library,
    ),
    new CatalogStorage(indexedDB, `select-box-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1200, height: 800 },
      autosaveSchedule: () => {},
      // (Text boxes of a line each — the S2 grid's rows are the parts' heights.)
      textMeasure: (value, font) => ({
        width: value.length * font.fontSize * 0.5,
        exactWidth: value.length * font.fontSize * 0.5,
        minWidth: value.length * font.fontSize * 0.5,
        height: font.fontSize * (font.lineHeight || 1.2),
      }),
    },
  );
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: "project:node:home-body" as NodeId },
      entries: [
        {
          kind: "node",
          id: GROUP,
          definitionId: catalogPaletteDefinitionId(library, "SelectBoxGroup"),
          children: [],
          props: {},
          visual: {},
          sizing: {},
          descendantOverrides: [],
        } as NodeEntry,
      ],
      rootIds: [GROUP],
      newId: workspace.newId,
    }),
  );
  const ofType = (type: string) =>
    [...workspace.root.canvasInputs.values()].filter(
      (r) => workspace.root.typeOf(r) === type,
    );
  const rect = (id: string) => workspace.root.getGeometry([id]).get(id)!;
  /** Each SelectBox's first box-shadow layer offset (`dy`) on the Canvas. */
  const shadowDy = () => {
    const binding = bindCatalogCanvas(
      workspace.root,
      workspace.root.pageRootRecords(),
    );
    const out = ofType("SelectBox").map(
      (r) =>
        getSkiaNode(r.id)?.effects?.find(
          (e) => e.type === "drop-shadow" && e.source === "box-shadow",
        ) as { dy: number } | undefined,
    );
    binding.dispose();
    return out.map((e) => e?.dy);
  };
  const domGroup = async () => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    const host = document.body.appendChild(document.createElement("div"));
    const reactRoot = createRoot(host);
    const id = [...workspace.root.domInputs.values()].find(
      (r) => workspace.root.typeOf(r) === "SelectBoxGroup",
    )!.id;
    await act(async () =>
      reactRoot.render(renderCatalogDom(workspace.root, id)),
    );
    const orientation = host
      .querySelector(".react-aria-SelectBoxGroup")
      ?.getAttribute("data-orientation");
    await act(async () => reactRoot.unmount());
    host.remove();
    return orientation;
  };
  /** Each DOM SelectBox's inline `max-width` (the Preview's own record styles). */
  const domBoxMaxWidths = async () => {
    const host = document.body.appendChild(document.createElement("div"));
    const reactRoot = createRoot(host);
    const id = [...workspace.root.domInputs.values()].find(
      (r) => workspace.root.typeOf(r) === "SelectBoxGroup",
    )!.id;
    await act(async () =>
      reactRoot.render(renderCatalogDom(workspace.root, id)),
    );
    const out = [
      ...host.querySelectorAll<HTMLElement>(".react-aria-SelectBox"),
    ].map((el) => ({
      maxWidth: el.style.maxWidth,
      maxHeight: el.style.maxHeight,
    }));
    await act(async () => reactRoot.unmount());
    host.remove();
    return out;
  };
  /** Each DOM SelectBox's inline padding and gap (the Preview's own record styles). */
  const domBoxSpacing = async () => {
    const host = document.body.appendChild(document.createElement("div"));
    const reactRoot = createRoot(host);
    const id = [...workspace.root.domInputs.values()].find(
      (r) => workspace.root.typeOf(r) === "SelectBoxGroup",
    )!.id;
    await act(async () =>
      reactRoot.render(renderCatalogDom(workspace.root, id)),
    );
    const out = [
      ...host.querySelectorAll<HTMLElement>(".react-aria-SelectBox"),
    ].map((el) => ({
      paddingTop: el.style.paddingTop,
      paddingBottom: el.style.paddingBottom,
      rowGap: el.style.rowGap,
    }));
    await act(async () => reactRoot.unmount());
    host.remove();
    return out;
  };
  return {
    workspace,
    ofType,
    rect,
    shadowDy,
    domGroup,
    domBoxMaxWidths,
    domBoxSpacing,
  };
}

describe("SelectBoxGroup — S2 grid and box elevation", () => {
  it("the boxes sit in centred grid columns of S2's vertical width", async () => {
    const scene = await open();
    const group = rect(scene, "SelectBoxGroup")[0];
    const boxes = rect(scene, "SelectBox");
    expect(boxes.map((b) => [b.width, b.height])).toEqual([
      [170, 170],
      [170, 170],
    ]);
    // Two 170 columns and the 24 gap, centred in the group.
    const used = 170 * 2 + 24;
    expect(boxes[0].x - group.x).toBe((group.width - used) / 2);
    expect(boxes[1].x - boxes[0].x).toBe(170 + 24);
    expect(await scene.domGroup()).toBe("vertical");
  });

  it("horizontal: the group's columns and the ListBox orientation follow", async () => {
    const scene = await open();
    scene.workspace.execute(
      setFields({
        targets: [{ kind: "node", id: GROUP }],
        props: { orientation: { kind: "set", value: "horizontal" } },
      }),
    );
    const boxes = rect(scene, "SelectBox");
    expect(boxes.map((b) => b.width)).toEqual([368, 368]);
    expect(boxes[1].x - boxes[0].x).toBe(368 + 24);
    expect(await scene.domGroup()).toBe("horizontal");
  });

  it("horizontal in a 300 wide group: the boxes stay inside (S2 `min(100%, …)` — Canvas = the sheet)", async () => {
    // (2026-12-06: the engine resolves `min()` in a grid track — `minmax(188px, min(368px, 100%))`. The
    //  Canvas used to strip the viewport bound, so a narrow group's boxes stood 368 wide past its edge.)
    const scene = await open();
    scene.workspace.execute(
      setFields({
        targets: [{ kind: "node", id: GROUP }],
        props: { orientation: { kind: "set", value: "horizontal" } },
        sizing: { width: { kind: "set", value: 300 } },
      } as never),
    );
    const group = rect(scene, "SelectBoxGroup")[0]!;
    const boxes = rect(scene, "SelectBox");
    for (const box of boxes) {
      expect(box.width).toBeLessThanOrEqual(group.width + 0.01);
      expect(box.x).toBeGreaterThanOrEqual(group.x - 0.01);
      expect(box.x + box.width).toBeLessThanOrEqual(
        group.x + group.width + 0.01,
      );
    }
  });

  it("D3 3단계 (2026-12-06): a horizontal box's maximum is S2's `min(100%, 480 × scale)` — a Styles maximum wins (Preview · Canvas)", async () => {
    // (The orientation block's maximum is the SelectBox sheet's — the rule's device formula: it keeps the
    //  S2 viewport bound and grows on touch. Only a maximum the Styles panel wrote — even the rule's 480 —
    //  goes inline: the group's part values went inline too until 2026-12-24 and covered the sheet's
    //  `:has()` rows.)
    const scene = await open();
    scene.workspace.execute(
      setFields({
        targets: [{ kind: "node", id: GROUP }],
        props: { orientation: { kind: "set", value: "horizontal" } },
      }),
    );
    const [first] = scene.ofType("SelectBox");
    // (Styles keeps a maximum in `sizing`; it wins over the rule's — the Preview and the Canvas. Before
    //  2026-12-06 both took the rule's 480 · 240 over it.)
    scene.workspace.execute(
      setFields({
        targets: [scene.workspace.itemOfRecord(first!.id)!.target],
        sizing: {
          maxWidth: { kind: "set", value: 300 },
          maxHeight: { kind: "set", value: 200 },
        },
      } as never),
    );
    const widths = await scene.domBoxMaxWidths();
    expect(widths[0]).toEqual({ maxWidth: "300px", maxHeight: "200px" });
    expect(widths[1]).toEqual({ maxWidth: "", maxHeight: "" });
    const sheet = readFileSync(
      resolve(
        process.cwd(),
        "../../packages/shared/src/components/styles/generated/SelectBox.css",
      ),
      "utf8",
    );
    const horizontal =
      /\.react-aria-SelectBox\[data-orientation="horizontal"\] \{([\s\S]*?)\}/.exec(
        sheet,
      )?.[1] ?? "";
    expect(horizontal).toContain(
      "max-width: min(100%, calc(var(--catalog-token-size-unit) * 480 / 1));",
    );
    expect(horizontal).toContain(
      "max-height: calc(var(--catalog-token-size-unit) * 240 / 1);",
    );
    const boxes = rect(scene, "SelectBox");
    expect(boxes[0]!.width).toBe(300);
    expect(boxes[1]!.width).toBe(368);
  });

  it("an authored layout maximum (`60%` — a breakpoint's, not a px) wins over a `sizing` px — Preview · Canvas", async () => {
    // (Codex 종료 리뷰 2026-12-06: the `sizing` precedence must not cover a written layout value.)
    const scene = await open();
    scene.workspace.execute(
      setFields({
        targets: [{ kind: "node", id: GROUP }],
        props: { orientation: { kind: "set", value: "horizontal" } },
      }),
    );
    const [first] = scene.ofType("SelectBox");
    scene.workspace.execute(
      setFields({
        targets: [scene.workspace.itemOfRecord(first!.id)!.target],
        sizing: { maxWidth: { kind: "set", value: 300 } },
        layout: { maxWidth: { kind: "set", value: "60%" } },
      } as never),
    );
    const widths = await scene.domBoxMaxWidths();
    expect(widths[0]!.maxWidth).toBe("60%");
    const cell = rect(scene, "SelectBox")[0]!;
    expect(cell.width).not.toBe(300);
  });

  it("a padding · gap written on a vertical box stays inline though it equals the horizontal block's — Preview · Canvas", async () => {
    // (리뷰 2026-12-24: the owner's part values came off the inline style whatever orientation they
    //  were for — a vertical box's written padding equal to the horizontal block's left the Preview
    //  on the sheet's vertical padding, the Canvas on the written one.)
    const scene = await open();
    const orient = (value: string) =>
      scene.workspace.execute(
        setFields({
          targets: [{ kind: "node", id: GROUP }],
          props: { orientation: { kind: "set", value } },
        }),
      );
    const spacing = () => {
      const visual = scene.ofType("SelectBox")[0]!.visual as Record<
        string,
        number
      >;
      return {
        top: visual.paddingTop!,
        bottom: visual.paddingBottom!,
        gap: visual.gap!,
      };
    };
    orient("horizontal");
    const horizontal = spacing();
    orient("vertical");
    const vertical = spacing();
    // (The two blocks differ — else the case tests nothing.)
    expect(horizontal.top).not.toBe(vertical.top);
    expect(horizontal.gap).not.toBe(vertical.gap);
    const [first] = scene.ofType("SelectBox");
    scene.workspace.execute(
      setFields({
        targets: [scene.workspace.itemOfRecord(first!.id)!.target],
        visual: {
          paddingTop: { kind: "set", value: horizontal.top },
          paddingBottom: { kind: "set", value: horizontal.bottom },
          gap: { kind: "set", value: horizontal.gap },
        },
      } as never),
    );
    expect(spacing()).toEqual(horizontal);
    const boxes = await scene.domBoxSpacing();
    expect(boxes[0]).toEqual({
      paddingTop: `${horizontal.top}px`,
      paddingBottom: `${horizontal.bottom}px`,
      rowGap: `${horizontal.gap}px`,
    });
    // (An unwritten box: the sheet's.)
    expect(boxes[1]).toEqual({ paddingTop: "", paddingBottom: "", rowGap: "" });
  });

  it("a box holds its selection, illustration, label and description — no wrapper frame", async () => {
    const scene = await open();
    const box = scene.ofType("SelectBox")[0];
    const children = box.children.map((id) => {
      const child = scene.workspace.root.canvasInputs.get(id)!;
      return [scene.workspace.root.typeOf(child), child.props.slot];
    });
    expect(children).toEqual([
      ["Checkbox", "selection"],
      ["Icon", "illustration"],
      ["Text", "label"],
      ["Text", "description"],
    ]);
    // The label and description take the item's S2 `font: ui` (14 / 18), not the Text rule's 16 / 20.
    expect(
      scene.workspace.root.canvasInputs.get(box.children[2])!.visual.textAlign,
    ).toBe("center");
    for (const id of box.children.slice(2)) {
      const text = scene.workspace.root.canvasInputs.get(id)!;
      expect(text.visual.fontSize).toBe(14);
      expect(Number(text.visual.lineHeight) * 14).toBeCloseTo(18);
    }
  });

  it("horizontal: the S2 grid — illustration across the rows, label over description beside it", async () => {
    const scene = await open();
    scene.workspace.execute(
      setFields({
        targets: [{ kind: "node", id: GROUP }],
        props: { orientation: { kind: "set", value: "horizontal" } },
      }),
    );
    const box = scene.ofType("SelectBox")[0];
    const part = (slot: string) => {
      const id = box.children.find(
        (child) =>
          scene.workspace.root.canvasInputs.get(child)!.props.slot === slot,
      )!;
      return scene.rect(id);
    };
    const icon = part("illustration");
    const label = part("label");
    const description = part("description");
    // (Parts are placed in the box.) Padding start 32 + border 2; the 10px gutter; the label's
    // row, a 2px row, the description's.
    expect(icon.x).toBe(34);
    expect(label.x).toBe(icon.x + icon.width + 10);
    expect(description.x).toBe(label.x);
    // The label starts its column (S2 horizontal `textAlign: start`), not centred as in a card.
    const textOf = (slot: string) =>
      scene.workspace.root.canvasInputs.get(
        box.children.find(
          (child) =>
            scene.workspace.root.canvasInputs.get(child)!.props.slot === slot,
        )!,
      )!;
    expect(textOf("label").visual).toMatchObject({
      textAlign: "start",
      fontWeight: 700,
    });
    expect(textOf("description").visual.textAlign).toBe("start");
    // S2 1.8.2 (Chromium, 2026-11-25): the areas are two rows (`illustration . label` ·
    // `illustration . description`) over the tracks `min-content 2px min-content` — the 48
    // illustration spans the first two, so the label's row is 46 and the description sits centred on
    // the 2px row (the third track is empty).
    expect(icon.y).toBe(18);
    expect(scene.rect(box.id).height).toBe(18 + 48 + 18);
    expect(label.y + label.height / 2).toBe(18 + 46 / 2);
    expect(description.y + description.height / 2).toBe(18 + 46 + 1);
  });

  it("horizontal: S2's label-only and no-illustration grids (`:has` — the parts the box shows)", async () => {
    const scene = await open();
    scene.workspace.execute(
      setFields({
        targets: [{ kind: "node", id: GROUP }],
        props: { orientation: { kind: "set", value: "horizontal" } },
      }),
    );
    const box = () => scene.ofType("SelectBox")[0];
    // (Every box alike — the group's row is the tallest box's.)
    const write = (props: Record<string, string>) =>
      scene.workspace.execute(
        setFields({
          targets: scene.ofType("SelectBox").map((each) => ({
            kind: "node" as const,
            id: each.sourceId as NodeId,
          })),
          props: Object.fromEntries(
            Object.entries(props).map(([key, value]) => [
              key,
              { kind: "set" as const, value },
            ]),
          ),
        }),
      );
    const part = (slot: string) =>
      scene.rect(
        box().children.find(
          (child) =>
            scene.workspace.root.canvasInputs.get(child)!.props.slot === slot,
        )!,
      );
    const shown = (slot: string) =>
      !scene.workspace.root.canvasInputs.get(
        box().children.find(
          (child) =>
            scene.workspace.root.canvasInputs.get(child)!.props.slot === slot,
        )!,
      )!.hidden;
    // Label only: the areas are one row — the illustration's 48 is the label's row.
    write({ description: "" });
    expect(shown("description")).toBe(false);
    expect(part("label").y + part("label").height / 2).toBe(18 + 48 / 2);
    expect(scene.rect(box().id).height).toBe(18 + 48 + 2 + 18);
    // No illustration: the tracks are `min-content` — the label at the top, the description in an
    // implicit `1fr` row that fills the box's 80 minimum (S2 `gridAutoRows: 1fr`).
    write({ description: "Description", icon: "" });
    expect(shown("illustration")).toBe(false);
    expect(part("label")).toMatchObject({ x: 2 + 32 + 10, y: 18 });
    expect(scene.rect(box().id).height).toBe(80);
    expect(part("description").y + part("description").height / 2).toBe(
      18 + 18 + (80 - 36 - 18) / 2,
    );
    // Neither: the label alone at the top.
    write({ description: "" });
    expect(part("label").y).toBe(18);
    expect(scene.rect(box().id).height).toBe(80);
  });

  it("the Canvas draws the state-tree elevation: elevated selected, emphasized at rest", async () => {
    const scene = await open();
    // (The origin's first box is selected — S2 `elevated` 0 4px; the second `emphasized` 0 2px.)
    expect(scene.shadowDy()).toEqual([4, 2]);
  });
});

describe("SelectBox — S2 has no item onAction", () => {
  // S2 1.8.2 `SelectBoxGroupProps` omits `onAction` and `SelectBoxProps` has none; RAC's toggle
  // selection runs an item action only while nothing is selected (`useSelectableItem`), so the
  // origin (first box selected) never ran a When onAction rule.
  it("offers no When onAction on a SelectBox", () => {
    expect(CAPABILITY_REGISTRY.SelectBox?.events ?? []).not.toContain(
      "onAction",
    );
  });
});

function rect(scene: Awaited<ReturnType<typeof open>>, type: string) {
  return scene.ofType(type).map((r) => scene.rect(r.id));
}
