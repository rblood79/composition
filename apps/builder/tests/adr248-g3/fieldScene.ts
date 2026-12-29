/** The setup the field browser tests share: one palette field, composed for the Canvas and mounted as the Preview DOM. */
import { createElement } from "react";
import { I18nProvider } from "react-aria-components";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import type { Surface } from "canvaskit-wasm";
import bundleCss from "@composition/shared/components/styles/index.css?inline";
import { spectrumFontFacesFor } from "@composition/rendering";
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
import { renderText } from "@/builder/workspace/canvas/skia/nodeRendererText";
import type { SkiaNodeData } from "@/builder/workspace/canvas/skia/nodeRendererTypes";
import { skiaFontManager } from "@/builder/workspace/canvas/skia/fontManager";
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

export const PAGE = { width: 1440, height: 900 };
export const set = <T>(value: T) => ({ kind: "set" as const, value });
/** Set by `installFieldScene`. */
export let library: CatalogLibrary;

/**
 * The S2 code font (`monospace` · Code · Kbd) on both surfaces, as the product loads it
 * (`injectBuiltinFontStyle` · `loadSpectrumFontsToSkia`) — or on neither: it comes from the network, and a
 * face on one side alone is a difference of the test's own. Without it both draw the default family.
 */
async function loadCodeFont(): Promise<void> {
  const bytes = async (url: string) => {
    const response = await fetch(url, { signal: AbortSignal.timeout(5_000) });
    if (!response.ok) throw new Error(`${response.status} ${url}`);
    return response.arrayBuffer();
  };
  try {
    const faces = await Promise.all(
      [400, 700]
        .flatMap((weight) => spectrumFontFacesFor("monospace", weight))
        .map(async (face) => ({
          face,
          canvas: await bytes(face.url),
          dom: await new FontFace(face.family, await bytes(face.browserUrl), {
            weight: face.weight,
            style: face.style,
          }).load(),
        })),
    );
    for (const { face, canvas, dom } of faces) {
      document.fonts.add(dom);
      skiaFontManager.loadFontFromBuffer(
        face.family,
        canvas,
        face.keyWeight,
        face.style,
        { persist: false },
      );
    }
    skiaFontManager.warmFontMgr();
  } catch (error) {
    console.warn("field scene: no code font, both surfaces go without", error);
  }
}

/** The fonts, sheets, theme, engine and library the field tests lay out and paint with (`beforeAll`). */
export async function installFieldScene(): Promise<void> {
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
  await loadCodeFont();
  library = await buildCodeCatalogLibrary();
}

/** One palette field (`project:node:subject`) in a row frame. */
export function fieldDocument(
  type: string,
  props: Record<string, unknown>,
  width: string,
  parentWidth: number | undefined,
): CatalogDocument {
  const projectId = "project:project:field-scene" as const;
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
        name: "field scene",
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

export const compose = (document: CatalogDocument) =>
  new CatalogCompositionRoot(
    new CatalogRuntime(
      new CatalogGraph(document, library),
      new CatalogStorage(indexedDB, `field-scene-${Math.random()}`),
    ),
    createLayoutEngine(),
    PAGE,
    undefined,
    undefined,
    catalogTextMeasure,
    "en-US",
  );

/** The Preview DOM of a composed record, in a page-sized host. */
export function mountDom(root: CatalogCompositionRoot, id: string) {
  const host = document.createElement("div");
  host.style.cssText = `position:absolute;left:0;top:0;width:${PAGE.width}px;height:${PAGE.height}px`;
  document.body.append(host);
  const react = createRoot(host);
  const unmount = () => {
    react.unmount();
    host.remove();
  };
  try {
    flushSync(() =>
      react.render(
        createElement(I18nProvider, {
          locale: "en-US",
          children: renderCatalogDom(root, id),
        }),
      ),
    );
  } catch (error) {
    unmount();
    throw error;
  }
  return {
    host,
    element: (recordId: string) =>
      host.querySelector<HTMLElement>(
        `[data-catalog-id="${CSS.escape(recordId)}"]`,
      )!,
    unmount,
  };
}

/** The RGBA pixels `renderText` draws for a text node on a cleared surface. */
export function textPixels(surface: Surface, data: SkiaNodeData): Uint8Array {
  const ck = getCanvasKit();
  const canvas = surface.getCanvas();
  canvas.clear(ck.TRANSPARENT);
  renderText(ck, canvas, data, skiaFontManager.getFontMgr()!);
  surface.flush();
  const image = surface.makeImageSnapshot();
  const pixels = image.readPixels(0, 0, {
    width: surface.width(),
    height: surface.height(),
    colorType: ck.ColorType.RGBA_8888,
    alphaType: ck.AlphaType.Unpremul,
    colorSpace: ck.ColorSpace.SRGB,
  }) as Uint8Array;
  image.delete();
  return pixels.slice();
}
