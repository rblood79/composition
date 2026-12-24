/**
 * Preview · Publish window — a theme's design system must not take the page's own reset with it.
 *
 * Another set replaces the static components bundle sheet whole (`applyDesignSystemCss`). Publish's own
 * reset (`* { box-sizing: border-box }` …) used to sit in that same sheet, so under X (`formula`) or
 * shadcn a virtual Table row (`border-bottom: 1px`, its height RAC's measure) turned `content-box`, got
 * 1 px taller each measure, and the Gantt grew down without end (live: ~420 px per 0.5 s). The shell the
 * other G3 files build — the bundle plus the Preview iframe's base styles — never had Publish's reset,
 * so none of them could see it. This file builds the Publish shell: the bundle sheet plus the real
 * `injectPublishBaseStyles`.
 *
 *   rows: for each built-in set (X · shadcn) and the default — the page's reset still holds (`box-sizing` of
 *   the body · a Table row, the reset's `line-height`), and a Gantt's grid height does not move over time.
 */
import { createElement } from "react";
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import bundleCss from "@composition/shared/components/styles/index.css?inline";
import {
  ensureBuiltInDesignSystem,
  preparedBuilderDesignSystems,
} from "@/builder/catalogRuntime/designSystem";
import { injectPublishBaseStyles } from "../../../publish/src/publishBaseStyles";
import { createPublishedSession } from "../../../publish/src/catalogSession";
import type { LoadedCatalogProject } from "../../../publish/src/catalogProject";
import { catalogPaletteDefinitionId } from "@/builder/catalogRuntime/paletteInsert";
import { newCatalogProjectDocument } from "@/builder/catalogRuntime/project";
import { CatalogStorage } from "@/builder/catalogRuntime/storage";
import { CatalogWorkspace } from "@/builder/catalogRuntime/workspace";
import { catalogTextMeasure } from "@/builder/catalogRuntime/textMeasure";
import { initEngineWasm } from "@/builder/workspace/canvas/wasm-bindings/engineWasm";
import { createLayoutEngine } from "@/builder/workspace/canvas/wasm-bindings/layoutBridge";
import {
  createTheme,
  insertNodes,
  setActiveTheme,
} from "../../../../packages/shared/src/catalog/commands";
import { CatalogGraph } from "../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  EntryId,
  EntryKind,
  NodeEntry,
  NodeId,
  ThemeEntry,
} from "../../../../packages/shared/src/catalog/document/types";
import { setActiveDesignSystem } from "../../../../packages/shared/src/catalog/designSystem/active";
import { SPECTRUM2_DESIGN_SYSTEM } from "../../../../packages/shared/src/catalog/designSystem/spectrum2";
import { installThemeMaps } from "../../../../packages/shared/src/catalog/runtime/themeMaps";
import { applyCatalogPreviewTheme } from "../../../../packages/shared/src/catalog/runtime/domView.runtime";
import {
  CatalogPreviewDataProvider,
  catalogHashHref,
  catalogPreviewRuntime,
  CatalogPreviewView,
  CatalogToastProvider,
} from "../../../../packages/shared/src/catalog/runtime/domView";
import { CatalogPreviewToastBridge } from "../../../../packages/shared/src/catalog/runtime/toastBridge";
import { CATALOG_PREVIEW_PAYLOAD_VERSION } from "../../../../packages/shared/src/catalog/preview/protocol";
import {
  CATALOG_DEFAULT_THEME_PRESET,
  catalogThemeDesignSystemId,
  catalogThemeState,
} from "../../../../packages/shared/src/catalog/runtime/theme";
import { CATALOG_TOUCH_VIEW_ATTRIBUTE } from "../../../../packages/shared/src/catalog/runtime/themeVarsCss";

// (react-stately's Virtualizer reads `process.env.NODE_ENV` — a Gantt's Table is virtualized; the app's
//  build replaces it, this browser run has no `process`. Not "test": it would lay out every row instead of
//  the visible window, as the app does not.)
(globalThis as { process?: unknown }).process ??= {
  env: { NODE_ENV: "development" },
};

const base = SPECTRUM2_DESIGN_SYSTEM;
const BODY = "project:node:home-body" as NodeId;

/** The built-in sets the Themes panel lists besides the default. */
const BUILT_IN = ["formula", "shadcn"] as const;
type SetKey = (typeof BUILT_IN)[number];
const registered = new Map<SetKey, string>();

const css = document.createElement("style");
const noTransition = document.createElement("style");
let host: HTMLDivElement;
beforeAll(async () => {
  await initEngineWasm();
  // The static components bundle — the sheet another set's bundle takes the place of — and Publish's
  // own base styles, a sheet of their own after it (as `App.tsx` loads them).
  css.textContent = bundleCss;
  document.head.append(css);
  injectPublishBaseStyles(document);
  noTransition.textContent =
    "*, *::before, *::after { animation: none !important; transition-duration: 0s !important; transition-delay: 0s !important; }";
  document.head.append(noTransition);
  host = document.createElement("div");
  host.id = "root"; // (Publish's `#root` — `html, body, #root { height: 100% }` is part of its base styles)
  host.style.cssText = "position:relative;width:1440px";
  document.body.append(host);
  for (const key of BUILT_IN) {
    const set = await ensureBuiltInDesignSystem(key);
    if (!set) throw new Error(`${key} is not built in`);
    registered.set(key, set.id);
  }
});
afterAll(() => {
  reactRoot?.unmount();
  host.remove();
  css.remove();
  noTransition.remove();
  document.getElementById("composition-publish-base-styles")?.remove();
  document.getElementById("catalog-design-system-components")?.remove();
  document.getElementById("runtime-theme-vars")?.remove();
  document.documentElement.removeAttribute(CATALOG_TOUCH_VIEW_ATTRIBUTE);
});
afterEach(() => {
  setActiveDesignSystem(base);
  installThemeMaps(null);
  document.documentElement.removeAttribute(CATALOG_TOUCH_VIEW_ATTRIBUTE);
});

