// @vitest-environment jsdom
/**
 * ADR-353 Phase 2 · G5 — Publish installs the DOM families of the document it opens, and recovers when
 * a drawing asks for one that is not installed.
 *
 * Each test starts from an empty registry (`vi.resetModules()` — the suite's setup installs every family
 * into the module instances it loaded; these tests load their own).
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const sample = (name: string) =>
  readFileSync(
    resolve(import.meta.dirname, "fixtures/adr353", `${name}.json`),
    "utf8",
  );

/** The modules of one fresh registry. */
async function fresh() {
  vi.resetModules();
  const [
    families,
    state,
    project,
    open,
    sessions,
    engine,
    theme,
    dom,
    boundary,
    errors,
  ] = await Promise.all([
    import("../../../../packages/shared/src/catalog/runtime/domFamilies"),
    import("../../../../packages/shared/src/catalog/runtime/domFamilyState"),
    import("../catalogProject"),
    import("../openProject"),
    import("../../../../packages/shared/src/catalog/runtime/catalogPreviewSession"),
    import("../../../../packages/shared/src/catalog/runtime/nullLayoutEngine"),
    import("../../../../packages/shared/src/catalog/runtime/theme"),
    import("../../../../packages/shared/src/catalog/runtime/domBinding.runtime"),
    import("../../../../packages/shared/src/catalog/runtime/domFamilyBoundary"),
    import("../PublishErrorBoundary"),
  ]);
  const installed = () =>
    (families.CATALOG_DOM_FAMILY_NAMES as readonly string[]).filter((name) =>
      state.catalogDomFamilyInstalled(name),
    );
  /** The page of an opened project, as an element (drawn when rendered). */
  const pageOf = (opened: {
    loaded: { document: { projectId: string; revision: number } };
    library: unknown;
  }) => {
    const session = new sessions.CatalogPreviewSession(opened.library, {
      requestSnapshot: () => {},
      engine: () => new engine.NullLayoutEngine(),
      viewport: { width: 1280, height: 800 },
      locale: "en-US",
      theme: theme.catalogThemeState,
      applyTheme: () => {},
      standalone: true,
    });
    session.receive({
      type: "CATALOG_SNAPSHOT",
      version: 1,
      projectId: opened.loaded.document.projectId,
      revision: opened.loaded.document.revision,
      document: opened.loaded.document,
    });
    const Page = () =>
      dom.renderCatalogDom(session.root, session.pageRecord, {
        slotMode: "page",
      }) as ReactNode;
    return Page;
  };
  return {
    families,
    state,
    project,
    open,
    installed,
    pageOf,
    boundary,
    errors,
  };
}

