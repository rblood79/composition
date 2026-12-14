/**
 * ADR-345 Phase 4 (G4, browser half) — a design system set the project stores reaches both consumers.
 *
 * The set is a document entry (`designSystem`), registered and prepared by the Builder's
 * `syncStoredDesignSystems` (checks · bundle CSS · library) and named by a theme field, as the open
 * Builder does it. One workspace shows the same nodes twice: the Canvas (layout + Skia node data) and
 * the DOM under the bundle the stored set's generated sheet makes.
 *
 *   rows: Canvas = DOM = the set's number; an edit of a token value and its undo; a reopened session
 *   holding only the document; the touch view; one generated sheet; removal back to the default set.
 */
import { createElement } from "react";
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import bundleCss from "@composition/shared/components/styles/index.css?inline";
import { injectPreviewBaseStyles } from "@/preview/baseStyles";
import {
  registerBuilderDesignSystem,
  syncStoredDesignSystems,
} from "@/builder/catalogRuntime/designSystem";
import { catalogBuilderThemeState } from "@/builder/catalogRuntime/builderTheme";
import { catalogPaletteDefinitionId } from "@/builder/catalogRuntime/paletteInsert";
import { newCatalogProjectDocument } from "@/builder/catalogRuntime/project";
import { CatalogStorage } from "@/builder/catalogRuntime/storage";
import { CatalogWorkspace } from "@/builder/catalogRuntime/workspace";
import { bindCatalogCanvas } from "@/builder/catalogRuntime/canvasBinding";
import { renderCatalogDom } from "@/builder/catalogRuntime/domBinding";
import { catalogTextMeasure } from "@/builder/catalogRuntime/textMeasure";
import { initEngineWasm } from "@/builder/workspace/canvas/wasm-bindings/engineWasm";
import { createLayoutEngine } from "@/builder/workspace/canvas/wasm-bindings/layoutBridge";
import { getSkiaNode } from "@/builder/workspace/canvas/skia/useSkiaNode";
import {
  createDesignSystem,
  createTheme,
  insertNodes,
  removeDesignSystem,
  setActiveTheme,
  updateDesignSystem,
} from "../../../../packages/shared/src/catalog/commands";
import { CatalogGraph } from "../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  DesignSystemEntry,
  EntryId,
  EntryKind,
  NodeEntry,
  NodeId,
  ThemeEntry,
} from "../../../../packages/shared/src/catalog/document/types";
import { designSystemRevision } from "../../../../packages/shared/src/catalog/designSystem/revision";
import { setActiveDesignSystem } from "../../../../packages/shared/src/catalog/designSystem/active";
import { SHADCN_DESIGN_SYSTEM } from "../../../../packages/shared/src/catalog/designSystem/shadcn";
import { SPECTRUM2_DESIGN_SYSTEM } from "../../../../packages/shared/src/catalog/designSystem/spectrum2";
import type { DesignSystemDefinition } from "../../../../packages/shared/src/catalog/designSystem/types";
import { installThemeMaps } from "../../../../packages/shared/src/catalog/runtime/themeMaps";
import { applyCatalogPreviewTheme } from "../../../../packages/shared/src/catalog/runtime/domView.runtime";
import {
  CATALOG_DEFAULT_THEME_PRESET,
  catalogThemeState,
} from "../../../../packages/shared/src/catalog/runtime/theme";
import { CATALOG_TOUCH_VIEW_ATTRIBUTE } from "../../../../packages/shared/src/catalog/runtime/themeVarsCss";

const base = SPECTRUM2_DESIGN_SYSTEM;
const BODY = "project:node:home-body" as NodeId;

