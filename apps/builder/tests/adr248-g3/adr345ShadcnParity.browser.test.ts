/**
 * ADR-345 Phase 3 (3e) — G3 (browser half): the built-in shadcn/ui set reaches both consumers.
 *
 * One workspace shows the same nodes twice — the Canvas (the composition root's layout and the Skia node
 * data) and the DOM (`renderCatalogDom` under the components bundle the theme's set names). The set is the
 * one the Builder ships (`ensureBuiltInDesignSystem("shadcn")` — checks · bundle CSS · library), named by a
 * theme field and switched by `setActiveTheme`, as the Themes panel's Style select does it.
 *
 *   rows: the source's heights · corners · padding per replaced type (Canvas = DOM = the source number),
 *   the way back to the default set, a reopened session, the touch view of the DOM.
 * The static half (the set against the registry fixture) is `adr345ShadcnSet.test.ts`.
 */
import { createElement, Fragment } from "react";
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import bundleCss from "@composition/shared/components/styles/index.css?inline";
import { injectPreviewBaseStyles } from "@/preview/baseStyles";
import {
  ensureBuiltInDesignSystem,
  builderDesignSystemSettled,
} from "@/builder/catalogRuntime/designSystem";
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
  CATALOG_DEFAULT_THEME_PRESET,
  catalogThemeDesignSystemId,
  catalogThemeState,
} from "../../../../packages/shared/src/catalog/runtime/theme";
import { CATALOG_TOUCH_VIEW_ATTRIBUTE } from "../../../../packages/shared/src/catalog/runtime/themeVarsCss";
import { touchThemeSnapshot } from "@/utils/theme/resolveThemeSnapshot";

const base = SPECTRUM2_DESIGN_SYSTEM;
const BODY = "project:node:home-body" as NodeId;

type SetKey = "shadcn";
const registered = new Map<SetKey, string>();