const scope = globalThis as { __compositionScopeRecovery?: boolean };
let host: HTMLElement;
let root: Root;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  delete scope.__compositionScopeRecovery;
  vi.doUnmock("../../../../packages/shared/src/catalog/scope/requiredSet");
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("opening a file installs its document's DOM families", () => {
  it("exactly the document's — and a second file adds to what the tab received", async () => {
    const { project, open, installed } = await fresh();
    expect(installed()).toEqual([]);
    const simple = await open.openCatalogProject(
      await project.readCatalogProjectText(sample("simple")),
      () => false,
    );
    expect(installed()).toEqual(
      open.documentDomFamilies(simple.loaded.document, simple.library),
    );
    expect(installed()).toEqual(["button"]);
    const form = await open.openCatalogProject(
      await project.readCatalogProjectText(sample("form")),
      () => false,
    );
    const formFamilies = open.documentDomFamilies(
      form.loaded.document,
      form.library,
    );
    expect(installed()).toEqual(formFamilies);
    expect(formFamilies).toContain("button");
    expect(formFamilies.length).toBeGreaterThan(5);
  }, 120_000);

  it("a load another replaced installs nothing", async () => {
    const { project, open, installed } = await fresh();
    await open
      .openCatalogProject(
        await project.readCatalogProjectText(sample("simple")),
        () => true,
      )
      .catch(() => {});
    expect(installed()).toEqual([]);
  }, 120_000);

  // The families come over the network: a file opened meanwhile must not be laid over by this load.
  it("a load replaced while its families were on the way ends there and releases its file", async () => {
    const { project, open, installed } = await fresh();
    const validated = project.loadedCatalogContent;
    let released = 0;
    vi.spyOn(project, "loadedCatalogContent").mockImplementation(
      (...args: Parameters<typeof validated>) => {
        const loaded = validated(...args);
        const dispose = loaded.dispose;
        return {
          ...loaded,
          dispose: () => {
            released += 1;
            dispose();
          },
        };
      },
    );
    // (replaced once its families landed — not before: the validation and the install both ran)
    await expect(
      open.openCatalogProject(
        await project.readCatalogProjectText(sample("simple")),
        () => installed().length > 0,
      ),
    ).rejects.toThrow("SCOPED_LOAD_SUPERSEDED");
    expect(installed()).toEqual(["button"]);
    expect(released).toBe(1);
  }, 120_000);

  it("a failed plan installs every family once; with the fallback off it is the failure", async () => {
    vi.resetModules();
    vi.doMock(
      "../../../../packages/shared/src/catalog/scope/requiredSet",
      () => ({
        requiredSetOf: () => {
          throw new Error("PLAN_FAILED");
        },
      }),
    );
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    {
      const [families, state, project, open] = await Promise.all([
        import("../../../../packages/shared/src/catalog/runtime/domFamilies"),
        import("../../../../packages/shared/src/catalog/runtime/domFamilyState"),
        import("../catalogProject"),
        import("../openProject"),
      ]);
      await open.openCatalogProject(
        await project.readCatalogProjectText(sample("simple")),
        () => false,
      );
      expect(
        (families.CATALOG_DOM_FAMILY_NAMES as readonly string[]).every((name) =>
          state.catalogDomFamilyInstalled(name),
        ),
      ).toBe(true);
      // (one for the families, one for the feature units — each falls back once, ADR-353 Phase 4)
      expect(
        warn.mock.calls.filter(([text]) => /DOM families/.test(String(text))),
      ).toHaveLength(1);
      expect(warn).toHaveBeenCalledTimes(2);
    }
    vi.resetModules();
    scope.__compositionScopeRecovery = false;
    {
      const [project, open] = await Promise.all([
        import("../catalogProject"),
        import("../openProject"),
      ]);
      await expect(
        open.openCatalogProject(
          await project.readCatalogProjectText(sample("simple")),
          () => false,
        ),
      ).rejects.toThrow("PLAN_FAILED");
    }
  }, 120_000);
});