const themeEntry = (id: string, designSystem?: string): ThemeEntry => ({
  kind: "theme",
  id: id as EntryId<"theme">,
  name: id,
  tokenIds: [],
  preset: {
    ...CATALOG_DEFAULT_THEME_PRESET,
    ...(designSystem ? { designSystem } : {}),
  },
});

/** A workspace holding one Gantt (the palette's, with its sample tasks), named for `key`'s set by its theme. */
async function openGantt(name: string, key: SetKey | "default") {
  const library = await buildCodeCatalogLibrary();
  const document = newCatalogProjectDocument({
    projectId: `project:project:shell-${name}` as EntryId<"project">,
    name,
  });
  const workspace = new CatalogWorkspace(
    new CatalogGraph(document, library),
    new CatalogStorage(indexedDB, `shell-${name}-${Math.random()}`),
    {
      engine: createLayoutEngine(),
      viewport: { width: 1440, height: 900 },
      autosaveSchedule: () => {},
      textMeasure: catalogTextMeasure,
      theme: catalogThemeState,
    },
  );
  let next = 0;
  const newId = <K extends EntryKind>(kind: K) =>
    `project:${kind}:shell${name}${++next}` as EntryId<K>;
  const id = "project:node:shell-gantt" as NodeId;
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: BODY },
      entries: [
        {
          kind: "node",
          id,
          definitionId: catalogPaletteDefinitionId(library, "Gantt"),
          children: [],
          props: {},
          visual: {},
          sizing: {},
          descendantOverrides: [],
        } as NodeEntry,
      ],
      rootIds: [id],
      newId,
    }),
  );
  const themeId = `project:theme:shell-${name}`;
  workspace.execute(
    createTheme({
      theme: themeEntry(
        themeId,
        key === "default" ? undefined : registered.get(key),
      ),
      activate: true,
    }),
  );
  return { library, document: workspace.runtime.graph.exportDocument() };
}

let reactRoot: Root | undefined;
const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

/**
 * The page as Publish draws it: `createPublishedSession` (the same session · `NullLayoutEngine` — no
 * layout engine, so the Table's row heights are RAC's own measure over an estimate), the set shipped to
 * it as the Builder ships it (`CATALOG_DESIGN_SYSTEM`), and the view `App.tsx` renders.
 */
async function mount(
  session: Awaited<ReturnType<typeof openGantt>>,
  key: SetKey | "default",
): Promise<HTMLElement> {
  const published = createPublishedSession(
    {
      document: session.document,
      extras: {},
      icons: {},
    } as unknown as LoadedCatalogProject,
    session.library,
  );
  if (key !== "default") {
    const prepared = preparedBuilderDesignSystems().find(
      (item) => item.set.id === registered.get(key),
    );
    if (!prepared) throw new Error(`${key} was not prepared`);
    await published.receiveDesignSystem({
      type: "CATALOG_DESIGN_SYSTEM",
      version: CATALOG_PREVIEW_PAYLOAD_VERSION,
      definition: prepared.definition,
      revision: prepared.revision,
      css: prepared.css,
    });
  }
  const runtime = catalogPreviewRuntime(
    published,
    new CatalogPreviewToastBridge(),
  );
  reactRoot?.unmount();
  host.replaceChildren();
  const mountPoint = document.createElement("div");
  host.append(mountPoint);
  reactRoot = createRoot(mountPoint);
  flushSync(() =>
    reactRoot!.render(
      createElement(CatalogToastProvider, {
        session: published,
        runtime,
        children: createElement(CatalogPreviewDataProvider, {
          session: published,
          children: createElement(CatalogPreviewView, {
            session: published,
            runtime,
            hrefOf: catalogHashHref,
          }),
        }),
      }),
    ),
  );
  return host;
}

const gridOf = (scope: HTMLElement) =>
  scope.querySelector<HTMLElement>("[role=treegrid], [role=grid]")!;

describe.each(["default", ...BUILT_IN] as const)(
  "Publish shell under the %s set",
  (key) => {
    it("keeps the page's reset: border-box on the body and a Table row", async () => {
      const session = await openGantt(`reset-${key}`, key);
      const scope = await mount(session, key);
      await wait(200);
      const row = scope.querySelector<HTMLElement>(
        ".react-aria-TableBody .react-aria-Row",
      )!;
      expect(row, "a Gantt row is drawn").toBeTruthy();
      expect(getComputedStyle(document.body).boxSizing).toBe("border-box");
      expect(getComputedStyle(row).boxSizing).toBe("border-box");
      // (the reset's `body { line-height: 1.5 }` — it, too, sat in the replaced sheet)
      expect(getComputedStyle(document.body).lineHeight).toBe(
        `${parseFloat(getComputedStyle(document.body).fontSize) * 1.5}px`,
      );
    });

    it("the Gantt's grid height does not move over time", async () => {
      const session = await openGantt(`height-${key}`, key);
      const scope = await mount(session, key);
      await wait(300);
      const heights: number[] = [];
      for (let i = 0; i < 8; i += 1) {
        heights.push(Math.round(gridOf(scope).getBoundingClientRect().height));
        await wait(250);
      }
      expect(heights.length).toBe(8);
      expect(new Set(heights).size, heights.join(" ")).toBe(1);
      expect(heights[0]).toBeGreaterThan(0);
      expect(heights[0]).toBeLessThan(900);
    });
  },
);