const css = document.createElement("style");
const noTransition = document.createElement("style");
let host: HTMLDivElement;
beforeAll(async () => {
  await initEngineWasm();
  // The static components bundle — the sheet another set's bundle takes the place of.
  css.textContent = bundleCss;
  document.head.append(css);
  injectPreviewBaseStyles(document);
  noTransition.textContent =
    "*, *::before, *::after { animation: none !important; transition-duration: 0s !important; transition-delay: 0s !important; }";
  document.head.append(noTransition);
  host = document.createElement("div");
  host.style.cssText = "position:relative;width:1440px";
  document.body.append(host);
  const set = await ensureBuiltInDesignSystem("shadcn");
  if (!set) throw new Error("shadcn is not built in");
  registered.set("shadcn", set.id);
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

type Owner = { label: string; type: string; props?: Record<string, unknown> };
const BUTTON: Owner = {
  label: "button",
  type: "Button",
  props: { size: "M", variant: "accent", fillStyle: "fill" },
};
const BADGE: Owner = {
  label: "badge",
  type: "Badge",
  props: { size: "M", variant: "accent", fillStyle: "bold" },
};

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

interface Session {
  workspace: CatalogWorkspace;
  records: Map<string, string>;
  /** Names `key`'s set by a theme (created once) and makes it the active theme. */
  use(key: SetKey): void;
  /** The theme named for the default set. */
  useDefault(): void;
}

async function openSession(owners: Owner[], name: string): Promise<Session> {
  const library = await buildCodeCatalogLibrary();
  const document = newCatalogProjectDocument({
    projectId: `project:project:g2-${name}` as EntryId<"project">,
    name,
  });
  const workspace = new CatalogWorkspace(
    new CatalogGraph(document, library),
    new CatalogStorage(indexedDB, `g2-${name}-${Math.random()}`),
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
    `project:${kind}:g2${name}${++next}` as EntryId<K>;
  const ids = new Map<string, NodeId>();
  for (const owner of owners) {
    const id = `project:node:g2-${owner.label}` as NodeId;
    ids.set(owner.label, id);
    workspace.execute(
      insertNodes({
        parent: { kind: "node", id: BODY },
        entries: [
          {
            kind: "node",
            id,
            definitionId: catalogPaletteDefinitionId(library, owner.type),
            children: [],
            props: Object.fromEntries(
              Object.entries(owner.props ?? {}).map(([k, v]) => [
                k,
                { kind: "set", value: v },
              ]),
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
  }
  workspace.execute(
    createTheme({
      theme: themeEntry("project:theme:g2-default"),
      activate: true,
    }),
  );
  const named = new Set<SetKey>();
  const session: Session = {
    workspace,
    records: new Map(),
    use(key) {
      const id = `project:theme:g2-${key}`;
      if (!named.has(key)) {
        workspace.execute(
          createTheme({ theme: themeEntry(id, registered.get(key)) }),
        );
        named.add(key);
      }
      workspace.execute(setActiveTheme({ id: id as EntryId<"theme"> }));
      applyCatalogPreviewTheme(catalogThemeState(workspace.runtime.graph));
    },
    useDefault() {
      workspace.execute(
        setActiveTheme({ id: "project:theme:g2-default" as EntryId<"theme"> }),
      );
      applyCatalogPreviewTheme(catalogThemeState(workspace.runtime.graph));
    },
  };
  for (const [label, id] of ids) session.records.set(label, id);
  applyCatalogPreviewTheme(catalogThemeState(workspace.runtime.graph));
  return session;
}

/**
 * A new page load of `from`'s document (what the Builder's open does): the default set is the
 * active one, then the document's theme names its set. The only thing carried over is the document.
 */
async function reopenSession(from: Session): Promise<Session> {
  setActiveDesignSystem(base);
  installThemeMaps(null);
  const library = await buildCodeCatalogLibrary();
  const document = from.workspace.runtime.graph.exportDocument();
  await builderDesignSystemSettled(
    catalogThemeDesignSystemId(from.workspace.runtime.graph),
  );
  const workspace = new CatalogWorkspace(
    new CatalogGraph(document, library),
    new CatalogStorage(indexedDB, `g2-reopen-${Math.random()}`),
    {
      engine: createLayoutEngine(),
      viewport: { width: 1440, height: 900 },
      autosaveSchedule: () => {},
      textMeasure: catalogTextMeasure,
      theme: catalogThemeState,
    },
  );
  applyCatalogPreviewTheme(catalogThemeState(workspace.runtime.graph));
  return { ...from, workspace };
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
function measureCanvas(session: Session, label: string, part?: string): Leg {
  const root = session.workspace.root;
  const top = root.recordsOfSource(session.records.get(label) as NodeId)[0]!;
  const record = part ? descendantOfType(root, top, part) : top;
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
    canvas: measureCanvas(session, label, part),
  };
}

/** The first record of type `part` under `top` (depth first). */
function descendantOfType(
  root: CatalogWorkspace["root"],
  top: string,
  part: string,
): string {
  const inputs = root.canvasInputs;
  const walk = (id: string): string | undefined => {
    const input = inputs.get(id);
    if (!input) return undefined;
    if (root.typeOf(input) === part) return id;
    for (const child of input.children ?? []) {
      const found = walk(child);
      if (found) return found;
    }
    return undefined;
  };
  const found = walk(top);
  if (!found) throw new Error(`no ${part} under ${top}`);
  return found;
}
const round = (value: number) => Math.round(value * 100) / 100;

/**
 * The components bundle alone: a plain RAC element with no catalog node behind it (a catalog node's
 * box · corner · padding are written inline from its record, so they cannot tell which bundle
 * the page holds). Computed style of the first element of `html`.
 */
function plainStyle(html: string): CSSStyleDeclaration {
  host.replaceChildren();
  host.insertAdjacentHTML("beforeend", html);
  return getComputedStyle(host.firstElementChild as Element);
}
const PLAIN_BUTTON =
  '<button class="react-aria-Button button-base" data-size="M" data-variant="accent" data-fill-style="fill">Button</button>';
const plainButton = () => {
  const style = plainStyle(PLAIN_BUTTON);
  return {
    radius: parseFloat(style.borderTopLeftRadius),
    padY: parseFloat(style.paddingTop),
  };
};

/** The nodes the rows measure — each is a replaced type (the set's source number is the expectation). */
const OWNERS: Owner[] = [
  {
    label: "button-m",
    type: "Button",
    props: { size: "M", variant: "accent", fillStyle: "fill" },
  },
  {
    label: "button-s",
    type: "Button",
    props: { size: "S", variant: "secondary", fillStyle: "outline" },
  },
  {
    label: "button-xs",
    type: "Button",
    props: { size: "XS", variant: "accent", fillStyle: "fill" },
  },
  {
    label: "button-l",
    type: "Button",
    props: { size: "L", variant: "accent", fillStyle: "fill" },
  },
  {
    label: "badge",
    type: "Badge",
    props: { size: "M", variant: "accent", fillStyle: "bold" },
  },
  { label: "toggle", type: "ToggleButton", props: { size: "M" } },
  { label: "action", type: "ActionButton", props: { size: "M" } },
  { label: "card", type: "Card", props: { size: "M" } },
  // (a `spacious` palette preset — its section padding is the set's preset spacing too)
  { label: "usercard", type: "UserCard" },
  { label: "switch", type: "Switch" },
  { label: "switch-off", type: "Switch", props: { isSelected: false } },
  { label: "textfield", type: "TextField" },
];

const near = (actual: number, expected: number, label: string) =>
  expect(
    Math.abs(actual - expected),
    `${label}: ${actual} vs ${expected}`,
  ).toBeLessThanOrEqual(0.5);

describe("ADR-345 G3 — the shadcn set: the source's numbers, drawn the same by Canvas and DOM", () => {
  it("heights · corners · padding per replaced type (Vega: h-6 · h-8 · h-9 · h-10, rounded-md, px-2.5 …)", async () => {
    const session = await openSession(OWNERS, "shadcn-rows");
    session.use("shadcn");
    // [label, part, height, radius, padX] — the source's numbers (`adr345ShadcnSet.test.ts` holds them against the fixture)
    const rows: Array<
      [
        string,
        string | undefined,
        number,
        number | undefined,
        number | undefined,
      ]
    > = [
      ["button-xs", undefined, 24, 8, 8],
      ["button-s", undefined, 32, 8, 10],
      ["button-m", undefined, 36, 8, 10],
      ["button-l", undefined, 40, 8, 10],
      ["toggle", undefined, 36, 8, 10],
      ["action", undefined, 36, 8, 10],
      ["badge", undefined, 20, undefined, 8],
      ["textfield", "Group", 36, 8, 10],
    ];
    for (const [label, part, height, radius, padX] of rows) {
      const { dom, canvas } = await measure(session, label, part);
      near(dom.height, height, `${label} DOM height`);
      near(canvas.height, height, `${label} Canvas height`);
      // (a field stretches to its container — the harness's two containers differ: only a fit-content owner's width is compared)
      if (label !== "textfield")
        near(canvas.width, dom.width, `${label} width Canvas vs DOM`);
      if (radius !== undefined) {
        near(dom.radius, radius, `${label} DOM radius`);
        near(canvas.radius, radius, `${label} Canvas radius`);
      } else {
        // `rounded-4xl` on a 20px box is a pill: any corner of at least half the height
        expect(dom.radius, `${label} DOM radius`).toBeGreaterThanOrEqual(10);
        expect(canvas.radius, `${label} Canvas radius`).toBeGreaterThanOrEqual(
          10,
        );
      }
      if (padX !== undefined) {
        near(dom.padX, padX, `${label} DOM padX`);
        // (a field box lays its padding out through `fieldBoxLayout`, not the visual input — its height · corner are compared)
        if (label !== "textfield")
          near(canvas.padX, padX, `${label} Canvas padX`);
      }
    }
  });

  it("Card (rounded-xl, --card-spacing 24) and Switch (track 32 × 18.4): Canvas = DOM = the source", async () => {
    const session = await openSession(OWNERS, "shadcn-card");
    session.use("shadcn");
    const card = await measure(session, "card");
    near(card.dom.radius, 14, "card DOM radius");
    near(card.canvas.radius, 14, "card Canvas radius");
    // (the card's spacing is its sections' padding — the card's own box has none)
    for (const label of ["card", "usercard"]) {
      const content = await measure(session, label, "Content");
      near(content.dom.padX, 24, `${label} Content DOM padX`);
      // (derived padding is not a written visual — the Canvas leg reads the engine input)
      const root = session.workspace.root;
      const section = descendantOfType(
        root,
        root.recordsOfSource(session.records.get(label) as NodeId)[0]!,
        "Content",
      );
      const drawn = root.getDrawnLayoutStyle(section) as {
        paddingLeft?: string;
      };
      near(
        parseFloat(String(drawn.paddingLeft)),
        24,
        `${label} Content Canvas padX`,
      );
    }
    near(card.canvas.height, card.dom.height, "card height");

    const sw = await measure(session, "switch");
    near(sw.canvas.width, sw.dom.width, "switch width");
    near(sw.canvas.height, sw.dom.height, "switch height");
    const track = host.querySelector(
      ".react-aria-SwitchButton .indicator",
    ) as HTMLElement;
    const rect = track.getBoundingClientRect();
    near(rect.width, 32, "switch track width");
    near(rect.height, 18.4, "switch track height");
    // the unselected track's edge as the Canvas draws it: the Skia node's border (`switch_toggle` — the size's
    // `indicator.trackBorderWidth`); the DOM's is the sheet's (above)
    const edgeOf = (label: string) => {
      const root = session.workspace.root;
      const top = root.recordsOfSource(
        session.records.get(label) as NodeId,
      )[0]!;
      const canvas = bindCatalogCanvas(root, root.pageRootRecords());
      try {
        const node = getSkiaNode(
          descendantOfType(root, top, "SwitchIndicator"),
        ) as unknown as {
          children?: Array<{ box?: { strokeWidth?: number } }>;
        };
        return node.children?.[0]?.box?.strokeWidth;
      } finally {
        canvas.dispose();
      }
    };
    expect(edgeOf("switch-off"), "switch Canvas track edge").toBe(1);
    // the track's edge is Vega's 1px (the Canvas reads it from the size's indicator — `skiaPrimitives.switchTrackBorder.test.ts`)
    near(
      parseFloat(getComputedStyle(track).borderTopWidth),
      1,
      "switch track edge",
    );
  });

  it("the way back: the default set draws Button M at 32 · pill again, and a reopened session equals the switched one", async () => {
    const session = await openSession(OWNERS, "shadcn-back");
    const before = await measure(session, "button-m");
    expect([before.dom.height, before.canvas.height]).toEqual([32, 32]);
    expect(before.dom.radius).toBe(9999);

    session.use("shadcn");
    const switched = await measure(session, "button-m");
    expect([switched.dom.height, switched.canvas.height]).toEqual([36, 36]);
    near(switched.dom.radius, 8, "DOM radius");
    near(switched.canvas.radius, 8, "Canvas radius");

    const reopened = await reopenSession(session);
    expect(await measure(reopened, "button-m")).toEqual(switched);

    session.useDefault();
    const back = await measure(session, "button-m");
    expect(back).toEqual(before);
  });

  it("the components bundle alone (a plain RAC button, no catalog node) is the shadcn look and goes away with the switch", async () => {
    const session = await openSession(OWNERS, "shadcn-bundle");
    session.use("shadcn");
    expect(
      document.getElementById("catalog-design-system-components"),
    ).not.toBeNull();
    near(plainButton().radius, 8, "bundle radius");
    session.useDefault();
    expect(
      document.getElementById("catalog-design-system-components"),
    ).toBeNull();
    expect(plainButton().radius).toBe(9999);
  });

  it("touch: the DOM's touch view scales the set's control height and padding (× 1.25)", async () => {
    const session = await openSession(OWNERS, "shadcn-touch");
    session.use("shadcn");
    document.documentElement.setAttribute(CATALOG_TOUCH_VIEW_ATTRIBUTE, "");
    try {
      const touch = await measureDom(session, "button-m");
      near(touch.height, 36 * 1.25, "touch height");
      near(touch.padX, 10 * 1.25, "touch padX");
    } finally {
      document.documentElement.removeAttribute(CATALOG_TOUCH_VIEW_ATTRIBUTE);
    }
  });
});
