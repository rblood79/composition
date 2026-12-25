// @vitest-environment jsdom
/**
 * ADR-353 Phase 3 · G2 · G5 — a Publish tab that installed only a document's definition data draws
 * what the whole install draws, and takes the whole data when its scope cannot be had.
 *
 * Two module graphs. The reference (this file's static imports) reads the build-time rule table and
 * the generated origin library — the Builder's graph. The Publish graph (`publishGraph()`) reads the
 * two seams' Publish bodies, empty until the app installs what the build shipped: the data is made
 * here by the build's own generator and served to the app's `fetch` as JSON, with the bundle sizes
 * the build writes (gzip).
 *
 * A rule row that was not installed throws when read — a bundle that misses what a drawing reads
 * fails here.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { gzipSync } from "node:zlib";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { prepareDesignSystemLibrary } from "../../../../packages/shared/src/catalog/designSystem/library";
// (the built-in set's stored form — written over the whole default table: read here, in the
//  reference graph. A Publish tab receives a set as data, shipped with the site.)
import { SHADCN_DESIGN_SYSTEM } from "../../../../packages/shared/src/catalog/designSystem/shadcn";
import {
  LIBRARY_CONTRACT_VERSION,
  type CatalogDocument,
  type CatalogLibrary,
} from "../../../../packages/shared/src/catalog/document/types";
import { CatalogPreviewSession } from "../../../../packages/shared/src/catalog/runtime/catalogPreviewSession";
import { renderCatalogDom } from "../../../../packages/shared/src/catalog/runtime/domBinding.runtime";
import "../../../../packages/shared/src/catalog/runtime/domFullInstall";
import { NullLayoutEngine } from "../../../../packages/shared/src/catalog/runtime/nullLayoutEngine";
import { catalogThemeState } from "../../../../packages/shared/src/catalog/runtime/theme";
import {
  generatePublishDefinitionData,
  type PublishDefinitionData,
} from "../../../../packages/shared/src/catalog/scope/publishDefinitionData";

const BASE = "https://definitions.test/";
const CONFIG = "__COMPOSITION_DEFINITION_DATA__";
const PROJECT = "project:project:defs";

const sample = (name: string) =>
  readFileSync(
    resolve(import.meta.dirname, "fixtures/adr353", `${name}.json`),
    "utf8",
  );

/** A project whose one page holds one node of `definitionId` (with `props` written on it). */
function documentOf(
  definitionId: string,
  props: Readonly<Record<string, unknown>> = {},
): CatalogDocument {
  const entries = [
    {
      kind: "project",
      id: PROJECT,
      name: "Defs",
      pageIds: ["project:page:home"],
      definitionIds: [],
      overrideIds: [],
      themeIds: [],
      tokenIds: [],
      stateVariableIds: [],
      interactionIds: [],
      assetIds: [],
    },
    {
      kind: "page",
      id: "project:page:home",
      route: "/",
      name: "Home",
      children: ["project:node:body"],
    },
    {
      kind: "node",
      id: "project:node:body",
      definitionId: "lib:definition:type-body",
      children: ["project:node:one"],
      props: {},
      visual: {},
      sizing: {},
      descendantOverrides: [],
    },
    {
      kind: "node",
      id: "project:node:one",
      definitionId,
      children: [],
      props: Object.fromEntries(
        Object.entries(props).map(([key, value]) => [
          key,
          { kind: "set", value },
        ]),
      ),
      visual: {},
      sizing: {},
      descendantOverrides: [],
    },
  ];
  return {
    format: "composition-catalog",
    schemaVersion: 1,
    libraryContractVersion: LIBRARY_CONTRACT_VERSION,
    revision: 0,
    projectId: PROJECT,
    rootId: PROJECT,
    entries: Object.fromEntries(entries.map((entry) => [entry.id, entry])),
  } as unknown as CatalogDocument;
}