const css = document.createElement("style");
const noTransition = document.createElement("style");
let host: HTMLDivElement;
beforeAll(async () => {
  await initEngineWasm();
  css.textContent = bundleCss;
  document.head.append(css);
  injectPreviewBaseStyles(document);
  noTransition.textContent =
    "*, *::before, *::after { animation: none !important; transition-duration: 0s !important; transition-delay: 0s !important; }";
  document.head.append(noTransition);
  host = document.createElement("div");
  host.style.cssText = "position:relative;width:1440px";
  document.body.append(host);
});
afterAll(() => {
  host.remove();
  css.remove();
  noTransition.remove();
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

/** A stored set: the shadcn definition under another id (its rules and tokens are the numbers below). */
const storedDefinition = (id: string): DesignSystemDefinition => ({
  ...structuredClone(SHADCN_DESIGN_SYSTEM),
  id,
  name: id,
});
const entryOf = (definition: DesignSystemDefinition): DesignSystemEntry => ({
  kind: "designSystem",
  id: `project:designSystem:${definition.id}` as EntryId<"designSystem">,
  definition,
});

interface Session {
  workspace: CatalogWorkspace;
  records: Map<string, string>;
}

/** Re-apply after the Builder's preparation settled (what `onDesignSystemPrepared → refreshTheme` does). */
async function settle(workspace: CatalogWorkspace): Promise<void> {
  await syncStoredDesignSystems(workspace.runtime.graph);
  workspace.refreshTheme();
  applyCatalogPreviewTheme(catalogThemeState(workspace.runtime.graph));
}

async function openSession(
  name: string,
  from?: DesignSystemEntry[],
): Promise<Session> {
  const library = await buildCodeCatalogLibrary();
  const document = newCatalogProjectDocument({
    projectId: `project:project:g4-${name}` as EntryId<"project">,
    name,
  });
  const workspace = new CatalogWorkspace(
    new CatalogGraph(document, library),
    new CatalogStorage(indexedDB, `g4-${name}-${Math.random()}`),
    {
      engine: createLayoutEngine(),
      viewport: { width: 1440, height: 900 },
      autosaveSchedule: () => {},
      textMeasure: catalogTextMeasure,
      theme: catalogBuilderThemeState,
    },
  );
  let next = 0;
  const newId = <K extends EntryKind>(kind: K) =>
    `project:${kind}:g4${name}${++next}` as EntryId<K>;
  const id = "project:node:g4-button" as NodeId;
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: BODY },
      entries: [
        {
          kind: "node",
          id,
          definitionId: catalogPaletteDefinitionId(library, "Button"),
          children: [],
          props: Object.fromEntries(
            Object.entries({
              size: "M",
              variant: "accent",
              fillStyle: "fill",
            }).map(([k, v]) => [k, { kind: "set", value: v }]),
          ),
          visual: {},
          sizing: {},
          descendantOverrides: [],
        } as NodeEntry,
      ],
      rootIds: [id],
      newId,
    }),
  );
  workspace.execute(
    createTheme({
      theme: themeEntry("project:theme:g4-default"),
      activate: true,
    }),
  );
  for (const entry of from ?? [])
    workspace.execute(createDesignSystem({ entry }));
  applyCatalogPreviewTheme(catalogThemeState(workspace.runtime.graph));
  return { workspace, records: new Map([["button", id]]) };
}

let reactRoot: Root | undefined;
const frame = () =>
  new Promise<void>((done) =>
    requestAnimationFrame(() => requestAnimationFrame(() => done())),
  );

interface Leg {
  width: number;
  height: number;
  radius: number;
  padX: number;
  padY: number;
  fontSize: number;
  gap: number;
}
interface Measured {
  dom: Leg;
  canvas: Leg;
}

function mountDom(session: Session, label: string, part?: string): HTMLElement {
  const root = session.workspace.root;
  const record = root.recordsOfSource(session.records.get(label) as NodeId)[0]!;
  reactRoot?.unmount();
  host.replaceChildren();
  const mount = document.createElement("div");
  host.append(mount);
  reactRoot = createRoot(mount);
  flushSync(() =>
    reactRoot!.render(
      createElement(
        "div",
        { "data-g2": label },
        renderCatalogDom(root, record),
      ),
    ),
  );
  const top = host.querySelector(`[data-g2="${label}"]`)!;
  return (
    part ? top.querySelector(`.react-aria-${part}`) : top.firstElementChild
  ) as HTMLElement;
}

