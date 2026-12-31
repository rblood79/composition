/**
 * The palette items as ADR-311 draws them: each as the palette places it, in a 600px row frame, with
 * fixed inputs where the insert picks or awaits one (`cardProps`).
 */
import {
  CHART_FAMILY_OF,
  completeChartCreationProps,
  getChartFamily,
  setBorderSnapRatio,
} from "@composition/rendering";
import { createThemesCollection, getActiveTheme } from "@composition/shared";
import { vi } from "vitest";
import type { PALETTE_COMPONENTS } from "@/builder/panels/components/usePaletteSearch";
import { CatalogCompositionRoot } from "@/builder/catalogRuntime/compositionRoot";
import { CatalogRuntime } from "@/builder/catalogRuntime/controller";
import { CatalogStorage } from "@/builder/catalogRuntime/storage";
import { catalogTextMeasure } from "@/builder/catalogRuntime/textMeasure";
import { ensureBuiltInDesignSystem } from "@/builder/catalogRuntime/designSystem";
import { calendarShapeRenderer } from "@/builder/catalogRuntime/eventCalendarShapeLoader";
import { preloadLibraryChartFamilies } from "@/builder/catalogRuntime/libraryChartFamilies";
import {
  catalogCreationProps,
  catalogCreationStyle,
  catalogPaletteDefinitionId,
} from "@/builder/catalogRuntime/paletteInsert";
import { DEFAULT_BASE_TYPOGRAPHY } from "@/builder/fonts/customFonts";
import { createLayoutEngine } from "@/builder/workspace/canvas/wasm-bindings/layoutBridge";
import { resolveThemeSnapshot } from "@/utils/theme/resolveThemeSnapshot";
import { setActiveDesignSystem } from "../../../../packages/shared/src/catalog/designSystem/active";
import { buildCodeCatalogLibrary } from "../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { installThemeMaps } from "../../../../packages/shared/src/catalog/runtime/themeMaps";
import { CatalogGraph } from "../../../../packages/shared/src/catalog/document/graph";
import type {
  CatalogDocument,
  CatalogLibrary,
  NodeEntry,
} from "../../../../packages/shared/src/catalog/document/types";
import {
  fieldDocument,
  installFieldScene,
  PAGE,
  set,
} from "../adr248-g3/fieldScene";

export const SUBJECT = "project:node:subject";
/** Items whose overlay `isOpen` opens (G0 inventory): drawn open too. */
export const OPEN_ITEMS = new Set(
  "Menu ActionMenu Select ComboBox Cascader DatePicker DateRangePicker Dialog Command AlertDialog CustomDialog FullscreenDialog Sheet Popover PreviewTrigger ContextualHelp Tooltip".split(
    " ",
  ),
);
type PaletteItem = (typeof PALETTE_COMPONENTS)[number];
let library: CatalogLibrary;

/** Fonts, theme, engine, library and every lazy shape module, in a built-in design system (`beforeAll`). */
export async function installPaletteScene(system?: string): Promise<void> {
  await installFieldScene();
  if (system) {
    const active = await ensureBuiltInDesignSystem(system as never);
    if (!active) throw new Error(`DESIGN_SYSTEM_NOT_BUILT_IN:${system}`);
    setActiveDesignSystem(active);
    installThemeMaps(
      resolveThemeSnapshot(
        getActiveTheme({ themes: createThemesCollection() })!,
        {
          baseTypographySeed: DEFAULT_BASE_TYPOGRAPHY,
          designSystem: active,
        },
      ),
    );
  }
  library = await buildCodeCatalogLibrary();
  await preloadLibraryChartFamilies();
  const missing = [...new Set(Object.values(CHART_FAMILY_OF))].filter(
    (id) => !getChartFamily(id),
  );
  if (missing.length) throw new Error(`CHART_FAMILIES_NOT_READY:${missing}`);
  for (const family of ["calendar", "gantt"] as const)
    await vi.waitFor(() => {
      if (!calendarShapeRenderer(family))
        throw new Error(`SHAPES_NOT_READY:${family}`);
    }, 30_000);
}

/** The device px of a css px the layout and the paint snap to. */
export function snapTo(ratio: number | undefined): void {
  setBorderSnapRatio(ratio);
}

export const compose = (document: CatalogDocument, devicePixelRatio?: number) =>
  new CatalogCompositionRoot(
    new CatalogRuntime(
      new CatalogGraph(document, library),
      new CatalogStorage(indexedDB, `adr311-${Math.random()}`),
    ),
    createLayoutEngine(),
    PAGE,
    undefined,
    undefined,
    catalogTextMeasure,
    "en-US",
    devicePixelRatio ? ({ devicePixelRatio } as never) : undefined,
  );

/** An item's props as a card takes them: a Chart's sample rows are awaited, an Icon's glyph is named. */
export async function cardProps(
  item: PaletteItem,
): Promise<Record<string, unknown> | undefined> {
  const given = item.initialProps as Record<string, unknown> | undefined;
  if (item.type === "Icon") return { ...given, iconName: "star" };
  return given && (await completeChartCreationProps(given));
}

/** What an item's place gives it: a row frame leaves a Separator no width, the page it is dropped on does. */
const cardPlace = (type: string): { visual?: Record<string, unknown> } =>
  type === "Separator" ? { visual: { width: set("100%") } } : {};

/** The palette item as a new node in a 600px row frame. */
export function documentOf(
  type: string,
  initialProps: Record<string, unknown> | undefined,
  extra: Record<string, unknown> = {},
  visual: Record<string, unknown> = {},
): CatalogDocument {
  const document = fieldDocument(type, {}, "auto", 600);
  const style = catalogCreationStyle(initialProps);
  const props = catalogCreationProps(
    new CatalogGraph(document, library),
    catalogPaletteDefinitionId(library, type) as never,
    type,
    { ...initialProps, ...extra },
  );
  const node = document.entries[SUBJECT] as NodeEntry;
  return {
    ...document,
    entries: {
      ...document.entries,
      [SUBJECT]: {
        ...node,
        ...style,
        props,

        visual: {
          ...((style as Partial<NodeEntry>).visual ?? node.visual),
          ...cardPlace(type).visual,
          ...visual,
        },
      },
    },
  } as CatalogDocument;
}
