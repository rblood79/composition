// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import {
  moveNodes,
  setFields,
} from "../../../../../../packages/shared/src/catalog/commands";
import { designSystemGeneratedSheets } from "../../../../../../packages/shared/src/catalog/designSystem/css";
import { SPECTRUM2_DESIGN_SYSTEM } from "../../../../../../packages/shared/src/catalog/designSystem/spectrum2";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import type {
  EntryId,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { resolveNestingViolation } from "../../../../../../packages/shared/src/catalog/nesting/nestingRules";
import { childPositions } from "../../../../../../packages/shared/src/catalog/resolution/positions";
import { getPaletteItems } from "../../panels/components/paletteItems";
import { renderCatalogDom } from "../domBinding";
import { catalogNamedAt } from "../frameName";
import { catalogPaletteInsertPlan } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

it("inserts the authored Carousel track, slide slots and RAC controls across consumers", async () => {
  const graph = new CatalogGraph(
    newCatalogProjectDocument({
      projectId: "project:project:adr349-carousel" as EntryId<"project">,
      name: "Carousel",
    }),
    await buildCodeCatalogLibrary(),
  );
  const workspace = new CatalogWorkspace(
    graph,
    new CatalogStorage(indexedDB, "adr349-carousel"),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1200, height: 800 },
      autosaveSchedule: () => {},
    },
  );
  const palette = getPaletteItems().find((item) => item.type === "Carousel");
  expect(palette).toBeDefined();
  const plan = catalogPaletteInsertPlan(
    {
      graph,
      records: workspace.root.domInputs,
      selection: () => [],
      itemOfRecord: (id) => workspace.itemOfRecord(id),
      pageContent: () => ({
        kind: "node",
        id: "project:node:home-body" as NodeId,
      }),
      newId: workspace.newId,
    },
    "Carousel",
  );
  expect(plan.command).toBeDefined();
  if (!plan.command) throw new Error("Carousel placement is unavailable");
  workspace.execute(plan.command);

  const root = workspace.root;
  const carousel = [...root.canvasInputs.values()].find(
    (record) => root.typeOf(record) === "Carousel",
  )!;
  const tracks = [...root.canvasInputs.values()].filter(
    (record) => root.typeOf(record) === "CarouselTrack",
  );
  expect(tracks).toHaveLength(1);
  const slideIds = tracks[0]!.children;
  expect(slideIds).toHaveLength(3);
  expect(slideIds.map((id) => root.typeOf(root.canvasInputs.get(id)!))).toEqual(
    ["CarouselSlide", "CarouselSlide", "CarouselSlide"],
  );
  expect(
    resolveNestingViolation({
      parentType: "frame",
      childType: "CarouselSlide",
    }),
  ).toBeTruthy();
  expect(
    resolveNestingViolation({
      parentType: "CarouselTrack",
      childType: "CarouselSlide",
      ancestorTypes: ["Carousel"],
    }),
  ).toBeNull();

  const host = document.createElement("div");
  document.body.append(host);
  const react = createRoot(host);
  try {
    await act(async () => react.render(renderCatalogDom(root, carousel.id)));
    const track = host.querySelector(".react-aria-CarouselTrack");
    expect(track).not.toBeNull();
    expect(
      [...track!.children].map((slide) =>
        slide.getAttribute("data-catalog-id"),
      ),
    ).toEqual(slideIds);
    const controls = [...host.querySelectorAll("button")];
    expect(controls.map((button) => button.textContent)).toEqual([
      "Previous",
      "Next",
    ]);
    expect(controls[0]!.disabled).toBe(true);

    const slide = root.canvasInputs.get(slideIds[2]!)!;
    const trackId = tracks[0]!.sourceId as NodeId;
    await act(async () => {
      workspace.execute(
        moveNodes({
          ids: [slide.sourceId as NodeId],
          parent: { kind: "node", id: trackId },
          index: 0,
          newId: workspace.newId,
        }),
      );
    });
    const order = () => [...track!.children].map((child) => child.textContent);
    expect(order()).toEqual(["Slide 3", "Slide 1", "Slide 2"]);
    await act(async () => {
      workspace.undo();
    });
    expect(order()).toEqual(["Slide 1", "Slide 2", "Slide 3"]);
    await act(async () => {
      workspace.redo();
    });
    expect(order()).toEqual(["Slide 3", "Slide 1", "Slide 2"]);

    expect(
      [...host.firstElementChild!.children].map((child) =>
        child.getAttribute("data-catalog-id"),
      ),
    ).toEqual(root.canvasInputs.get(carousel.id)?.children);
    const target = { kind: "node" as const, id: carousel.sourceId as NodeId };
    await act(async () => {
      workspace.execute(
        setFields({
          targets: [target],
          props: {
            orientation: { kind: "set", value: "vertical" },
            align: { kind: "set", value: "center" },
            slidesPerPage: { kind: "set", value: 2 },
            loop: { kind: "set", value: true },
            defaultPage: { kind: "set", value: 2 },
          },
        }),
      );
    });
    expect(host.firstElementChild?.getAttribute("data-orientation")).toBe(
      "vertical",
    );
    expect((track as HTMLElement).style.scrollSnapType).toBe("y mandatory");
    expect(
      (track?.firstElementChild as HTMLElement).style.scrollSnapAlign,
    ).toBe("center");
    const projected = root.canvasInputs.get(tracks[0]!.id)!;
    expect(projected.fillLayout).toMatchObject({
      flexDirection: "column",
      height: "160px",
    });
    expect(
      root.canvasInputs.get(projected.children[0]!)?.fillLayout?.height,
    ).toBe("50%");
    await act(async () => {
      workspace.execute(
        setFields({
          targets: [target],
          props: { autoSlidesPerPage: { kind: "set", value: true } },
        }),
      );
    });
    expect(
      root.canvasInputs.get(projected.children[0]!)?.fillLayout?.height,
    ).toBeUndefined();
    const viewport = track as HTMLElement;
    const scrollTo = vi.fn(({ left }: ScrollToOptions) => {
      viewport.scrollLeft = left!;
      viewport.dispatchEvent(new Event("scroll"));
    });
    Object.defineProperties(viewport, {
      clientWidth: { value: 100 },
      scrollWidth: { value: 300 },
      scrollTo: { value: scrollTo },
    });
    [...viewport.children].forEach((child, index) => {
      child.getBoundingClientRect = () =>
        new DOMRect(index * 100 - viewport.scrollLeft, 0, 100, 128);
    });
    await act(async () => {
      workspace.execute(
        setFields({
          targets: [target],
          props: {
            orientation: { kind: "set", value: "horizontal" },
            defaultPage: { kind: "set", value: 1 },
            showIndicators: { kind: "set", value: true },
            showProgress: { kind: "set", value: true },
            defaultPlaying: { kind: "set", value: true },
          },
        }),
      );
    });
    expect(scrollTo).toHaveBeenLastCalledWith({ left: 0, behavior: "instant" });
    const carouselChildren = () =>
      workspace.readModel.childRows(workspace.positionOfRecord(carousel.id)!);
    const control = (name: string) =>
      carouselChildren().find(
        (child) => catalogNamedAt(graph, child.target) === name,
      );
    const pages = control("Page Indicators")!;
    const autoplay = control("Auto Play")!;
    expect(pages).toBeDefined();
    expect(autoplay).toBeDefined();
    const progress = control("Progress")!;
    expect(progress).toBeDefined();
    for (const part of [pages, autoplay, progress]) {
      expect(root.canvasInputs.has(part.identity)).toBe(true);
      expect(workspace.itemOfRecord(part.identity)?.target).toEqual(
        part.target,
      );
      expect(
        host.querySelector(`[data-catalog-id="${part.identity}"]`),
      ).toBeTruthy();
    }
    const progressBar = host.querySelector<HTMLElement>(
      '[role="progressbar"]',
    )!;
    expect(progressBar.getAttribute("aria-valuenow")).toBe("0");
    expect(progressBar.getAttribute("aria-label")).toBe("Slide progress");
    const progressFill = progressBar.querySelector<HTMLElement>(".fill")!;
    expect(progressFill.style.width).toContain("var(--carousel-progress, 0)");
    expect(progressFill.style.transitionProperty).toBe("none");
    await act(async () => {
      viewport.scrollLeft = 50;
      viewport.dispatchEvent(new Event("scroll"));
    });
    expect(
      (host.firstElementChild as HTMLElement).style.getPropertyValue(
        "--carousel-progress",
      ),
    ).toBe("0.25");
    expect(progressBar.getAttribute("aria-valuenow")).toBe("0");
    await act(async () => viewport.dispatchEvent(new Event("scrollend")));
    expect(progressBar.getAttribute("aria-valuenow")).toBe("25");
    const pageButtons = root.canvasInputs.get(pages.identity)!.children;
    expect(
      pageButtons.map((id) => root.canvasInputs.get(id)?.props._carouselPage),
    ).toEqual([1, 2, 3]);
    const [template] = workspace.readModel.childRows(pages);
    for (const id of pageButtons) {
      expect(workspace.itemOfRecord(id)?.target).toEqual(template?.target);
    }
    const toggle = host.querySelector<HTMLButtonElement>(
      `[data-catalog-id="${autoplay.identity}"]`,
    )!;
    expect(toggle.textContent).toBe("Pause");
    await act(async () => toggle.click());
    expect(toggle.textContent).toBe("Play");
    const indicators = [
      ...host.querySelectorAll<HTMLButtonElement>(
        'div[aria-label="Carousel pages"] > button',
      ),
    ];
    expect(
      indicators.map((button) => button.getAttribute("aria-label")),
    ).toEqual(["Page 1", "Page 2", "Page 3"]);
    expect(indicators[0]?.getAttribute("aria-current")).toBe("page");
    await act(async () => {
      indicators[2]!.click();
      viewport.dispatchEvent(new Event("scrollend"));
    });
    expect(viewport.scrollLeft).toBe(200);
    expect(progressBar.getAttribute("aria-valuenow")).toBe("100");
    expect(scrollTo).toHaveBeenLastCalledWith({
      left: 200,
      behavior: "smooth",
    });
    expect(indicators[2]?.getAttribute("aria-current")).toBe("page");
    expect(indicators[0]?.hasAttribute("aria-current")).toBe(false);
    await act(async () => {
      host.querySelector<HTMLButtonElement>('button[slot="previous"]')!.click();
    });
    expect(scrollTo).toHaveBeenLastCalledWith({
      left: 100,
      behavior: "smooth",
    });
    const restored = new CatalogGraph(graph.exportDocument(), graph.library);
    expect(restored.exportDocument()).toEqual(graph.exportDocument());
    expect(
      childPositions(restored, workspace.positionOfRecord(carousel.id)!).map(
        (entry) => entry.identity,
      ),
    ).toEqual(carouselChildren().map((entry) => entry.identity));
    await act(async () => {
      workspace.execute(
        setFields({
          targets: [target],
          props: {
            showIndicators: { kind: "set", value: false },
            showProgress: { kind: "set", value: false },
            defaultPlaying: { kind: "set", value: false },
          },
        }),
      );
    });
    expect(control("Page Indicators")).toBeUndefined();
    expect(control("Auto Play")).toBeUndefined();
    expect(control("Progress")).toBeUndefined();
    expect(root.canvasInputs.has(progress.identity)).toBe(false);
    expect(host.querySelector('[role="progressbar"]')).toBeNull();
    expect(root.canvasInputs.has(pages.identity)).toBe(false);
    expect(root.canvasInputs.has(autoplay.identity)).toBe(false);
    expect(
      host.querySelector(`[data-catalog-id="${pages.identity}"]`),
    ).toBeNull();
    expect(
      host.querySelector(`[data-catalog-id="${autoplay.identity}"]`),
    ).toBeNull();
  } finally {
    await act(async () => react.unmount());
    host.remove();
    workspace.dispose();
  }
});

it("emits the same horizontal scrollbox and full-width slides as Skia", () => {
  const css = designSystemGeneratedSheets(SPECTRUM2_DESIGN_SYSTEM);
  expect(css.get("CarouselTrack")).toContain("display: flex;");
  expect(css.get("CarouselTrack")).toContain("flex-direction: row;");
  expect(css.get("CarouselTrack")).toContain("overflow: auto;");
  expect(css.get("CarouselTrack")).toContain("scroll-snap-type: x mandatory;");
  expect(css.get("CarouselSlide")).toContain("width: 100%;");
  expect(css.get("CarouselSlide")).toContain("flex-shrink: 0;");
  expect(css.get("CarouselSlide")).toContain("scroll-snap-align: start;");
});