interface DrawTools {
  CatalogPreviewSession: typeof CatalogPreviewSession;
  renderCatalogDom: typeof renderCatalogDom;
  NullLayoutEngine: typeof NullLayoutEngine;
  catalogThemeState: typeof catalogThemeState;
  renderToStaticMarkup: typeof renderToStaticMarkup;
}

/** The page of `document` drawn with `library` — or why it could not be. */
function draw(
  tools: DrawTools,
  document: CatalogDocument,
  library: CatalogLibrary,
): string {
  const session = new tools.CatalogPreviewSession(library, {
    requestSnapshot: () => {},
    engine: () => new tools.NullLayoutEngine(),
    viewport: { width: 1280, height: 800 },
    locale: "en-US",
    theme: tools.catalogThemeState,
    applyTheme: () => {},
    standalone: true,
  });
  try {
    const receipt = session.receive({
      type: "CATALOG_SNAPSHOT",
      version: 1,
      projectId: document.projectId,
      revision: document.revision,
      document,
    });
    if (receipt.kind !== "snapshot") return "refused";
    const { root, pageRecord } = session;
    if (!root || !pageRecord) return "no page";
    return tools.renderToStaticMarkup(
      tools.renderCatalogDom(root, pageRecord, { slotMode: "page" }),
    );
  } catch (error) {
    // (a part that cannot stand alone throws with the whole install too — the two are compared)
    return `threw:${error instanceof Error ? error.message : String(error)}`;
  } finally {
    session.dispose();
  }
}

const REFERENCE: DrawTools = {
  CatalogPreviewSession,
  renderCatalogDom,
  NullLayoutEngine,
  catalogThemeState,
  renderToStaticMarkup,
};

let data: PublishDefinitionData;
let files: Map<string, string>;
let wholeLibrary: CatalogLibrary;
/** Addresses the app asked for, and the ones answered with an error. */
let requested: string[];
let failing: Set<string>;
/** What `/manifest.json` answers when the app itself opens a project. */
let projectText: string | undefined;

beforeAll(async () => {
  wholeLibrary = await prepareDesignSystemLibrary();
  data = await generatePublishDefinitionData();
  // (as the build ships it: one JSON file per bundle, the table told each bundle's compressed size)
  files = new Map();
  const table = { ...data.table, bundles: [...data.table.bundles] };
  data.table.ids.forEach((id, index) => {
    const bundle = data.bundles[`lib:definition:${id}`];
    if (!bundle) return;
    const text = JSON.stringify(bundle);
    files.set(`${BASE}${index}.json`, text);
    table.bundles[index] = gzipSync(text, { level: 9 }).length;
  });
  files.set(
    `${BASE}scope.json`,
    JSON.stringify({ table, lists: data.lists, core: data.core }),
  );
}, 180_000);

afterEach(() => {
  vi.unstubAllGlobals();
  sessionStorage.clear();
  projectText = undefined;
});

/** The sample `name` with `change` applied to its parsed file. */
function sampleWith(
  name: string,
  change: (file: {
    document: { projectId: string; entries: Record<string, any> };
    [key: string]: unknown;
  }) => void,
): string {
  const file = JSON.parse(sample(name));
  change(file);
  return JSON.stringify(file);
}

/** `<App />` of `graph` mounted, its first screen drawn (the project is `projectText`). */
async function mountApp(graph: Awaited<ReturnType<typeof publishGraph>>) {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const { act } = await import("react");
  const { createRoot } = await import("react-dom/client");
  const { App } = await import("../App");
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  await act(async () => root.render(<App />));
  const settle = (check: () => void) =>
    vi.waitFor(
      async () => {
        await act(async () => {});
        check();
      },
      { timeout: 30_000 },
    );
  await settle(() =>
    expect(host.querySelector(".react-aria-Body")).not.toBeNull(),
  );
  void graph;
  return {
    host,
    act,
    settle,
    unmount: async () => {
      await act(async () => root.unmount());
      host.remove();
    },
  };
}