describe("a drawing that asks for a family that is not installed (결정 8 (나))", () => {
  it("installs it and draws the same records again — the same DOM as with every family", async () => {
    // The whole install's markup, from its own registry.
    const whole = await fresh();
    const openedWhole = await whole.open.openCatalogProject(
      await whole.project.readCatalogProjectText(sample("form")),
      () => false,
    );
    const WholePage = whole.pageOf(openedWhole);
    const expected = renderToStaticMarkup(<WholePage />);

    // A registry that received nothing: the library is opened, the families are not installed.
    const { project, open, installed, pageOf, boundary } = await fresh();
    const raw = await project.readCatalogProjectText(sample("form"));
    const opened = await open
      .openCatalogProject(raw, () => true)
      .then(
        () => undefined,
        () => undefined,
      );
    expect(opened).toBeUndefined();
    expect(installed()).toEqual([]);
    const library = await (
      await import("../../../../packages/shared/src/catalog/designSystem/library")
    ).prepareDesignSystemLibrary();
    const loaded = project.loadedCatalogContent(
      raw.content,
      library,
      raw.assets,
    );
    const Page = pageOf({ loaded, library });
    const recovered: string[] = [];
    boundary.installCatalogDomRecovery((recovery: { family: string }) =>
      recovered.push(recovery.family),
    );
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    await act(async () =>
      root.render(
        <boundary.CatalogDomFamilyBoundary>
          <Page />
        </boundary.CatalogDomFamilyBoundary>,
      ),
    );
    await vi.waitFor(
      () => expect(host.querySelector("[data-catalog-id]")).not.toBeNull(),
      { timeout: 20_000 },
    );
    // (one family per miss, each once — the document's own, none besides)
    expect(recovered.length).toBeGreaterThan(0);
    expect(new Set(recovered).size).toBe(recovered.length);
    expect(
      recovered.every((family) =>
        open.documentDomFamilies(loaded.document, library).includes(family),
      ),
    ).toBe(true);
    const Again = pageOf({ loaded, library });
    expect(renderToStaticMarkup(<Again />)).toBe(expected);
    quiet.mockRestore();
  }, 180_000);

  // 결정 8 (나) — 「기존 root 와 입력 요소는 유지한다」: what is already drawn is hidden while the family
  // is on its way, not removed — the same elements come back.
  it("what is drawn stays mounted while the family is on its way", async () => {
    const { project, open, pageOf, boundary } = await fresh();
    const simple = await open.openCatalogProject(
      await project.readCatalogProjectText(sample("simple")),
      () => false,
    );
    const raw = await project.readCatalogProjectText(sample("form"));
    const form = {
      loaded: project.loadedCatalogContent(
        raw.content,
        simple.library,
        raw.assets,
      ),
      library: simple.library,
    };
    const Simple = pageOf(simple);
    const Form = pageOf(form);
    const recovered: string[] = [];
    boundary.installCatalogDomRecovery((recovery: { family: string }) =>
      recovered.push(recovery.family),
    );
    const Both = ({ withForm }: { withForm: boolean }) => (
      <boundary.CatalogDomFamilyBoundary>
        <Simple />
        {withForm && <Form />}
      </boundary.CatalogDomFamilyBoundary>
    );
    await act(async () => root.render(<Both withForm={false} />));
    const button = host.querySelector("button")!;
    expect(button).not.toBeNull();
    expect(recovered).toEqual([]);
    const hidden = (element: Element) => {
      for (
        let at: Element | null = element;
        at && at !== host;
        at = at.parentElement
      )
        if ((at as HTMLElement).style.display === "none") return true;
      return false;
    };
    // (a synchronous update, as a record's change is: the form's families are not installed)
    act(() => root.render(<Both withForm />));
    expect(host.contains(button)).toBe(true);
    expect(hidden(button)).toBe(true);
    expect(host.querySelector("input")).toBeNull();
    await vi.waitFor(() => expect(host.querySelector("input")).not.toBeNull(), {
      timeout: 20_000,
    });
    expect(recovered.length).toBeGreaterThan(0);
    // The simple page's Button is the element it was — shown again.
    expect(host.querySelector("button")).toBe(button);
    expect(hidden(button)).toBe(false);
  }, 180_000);

  it("a family that cannot be received is the error — asked for once", async () => {
    const { project, pageOf, boundary, errors, families } = await fresh();
    const raw = await project.readCatalogProjectText(sample("simple"));
    const library = await (
      await import("../../../../packages/shared/src/catalog/designSystem/library")
    ).prepareDesignSystemLibrary();
    const loaded = project.loadedCatalogContent(
      raw.content,
      library,
      raw.assets,
    );
    const Page = pageOf({ loaded, library });
    let requests = 0;
    vi.spyOn(families.CATALOG_DOM_FAMILY_LOADERS, "button").mockImplementation(
      () => {
        requests += 1;
        return Promise.reject(new Error("FAMILY_REQUEST_FAILED"));
      },
    );
    boundary.installCatalogDomRecovery();
    const seen: Error[] = [];
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    await act(async () =>
      root.render(
        <errors.PublishErrorBoundary
          fallback={(error: Error) => {
            seen.push(error);
            return <p>failed</p>;
          }}
        >
          <boundary.CatalogDomFamilyBoundary>
            <Page />
          </boundary.CatalogDomFamilyBoundary>
        </errors.PublishErrorBoundary>,
      ),
    );
    await vi.waitFor(() => expect(host.textContent).toBe("failed"), {
      timeout: 20_000,
    });
    expect(seen[0]?.message).toBe("FAMILY_REQUEST_FAILED");
    expect(requests).toBe(1);
    // Opening a file again is a new attempt (`openCatalogProject` turns the recovery on each time):
    // the family is asked for once more, and this time it arrives.
    vi.mocked(families.CATALOG_DOM_FAMILY_LOADERS.button).mockRestore();
    boundary.installCatalogDomRecovery();
    await act(async () => root.unmount());
    root = createRoot(host);
    await act(async () =>
      root.render(
        <boundary.CatalogDomFamilyBoundary>
          <Page />
        </boundary.CatalogDomFamilyBoundary>,
      ),
    );
    await vi.waitFor(
      () => expect(host.querySelector("button")).not.toBeNull(),
      { timeout: 20_000 },
    );
    quiet.mockRestore();
  }, 120_000);

  it("with recovery off the miss is the error", async () => {
    const { project, pageOf, boundary, errors, state } = await fresh();
    const raw = await project.readCatalogProjectText(sample("simple"));
    const library = await (
      await import("../../../../packages/shared/src/catalog/designSystem/library")
    ).prepareDesignSystemLibrary();
    const loaded = project.loadedCatalogContent(
      raw.content,
      library,
      raw.assets,
    );
    const Page = pageOf({ loaded, library });
    const seen: Error[] = [];
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    await act(async () =>
      root.render(
        <errors.PublishErrorBoundary
          fallback={(error: Error) => {
            seen.push(error);
            return <p>failed</p>;
          }}
        >
          <boundary.CatalogDomFamilyBoundary>
            <Page />
          </boundary.CatalogDomFamilyBoundary>
        </errors.PublishErrorBoundary>,
      ),
    );
    expect(host.textContent).toBe("failed");
    expect(seen[0]).toBeInstanceOf(state.CatalogDomNotInstalledError);
    quiet.mockRestore();
  }, 120_000);
});

