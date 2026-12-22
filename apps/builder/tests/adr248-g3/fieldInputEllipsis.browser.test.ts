/**
 * A one-line field input cuts text wider than its box with an ellipsis (S2 `Field.tsx` `Input` —
 * `truncate: true`) on the Canvas and in the Preview DOM; a TextArea keeps its lines, and the box Group
 * the Input rule's sheet also styles (`FieldBox`) takes none of it.
 *
 * **Why (2026-12-22)**: no rule stated it — in a 120px ComboBox the DOM cut the placeholder mid-letter and
 * the Canvas wrapped it onto a second line over the next node (beside a side label, ran it out of the box).
 */
import { createElement } from "react";
import { I18nProvider } from "react-aria-components";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { beforeAll, describe, expect, it } from "vitest";
import bundleCss from "@composition/shared/components/styles/index.css?inline";
import { createThemesCollection, getActiveTheme } from "@composition/shared";
import { renderCatalogDom } from "@/builder/catalogRuntime/domBinding";
import { injectPreviewBaseStyles } from "@/preview/baseStyles";
import { DEFAULT_BASE_TYPOGRAPHY } from "@/builder/fonts/customFonts";
import { loadBuiltinFontsToSkia } from "@/builder/fonts/loadCustomFontsToSkia";
import { resolveThemeSnapshot } from "@/utils/theme/resolveThemeSnapshot";
import {
  getCanvasKit,
  initCanvasKit,
} from "@/builder/workspace/canvas/skia/initCanvasKit";
import { initEngineWasm } from "@/builder/workspace/canvas/wasm-bindings/engineWasm";
import { createLayoutEngine } from "@/builder/workspace/canvas/wasm-bindings/layoutBridge";
import { CatalogCompositionRoot } from "@/builder/catalogRuntime/compositionRoot";
import { CatalogRuntime } from "@/builder/catalogRuntime/controller";
import { CatalogStorage } from "@/builder/catalogRuntime/storage";
import { bindCatalogCanvas } from "@/builder/catalogRuntime/canvasBinding";
import { textNeedsEllipsis } from "@/builder/workspace/canvas/skia/textParagraphKey";
import { renderText } from "@/builder/workspace/canvas/skia/nodeRendererText";
import { skiaFontManager } from "@/builder/workspace/canvas/skia/fontManager";
import type { SkiaNodeData } from "@/builder/workspace/canvas/skia/nodeRendererTypes";
import { getSkiaNode } from "@/builder/workspace/canvas/skia/useSkiaNode";
import { catalogTextMeasure } from "@/builder/catalogRuntime/textMeasure";
import { catalogPaletteDefinitionId } from "@/builder/catalogRuntime/paletteInsert";
import { buildCodeCatalogLibrary } from "../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { CatalogGraph } from "../../../../packages/shared/src/catalog/document/graph";
import { catalogThemeVarsCss } from "../../../../packages/shared/src/catalog/runtime/themeVarsCss";
import { installThemeMaps } from "../../../../packages/shared/src/catalog/runtime/themeMaps";
import type {
  CatalogDocument,
  CatalogLibrary,
  NodeEntry,
} from "../../../../packages/shared/src/catalog/document/types";

const PAGE = { width: 1440, height: 900 };
const set = <T>(value: T) => ({ kind: "set" as const, value });
let library: CatalogLibrary;

beforeAll(async () => {
  const face = document.createElement("style");
  face.textContent = `@font-face { font-family: "Pretendard"; src: url("/fonts/PretendardVariable.ttf") format("truetype"); font-weight: 45 920; font-display: block; }`;
  document.head.append(face);
  await document.fonts.load(`400 16px "Pretendard"`);
  const css = document.createElement("style");
  css.textContent = bundleCss;
  document.head.append(css);
  injectPreviewBaseStyles(document);
  const theme = resolveThemeSnapshot(
    getActiveTheme({ themes: createThemesCollection() })!,
    { baseTypographySeed: DEFAULT_BASE_TYPOGRAPHY },
  );
  installThemeMaps(theme);
  const vars = document.createElement("style");
  vars.textContent = catalogThemeVarsCss(theme);
  document.head.append(vars);
  await initEngineWasm();
  await initCanvasKit();
  await loadBuiltinFontsToSkia();
  library = await buildCodeCatalogLibrary();
});

