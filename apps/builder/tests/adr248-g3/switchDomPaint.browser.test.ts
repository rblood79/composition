/** Switch 손잡이의 자리 — 실제 catalog DOM (`SwitchField > SwitchButton > .indicator`) 의 휴지 · 눌림과
 *  Canvas 도형. 치수는 S2 `Switch.tsx` (손잡이 = 트랙 높이 − 8, 선택이면 − 6 · 눌림 = 중심을 둔 pressScale).
 *  색 · 상태 대조는 `tests/parity/s2SelectionStates` 가 같은 DOM 으로 한다. */
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterAll, beforeAll, expect, it } from "vitest";
import bundleCss from "@composition/shared/components/styles/index.css?inline";
import { createThemeDefinition } from "@composition/shared";
import { injectPreviewBaseStyles } from "@/preview/baseStyles";
import {
  insertNodes,
  setFields,
} from "../../../../packages/shared/src/catalog/commands";
import { CatalogGraph } from "../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type { NodeEntry } from "../../../../packages/shared/src/catalog/document/types";
import { applyCatalogPreviewTheme } from "../../../../packages/shared/src/catalog/runtime/domView.runtime";
import { resolveThemeSnapshot } from "../../../../packages/shared/src/catalog/runtime/resolveThemeSnapshot";
import { installThemeMaps } from "../../../../packages/shared/src/catalog/runtime/themeMaps";
import { DEFAULT_BASE_TYPOGRAPHY } from "../../../../packages/shared/src/catalog/runtime/fontDefaults";
import { COMPONENT_RULES_TABLE } from "../../../../packages/shared/src/catalog/generated/componentRulesTable";
import { initEngineWasm } from "@/builder/workspace/canvas/wasm-bindings/engineWasm";
import { createLayoutEngine } from "@/builder/workspace/canvas/wasm-bindings/layoutBridge";
import { renderCatalogDom } from "@/builder/catalogRuntime/domBinding";
import { catalogPaletteDefinitionId } from "@/builder/catalogRuntime/paletteInsert";
import { newCatalogProjectDocument } from "@/builder/catalogRuntime/project";
import { CatalogStorage } from "@/builder/catalogRuntime/storage";
import { CatalogWorkspace } from "@/builder/catalogRuntime/workspace";
import { catalogRuleShapes } from "@/builder/catalogRuntime/ruleShapes";

const actEnvironment = globalThis as typeof globalThis & {
  IS_REACT_ACT_ENVIRONMENT?: boolean;
};
const previousActEnvironment = actEnvironment.IS_REACT_ACT_ENVIRONMENT;
const css = document.createElement("style");
let library: Awaited<ReturnType<typeof buildCodeCatalogLibrary>>;

beforeAll(async () => {
  actEnvironment.IS_REACT_ACT_ENVIRONMENT = true;
  await initEngineWasm();
  library = await buildCodeCatalogLibrary();
  css.textContent =
    bundleCss + "\n*,*::before { transition: none !important; }";
  document.head.append(css);
  injectPreviewBaseStyles(document);
  const snapshot = resolveThemeSnapshot(
    createThemeDefinition("switch", "Switch"),
    { baseTypographySeed: DEFAULT_BASE_TYPOGRAPHY },
  );
  installThemeMaps(snapshot);
  applyCatalogPreviewTheme({
    key: "switch",
    colorMode: "light",
    install() {},
    snapshot: () => snapshot,
  });
});
afterAll(() => {
  actEnvironment.IS_REACT_ACT_ENVIRONMENT = previousActEnvironment;
  css.remove();
  installThemeMaps(null);
  document.getElementById("runtime-theme-vars")?.remove();
});

async function mountSwitch(size: string, isSelected: boolean) {
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:switch",
        name: "Switch",
      }),
      library,
    ),
    new CatalogStorage(indexedDB, `switch-${Math.random()}`),
    {
      engine: createLayoutEngine(),
      viewport: { width: 1000, height: 800 },
      autosaveSchedule: () => {},
      textMeasure: (text, font) => ({
        width: (text.length * font.fontSize) / 2,
        minWidth: (text.length * font.fontSize) / 2,
        height: font.fontSize * font.lineHeight,
      }),
    },
  );
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: "project:node:home-body" },
      entries: [
        {
          kind: "node",
          id: "project:node:switch",
          definitionId: catalogPaletteDefinitionId(library, "Switch"),
          children: [],
          props: { size: { kind: "set", value: size } },
          visual: {},
          sizing: {},
          descendantOverrides: [],
        } as NodeEntry,
      ],
      rootIds: ["project:node:switch"],
      newId: workspace.newId,
    }),
  );
  const root = workspace.root;
  const field = () =>
    [...root.domInputs.values()].find((n) => root.typeOf(n) === "Switch")!;
  workspace.execute(
    setFields({
      targets: [workspace.positionOfRecord(field().id)!.target],
      props: { isSelected: { kind: "set", value: isSelected } },
    }),
  );
  const host = document.body.appendChild(document.createElement("div"));
  const react = createRoot(host);
  await act(async () => react.render(renderCatalogDom(root, field().id)));
  return {
    node: field(),
    host,
    dispose: async () => {
      await act(async () => react.unmount());
      host.remove();
      workspace.dispose();
    },
  };
}

