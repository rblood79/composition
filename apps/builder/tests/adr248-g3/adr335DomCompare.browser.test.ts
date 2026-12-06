/**
 * ADR-335 G0 · G1 — 변경 전 · 후 DOM 대조 (breakdown §6). A family's Preview DOM (`renderCatalogDom`
 * — the product's DOM renderer, in Chrome) for the inputs where its contract can split, compared
 * with the DOM the implementation before the move wrote (`adr335-dom/<family>.json`, taken at the
 * Phase 0 start commit). The allowed difference of the structural move is `data-rac=""` alone
 * (`useRenderProps` writes it — ADR HC1), so it is stripped before the comparison, and the
 * attributes are compared in name order.
 *
 * Every run writes its DOM to `test-results/adr335-dom-<family>.json`. A missing baseline fails and
 * is not written by the test (it would pass on its own output next run): on the commit before the
 * family moves, that file is copied to the baseline by hand.
 *
 * Conditions: Chrome (`channel: chrome`, headless), viewport 1440×900, light theme, en-US.
 */
import { createElement } from "react";
import { I18nProvider } from "react-aria-components";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import bundleCss from "@composition/shared/components/styles/index.css?inline";
import { injectPreviewBaseStyles } from "@/preview/baseStyles";
import { renderCatalogDom } from "@/builder/catalogRuntime/domBinding";
import { beforeAll, describe, expect, it } from "vitest";
import { commands } from "vitest/browser";
import { initEngineWasm } from "@/builder/workspace/canvas/wasm-bindings/engineWasm";
import { createLayoutEngine } from "@/builder/workspace/canvas/wasm-bindings/layoutBridge";
import { CatalogCompositionRoot } from "@/builder/catalogRuntime/compositionRoot";
import { CatalogRuntime } from "@/builder/catalogRuntime/controller";
import { CatalogStorage } from "@/builder/catalogRuntime/storage";
import { catalogTextMeasure } from "@/builder/catalogRuntime/textMeasure";
import { initCanvasKit } from "@/builder/workspace/canvas/skia/initCanvasKit";
import { loadBuiltinFontsToSkia } from "@/builder/fonts/loadCustomFontsToSkia";
import { buildCodeCatalogLibrary } from "../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { CatalogGraph } from "../../../../packages/shared/src/catalog/document/graph";
import { setFields } from "../../../../packages/shared/src/catalog/commands";
import type {
  CatalogDocument,
  CatalogLibrary,
  NodeEntry,
} from "../../../../packages/shared/src/catalog/document/types";

const PAGE = { width: 1440, height: 900 };
const LOCALE = "en-US";
const BASELINE_DIR = "tests/adr248-g3/adr335-dom";
const set = <T>(value: T) => ({ kind: "set" as const, value });
const BODY = "project:node:body";
let code: CatalogLibrary;

type Spec = {
  id: string;
  definitionId: string;
  props?: Record<string, unknown>;
  children?: Spec[];
};
type Fixture = { key: string; tree: Spec };

function documentFor(tree: Spec): CatalogDocument {
  const projectId = "project:project:adr335-dom";
  const pageId = "project:page:adr335-dom";
  const entries: Record<string, unknown> = {};
  const add = (spec: Spec): string => {
    const children = (spec.children ?? []).map(add);
    entries[spec.id] = {
      kind: "node",
      id: spec.id,
      definitionId: spec.definitionId,
      children,
      props: Object.fromEntries(
        Object.entries(spec.props ?? {}).map(([key, value]) => [
          key,
          set(value),
        ]),
      ),
      visual: {},
      sizing: {},
      descendantOverrides: [],
    } as NodeEntry;
    return spec.id;
  };
  const top = add(tree);
  entries[BODY] = {
    kind: "node",
    id: BODY,
    definitionId: "lib:definition:type-body",
    children: [top],
    props: {},
    visual: {},
    sizing: {},
    descendantOverrides: [],
  };
  return {
    format: "composition-catalog",
    schemaVersion: 1,
    libraryContractVersion: code.contractVersion,
    revision: 0,
    projectId,
    rootId: projectId,
    entries: {
      [projectId]: {
        kind: "project",
        id: projectId,
        name: "adr335",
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
        name: "Home",
        route: "/",
        children: [BODY],
      },
      ...entries,
    },
  } as unknown as CatalogDocument;
}

