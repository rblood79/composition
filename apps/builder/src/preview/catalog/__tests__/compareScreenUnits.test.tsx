import "fake-indexeddb/auto";
import { act, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { setFields } from "../../../../../../packages/shared/src/catalog/commands";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import type {
  EntryId,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { CANVAS_VIEWPORT } from "../../../../../../packages/shared/src/catalog/runtime/canvasBreakpoints";
import { catalogScreenUnitsCss } from "../../../../../../packages/shared/src/catalog/runtime/screenUnits";
import { nodeLayoutEngine } from "../../../builder/catalogRuntime/__tests__/support/nodeLayoutEngine";
import { catalogLayoutPresetCommand } from "../../../builder/catalogRuntime/layoutPreset";
import { catalogNewLayoutCommand } from "../../../builder/catalogRuntime/layouts";
import { NullLayoutEngine } from "../../../builder/catalogRuntime/nullLayoutEngine";
import { catalogPageCommands } from "../../../builder/catalogRuntime/pageSettings";
import { CatalogPreviewChannel } from "../../../builder/catalogRuntime/previewChannel";
import { newCatalogProjectDocument } from "../../../builder/catalogRuntime/project";
import { CatalogStorage } from "../../../builder/catalogRuntime/storage";
import { catalogStyleWritesOf } from "../../../builder/catalogRuntime/styleFields";
import { catalogThemeState } from "../../../builder/catalogRuntime/theme";
import { CatalogWorkspace } from "../../../builder/catalogRuntime/workspace";
import { PRESET_ORDER } from "../../../builder/panels/properties/editors/LayoutPresetSelector/presetDefinitions";
import {
  applyCatalogPreviewTheme,
  catalogPreviewRuntime,
  CatalogPreviewView,
} from "../catalogPreviewApp";
import { CatalogPreviewSession } from "../catalogPreviewSession";

/**
 * Compare Mode's iframe is as tall as the page: a `100vh` box there read the page's height, the
 * Canvas's the screen's (an app frame's Preview was 60px longer — 2026-12-31).
 */
async function open(screenUnits: boolean) {
  const library = await buildCodeCatalogLibrary();
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:compare" as EntryId<"project">,
        name: "Compare",
      }),
      library,
    ),
    new CatalogStorage(indexedDB, `compare-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1920, height: 1080 },
      autosaveSchedule: () => {},
      theme: catalogThemeState,
    },
  );
  const graph = workspace.runtime.graph;
  const project = () => {
    const entry = graph.getEntry(graph.projectId);
    if (entry?.kind !== "project") throw new Error("project");
    return entry;
  };
  const pageId = project().pageIds[0]!;
  const session: CatalogPreviewSession = new CatalogPreviewSession(library, {
    requestSnapshot: (request) =>
      channel.onPreviewMessage(structuredClone(request)),
    engine: () => new NullLayoutEngine(),
    // (The iframe's own size: a page grown past the screen.)
    viewport: { width: 1920, height: 5000 },
    theme: catalogThemeState,
    applyTheme: applyCatalogPreviewTheme,
    stateStorage: null,
    ...(screenUnits ? { root: { screenUnits: true } } : {}),
  });
  const channel: CatalogPreviewChannel = new CatalogPreviewChannel(
    workspace.runtime,
    {
      post: (message) => session.receive(structuredClone(message)),
      schedule: (flush) => flush(),
    },
  );
  const styles = async () => {
    // (A lazy part suspends the first render.)
    const view = await act(async () =>
      render(
        <CatalogPreviewView
          session={session}
          runtime={catalogPreviewRuntime(session, { show: () => {} })}
        />,
      ),
    );
    await vi.waitFor(() =>
      expect(view.container.querySelector("[style]")).not.toBeNull(),
    );
    const out = [...view.container.querySelectorAll("[style]")].map((element) =>
      element.getAttribute("style")!,
    );
    view.unmount();
    return out;
  };
  return { workspace, graph, project, pageId, channel, styles };
}

describe("Compare Mode viewport units", () => {
  it.each(PRESET_ORDER)(
    "%s: every breakpoint's lengths are of its screen",
    async (presetKey) => {
      for (const screenUnits of [true, false]) {
        const { workspace, graph, project, pageId, channel, styles } =
          await open(screenUnits);
        workspace.execute(catalogNewLayoutCommand("Layout", workspace.newId));
        const definitionId = project().definitionIds.at(
          -1,
        ) as EntryId<"definition">;
        const definition = graph.getEntry(definitionId);
        if (definition?.kind !== "definition") throw new Error("definition");
        const command = catalogLayoutPresetCommand(graph, {
          rootId: definition.templateRootId as NodeId,
          presetKey,
          mode: "rearrange",
          newId: workspace.newId,
        });
        if (command) workspace.execute(command);
        workspace.execute(
          catalogPageCommands.layout(pageId, definitionId, workspace.newId)!,
        );
        channel.onReady();
        let units = 0;
        for (const breakpoint of ["desktop", "tablet", "mobile"] as const) {
          channel.setView(pageId, breakpoint);
          const all = await styles();
          expect(all.length).toBeGreaterThan(0);
          const left = all.filter((style) => /\d(vh|vw)\b/.test(style));
          units += left.length;
          if (screenUnits) expect(left).toEqual([]);
          if (screenUnits && presetKey === "app-shell")
            expect(all.join()).toContain(
              `height: ${CANVAS_VIEWPORT[breakpoint].height}px`,
            );
        }
        if (!screenUnits && presetKey === "app-shell")
          expect(units).toBeGreaterThan(0);
        workspace.dispose();
      }
    },
  );

  it("a page body's `%` and `vh` sizes are of the screen, as the Canvas frame's", async () => {
    const { workspace, graph, pageId, channel, styles } = await open(true);
    const page = graph.getEntry(pageId);
    const body = (page?.kind === "page" ? page.children[0] : "") as NodeId;
    channel.onReady();
    channel.setView(pageId, "desktop");
    for (const [style, css, frame] of [
      [{ height: "50vh" }, "height: 540px", 540],
      [{ height: "50%" }, "height: 540px", 540],
      [{ height: "auto", minHeight: "120%" }, "min-height: 1296px", 1296],
    ] as const) {
      workspace.execute(
        setFields({
          targets: [{ kind: "node", id: body }],
          ...catalogStyleWritesOf(style),
        }),
      );
      expect((await styles())[0]).toContain(css);
      expect(workspace.root.pageFrameRects().get(pageId)!.height).toBe(frame);
    }
    workspace.dispose();
  });

  it("reads every viewport unit and leaves names and urls as they are", () => {
    const style = {
      width: "calc(100% - 10vw)",
      height: "50dvh",
      minHeight: "-5svh",
      maxWidth: "min(500px, 90VMIN)",
      gridTemplateColumns: "minmax(10vmax, 1fr) auto",
      gridTemplateAreas: '"a 5vh"',
      backgroundImage: 'url("5vh.png")',
      color: "var(--size-5vh)",
      flexGrow: 1,
    };
    const screen = { width: 1000, height: 500 };
    catalogScreenUnitsCss(style, screen, false);
    expect(style).toEqual({
      width: "calc(100% - 100px)",
      height: "250px",
      minHeight: "-25px",
      maxWidth: "min(500px, 450px)",
      gridTemplateColumns: "minmax(100px, 1fr) auto",
      gridTemplateAreas: '"a 5vh"',
      backgroundImage: 'url("5vh.png")',
      color: "var(--size-5vh)",
      flexGrow: 1,
    });
  });
});
