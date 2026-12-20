/**
 * ADR-345 Phase 2 (2f) — G2: a design system set reaches both consumers in a real browser.
 *
 * One workspace shows the same nodes twice: the Canvas (the composition root's layout and the Skia
 * node data) and the DOM (`renderCatalogDom` under the components bundle the theme's set names — the
 * Preview's `applyCatalogPreviewTheme` path). A probe set (test-only registration — Phase 2 has no
 * second built-in set) is registered through `registerBuilderDesignSystem` (checks · bundle CSS ·
 * library), named by a theme field and switched by `setActiveTheme`, as the Builder does it.
 *
 * Rows are those of the breakdown §6.1 that need a browser (the refusal rows are unit-tested —
 * `adr345Validate` · `adr345Hydrate` · `adr345GeneratorChecks`):
 *   1 radius ref only (Button M `radius.full` → `radius.md` → back)
 *   2 `controlHeight.M` 32 → 40 (Button · Badge M)
 *   3 `spacing.md` / `spacing.lg` (GridListItem · compact / hide TabList)
 *   T touch — a set without `devices.touch` is drawn at S2's 1.25 / 17 on both sides
 */
import { createElement, Fragment } from "react";
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import bundleCss from "@composition/shared/components/styles/index.css?inline";
import { injectPreviewBaseStyles } from "@/preview/baseStyles";
import {
  registerBuilderDesignSystem,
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
import { storedRuleOf } from "../../../../packages/shared/src/catalog/designSystem/authoring";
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
const json = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const BASE_TOKENS = json(base.tokens) as unknown as Record<string, any>;
const BODY = "project:node:home-body" as NodeId;

/** A stored set: the default's tokens with `patch` laid over them, `rules` whole-type replacements. */
const stored = (
  id: string,
  patch: Record<string, unknown> = {},
  rules: Record<string, unknown> = {},
) => ({
  id,
  name: id,
  tokens: { ...BASE_TOKENS, ...patch },
  rules,
});

/** Button with only M's corner reference changed (tokens are the default's). */
const radiusRule = () => {
  const rule = storedRuleOf("Button") as Record<string, any>;
  rule.sizes.M.borderRadius = "{radius.md}";
  return rule;
};

/** A replaced Button whose M block states its vertical padding (`center` · a length · 0). */
const paddedRule = (paddingY: unknown) => {
  const rule = storedRuleOf("Button") as Record<string, any>;
  rule.sizes.M.paddingY = paddingY;
  // (the default rule's own state block writes the centring formula over the size's padding — a
  //  replacement that states a length takes it out)
  if (paddingY !== "center") {
    delete rule.structure.stateStyles.paddingTop;
    delete rule.structure.stateStyles.paddingBottom;
  }
  return rule;
};

/** TabList with the horizontal selection bar 5 thick (the Canvas reads the active rule table when it draws). */
const barRule = () => {
  const rule = storedRuleOf("TabList") as Record<string, any>;
  const key =
    '&[data-orientation="horizontal"] .react-aria-Tab .react-aria-SelectionIndicator';
  rule.structure.composition.rootSelectors[key].styles.height = "5px";
  return rule;
};

const SETS = {
  bar: stored("g2-bar", {}, { TabList: barRule() }),
  center: stored(
    "g2-center",
    { controlHeight: { ...BASE_TOKENS.controlHeight, M: 40 } },
    { Button: paddedRule("center") },
  ),
  zero: stored("g2-zero", {}, { Button: paddedRule(0) }),
  radius: stored("g2-radius", {}, { Button: radiusRule() }),
  height: stored("g2-height", {
    controlHeight: { ...BASE_TOKENS.controlHeight, M: 40 },
  }),
  md: stored("g2-spacing-md", {
    spacing: { ...BASE_TOKENS.spacing, md: 20 },
  }),
  lg: stored("g2-spacing-lg", {
    spacing: { ...BASE_TOKENS.spacing, lg: 24 },
  }),
  noTouch: (() => {
    const { devices: _devices, ...tokens } = BASE_TOKENS;
    return {
      id: "g2-no-touch",
      name: "g2-no-touch",
      tokens,
      rules: {},
    };
  })(),
};
type SetKey = keyof typeof SETS;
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
  for (const [key, definition] of Object.entries(SETS)) {
    const set = await registerBuilderDesignSystem(definition);
    registered.set(key as SetKey, set.id);
  }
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

describe("ADR-345 G2 — row 1: only Button M's corner reference changes", () => {
  it("Skia and DOM go 9999 → 8 → 9999 with the switch and the way back", async () => {
    const session = await openSession([BUTTON], "radius");
    const before = await measure(session, "button");
    expect(plainButton().radius).toBeGreaterThanOrEqual(9999 - 1);
    expect(before.canvas.radius).toBe(9999);
    expect(before.dom.radius).toBeGreaterThanOrEqual(9999 - 1);

    session.use("radius");
    const switched = await measure(session, "button");
    expect(switched.canvas.radius).toBe(8);
    expect(switched.dom.radius).toBe(8);
    // (the set's own bundle — the sheet, not an inline value — draws the corner too)
    expect(plainButton().radius).toBe(8);
    // (the corner is the only change — the size and the label place are the default's)
    expect(switched.canvas.height).toBe(before.canvas.height);
    expect(switched.dom.height).toBe(before.dom.height);

    // (a new page load of the switched document is the switched session)
    expect(await measure(await reopenSession(session), "button")).toEqual(
      switched,
    );

    session.useDefault();
    const back = await measure(session, "button");
    expect(back).toEqual(before);
    expect(plainButton().radius).toBeGreaterThanOrEqual(9999 - 1);
  });
});

describe("ADR-345 G2 — row 2: control height M 32 → 40", () => {
  it("Button M pads 7 → 11 and Badge M 6 → 10, and both consumers agree", async () => {
    const session = await openSession([BUTTON, BADGE], "height");
    const button = await measure(session, "button");
    const badge = await measure(session, "badge");
    expect([button.canvas.height, button.dom.height]).toEqual([32, 32]);
    expect([button.canvas.padY, button.dom.padY]).toEqual([7, 7]);
    expect([badge.canvas.padY, badge.dom.padY]).toEqual([6, 6]);

    session.use("height");
    const wide = await measure(session, "button");
    const badgeWide = await measure(session, "badge");
    expect([wide.canvas.height, wide.dom.height]).toEqual([40, 40]);
    expect([wide.canvas.padY, wide.dom.padY]).toEqual([11, 11]);
    expect([badgeWide.canvas.height, badgeWide.dom.height]).toEqual([40, 40]);
    expect([badgeWide.canvas.padY, badgeWide.dom.padY]).toEqual([10, 10]);

    session.useDefault();
    expect(await measure(session, "button")).toEqual(button);
    expect(await measure(session, "badge")).toEqual(badge);
  });
});

describe("ADR-345 G2 — row 2: a replaced Button states its vertical padding", () => {
  it("`center` centres in the set's control height (11 at 40) and a stated 0 is written as 0, in both consumers", async () => {
    const session = await openSession([BUTTON], "padding");
    session.use("center");
    const centred = await measure(session, "button");
    expect([centred.canvas.height, centred.dom.height]).toEqual([40, 40]);
    expect([centred.canvas.padY, centred.dom.padY]).toEqual([11, 11]);
    expect(plainButton().padY).toBe(11);

    session.use("zero");
    const zero = await measure(session, "button");
    expect([zero.canvas.padY, zero.dom.padY]).toEqual([0, 0]);
    expect(plainButton().padY).toBe(0);
    // (the box keeps its control height — only the stated padding changed)
    expect([zero.canvas.height, zero.dom.height]).toEqual([32, 32]);
  });
});

describe("ADR-345 G2 — touch of a set without a touch set", () => {
  it("is drawn at S2's 1.25 · 17: the DOM's touch view takes the resolver's touch maps and the default set's own touch look", async () => {
    const session = await openSession([BUTTON, BADGE], "touch");
    const touch = async (label: string) => {
      document.documentElement.setAttribute(CATALOG_TOUCH_VIEW_ATTRIBUTE, "");
      try {
        return await measureDom(session, label);
      } finally {
        document.documentElement.removeAttribute(CATALOG_TOUCH_VIEW_ATTRIBUTE);
      }
    };
    // (the default set at touch — the static sheet)
    const standard = {
      button: await touch("button"),
      badge: await touch("badge"),
    };

    session.use("noTouch");
    const theme = catalogThemeState(session.workspace.runtime.graph).snapshot();
    expect([theme.device.touch.scale, theme.device.touch.fontBase]).toEqual([
      1.25, 17,
    ]);
    const maps = touchThemeSnapshot(theme);
    const bundle = {
      button: await touch("button"),
      badge: await touch("badge"),
    };

    // (the set's generated bundle at touch is the default's look, from the resolver's own touch values)
    expect(bundle).toEqual(standard);
    expect(bundle.button.height).toBe(maps.size["height.M"]);
    expect(bundle.button.height).toBe(40);
    expect(bundle.button.fontSize).toBe(maps.typography["text-sm"]);
  });
});

describe("ADR-345 G2 — the active rule table: a Tab's selection bar", () => {
  it("is 2 thick by default and 5 in a set whose TabList says so, as the Canvas draws it and the DOM styles it", async () => {
    const session = await openSession([{ label: "tabs", type: "Tabs" }], "bar");
    const bar = async () => {
      const el = mountDom(session, "tabs", "SelectionIndicator");
      await frame();
      const root = session.workspace.root;
      const top = root.recordsOfSource(
        session.records.get("tabs") as NodeId,
      )[0]!;
      const canvas = bindCatalogCanvas(root, root.pageRootRecords());
      try {
        const heights: number[] = [];
        const walk = (id: string) => {
          const input = root.canvasInputs.get(id);
          if (!input) return;
          if (root.typeOf(input) === "SelectionIndicator") {
            const height = root.getGeometry([id]).get(id)?.height ?? 0;
            if (height > 0) heights.push(round(height));
          }
          for (const child of input.children ?? []) walk(child);
        };
        walk(top);
        return {
          dom: round(parseFloat(getComputedStyle(el).height)),
          canvas: heights,
        };
      } finally {
        canvas.dispose();
      }
    };
    expect(await bar()).toEqual({ dom: 2, canvas: [2] });
    session.use("bar");
    expect(await bar()).toEqual({ dom: 5, canvas: [5] });
    session.useDefault();
    expect(await bar()).toEqual({ dom: 2, canvas: [2] });
  });
});

describe("ADR-345 G2 — row 3: spacing steps", () => {
  const OWNERS: Owner[] = [
    { label: "list", type: "GridList" },
    {
      label: "tabs",
      type: "Tabs",
      props: { labelBehavior: "hide", density: "compact" },
    },
  ];
  const read = async (session: Session) => ({
    item: await measure(session, "list", "GridListItem"),
    tabs: await measure(session, "tabs", "TabList"),
  });

  it("md moves the list item's sides and lg the hidden-label compact TabList gap, in both consumers", async () => {
    const session = await openSession(OWNERS, "spacing");
    const base = await read(session);
    expect([base.item.canvas.padX, base.item.dom.padX]).toEqual([12, 12]);
    expect([base.tabs.canvas.gap, base.tabs.dom.gap]).toEqual([16, 16]);

    session.use("md");
    const md = await read(session);
    expect([md.item.canvas.padX, md.item.dom.padX]).toEqual([20, 20]);
    expect([md.tabs.canvas.gap, md.tabs.dom.gap]).toEqual([16, 16]);

    session.use("lg");
    const lg = await read(session);
    expect([lg.item.canvas.padX, lg.item.dom.padX]).toEqual([12, 12]);
    expect([lg.tabs.canvas.gap, lg.tabs.dom.gap]).toEqual([24, 24]);

    session.useDefault();
    expect(await read(session)).toEqual(base);
  });

  it("lg moves a Dialog's footer ButtonGroup margin (the generated sheet — DOM) and it returns", async () => {
    const session = await openSession([BUTTON], "dialog");
    const footer = () => {
      host.replaceChildren();
      const dialog = document.createElement("section");
      dialog.className = "react-aria-Dialog";
      const group = document.createElement("div");
      group.className = "react-aria-ButtonGroup";
      dialog.append(group);
      host.append(dialog);
      return parseFloat(getComputedStyle(group).marginTop);
    };
    expect(footer()).toBe(16);
    session.use("lg");
    expect(footer()).toBe(24);
    session.useDefault();
    expect(footer()).toBe(16);
  });
});
