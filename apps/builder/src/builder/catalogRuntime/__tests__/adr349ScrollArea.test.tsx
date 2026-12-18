// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { act, render } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { insertNodes } from "../../../../../../packages/shared/src/catalog/commands";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import type {
  EntryId,
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { renderCatalogDom } from "../domBinding";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

const body = "project:node:home-body" as NodeId;
const area = "project:node:area" as NodeId;
const frame = (id: NodeId, overflow: string): NodeEntry => ({
  kind: "node",
  id,
  definitionId: "lib:definition:type-frame",
  children: [],
  props: {
    elementType: { kind: "set", value: "section" },
    followScrollBottom: { kind: "set", value: true },
    showScrollEdges: { kind: "set", value: true },
  },
  visual: { overflow: { kind: "set", value: overflow } },
  sizing: {},
  descendantOverrides: [],
});

it("an authored Frame tracks growth at the bottom and keeps a middle reader in place", async () => {
  const ordinary = "project:node:ordinary" as NodeId;
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:adr349-scroll" as EntryId<"project">,
        name: "Scroll area",
      }),
      await buildCodeCatalogLibrary(),
    ),
    new CatalogStorage(indexedDB, "adr349-scroll"),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1200, height: 800 },
      autosaveSchedule: () => {},
    },
  );
  try {
    workspace.execute(
      insertNodes({
        parent: { kind: "node", id: body },
        entries: [frame(area, "scroll"), frame(ordinary, "hidden")],
        rootIds: [area, ordinary],
        newId: workspace.newId,
      }),
    );
    const root = workspace.root;
    const view = render(
      <>
        {[area, ordinary].map((id) =>
          renderCatalogDom(root, root.recordsOfSource(id)[0]!),
        )}
      </>,
    );
    const [scrollport, clipped] =
      view.container.querySelectorAll<HTMLElement>("section");
    expect(scrollport.tabIndex).toBe(0);
    expect(clipped.hasAttribute("tabindex")).toBe(false);
    let height = 200;
    Object.defineProperties(scrollport, {
      clientHeight: { value: 100 },
      scrollHeight: { get: () => height },
    });
    const settle = async () =>
      act(async () => {
        await new Promise<void>((resolve) =>
          requestAnimationFrame(() => resolve()),
        );
      });
    act(() => {
      window.dispatchEvent(new Event("resize"));
    });
    await settle();
    expect(scrollport.style.maskImage).toMatch(/transparent 100%/);

    scrollport.scrollTop = 100;
    act(() => {
      scrollport.dispatchEvent(new Event("scroll"));
    });
    height = 300;
    act(() => {
      window.dispatchEvent(new Event("resize"));
    });
    await settle();
    expect(scrollport.scrollTop).toBe(200);
    expect(scrollport.style.maskImage).toMatch(/transparent 0.*black 100%/);

    scrollport.scrollTop = 40;
    act(() => {
      scrollport.dispatchEvent(new Event("scroll"));
    });
    height = 400;
    act(() => {
      window.dispatchEvent(new Event("resize"));
    });
    await settle();
    expect(scrollport.scrollTop).toBe(40);
    expect(scrollport.style.maskImage).toMatch(
      /transparent 0.*transparent 100%/,
    );

    scrollport.scrollTop = 300;
    act(() => {
      scrollport.dispatchEvent(new Event("scroll"));
    });
    height = 500;
    scrollport.scrollTop = 100;
    act(() => {
      scrollport.dispatchEvent(new Event("scroll"));
    });
    await settle();
    expect(scrollport.scrollTop).toBe(100);

    const removals = vi.spyOn(scrollport, "removeEventListener");
    view.unmount();
    expect(removals).toHaveBeenCalledWith("scroll", expect.any(Function));
    removals.mockRestore();
  } finally {
    workspace.dispose();
  }
});