const SEAMS = [
  "../../../../packages/shared/src/catalog/designSystem/defaultRuleTableSource",
  "../../../../packages/shared/src/catalog/document/originLibrarySource",
] as const;

/** A Publish tab: the seams' Publish bodies, the build's data behind `fetch`. */
async function publishGraph() {
  vi.resetModules();
  vi.doMock(
    SEAMS[0],
    () =>
      import("../../../../packages/shared/src/catalog/scope/scopedRuleTableSource"),
  );
  vi.doMock(
    SEAMS[1],
    () =>
      import("../../../../packages/shared/src/catalog/scope/scopedOriginLibrarySource"),
  );
  requested = [];
  failing = new Set();
  delete (globalThis as { __compositionDefinitionRequests?: unknown })
    .__compositionDefinitionRequests;
  vi.stubGlobal(CONFIG, { base: BASE, wholeBytes: 77_000 });
  vi.stubGlobal("fetch", async (url: string) => {
    // (the project file the app opens by itself — not a definition data request)
    if (String(url).endsWith("/manifest.json"))
      return new Response(projectText ?? "", {
        status: projectText === undefined ? 404 : 200,
      });
    requested.push(url);
    const body = failing.has(url) ? undefined : files.get(url);
    return body === undefined
      ? new Response("no", { status: 500 })
      : new Response(body, { status: 200 });
  });
  if (process.env.ADR353_LOAD_READS) {
    // (diagnosis: a row read while the modules load — before anything is installed)
    const early =
      await import("../../../../packages/shared/src/catalog/scope/scopedRuleTableSource");
    early.setRuleRowMissHandler((type) =>
      console.log(
        `LOADREAD ${type}: ${(new Error().stack ?? "")
          .split("\n")
          .slice(3, 8)
          .map((line) =>
            line
              .trim()
              .replace(/^at /, "")
              .replace(/\(?.*\/packages\/shared\/src\//, "(")
              .replace(/\(?.*\/node_modules\//, "(nm/"),
          )
          .join(" < ")}`,
      ),
    );
    early.declareRuleRows(data.table.ruleNames);
  }
  await import("../../../../packages/shared/src/catalog/runtime/domFullInstall");
  const tools: DrawTools = {
    ...(await import("../../../../packages/shared/src/catalog/runtime/catalogPreviewSession")),
    ...(await import("../../../../packages/shared/src/catalog/runtime/domBinding.runtime")),
    ...(await import("../../../../packages/shared/src/catalog/runtime/nullLayoutEngine")),
    ...(await import("../../../../packages/shared/src/catalog/runtime/theme")),
    ...(await import("react-dom/server")),
  };
  return {
    tools,
    project: await import("../catalogProject"),
    open: await import("../openProject"),
    definitions: await import("../definitionData"),
    library:
      await import("../../../../packages/shared/src/catalog/designSystem/library"),
    rules:
      await import("../../../../packages/shared/src/catalog/scope/scopedRuleTableSource"),
    set: await import("../../../../packages/shared/src/catalog/designSystem/spectrum2"),
  };
}

/**
 * The sample `name` drawn by a new whole-install graph. (Not this file's own: what a tab draws also
 * depends on what it drew before — a SideNavPanel's content is kept per element id — and a Publish
 * tab is compared with a tab that drew the same things, nothing else.)
 */
async function wholeMarkupOf(text: string): Promise<string> {
  vi.resetModules();
  for (const seam of SEAMS) vi.doUnmock(seam);
  await import("../../../../packages/shared/src/catalog/runtime/domFullInstall");
  const tools: DrawTools = {
    ...(await import("../../../../packages/shared/src/catalog/runtime/catalogPreviewSession")),
    ...(await import("../../../../packages/shared/src/catalog/runtime/domBinding.runtime")),
    ...(await import("../../../../packages/shared/src/catalog/runtime/nullLayoutEngine")),
    ...(await import("../../../../packages/shared/src/catalog/runtime/theme")),
    ...(await import("react-dom/server")),
  };
  const project = await import("../catalogProject");
  const library = await (
    await import("../../../../packages/shared/src/catalog/designSystem/library")
  ).prepareDesignSystemLibrary();
  const loaded = project.loadedCatalogContent(
    (await project.readCatalogProjectText(text)).content,
    library,
  );
  try {
    return draw(tools, loaded.document, library);
  } finally {
    loaded.dispose();
  }
}