// ── Timeline (breakdown §6: orientation 둘 · position 전부 · status 전부 · 항목 0) ──
const STATUSES = [undefined, "completed", "current", "upcoming"] as const;
const timelineItems = (prefix: string): Spec[] =>
  STATUSES.map((status, index) => ({
    id: `project:node:${prefix}-i${index}`,
    definitionId: "lib:definition:origin-component-timelineitem",
    props: {
      id: `${prefix}-i${index}`,
      label: `Item ${index}`,
      ...(index % 2 ? { date: "2026-11-24" } : {}),
      ...(index === 2 ? { description: "Two approvals" } : {}),
      ...(status ? { status } : {}),
    },
  }));
const TIMELINE: Fixture[] = [
  ...(["vertical", "horizontal"] as const).flatMap((orientation) =>
    (["end", "start", "alternate"] as const).map((position) => ({
      key: `${orientation}-${position}`,
      tree: {
        id: "project:node:list",
        definitionId: "lib:definition:type-Timeline",
        props: { orientation, position },
        children: timelineItems(`${orientation}-${position}`),
      },
    })),
  ),
  {
    key: "size-S",
    tree: {
      id: "project:node:list",
      definitionId: "lib:definition:type-Timeline",
      props: { size: "S" },
      children: timelineItems("size-S"),
    },
  },
  {
    key: "empty",
    tree: {
      id: "project:node:list",
      definitionId: "lib:definition:type-Timeline",
      props: {},
      children: [],
    },
  },
];

// ── Nav (the Nav's route marks its Links: authored `selectedRoute` · unset · no match · a Link
//    under a frame · a nested Nav · the name — default · authored) ──
const navLinks = (prefix: string): Spec[] =>
  ["/", "/about", "/blog"].map((href, index) => ({
    id: `project:node:${prefix}-l${index}`,
    definitionId: "lib:definition:type-Link",
    props: { href, children: `Link ${index}` },
  }));
const navTree = (
  key: string,
  props: Record<string, unknown>,
  extra: Spec[] = [],
): Fixture => ({
  key,
  tree: {
    id: "project:node:nav",
    definitionId: "lib:definition:type-Nav",
    props,
    children: [...navLinks(key), ...extra],
  },
});
const NAV: Fixture[] = [
  navTree("route-unset", {}),
  navTree("route-about", { selectedRoute: "/about" }),
  navTree("route-none", { selectedRoute: "/missing" }),
  navTree("label", { "aria-label": "Main", size: "S" }),
  navTree("frame-and-nested", { selectedRoute: "/blog" }, [
    {
      id: "project:node:frame-and-nested-frame",
      definitionId: "lib:definition:type-frame",
      children: navLinks("frame-and-nested-in-frame"),
    },
    {
      id: "project:node:frame-and-nested-inner",
      definitionId: "lib:definition:type-Nav",
      props: { "aria-label": "Inner" },
      children: navLinks("frame-and-nested-inner"),
    },
  ]),
];

const FAMILIES: Record<string, { root: string; fixtures: Fixture[] }> = {
  timeline: { root: "Timeline", fixtures: TIMELINE },
  nav: { root: "Nav", fixtures: NAV },
};

beforeAll(async () => {
  const css = document.createElement("style");
  css.textContent = bundleCss;
  document.head.append(css);
  injectPreviewBaseStyles(document);
  await initEngineWasm();
  await initCanvasKit();
  await loadBuiltinFontsToSkia();
  code = await buildCodeCatalogLibrary();
});

/**
 * The structural move's allowed difference (`useRenderProps`'s `data-rac=""`) taken out, and every
 * element's attributes in name order (attribute order carries no DOM meaning — the props spread
 * order of a component is not part of the contract).
 */
function normalize(html: string): string {
  const template = document.createElement("template");
  template.innerHTML = html;
  for (const element of template.content.querySelectorAll("*")) {
    element.removeAttribute("data-rac");
    const attributes = [...element.attributes]
      .map((attribute) => [attribute.name, attribute.value] as const)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    for (const [name] of attributes) element.removeAttribute(name);
    for (const [name, value] of attributes) element.setAttribute(name, value);
  }
  return template.innerHTML;
}

