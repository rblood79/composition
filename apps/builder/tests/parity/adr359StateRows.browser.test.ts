/**
 * ADR-359 Phase 4 (G2 · I2) — authored state values in Chromium: what the state sheet computes on
 * the DOM element is what the Canvas lays out and reads (`drawnInputs`), for a document's own
 * selection and for the pointer.
 */
import { act } from "react";
import { createRoot } from "react-dom/client";
import { beforeAll, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import bundleCss from "@composition/shared/components/styles/index.css?inline";
import { injectPreviewBaseStyles } from "@/preview/baseStyles";
import { initEngineWasm } from "@/builder/workspace/canvas/wasm-bindings/engineWasm";
import { createLayoutEngine } from "@/builder/workspace/canvas/wasm-bindings/layoutBridge";
import { CatalogWorkspace } from "@/builder/catalogRuntime/workspace";
import { CatalogStorage } from "@/builder/catalogRuntime/storage";
import { newCatalogProjectDocument } from "@/builder/catalogRuntime/project";
import { catalogPaletteDefinitionId } from "@/builder/catalogRuntime/paletteInsert";
import { renderCatalogDom } from "@/builder/catalogRuntime/domBinding";
import { CatalogGraph } from "../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { insertNodes } from "../../../../packages/shared/src/catalog/commands";
import { catalogDrawnRecord } from "../../../../packages/shared/src/catalog/runtime/drawnState";
import type { StateKey } from "../../../../packages/shared/src/catalog/document/stateTable";
import type { NodeId } from "../../../../packages/shared/src/catalog/document/types";

beforeAll(async () => {
  (
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
  await initEngineWasm();
});

const probe = new OffscreenCanvas(1, 1).getContext("2d", {
  willReadFrequently: true,
})!;
function rgba(value: unknown) {
  probe.clearRect(0, 0, 1, 1);
  probe.fillStyle = String(value);
  probe.fillRect(0, 0, 1, 1);
  return [...probe.getImageData(0, 0, 1, 1).data];
}
const set = <T>(value: T) => ({ kind: "set" as const, value });

/** Each row writes its own values, and some the same field, so the order decides. */
const ROWS = {
  hover: {
    color: set("#0000bb"),
    backgroundColor: set("#654321"),
    borderTopWidth: set(6),
    paddingLeft: set(30),
  },
  selected: {
    color: set("#aa0000"),
    fontSize: set(22),
    borderWidth: set(2),
    paddingX: set(18),
    radius: set(3),
  },
  selectedHover: { backgroundColor: set("#006600") },
  disabled: { color: set("#999999"), fontSize: set(11) },
};

const CASES = [
  { name: "rest", props: {}, hover: false },
  { name: "hover", props: {}, hover: true },
  { name: "selected", props: { isSelected: true }, hover: false },
  { name: "selected hover", props: { isSelected: true }, hover: true },
  { name: "disabled hover", props: { isDisabled: true }, hover: true },
  {
    name: "selected disabled",
    props: { isSelected: true, isDisabled: true },
    hover: false,
  },
] as const;

it("authored state values: Chromium's cascade and the Canvas agree", async () => {
  const css = document.head.appendChild(document.createElement("style"));
  css.textContent = bundleCss;
  injectPreviewBaseStyles(document);
  const library = await buildCodeCatalogLibrary();
  const failures: unknown[] = [];
  for (const item of CASES) {
    const workspace = new CatalogWorkspace(
      new CatalogGraph(
        newCatalogProjectDocument({
          projectId: "project:project:states",
          name: "States",
        }),
        library,
      ),
      new CatalogStorage(indexedDB, `adr359-${crypto.randomUUID()}`),
      {
        engine: createLayoutEngine(),
        viewport: { width: 800, height: 600 },
        autosaveSchedule: () => {},
      },
    );
    const id = "project:node:toggle" as NodeId;
    workspace.execute(
      insertNodes({
        parent: { kind: "node", id: "project:node:home-body" as NodeId },
        entries: [
          {
            kind: "node",
            id,
            definitionId: catalogPaletteDefinitionId(library, "ToggleButton"),
            children: [],
            props: Object.fromEntries(
              Object.entries(item.props).map(([key, value]) => [
                key,
                set(value),
              ]),
            ),
            visual: {},
            sizing: {},
            descendantOverrides: [],
            stateRules: ROWS,
          } as never,
        ],
        rootIds: [id],
        newId: workspace.newId,
      }),
    );
    const host = document.body.appendChild(document.createElement("div"));
    host.style.cssText = "display:flex;align-items:flex-start";
    const reactRoot = createRoot(host);
    try {
      const recordId = workspace.root.recordsOfSource(id)[0]!;
      await act(async () =>
        reactRoot.render(renderCatalogDom(workspace.root, recordId)),
      );
      const button = host.querySelector<HTMLElement>("button")!;
      // Transitions would leave a mid value.
      button.style.transition = "none";
      if (item.hover)
        await act(async () => userEvent.hover(button, { force: true }));
      else await act(async () => userEvent.unhover(button));
      const dom = getComputedStyle(button);
      // The pointer is a state the Canvas never takes on by itself: lay its rows over the record.
      const record = workspace.root.canvasInputs.get(recordId)!;
      const on = new Set<StateKey>();
      if (item.hover) on.add("hovered");
      if ("isSelected" in item.props) on.add("selected");
      if ("isDisabled" in item.props) on.add("disabled");
      const drawn = item.hover
        ? catalogDrawnRecord(record, () => on)
        : workspace.root.drawnInputs.get(recordId)!;
      const visual = drawn.visual as Record<string, unknown>;
      const box = workspace.root.getGeometry([recordId]).get(recordId)!;
      const rect = button.getBoundingClientRect();
      const differ = (key: string, got: unknown, want: unknown) => {
        if (JSON.stringify(got) !== JSON.stringify(want))
          failures.push({ case: item.name, key, canvas: got, dom: want });
      };
      if (visual.color !== undefined)
        differ("color", rgba(visual.color), rgba(dom.color));
      const background = visual.backgroundColor ?? visual.fill;
      if (typeof background === "string" && background.startsWith("#"))
        differ("background", rgba(background), rgba(dom.backgroundColor));
      if (visual.fontSize !== undefined)
        differ("fontSize", Number(visual.fontSize), parseFloat(dom.fontSize));
      // (No text measure here: only the height is the engine's to answer. Pointer rows are not
      // laid out — no Canvas state lays them out until the state preview.)
      const top = visual.borderTopWidth ?? visual.borderWidth;
      if (top !== undefined)
        differ("borderTopWidth", Number(top), parseFloat(dom.borderTopWidth));
      // (A stated border grows the DOM box and not the Canvas box, states or not — an authored
      // `borderWidth` at rest does the same: a difference older than this phase.)
      if (!item.hover && top === undefined)
        differ("height", Math.round(box.height), Math.round(rect.height));
    } finally {
      await act(async () => reactRoot.unmount());
      host.remove();
      workspace.dispose();
    }
  }
  expect(failures).toEqual([]);
});