function fieldDocument(
  type: string,
  props: Record<string, unknown>,
  width: string,
  parentWidth: number | undefined,
): CatalogDocument {
  const projectId = "project:project:field-width" as const;
  const pageId = "project:page:main" as const;
  const base = {
    kind: "node",
    props: {},
    visual: {},
    sizing: {},
    layout: {},
    descendantOverrides: [],
  };
  const field = {
    ...base,
    id: "project:node:subject",
    definitionId: catalogPaletteDefinitionId(library, type),
    children: [],
    props: Object.fromEntries(
      Object.entries(props).map(([key, value]) => [key, set(value)]),
    ),
    visual: { width: set(width) },
  } as unknown as NodeEntry;
  const row = {
    ...base,
    id: "project:node:row",
    definitionId: catalogPaletteDefinitionId(library, "frame"),
    children: [field.id],
    sizing: parentWidth === undefined ? {} : { width: set(parentWidth) },
    layout: {
      display: set("flex"),
      flexDirection: set("row"),
      alignItems: set("flex-start"),
    },
  } as unknown as NodeEntry;
  return {
    format: "composition-catalog",
    schemaVersion: 1,
    libraryContractVersion: library.contractVersion ?? 52,
    revision: 0,
    projectId,
    rootId: projectId,
    entries: {
      [projectId]: {
        kind: "project",
        id: projectId,
        name: "field ellipsis",
        pageIds: [pageId],
        definitionIds: [],
        overrideIds: [],
        themeIds: [],
        tokenIds: [],
        stateVariableIds: [],
        interactionIds: [],
        assetIds: [],
      },
      [pageId]: {
        kind: "page",
        id: pageId,
        name: "Main",
        route: "/",
        children: [row.id],
      },
      [row.id]: row,
      [field.id]: field,
    },
  } as CatalogDocument;
}

/** Every text a node paints, with its left edge in the node's box. */
function texts(
  data: SkiaNodeData | null | undefined,
  x = 0,
): { left: number; data: SkiaNodeData }[] {
  if (!data) return [];
  return [
    ...(data.text ? [{ left: x + (data.text.paddingLeft ?? 0), data }] : []),
    ...(data.children ?? []).flatMap((child) =>
      texts(child, x + (child.x ?? 0)),
    ),
  ];
}

/** The columns (px from the text node's left) `renderText` inks, first and retained draw. */
function inkColumns(data: SkiaNodeData): { first: number; last: number }[] {
  const ck = getCanvasKit();
  const [width, height] = [300, 60];
  const surface = ck.MakeSurface(width, height)!;
  try {
    return [0, 1].map(() => {
      const canvas = surface.getCanvas();
      canvas.clear(ck.TRANSPARENT);
      renderText(ck, canvas, data, skiaFontManager.getFontMgr()!);
      surface.flush();
      const image = surface.makeImageSnapshot();
      const pixels = image.readPixels(0, 0, {
        width,
        height,
        colorType: ck.ColorType.RGBA_8888,
        alphaType: ck.AlphaType.Unpremul,
        colorSpace: ck.ColorSpace.SRGB,
      }) as Uint8Array;
      image.delete();
      const columns = Array.from({ length: width }, (_, x) => x).filter((x) =>
        Array.from({ length: height }, (_, y) => y).some(
          (y) => pixels[(y * width + x) * 4 + 3]! > 40,
        ),
      );
      return { first: columns[0] ?? -1, last: columns.at(-1) ?? -1 };
    });
  } finally {
    surface.delete();
  }
}

