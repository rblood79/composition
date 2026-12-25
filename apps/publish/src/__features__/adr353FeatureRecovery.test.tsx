// @vitest-environment jsdom
/**
 * ADR-353 Phase 4 · G5 — the app meets a function of a unit it did not install while it fills a page
 * (breakdown §7.2): every unit arrives, the failed fill runs again and the page is what a tab that
 * had installed them shows. With the fallback off the miss is visible.
 *
 * The miss is made by the plan: the app is told this document installs no unit. The second page is
 * 500 px tall, so it is built as a shell and filled when it is shown.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

const sample = () =>
  JSON.parse(
    readFileSync(
      resolve(import.meta.dirname, "../__tests__/fixtures/adr353/simple.json"),
      "utf8",
    ),
  );

/** The simple sample with a second page (`#/two`) holding one Gantt. */
function twoPages(): string {
  const file = sample();
  const entries = file.document.entries as Record<string, any>;
  const project = Object.values(entries).find(
    (entry) => entry.kind === "project",
  )!;
  const node = (id: string, definitionId: string, extra: object) => ({
    kind: "node",
    id,
    definitionId,
    children: [],
    props: {},
    visual: {},
    sizing: {},
    descendantOverrides: [],
    ...extra,
  });
  project.pageIds.push("project:page:two");
  entries["project:page:two"] = {
    kind: "page",
    id: "project:page:two",
    route: "/two",
    name: "Two",
    children: ["project:node:two-body"],
  };
  entries["project:node:two-body"] = node(
    "project:node:two-body",
    "lib:definition:type-body",
    {
      children: ["project:node:two-gantt"],
      sizing: { height: { kind: "set", value: 500 } },
    },
  );
  entries["project:node:two-gantt"] = node(
    "project:node:two-gantt",
    "lib:definition:origin-component-gantt",
    {},
  );
  return JSON.stringify(file);
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.doUnmock("../featureInstall");
  delete (globalThis as { __compositionScopeRecovery?: boolean })
    .__compositionScopeRecovery;
  location.hash = "";
  sessionStorage.clear();
  document.body.innerHTML = "";
});

/** `<App />` of a new module graph, its first page drawn. */
async function mountApp(planMissesUnits: boolean) {
  vi.resetModules();
  const planned: string[][] = [];
  if (planMissesUnits)
    vi.doMock("../featureInstall", async (original) => {
      const actual = await original<typeof import("../featureInstall")>();
      return {
        ...actual,
        documentFeatureUnits: (...args: [unknown, readonly string[]]) => {
          planned.push(actual.documentFeatureUnits(...args));
          return [];
        },
      };
    });
  const text = twoPages();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  /** Requests for the project file (nothing else is fetched here). */
  const requests: string[] = [];
  vi.stubGlobal("fetch", async (url: string) => {
    requests.push(String(url));
    return new Response(text, { status: 200 });
  });
  const problems: string[] = [];
  const record = (...parts: unknown[]) =>
    problems.push(parts.map(String).join(" "));
  vi.spyOn(console, "error").mockImplementation(record);
  vi.spyOn(console, "warn").mockImplementation(record);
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
  return {
    host,
    problems,
    planned,
    requests,
    settle,
    go: async (hash: string) => {
      await act(async () => {
        location.hash = hash;
        window.dispatchEvent(new HashChangeEvent("hashchange"));
      });
    },
    unmount: async () => {
      await act(async () => root.unmount());
      host.remove();
      vi.restoreAllMocks();
    },
  };
}

/** The second page's drawing, without the ids React makes per tree. */
const drawing = (host: HTMLElement) => ({
  records: [...host.querySelectorAll("[data-catalog-id]")].map((element) =>
    element.getAttribute("data-catalog-id"),
  ),
  text: host.querySelector(".react-aria-Body")!.textContent,
});

describe("a Publish tab that lacks a unit while it fills a page (ADR-353 결정 8 (나))", () => {
  it("installs every unit, fills the page again and shows what a tab with the units shows", async () => {
    const control = await mountApp(false);
    await control.go("#/two");
    await control.settle(() =>
      expect(control.host.textContent).toContain("Today"),
    );
    const expected = drawing(control.host);
    await control.unmount();
    location.hash = "";

    const app = await mountApp(true);
    // (the plan would have installed the data unit: the document holds a Gantt)
    expect(app.planned.at(-1)).toContain("data");
    await app.go("#/two");
    await app.settle(() => expect(drawing(app.host)).toEqual(expected));
    expect(
      app.problems.some((text) =>
        /feature module \d+ was not installed/.test(text),
      ),
    ).toBe(true);
    // (the same session is filled — the file is not opened again)
    expect(app.requests).toHaveLength(1);
    expect(app.host.querySelector('[role="alert"].publish-error')).toBeNull();
    expect(
      app.problems.filter((text) => /LAYOUT_UNRECOVERABLE/.test(text)),
    ).toEqual([]);
    await app.unmount();
  }, 120_000);

  it("with the fallback off the miss is not hidden", async () => {
    (
      globalThis as { __compositionScopeRecovery?: boolean }
    ).__compositionScopeRecovery = false;
    const app = await mountApp(true);
    await app.go("#/two");
    await app.settle(() =>
      expect(app.problems.some((text) => /not installed/.test(text))).toBe(
        true,
      ),
    );
    expect(app.host.textContent).not.toContain("Today");
    await app.unmount();
  }, 120_000);
});