async function domOf(fixture: Fixture, rootType: string): Promise<string> {
  const runtime = new CatalogRuntime(
    new CatalogGraph(documentFor(fixture.tree), code),
    new CatalogStorage(indexedDB, `adr335-dom-${fixture.key}`),
  );
  const root = new CatalogCompositionRoot(
    runtime,
    createLayoutEngine(),
    PAGE,
    undefined,
    undefined,
    catalogTextMeasure,
    LOCALE,
  );
  const rootInput = [...root.canvasInputs.values()].find(
    (input) => input.parentId === "catalog:root",
  )!;
  const host = document.createElement("div");
  document.body.append(host);
  const reactRoot = createRoot(host);
  flushSync(() =>
    reactRoot.render(
      createElement(I18nProvider, {
        locale: LOCALE,
        children: renderCatalogDom(root, rootInput.id),
      }),
    ),
  );
  // (Lazy parts — the Timeline's status word — settle before the read.)
  let html = "";
  for (let attempt = 0; attempt < 40; attempt++) {
    await new Promise((resolve) => setTimeout(resolve, 50));
    const next =
      host.querySelector(`.react-aria-${rootType}`)?.outerHTML ?? "<none>";
    if (next === html && attempt > 4) break;
    html = next;
  }
  reactRoot.unmount();
  host.remove();
  return html;
}

describe("ADR-335 변경 전 · 후 DOM 대조", () => {
  for (const [family, { root, fixtures }] of Object.entries(FAMILIES)) {
    it(`${family} — DOM 이 변경 전과 같다 (data-rac 만 허용)`, async () => {
      const now: Record<string, string> = {};
      for (const fixture of fixtures)
        now[fixture.key] = await domOf(fixture, root);
      await commands.writeFile(
        `test-results/adr335-dom-${family}.json`,
        `${JSON.stringify(now, null, 1)}\n`,
      );
      const file = `${BASELINE_DIR}/${family}.json`;
      let before: Record<string, string> | undefined;
      try {
        before = JSON.parse(await commands.readFile(file));
      } catch {
        before = undefined;
      }
      // (A missing baseline is never written here — the test would pass on its own output the next
      //  run. The before arm is taken on the commit before the family moves: copy this run's
      //  `test-results/adr335-dom-<family>.json` to the baseline file by hand on that commit.)
      expect(
        before,
        `no baseline ${file} — on the commit before the move, copy test-results/adr335-dom-${family}.json`,
      ).toBeDefined();
      for (const fixture of fixtures)
        expect(normalize(now[fixture.key]!), fixture.key).toBe(
          normalize(before![fixture.key]!),
        );
      // (Every fixture drew its root.)
      for (const fixture of fixtures)
        expect(now[fixture.key], fixture.key).not.toBe("<none>");
    });
  }

  // (A mounted list, one item's record written after the first draw: the item re-renders alone —
  //  its status · marker must follow its record, not the list's first draw.)
  it("timeline — an item's status written after the draw reaches its li and marker", async () => {
    const fixture = TIMELINE[0]!;
    const runtime = new CatalogRuntime(
      new CatalogGraph(documentFor(fixture.tree), code),
      new CatalogStorage(indexedDB, "adr335-dom-incremental"),
    );
    const root = new CatalogCompositionRoot(
      runtime,
      createLayoutEngine(),
      PAGE,
      undefined,
      undefined,
      catalogTextMeasure,
      LOCALE,
    );
    const rootInput = [...root.canvasInputs.values()].find(
      (input) => input.parentId === "catalog:root",
    )!;
    const host = document.createElement("div");
    document.body.append(host);
    const reactRoot = createRoot(host);
    flushSync(() =>
      reactRoot.render(
        createElement(I18nProvider, {
          locale: LOCALE,
          children: renderCatalogDom(root, rootInput.id),
        }),
      ),
    );
    const itemNode = fixture.tree.children![1]!.id;
    const li = () =>
      [...host.querySelectorAll<HTMLElement>("li")].find((element) =>
        element.dataset.catalogId?.endsWith(`::${itemNode}`),
      )!;
    const settle = () => new Promise((resolve) => setTimeout(resolve, 300));
    await settle();
    expect(li().dataset.status).toBe("completed");
    const write = (props: Record<string, unknown>) =>
      root.execute(
        setFields({
          targets: [{ kind: "node", id: itemNode }],
          props: Object.fromEntries(
            Object.entries(props).map(([key, value]) => [key, set(value)]),
          ),
        } as never),
      );
    // (The arm re-renders the item: its label follows.)
    write({ label: "Relabeled" });
    await settle();
    expect(li().textContent).toContain("Relabeled");
    const markerBefore =
      li().querySelector<HTMLElement>(".timeline-marker")!.style.background;
    write({ status: "upcoming" });
    await settle();
    expect(li().dataset.status).toBe("upcoming");
    expect(li().textContent).toContain("Upcoming");
    expect(
      li().querySelector<HTMLElement>(".timeline-marker")!.style.background,
    ).not.toBe(markerBefore);
    reactRoot.unmount();
    host.remove();
  });
});