/** The owner as the DOM draws it (its box · corner · padding — computed style). */
async function measureDom(
  session: Session,
  label: string,
  part?: string,
): Promise<Leg> {
  const el = mountDom(session, label, part);
  await frame();
  const rect = el.getBoundingClientRect();
  const style = getComputedStyle(el);
  return {
    width: round(rect.width),
    height: round(rect.height),
    radius: parseFloat(style.borderTopLeftRadius),
    padX: parseFloat(style.paddingLeft),
    padY: parseFloat(style.paddingTop),
    fontSize: parseFloat(style.fontSize),
    gap: parseFloat(style.columnGap) || 0,
  };
}

/** The owner as the Canvas lays it out (geometry) and draws it (the Skia node's corner; the layout input's padding). */
function measureCanvas(session: Session, label: string): Leg {
  const root = session.workspace.root;
  const top = root.recordsOfSource(session.records.get(label) as NodeId)[0]!;
  const record = top;
  const canvas = bindCatalogCanvas(root, root.pageRootRecords());
  try {
    const geometry = root.getGeometry([record]).get(record)!;
    const box = getSkiaNode(record)?.box as
      { borderRadius?: number } | undefined;
    const input = root.canvasInputs.get(record);
    const visual = input?.visual as
      | {
          paddingX?: number;
          paddingY?: number;
          paddingLeft?: number;
          fontSize?: number;
          gap?: number;
        }
      | undefined;
    return {
      width: round(geometry.width),
      height: round(geometry.height),
      radius: box?.borderRadius ?? 0,
      padX: visual?.paddingLeft ?? visual?.paddingX ?? NaN,
      padY: visual?.paddingY ?? NaN,
      fontSize: visual?.fontSize ?? NaN,
      gap: visual?.gap ?? 0,
    };
  } finally {
    canvas.dispose();
  }
}

async function measure(
  session: Session,
  label: string,
  part?: string,
): Promise<Measured> {
  return {
    dom: await measureDom(session, label, part),
    canvas: measureCanvas(session, label),
  };
}

const round = (value: number) => Math.round(value * 100) / 100;
const near = (actual: number, expected: number, label: string) =>
  expect(
    Math.abs(actual - expected),
    `${label}: ${actual} vs ${expected}`,
  ).toBeLessThanOrEqual(0.5);

/** Names the stored set `setId` by a theme (created once) and makes it the active theme. */
async function useStored(session: Session, setId: string) {
  await settle(session.workspace);
  const themeId = `project:theme:g4-${setId}` as EntryId<"theme">;
  if (!session.workspace.runtime.graph.getEntry(themeId))
    session.workspace.execute(
      createTheme({ theme: themeEntry(themeId, setId) }),
    );
  session.workspace.execute(setActiveTheme({ id: themeId }));
  await settle(session.workspace);
}

