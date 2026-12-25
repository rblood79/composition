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

const sample = (name: "simple" | "form") =>
  JSON.parse(
    readFileSync(
      resolve(import.meta.dirname, `../__tests__/fixtures/adr353/${name}.json`),
      "utf8",
    ),
  );

/** A sample with a second page (`#/two`) holding one Gantt. */
function twoPages(name: "simple" | "form" = "simple"): string {
  const file = sample(name);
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
async function mountApp(
  planMissesUnits: boolean,
  name: "simple" | "form" = "simple",
) {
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
  const text = twoPages(name);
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

  // §7.2 — what the visitor typed and where they are: the same as in a tab that missed nothing.
  it("keeps the typed values and the path over the recovery", async () => {
    const visit = async (planMissesUnits: boolean) => {
      location.hash = "";
      const app = await mountApp(planMissesUnits, "form");
      const { act } = await import("react");
      const fields = () => ({
        texts: [
          ...app.host.querySelectorAll<HTMLInputElement>(
            'input:not([type="checkbox"]):not([type="hidden"]), textarea',
          ),
        ].map((input) => input.value),
        checked: [
          ...app.host.querySelectorAll<HTMLInputElement>(
            'input[type="checkbox"]',
          ),
        ].map((input) => input.checked),
      });
      const typed = app.host.querySelector<HTMLInputElement>(
        'input:not([type="checkbox"]):not([type="hidden"])',
      )!;
      const box = app.host.querySelector<HTMLInputElement>(
        'input[type="checkbox"]',
      )!;
      await act(async () => {
        // (React reads a typed value from the native setter's `input` event)
        Object.getOwnPropertyDescriptor(
          HTMLInputElement.prototype,
          "value",
        )!.set!.call(typed, "kept@example.com");
        typed.dispatchEvent(new Event("input", { bubbles: true }));
        box.click();
      });
      const before = fields();
      await app.go("#/two");
      await app.settle(() => expect(app.host.textContent).toContain("Today"));
      const there = location.hash;
      await app.go("#/");
      await app.settle(() =>
        expect(app.host.querySelector("input")).not.toBeNull(),
      );
      const seen = {
        before,
        there,
        after: fields(),
        requests: app.requests.length,
        missed: app.problems.some((text) => /not installed/.test(text)),
      };
      await app.unmount();
      return seen;
    };
    const control = await visit(false);
    const recovered = await visit(true);
    // (the control keeps what was typed — else the comparison says nothing)
    expect(control.after.texts).toContain("kept@example.com");
    expect(control.missed).toBe(false);
    expect(recovered.missed).toBe(true);
    expect({ ...recovered, missed: false }).toEqual(control);
  }, 180_000);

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

// §7.2 · G5 — a miss in a mounted view that has been used: the whole data arrives and the same
// session is drawn again. What the visitor did stays, and nothing is sent again.
describe("a Publish tab that lacks a unit after the visitor used the page", () => {
  it("keeps the sort · the typed value and sends no request again", async () => {
    const visit = async (miss: boolean) => {
      vi.resetModules();
      const text = readFileSync(
        resolve(
          import.meta.dirname,
          "../__tests__/fixtures/adr353/interactive.json",
        ),
        "utf8",
      );
      vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
      const sent: string[] = [];
      vi.stubGlobal("fetch", async (url: unknown, init?: RequestInit) => {
        const href = String(url);
        if (!href.startsWith("https://api.example.test"))
          return new Response(text, { status: 200 });
        sent.push(`${init?.method ?? "GET"} ${href} ${String(init?.body)}`);
        return new Response("{}", {
          headers: { "content-type": "application/json" },
        });
      });
      const problems: string[] = [];
      const record = (...parts: unknown[]) =>
        problems.push(parts.map(String).join(" "));
      vi.spyOn(console, "error").mockImplementation(record);
      vi.spyOn(console, "warn").mockImplementation(record);
      const { act } = await import("react");
      const { createRoot } = await import("react-dom/client");
      const { App } = await import("../App");
      const slots =
        await import("../../../../packages/shared/src/catalog/scope/featureSlots");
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
      const button = () =>
        [...host.querySelectorAll("button")].find((element) =>
          element.textContent!.includes("Button"),
        )!;
      const header = () =>
        [...host.querySelectorAll<HTMLElement>('[role="columnheader"]')].find(
          (element) => element.hasAttribute("aria-sort"),
        )!;
      await settle(() => expect(host.textContent).toContain("Bora"));
      const input = host.querySelector<HTMLInputElement>(
        'input:not([type="checkbox"]):not([type="hidden"])',
      )!;
      await act(async () => {
        Object.getOwnPropertyDescriptor(
          HTMLInputElement.prototype,
          "value",
        )!.set!.call(input, "kept");
        input.dispatchEvent(new Event("input", { bubbles: true }));
      });
      await act(async () => header().click());
      await act(async () => button().click());
      await settle(() => expect(sent).toHaveLength(1));
      const state = () => ({
        sort: header().getAttribute("aria-sort"),
        rows: [...host.querySelectorAll('[role="row"]')].map(
          (row) => row.textContent,
        ),
        typed: host.querySelector<HTMLInputElement>(
          'input:not([type="checkbox"]):not([type="hidden"])',
        )!.value,
      });
      const before = state();
      if (miss) {
        let absent = 0;
        while (slots.featureModuleInstalled(absent)) absent += 1;
        await act(async () => {
          expect(() => slots.featureExport(absent, 0)()).toThrow(
            /not installed/,
          );
        });
        // The view is drawn again once the whole data and every unit are in — a state read before
        // that compares nothing.
        await settle(() => expect(input.isConnected).toBe(false));
      }
      await act(async () => {
        await new Promise((done) => setTimeout(done, 50));
      });
      const after = state();
      const sentAfterRecovery = [...sent];
      // (the page still works: one press, one more request)
      await act(async () => button().click());
      await settle(() => expect(sent).toHaveLength(2));
      const seen = { before, after, sentAfterRecovery, sent: [...sent] };
      const warned = problems.some((line) => /not installed/.test(line));
      await act(async () => root.unmount());
      host.remove();
      sessionStorage.clear();
      vi.restoreAllMocks();
      return { seen, warned };
    };
    const control = await visit(false);
    const recovered = await visit(true);
    // (the control holds a sort and the typed value — else the comparison says nothing)
    expect(control.seen.before.sort).toBe("ascending");
    expect(control.seen.before.typed).toBe("kept");
    expect(control.warned).toBe(false);
    expect(recovered.warned).toBe(true);
    expect(recovered.seen).toEqual(control.seen);
    expect(control.seen.after).toEqual(control.seen.before);
  }, 180_000);
});
