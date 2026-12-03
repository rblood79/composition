// @vitest-environment jsdom
import "fake-indexeddb/auto";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "@/i18n";
import { CatalogGraph } from "../../../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  EntryId,
  EntryKind,
  NodeEntry,
  NodeId,
} from "../../../../../../../../packages/shared/src/catalog/document/types";
import { insertNodes } from "../../../../../../../../packages/shared/src/catalog/commands";
import { newCatalogProjectDocument } from "../../../../catalogRuntime/project";
import { CatalogStorage } from "../../../../catalogRuntime/storage";
import { CatalogWorkspace } from "../../../../catalogRuntime/workspace";
import { nodeLayoutEngine } from "../../../../catalogRuntime/__tests__/support/nodeLayoutEngine";
import { absoluteLayout } from "../../../../catalogRuntime/__tests__/absoluteLayoutFixture";
import { ContextMenuProvider } from "../../../../components/overlay/contextMenu";
import { CatalogActionBar } from "../CatalogActionBar";

/**
 * ADR-330 Phase 2: the bar keeps its buttons across a selection change that leaves the same
 * buttons. A press must still act on the selection shown now — Duplicate after P → Q duplicates
 * Q, Group after {P, Q} → {Q, R} groups Q and R — and one undo puts the document back.
 */
const PROJECT = "project:project:bar-live" as EntryId<"project">;
const BODY = "project:node:home-body" as NodeId;
const id = (name: string) => `project:node:${name}` as NodeId;
const placed = (name: string, x: number, y: number): NodeEntry => ({
  kind: "node",
  id: id(name),
  definitionId: "lib:definition:type-frame",
  children: [],
  props: {},
  visual: {},
  sizing: {
    width: { kind: "set", value: 40 },
    height: { kind: "set", value: 20 },
  },
  descendantOverrides: [],
  layout: absoluteLayout(x, y),
});

let workspace: CatalogWorkspace | undefined;

beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});

afterEach(() => {
  cleanup();
  workspace?.dispose();
  workspace = undefined;
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

async function open() {
  const opened = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({ projectId: PROJECT, name: "Bar" }),
      await buildCodeCatalogLibrary(),
    ),
    new CatalogStorage(indexedDB, `adr330-bar-live-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1920, height: 1080 },
      autosaveSchedule: () => {},
    },
  );
  workspace = opened;
  let next = 0;
  opened.execute(
    insertNodes({
      parent: { kind: "node", id: BODY },
      entries: [
        placed("p", 10, 10),
        placed("q", 100, 60),
        placed("r", 200, 90),
      ],
      rootIds: [id("p"), id("q"), id("r")],
      newId: <K extends EntryKind>(kind: K) =>
        `project:${kind}:l${++next}` as EntryId<K>,
    }),
  );
  const record = (name: string) => opened.root.recordsOfSource(id(name))[0];
  const select = (...names: string[]) =>
    act(() => opened.selectRecords(names.map(record)));
  const body = () => {
    const entry = opened.runtime.graph.getEntry(BODY);
    if (entry?.kind !== "node") throw new Error("Body missing");
    return entry.children;
  };
  const childrenOf = (node: NodeId) => {
    const entry = opened.runtime.graph.getEntry(node);
    return entry?.kind === "node" ? entry.children : [];
  };
  const openMenu = vi.fn();
  const canvas = document.createElement("div");
  canvas.className = "canvas-container";
  canvas.setAttribute("data-canvas-container", "true");
  document.body.appendChild(canvas);
  render(
    <I18nProvider initialLocale="en-US">
      <ContextMenuProvider>
        <div className="workspace-overlay">
          <CatalogActionBar workspace={opened} openMenu={openMenu} />
        </div>
      </ContextMenuProvider>
    </I18nProvider>,
  );
  return { workspace: opened, select, body, childrenOf, openMenu };
}

describe("ADR-330 action bar keeps buttons, acts on the live selection", () => {
  it("Duplicate after P → Q duplicates Q; one undo restores", async () => {
    const { workspace, select, body, childrenOf } = await open();
    select("p");
    const button = screen.getByRole("button", { name: "Duplicate" });
    select("q");
    expect(screen.getByRole("button", { name: "Duplicate" })).toBe(button);
    const before = body();
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Duplicate" }));
    });
    const after = body();
    expect(after).toHaveLength(before.length + 1);
    const copy = after.find((child) => !before.includes(child));
    // The copy sits right after its source: Q, not P.
    expect(after.indexOf(copy!)).toBe(after.indexOf(id("q")) + 1);
    expect(childrenOf(copy!)).toEqual([]);
    act(() => workspace.undo());
    expect(body()).toEqual(before);
  });

  it("Group after {P, Q} → {Q, R} groups Q and R; one undo restores", async () => {
    const { workspace, select, body, childrenOf } = await open();
    select("p", "q");
    const button = screen.getByRole("button", { name: "Group" });
    select("q", "r");
    expect(screen.getByRole("button", { name: "Group" })).toBe(button);
    const before = body();
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Group" }));
    });
    const after = body();
    expect(after).toContain(id("p"));
    expect(after).not.toContain(id("q"));
    expect(after).not.toContain(id("r"));
    const group = after.find((child) => !before.includes(child));
    expect(childrenOf(group!)).toEqual([id("q"), id("r")]);
    act(() => workspace.undo());
    expect(body()).toEqual(before);
  });

  it("⋯ after P → Q opens the context menu (built over the live selection)", async () => {
    const { select, openMenu } = await open();
    select("p");
    select("q");
    fireEvent.click(screen.getByRole("button", { name: "More actions" }));
    expect(openMenu).toHaveBeenCalledTimes(1);
  });
});