describe("ADR-345 G4 — a stored set: the set's numbers, drawn the same by Canvas and DOM", () => {
  it("the stored set draws Button M at the set's 36 in both consumers; the default theme draws 32", async () => {
    const session = await openSession("rows", [
      entryOf(storedDefinition("g4-rows")),
    ]);
    const before = await measure(session, "button");
    expect([before.dom.height, before.canvas.height]).toEqual([32, 32]);

    await useStored(session, "g4-rows");
    const stored = await measure(session, "button");
    near(stored.dom.height, 36, "DOM height");
    near(stored.canvas.height, 36, "Canvas height");
    near(stored.dom.radius, 8, "DOM radius");
    near(stored.canvas.radius, 8, "Canvas radius");
    near(stored.dom.padX, 10, "DOM padX");
    near(stored.canvas.padX, 10, "Canvas padX");
    expect(
      document.querySelectorAll("#catalog-design-system-components"),
    ).toHaveLength(1);
  });

  it("a token edit reaches both consumers as one history step and its undo brings the older content back", async () => {
    const session = await openSession("edit", [
      entryOf(storedDefinition("g4-edit")),
    ]);
    await useStored(session, "g4-edit");
    near((await measure(session, "button")).canvas.height, 36, "start");

    const entry = session.workspace.runtime.graph.getEntry(
      "project:designSystem:g4-edit",
    ) as DesignSystemEntry;
    const edited = structuredClone(entry.definition) as {
      -readonly [K in keyof DesignSystemDefinition]: DesignSystemDefinition[K];
    };
    edited.tokens = {
      ...edited.tokens,
      controlHeight: { ...edited.tokens.controlHeight, M: 44 },
    };
    // (what the panel's host does first: the Builder prepares the candidate set, then the step writes it)
    await registerBuilderDesignSystem(
      edited as unknown as Record<string, unknown>,
      {
        revision: designSystemRevision(edited),
      },
    );
    const steps = session.workspace.runtime.graph.history.length;
    session.workspace.execute(
      updateDesignSystem({ id: entry.id, definition: edited }),
    );
    expect(session.workspace.runtime.graph.history.length).toBe(steps + 1);
    await settle(session.workspace);
    const after = await measure(session, "button");
    near(after.dom.height, 44, "DOM after edit");
    near(after.canvas.height, 44, "Canvas after edit");

    // (the undo alone — no settle: the workspace re-applies the theme itself when a stored set's
    //  entry comes back, as the open Builder does; only the harness's DOM sheet is applied by hand)
    session.workspace.undo();
    await frame();
    applyCatalogPreviewTheme(
      catalogThemeState(session.workspace.runtime.graph),
    );
    const back = await measure(session, "button");
    near(back.dom.height, 36, "DOM after undo");
    near(back.canvas.height, 36, "Canvas after undo");
  });

  it("a reopened session holding only the document draws the stored set", async () => {
    const session = await openSession("reopen", [
      entryOf(storedDefinition("g4-reopen")),
    ]);
    await useStored(session, "g4-reopen");
    const switched = await measure(session, "button");

    setActiveDesignSystem(base);
    installThemeMaps(null);
    const library = await buildCodeCatalogLibrary();
    const document = session.workspace.runtime.graph.exportDocument();
    const reopened = new CatalogWorkspace(
      new CatalogGraph(document, library),
      new CatalogStorage(indexedDB, `g4-reopen-${Math.random()}`),
      {
        engine: createLayoutEngine(),
        viewport: { width: 1440, height: 900 },
        autosaveSchedule: () => {},
        textMeasure: catalogTextMeasure,
        theme: catalogThemeState,
      },
    );
    await settle(reopened);
    expect(
      await measure({ ...session, workspace: reopened }, "button"),
    ).toEqual(switched);
  });

  it("touch: the DOM's touch view scales the stored set's control height (× 1.25)", async () => {
    const session = await openSession("touch", [
      entryOf(storedDefinition("g4-touch")),
    ]);
    await useStored(session, "g4-touch");
    document.documentElement.setAttribute(CATALOG_TOUCH_VIEW_ATTRIBUTE, "");
    const touch = await measureDom(session, "button");
    near(touch.height, 36 * 1.25, "touch height");
  });

  it("removing the set puts the theme back to the default set: 32 again, and the generated sheet goes", async () => {
    const entry = entryOf(storedDefinition("g4-remove"));
    const session = await openSession("remove", [entry]);
    await useStored(session, "g4-remove");
    near((await measure(session, "button")).canvas.height, 36, "stored");
    session.workspace.execute(removeDesignSystem({ id: entry.id }));
    await settle(session.workspace);
    const after = await measure(session, "button");
    expect([after.dom.height, after.canvas.height]).toEqual([32, 32]);
    expect(
      document.getElementById("catalog-design-system-components"),
    ).toBeNull();
  });
});