describe("the boot module", () => {
  it("hints the families the sample files install", async () => {
    const { project, open } = await fresh();
    const [{ catalogDomFamilyHintsOf }, { CATALOG_DOM_FAMILY_HINTS }, lib] =
      await Promise.all([
        import("../../../../packages/shared/src/catalog/scope/domFamilyHints"),
        import("../../../../packages/shared/src/catalog/scope/generated/domFamilyHints"),
        import("../../../../packages/shared/src/catalog/designSystem/library"),
      ]);
    const library = await lib.prepareDesignSystemLibrary();
    for (const name of ["simple", "form", "full-palette"]) {
      const text = sample(name);
      const raw = await project.readCatalogProjectText(text);
      const { document } = project.loadedCatalogContent(
        raw.content,
        library,
        raw.assets,
      );
      expect(
        catalogDomFamilyHintsOf(text, CATALOG_DOM_FAMILY_HINTS),
        name,
      ).toEqual(open.documentDomFamilies(document, library));
    }
  }, 120_000);

  it("reads the request the entry HTML started and imports nothing of the app", async () => {
    const [{ CATALOG_PROJECT_REQUEST_KEY }, { BOOT_PROJECT_REQUEST_KEY }] =
      await Promise.all([import("../catalogProject"), import("../boot")]);
    expect(BOOT_PROJECT_REQUEST_KEY).toBe(CATALOG_PROJECT_REQUEST_KEY);
    const importsOf = (file: string) =>
      [
        ...readFileSync(resolve(import.meta.dirname, file), "utf8").matchAll(
          /from "([^"]+)";/g,
        ),
      ]
        .map((match) => match[1]!.split("/").slice(-2).join("/"))
        .sort();
    expect(importsOf("../boot.ts")).toEqual([
      "./definitionRequests",
      "./featureInstall",
      "./projectParts",
      "runtime/domFamilies",
      "scope/domFamilyHints",
    ]);
    // (ADR-353 Phase 4 — the feature units' loaders and what decides them, nothing they install)
    expect(importsOf("../featureInstall.ts")).toEqual([
      "scope/featureNeeds",
      "scope/featureUnits",
      "scope/requiredSet",
    ]);
    // (ADR-353 Phase 3 — the definition data's requests: the table's reader, no library)
    expect(importsOf("../definitionRequests.ts")).toEqual([
      "designSystem/defaultId",
      "scope/definitionDataTypes",
      "scope/definitionGroups",
      "scope/libraryScope",
      "scope/requiredSet",
    ]);
  });

  it("starts the hinted families' requests from the early response — a copy, the app reads its own", async () => {
    vi.resetModules();
    const text = sample("simple");
    const response = new Response(text, { status: 200 });
    (
      globalThis as {
        __compositionProjectRequest?: {
          url: string;
          response: Promise<Response>;
        };
      }
    ).__compositionProjectRequest = {
      url: "https://example.test/manifest.json",
      response: Promise.resolve(response),
    };
    try {
      const state =
        await import("../../../../packages/shared/src/catalog/runtime/domFamilyState");
      await import("../boot");
      // (the import of the family is what the boot starts — it does not install)
      await vi.waitFor(() => expect(response.bodyUsed).toBe(false));
      expect(state.catalogDomFamilyInstalled("button")).toBe(false);
      expect(await response.text()).toBe(text);
    } finally {
      delete (globalThis as { __compositionProjectRequest?: unknown })
        .__compositionProjectRequest;
    }
  });
});