/** The thumb (`::before`) in its track's border box — the box it is laid out in, then `translate` and
 *  `transform` about its origin (a pseudo element has no rect of its own). */
function thumbBox(track: HTMLElement) {
  const style = getComputedStyle(track, "::before");
  const width = parseFloat(style.width);
  const height = parseFloat(style.height);
  const x = track.clientLeft + parseFloat(style.marginLeft);
  const y = track.clientTop + (track.clientHeight - height) / 2;
  const [tx = 0, ty = 0] =
    style.translate === "none"
      ? []
      : style.translate.split(" ").map(parseFloat);
  const [ox, oy] = style.transformOrigin.split(" ").map(parseFloat);
  const matrix = new DOMMatrix(
    style.transform === "none" ? undefined : style.transform,
  );
  const corner = (px: number, py: number) => {
    const p = matrix.transformPoint(new DOMPoint(px - ox!, py - oy!));
    return { x: x + tx + ox! + p.x / p.w, y: y + ty + oy! + p.y / p.w };
  };
  const from = corner(0, 0);
  const to = corner(width, height);
  return {
    left: from.x,
    top: from.y,
    width: to.x - from.x,
    height: to.y - from.y,
    centerX: (from.x + to.x) / 2,
    centerY: (from.y + to.y) / 2,
  };
}

for (const size of ["S", "M", "L", "XL"] as const) {
  for (const selected of [false, true]) {
    it(`${size}/${selected ? "selected" : "unselected"}: the thumb sits as S2's and as the Canvas draws it`, async () => {
      const h = await mountSwitch(size, selected);
      try {
        const button = h.host.querySelector<HTMLElement>(
          ".react-aria-SwitchButton",
        )!;
        const track = button.querySelector<HTMLElement>(".indicator")!;
        expect(button.hasAttribute("data-selected")).toBe(selected);
        const rest = thumbBox(track);
        // The track's width is a fraction (text × 26 / 14) — `offsetWidth` rounds it.
        const { width: trackWidth, height: trackHeight } =
          track.getBoundingClientRect();
        const diameter = trackHeight - (selected ? 6 : 8);
        expect(rest.width, "thumb diameter").toBeCloseTo(diameter, 1);
        expect(rest.height, "thumb is round").toBeCloseTo(diameter, 1);
        expect(rest.centerY, "vertical center").toBeCloseTo(trackHeight / 2, 1);
        const sideGap = selected
          ? trackWidth - rest.left - rest.width
          : rest.left;
        expect(sideGap, "side gap equals top gap").toBeCloseTo(rest.top, 1);

        const circle = catalogRuleShapes({
          type: "Switch",
          rule: COMPONENT_RULES_TABLE.Switch,
          node: {
            ...h.node,
            props: { ...h.node.props, ...h.node.derivedProps },
          },
          rect: {
            width: trackWidth,
            height: trackHeight,
          },
          theme: "light",
          authoredVisual: {},
        }).find((shape) => shape.type === "circle")!;
        expect(circle.type === "circle" && circle.radius, "Canvas size").toBe(
          diameter / 2,
        );
        expect(
          circle.type === "circle" && circle.x,
          "Canvas center x",
        ).toBeCloseTo(rest.centerX, 1);
        expect(
          circle.type === "circle" && circle.y,
          "Canvas center y",
        ).toBeCloseTo(rest.centerY, 1);

        button.setAttribute("data-pressed", "true");
        const pressed = thumbBox(track);
        // S2 `pressScale` — perspective(24px) translateZ(-2px) on a thumb this small.
        expect(pressed.width / rest.width, "press scale").toBeCloseTo(
          24 / 26,
          2,
        );
        expect(pressed.centerX, "press keeps the x center").toBeCloseTo(
          rest.centerX,
          1,
        );
        expect(pressed.centerY, "press keeps the y center").toBeCloseTo(
          rest.centerY,
          1,
        );
      } finally {
        await h.dispose();
      }
    });
  }
}