const installedRows = (graph: Awaited<ReturnType<typeof publishGraph>>) =>
  Object.keys(graph.set.SPECTRUM2_DESIGN_SYSTEM.table);

describe("a Publish tab with a document's definition data (ADR-353 Phase 3)", () => {
  it("every library definition alone — and under each of its prop choices — draws the same with the core and its bundle", async () => {
    const graph = await publishGraph();
    const origins =
      await import("../../../../packages/shared/src/catalog/scope/scopedOriginLibrarySource");
    const different: string[] = [];
    let definitions = 0;
    let variants = 0;
    for (const definition of wholeLibrary.definitions.values()) {
      const id = definition.id;
      const choices: Readonly<Record<string, unknown>>[] = [{}];
      for (const [prop, values] of Object.entries(definition.propChoices ?? {}))
        for (const value of values) choices.push({ [prop]: value });
      for (const [prop, type] of Object.entries(definition.accepts))
        if (type === "boolean") choices.push({ [prop]: true });
      // (one install per definition: its prop choices name no other definition)
      graph.rules.resetScopedRuleTableForTest();
      origins.resetScopedOriginLibraryForTest();
      const scope = await graph.definitions.installDocumentDefinitions(
        documentOf(id),
      );
      if (!scope) throw new Error(`${id}: no scope was made`);
      const library = await graph.library.buildDesignSystemLibrary(
        graph.set.SPECTRUM2_DESIGN_SYSTEM,
        scope,
      );
      definitions += 1;
      for (const props of choices) {
        const document = documentOf(id, props);
        variants += 1;
        const scopedMarkup = draw(graph.tools, document, library);
        if (scopedMarkup !== draw(REFERENCE, document, wholeLibrary))
          different.push(
            `${id} ${JSON.stringify(props)}${scopedMarkup.startsWith("threw:") ? ` — ${scopedMarkup.slice(0, 120)}` : ""}`,
          );
      }
    }
    expect(different).toEqual([]);
    // (vacuity guards — the whole library was drawn, choice by choice, from a table that held only
    //  part of it)
    expect(definitions).toBe(wholeLibrary.definitions.size);
    expect(definitions).toBeGreaterThan(400);
    expect(variants).toBeGreaterThan(definitions * 2);
    expect(installedRows(graph).length).toBeLessThan(
      data.table.ruleNames.length / 2,
    );
  }, 900_000);

  it("the simple · form samples open with their own data, the full palette with the whole", async () => {
    for (const [name, scoped] of [
      ["simple", true],
      ["form", true],
      ["full-palette", false],
    ] as const) {
      const text = sample(name);
      const whole = await wholeMarkupOf(text);
      const graph = await publishGraph();
      const opened = await graph.open.openCatalogProject(
        await graph.project.readCatalogProjectText(text),
        () => false,
      );
      try {
        expect(opened.recovered, name).toBeUndefined();
        const scopedMarkup = draw(
          graph.tools,
          opened.loaded.document,
          opened.library,
        );
        if (process.env.ADR353_DEBUG && scopedMarkup !== whole) {
          const digest = (library: CatalogLibrary) =>
            JSON.stringify({
              d: [...library.definitions].sort(([a], [b]) => (a < b ? -1 : 1)),
              t: [...library.templates].sort(([a], [b]) => (a < b ? -1 : 1)),
              r: library.rules,
            });
          const a = digest(opened.library);
          const b = digest(wholeLibrary);
          let k = 0;
          while (k < a.length && a[k] === b[k]) k += 1;
          console.log(
            `LIB ${name} same=${a === b} revision ${opened.library.revision} / ${wholeLibrary.revision} first diff @${k}: ${a.slice(Math.max(0, k - 120), k + 160)} ||| ${b.slice(Math.max(0, k - 120), k + 160)}`,
          );
          let at = 0;
          while (at < whole.length && whole[at] === scopedMarkup[at]) at += 1;
          console.log(
            `DIFF ${name} @${at}/${whole.length}/${scopedMarkup.length}\n  whole : ${whole.slice(Math.max(0, at - 200), at + 240)}\n  scoped: ${scopedMarkup.slice(Math.max(0, at - 200), at + 240)}`,
          );
        }
        expect(scopedMarkup === whole, name).toBe(true);
        const rows = installedRows(graph).length;
        if (scoped) {
          expect(requested[0], name).toBe(`${BASE}scope.json`);
          expect(requested.length, name).toBeGreaterThan(1);
          expect(rows, name).toBeLessThan(data.table.ruleNames.length);
          expect(opened.library.definitions.size, name).toBeLessThan(
            wholeLibrary.definitions.size,
          );
        } else {
          // (it names more definitions than a scoped load takes: no data file is asked for)
          expect(requested, name).toEqual([]);
          expect(rows, name).toBe(data.table.ruleNames.length);
          expect(opened.library.definitions.size, name).toBe(
            wholeLibrary.definitions.size,
          );
        }
      } finally {
        opened.loaded.dispose();
      }
    }
  }, 600_000);

  it("a document whose bundles weigh more than the whole data takes the whole data", async () => {
    const graph = await publishGraph();
    // (the build's own number is the whole chunk's size — here: smaller than any bundle)
    vi.stubGlobal(CONFIG, { base: BASE, wholeBytes: 1 });
    const opened = await graph.open.openCatalogProject(
      await graph.project.readCatalogProjectText(sample("form")),
      () => false,
    );
    try {
      expect(opened.recovered).toBeUndefined();
      // (the table was read to know — no bundle was asked for)
      expect(requested).toEqual([`${BASE}scope.json`]);
      expect(installedRows(graph).length).toBe(data.table.ruleNames.length);
      expect(opened.library.definitions.size).toBe(
        wholeLibrary.definitions.size,
      );
    } finally {
      opened.loaded.dispose();
    }
  }, 300_000);

  it("a data file that cannot be had: the whole data, once — or the failure with the fallback off", async () => {
    const text = sample("form");
    const whole = await wholeMarkupOf(text);
    for (const broken of ["scope.json", "bundle"] as const) {
      const graph = await publishGraph();
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      try {
        if (broken === "scope.json") failing.add(`${BASE}scope.json`);
        else
          for (const url of files.keys())
            if (!url.endsWith("scope.json")) failing.add(url);
        const opened = await graph.open.openCatalogProject(
          await graph.project.readCatalogProjectText(text),
          () => false,
        );
        expect(opened.recovered?.stage, broken).toBe("scope");
        expect(opened.library.definitions.size, broken).toBe(
          wholeLibrary.definitions.size,
        );
        expect(
          draw(graph.tools, opened.loaded.document, opened.library),
          broken,
        ).toBe(whole);
        opened.loaded.dispose();
        // (what the tab holds now is the whole data: the next file asks for nothing)
        requested.length = 0;
        const next = await graph.open.openCatalogProject(
          await graph.project.readCatalogProjectText(sample("simple")),
          () => false,
        );
        expect(requested, broken).toEqual([]);
        next.loaded.dispose();
      } finally {
        warn.mockRestore();
      }
    }
    const graph = await publishGraph();
    failing.add(`${BASE}scope.json`);
    vi.stubGlobal("__compositionScopeRecovery", false);
    await expect(
      graph.open.openCatalogProject(
        await graph.project.readCatalogProjectText(text),
        () => false,
      ),
    ).rejects.toThrow("DEFINITION_DATA_HTTP_500");
  }, 600_000);

  // A built-in set has no entry of its own in the document: a theme names it and the file ships it.
  // Its checks and its final table read every row of the default table — a table with only the
  // document's rows refused a sound set, and the site was drawn with the default set.
  it("a site drawn with another design system set takes the whole data — and is drawn with its set", async () => {
    projectText = sampleWith("simple", (file) => {
      for (const entry of Object.values(file.document.entries))
        if (entry.kind === "theme") entry.preset.designSystem = "shadcn";
      file.designSystem = {
        definition: SHADCN_DESIGN_SYSTEM,
        revision: 1,
        css: "",
      };
    });
    const graph = await publishGraph();
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const app = await mountApp(graph);
    try {
      const { activeDesignSystem } =
        await import("../../../../packages/shared/src/catalog/designSystem/active");
      await app.settle(() => expect(activeDesignSystem().id).toBe("shadcn"));
      expect(requested).toEqual([]);
      expect(installedRows(graph).length).toBe(data.table.ruleNames.length);
      // (no refusal of the set · no missing row — whatever else the tab logs)
      const logged = errors.mock.calls.map((call) =>
        call.map(String).join(" "),
      );
      if (process.env.ADR353_DEBUG)
        console.log(
          "LOGGED",
          logged.map((line) => line.slice(0, 200)),
        );
      expect(
        logged.filter((line) => /design system|not installed/.test(line)),
      ).toEqual([]);
      expect(app.host.querySelector("[role=alert]")).toBeNull();
    } finally {
      await app.unmount();
      errors.mockRestore();
    }
    // (the same answer from the file alone — what the boot module asks before the app runs)
    const requests = await import("../definitionRequests");
    const file = JSON.parse(projectText) as {
      document: unknown;
      designSystem?: unknown;
    };
    expect(requests.mayInstallScoped(file.document)).toBe(false);
    expect(
      requests.mayInstallScoped(JSON.parse(sample("simple")).document, true),
    ).toBe(false);
    expect(
      requests.mayInstallScoped(JSON.parse(sample("simple")).document),
    ).toBe(true);
  }, 300_000);

  it("a set read over a table that holds only a document's rows is a missing row — never a smaller check", async () => {
    const graph = await publishGraph();
    const opened = await graph.open.openCatalogProject(
      await graph.project.readCatalogProjectText(sample("simple")),
      () => false,
    );
    opened.loaded.dispose();
    const { hydrateDesignSystem } =
      await import("../../../../packages/shared/src/catalog/designSystem/hydrate");
    const missed: string[] = [];
    graph.rules.setRuleRowMissHandler((type) => missed.push(type));
    expect(() => hydrateDesignSystem(SHADCN_DESIGN_SYSTEM)).toThrow(
      /is not installed/,
    );
    expect(missed).toEqual(["* (hydrateDesignSystem)"]);
    // (with the whole data the same set is sound — nothing read from the partial table was kept)
    await graph.definitions.installWholeDefinitionData();
    const hydrated = hydrateDesignSystem(SHADCN_DESIGN_SYSTEM, { revision: 1 });
    expect(hydrated.ok ? [] : hydrated.rejections).toEqual([]);
  }, 300_000);

  // The toast region is the app's, not a definition of the document: its rule row arrives with
  // every scoped document (`CATALOG_SHELL_RULES`). Without it the first toast — a rule's, or the
  // notice of any failed Do — replaced the whole page with the error screen.
  it("a toast is shown in a scoped tab — the page stays", async () => {
    const button = "project:node:QhgM6s9eUeypDWnj2KZ20T";
    projectText = sampleWith("simple", (file) => {
      const id = "project:interaction:saved";
      file.document.entries[id] = {
        kind: "interaction",
        id,
        ownerId: button,
        trigger: "onPress",
        actions: [{ opcode: "toast", message: "Saved in a scoped tab" }],
      };
      file.document.entries[file.document.projectId].interactionIds = [id];
    });
    const graph = await publishGraph();
    const app = await mountApp(graph);
    try {
      expect(requested[0]).toBe(`${BASE}scope.json`);
      expect(installedRows(graph).length).toBeLessThan(
        data.table.ruleNames.length,
      );
      const { catalogToastEdge } =
        await import("../../../../packages/shared/src/catalog/document/toastChrome");
      expect(catalogToastEdge()).toEqual(
        (
          await import("../../../../packages/shared/src/catalog/scope/wholeDefinitionData")
        ).COMPONENT_RULES_TABLE.Toast!.sizes!.M!.toastEdge,
      );
      const target = app.host.querySelector<HTMLElement>(
        `[data-catalog-id*="${button}"]`,
      );
      expect(target).not.toBeNull();
      await app.act(async () => target!.click());
      await app.settle(() =>
        expect(document.body.textContent).toContain("Saved in a scoped tab"),
      );
      expect(app.host.querySelector(".react-aria-Body")).not.toBeNull();
      expect(app.host.querySelector("[role=alert]")).toBeNull();
    } finally {
      await app.unmount();
    }
  }, 300_000);

  // 결정 4 · 8 — a row the scope did not install, read by a mounted view: the whole data is installed
  // and the same session is drawn again (its path · values stay; no rule runs twice), the tab's next
  // load is whole.
  it("a missing row in a mounted view: the whole data, and the same page drawn again", async () => {
    projectText = sample("simple");
    const graph = await publishGraph();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const app = await mountApp(graph);
    try {
      const before = installedRows(graph).length;
      expect(before).toBeLessThan(data.table.ruleNames.length);
      const table = graph.set.SPECTRUM2_DESIGN_SYSTEM
        .table as unknown as Record<string, unknown>;
      expect(() => table.Gantt).toThrow(/Gantt is not installed/);
      await app.settle(() =>
        expect(installedRows(graph).length).toBe(data.table.ruleNames.length),
      );
      expect(sessionStorage.getItem("composition:definitions:whole")).toBe("1");
      await app.settle(() =>
        expect(app.host.querySelector(".react-aria-Body")).not.toBeNull(),
      );
      expect(app.host.querySelector("[role=alert]")).toBeNull();
      expect(app.host.textContent).toContain("Button");
    } finally {
      await app.unmount();
      warn.mockRestore();
    }
  }, 300_000);

  it("a tab marked after a missing row opens its next file with the whole data", async () => {
    const graph = await publishGraph();
    const text = sample("simple");
    const first = await graph.open.openCatalogProject(
      await graph.project.readCatalogProjectText(text),
      () => false,
    );
    first.loaded.dispose();
    expect(requested.length).toBeGreaterThan(0);
    // (a row the scope did not install is read: the handler the app sets marks the tab)
    const missed: string[] = [];
    graph.rules.setRuleRowMissHandler((type) => {
      missed.push(type);
      graph.definitions.markWholeNextLoad();
    });
    const table = graph.set.SPECTRUM2_DESIGN_SYSTEM.table as unknown as Record<
      string,
      unknown
    >;
    expect(() => table.Gantt).toThrow(/the rule row of Gantt is not installed/);
    expect(missed).toEqual(["Gantt"]);
    // (the same tab reloaded: another module graph, the same sessionStorage)
    const reloaded = await publishGraph();
    const next = await reloaded.open.openCatalogProject(
      await reloaded.project.readCatalogProjectText(text),
      () => false,
    );
    expect(requested).toEqual([]);
    expect(installedRows(reloaded).length).toBe(data.table.ruleNames.length);
    expect(next.library.definitions.size).toBe(wholeLibrary.definitions.size);
    next.loaded.dispose();
  }, 300_000);
});
