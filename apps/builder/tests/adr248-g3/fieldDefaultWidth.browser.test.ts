/**
 * A Fit content field is S2's default width (`style-utils.ts` `fieldInput()` `--defaultWidth` — S 192 ·
 * M 208 · L 224 · XL 240, the box's padding and border inside it) on the Canvas and in the Preview DOM.
 *
 * **Why (2026-12-22)**: no value stated it — the DOM took the browser's `<input size=20>` (150 + the box's
 * edges, 178 – 218) and the Canvas the Input's nothing (44 – 60).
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
import { initCanvasKit } from "@/builder/workspace/canvas/skia/initCanvasKit";
import { initEngineWasm } from "@/builder/workspace/canvas/wasm-bindings/engineWasm";
import { createLayoutEngine } from "@/builder/workspace/canvas/wasm-bindings/layoutBridge";
import { CatalogCompositionRoot } from "@/builder/catalogRuntime/compositionRoot";
import { CatalogRuntime } from "@/builder/catalogRuntime/controller";
import { CatalogStorage } from "@/builder/catalogRuntime/storage";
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
const S2_WIDTH = { XS: 176, S: 192, M: 208, L: 224, XL: 240 } as const;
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
        name: "field width",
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

/** The field's and its box Group's width per consumer. */
function measure(
  type: string,
  props: Record<string, unknown>,
  { width = "fit-content", parentWidth = 800 as number | undefined } = {},
) {
  const root = new CatalogCompositionRoot(
    new CatalogRuntime(
      new CatalogGraph(fieldDocument(type, props, width, parentWidth), library),
      new CatalogStorage(indexedDB, `field-width-${Math.random()}`),
    ),
    createLayoutEngine(),
    PAGE,
    undefined,
    undefined,
    catalogTextMeasure,
    "en-US",
  );
  const records = [...root.canvasInputs.values()];
  const field = records.find((r) => r.sourceId === "project:node:subject")!;
  const box = records.find(
    (r) => root.typeOf(r) === "Group" && r.parentId === field.id,
  )!;
  const rects = root.getGeometry([field.id, box.id]);
  const top = records.find((r) => r.parentId === "catalog:root")!;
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
    const dom = (id: string) =>
      host
        .querySelector(`[data-catalog-id="${CSS.escape(id)}"]`)!
        .getBoundingClientRect().width;
    return {
      canvas: {
        field: rects.get(field.id)!.width,
        box: rects.get(box.id)!.width,
      },
      dom: { field: dom(field.id), box: dom(box.id) },
    };
  } finally {
    react.unmount();
    host.remove();
  }
}

const FIELDS = {
  TextField: ["XS", "S", "M", "L", "XL"],
  TextArea: ["S", "M", "L", "XL"],
  NumberField: ["XS", "S", "M", "L", "XL"],
  ComboBox: ["XS", "S", "M", "L", "XL"],
  SearchField: ["S", "M", "L", "XL"],
  ColorField: ["XS", "S", "M", "L", "XL"],
} as const;

describe("a Fit content field = S2's default width", () => {
  for (const [type, sizes] of Object.entries(FIELDS))
    for (const size of sizes)
      it(`${type} ${size}`, () => {
        const { canvas, dom } = measure(type, { size, label: "Name" });
        const at = JSON.stringify({ canvas, dom });
        expect(dom.box, at).toBeCloseTo(S2_WIDTH[size], 1);
        expect(canvas.box, at).toBeCloseTo(S2_WIDTH[size], 1);
        expect(Math.abs(canvas.field - dom.field), at).toBeLessThan(0.6);
      });

  for (const type of Object.keys(FIELDS))
    it(`${type}: a side label stands beside the box`, () => {
      const { canvas, dom } = measure(type, {
        size: "M",
        label: "Name",
        labelPosition: "side",
      });
      const at = JSON.stringify({ canvas, dom });
      expect(dom.box, at).toBeCloseTo(208, 1);
      expect(canvas.box, at).toBeCloseTo(208, 0);
      expect(dom.field, at).toBeGreaterThan(230);
      expect(Math.abs(canvas.field - dom.field), at).toBeLessThan(0.6);
    });

  for (const type of Object.keys(FIELDS))
    it(`${type}: a stated width · a filled row is still the used width`, () => {
      for (const options of [
        { width: "120px" },
        { width: "100%", parentWidth: 400 },
        { width: "100%", parentWidth: 160 },
      ]) {
        const { canvas, dom } = measure(
          type,
          { size: "M", label: "Name" },
          options,
        );
        const at = JSON.stringify({ options, canvas, dom });
        expect(Math.abs(canvas.box - dom.box), at).toBeLessThan(0.6);
        expect(Math.abs(canvas.field - dom.field), at).toBeLessThan(0.6);
      }
    });

  it("an invalid · prefixed · long value field keeps it", () => {
    for (const props of [
      { isInvalid: true, errorMessage: "No" },
      { value: "a value much longer than the default width of the field" },
    ]) {
      const { canvas, dom } = measure("TextField", {
        size: "M",
        label: "Name",
        ...props,
      });
      const at = JSON.stringify({ props, canvas, dom });
      expect(dom.box, at).toBeCloseTo(208, 1);
      expect(canvas.box, at).toBeCloseTo(208, 1);
    }
  });
});