/** The field's Input per consumer: the Canvas text it paints, the DOM element's style and content box. */
function measure(type: string, props: Record<string, unknown>, width: string) {
  const root = new CatalogCompositionRoot(
    new CatalogRuntime(
      new CatalogGraph(fieldDocument(type, props, width, 800), library),
      new CatalogStorage(indexedDB, `field-ellipsis-${Math.random()}`),
    ),
    createLayoutEngine(),
    PAGE,
    undefined,
    undefined,
    catalogTextMeasure,
    "en-US",
  );
  const records = [...root.canvasInputs.values()];
  const input = records.find((record) => root.typeOf(record) === "Input")!;
  const top = records.find((record) => record.parentId === "catalog:root")!;
  const canvas = bindCatalogCanvas(root, [top.id]);
  const host = document.createElement("div");
  host.style.cssText = `position:absolute;left:0;top:0;width:${PAGE.width}px;height:${PAGE.height}px`;
  document.body.append(host);
  const react = createRoot(host);
  try {
    flushSync(() =>
      react.render(
        createElement(I18nProvider, {
          locale: "en-US",
          children: renderCatalogDom(root, top.id),
        }),
      ),
    );
    const element = host.querySelector<HTMLElement>(
      `[data-catalog-id="${CSS.escape(input.id)}"]`,
    )!;
    const style = getComputedStyle(element);
    const edge = (side: "Left" | "Right") =>
      parseFloat(style[`padding${side}`]) +
      parseFloat(style[`border${side}Width`]);
    const painted = texts(getSkiaNode(input.id));
    return {
      ink: painted.map(({ data }) => inkColumns(data)),
      canvas: painted.map(({ left, data }) => ({
        content: data.text!.content,
        ellipsis: textNeedsEllipsis(data),
        left,
        right: left + data.text!.maxWidth,
      })),
      dom: {
        tag: element.tagName,
        textOverflow: style.textOverflow,
        left: edge("Left"),
        right: element.getBoundingClientRect().width - edge("Right"),
        boxes: [...host.querySelectorAll(".react-aria-FieldBox")].map(
          (box) => getComputedStyle(box).textOverflow,
        ),
      },
    };
  } finally {
    react.unmount();
    host.remove();
    canvas.dispose();
  }
}

const LONG = "a text much longer than the width of the field";
const ONE_LINE = [
  "TextField",
  "NumberField",
  "ComboBox",
  "SearchField",
  "ColorField",
] as const;

describe("a one-line field input ellipsizes text wider than its box", () => {
  for (const type of ONE_LINE)
    for (const props of [
      { size: "M", label: "Name", placeholder: LONG },
      { size: "M", label: "Name", placeholder: LONG, labelPosition: "side" },
      { size: "XL", placeholder: LONG },
    ])
      it(`${type} ${JSON.stringify(props)}`, () => {
        const { canvas, dom } = measure(type, props, "120px");
        const at = JSON.stringify({ canvas, dom });
        expect(dom.tag, at).toBe("INPUT");
        expect(dom.textOverflow, at).toBe("ellipsis");
        expect(canvas, at).toHaveLength(1);
        expect(canvas[0]!.ellipsis, at).toBe(true);
        // The same content box: the text starts and is cut at the DOM input's edges.
        expect(Math.abs(canvas[0]!.left - dom.left), at).toBeLessThan(0.6);
        expect(Math.abs(canvas[0]!.right - dom.right), at).toBeLessThan(0.6);
      });

  it("a value does too, and the box Group itself does not", () => {
    for (const [type, props] of [
      ["TextField", { size: "M", value: LONG }],
      ["ComboBox", { size: "M", placeholder: LONG }],
    ] as const) {
      const { canvas, dom } = measure(type, props, "120px");
      const at = JSON.stringify({ canvas, dom });
      expect(canvas[0]!.ellipsis, at).toBe(true);
      expect(dom.textOverflow, at).toBe("ellipsis");
      for (const box of dom.boxes) expect(box, at).toBe("clip");
    }
  });

  // SkParagraph keeps nothing when the first character does not fit beside "…"; CSS clips it.
  for (const [size, width] of [
    ["M", "80px"],
    ["XL", "120px"],
    ["XL", "130px"],
    ["XL", "140px"],
  ] as const)
    it(`NumberField ${size} ${width}: the first character stays, cut at the box`, () => {
      const { canvas, ink } = measure(
        "NumberField",
        { size, placeholder: "Enter the quantity" },
        width,
      );
      const at = JSON.stringify({ canvas, ink });
      const { right } = canvas[0]!;
      expect(ink[0], at).toHaveLength(2);
      for (const { first, last } of ink[0]!) {
        expect(first, at).toBeGreaterThanOrEqual(0);
        expect(first, at).toBeLessThan(6);
        expect(last, at).toBeGreaterThan(7);
        expect(last, at).toBeLessThanOrEqual(Math.ceil(right));
      }
    });

  it("a TextArea keeps wrapping", () => {
    const { canvas, dom } = measure(
      "TextArea",
      { size: "M", label: "Name", placeholder: LONG },
      "120px",
    );
    const at = JSON.stringify({ canvas, dom });
    expect(dom.tag, at).toBe("TEXTAREA");
    expect(dom.textOverflow, at).toBe("clip");
    expect(canvas[0]!.ellipsis, at).toBe(false);
  });
});
