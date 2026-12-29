import { act } from "react";
import { expect, it, vi } from "vitest";
import { setFields } from "../../../../../../packages/shared/src/catalog/commands";
import { catalogCarouselControlOf } from "../../../../../../packages/shared/src/catalog/runtime/carouselLayout";
import { measureCarouselPages } from "../../../builder/catalogRuntime/carouselIndicatorShapes";
import { catalogCanvasNodeData } from "../../../builder/catalogRuntime/canvasBinding";
import { openAdr280Preview } from "./support/adr280Harness";

it("projects editable Carousel progress into the Canvas from the initial page", async () => {
  const h = await openAdr280Preview(["Carousel"]);
  try {
    const ownerId = h.ids[0]!;
    const { root } = h.workspace;
    const progressPart = () =>
      [...root.canvasInputs.values()].find(
        (record) => catalogCarouselControlOf(root, record) === "progress",
      );
    expect(progressPart()).toBeUndefined();
    h.declare(ownerId, { showProgress: true, defaultPage: 2 });

    const progress = progressPart()!;
    const track = root.canvasInputs.get(progress.children[0]!)!;
    const fill = root.canvasInputs.get(track.children[0]!)!;
    expect(progress.props.value).toBe(50);
    expect(fill.visual.width).toBe("50%");
    expect(root.getGeometry([fill.id]).get(fill.id)!.width).toBeGreaterThan(0);

    await act(async () => {
      root.setCarouselPageCount(progress.parentId, 3, "canvas", [0, 140, 400]);
    });
    expect(progressPart()!.props.value).toBe(35);
    expect(root.canvasInputs.get(fill.id)!.visual.width).toBe("35%");
    h.declare(ownerId, { defaultPage: 3 });
    expect(progressPart()!.props.value).toBe(100);
    h.declare(ownerId, { defaultPage: 2 });
    expect(progressPart()!.props.value).toBe(35);

    await act(async () => {
      measureCarouselPages(root, root.canvasInputs.get(progress.parentId)!);
    });
    h.declare(ownerId, { slidesPerPage: 2 });
    await act(async () => {
      measureCarouselPages(root, root.canvasInputs.get(progress.parentId)!);
    });
    expect(progressPart()!.props.value).toBe(100);
    expect(root.canvasInputs.get(fill.id)!.visual.width).toBe("100%");

    h.declare(ownerId, { defaultPage: 1 });
    expect(progressPart()!.props.value).toBe(0);
    expect(root.canvasInputs.get(fill.id)!.visual.width).toBe("0%");
    expect(root.getGeometry([fill.id]).get(fill.id)!.width).toBe(0);
  } finally {
    h.view.unmount();
    h.workspace.dispose();
  }
});

it("wraps the Carousel's Canvas page indicators when the authored width changes", async () => {
  const h = await openAdr280Preview(["Carousel"]);
  try {
    const ownerId = h.ids[0]!;
    const { root } = h.workspace;
    h.declare(ownerId, { showIndicators: true });
    const indicators = [...root.canvasInputs.values()].find(
      (record) => catalogCarouselControlOf(root, record) === "indicators",
    )!;
    expect(indicators).toBeDefined();
    const resize = (width: number) =>
      act(async () => {
        h.workspace.execute(
          setFields({
            targets: [{ kind: "node", id: ownerId }],
            visual: { width: { kind: "set", value: width } },
          }),
        );
        const owner = root.canvasInputs.get(indicators.parentId)!;
        measureCarouselPages(root, owner);
      });
    const idOfPages = () => root.canvasInputs.get(indicators.id)!.children;
    const rectOf = (id: string) => root.getGeometry([id]).get(id)!;
    const rowY = () => idOfPages().map((id) => rectOf(id).y);
    await resize(60);
    expect(rowY()).toEqual([0, 28, 56]);
    expect(rectOf(indicators.id).height).toBe(80);

    const ids = [...idOfPages()];
    await resize(320);
    expect(idOfPages()).toEqual(ids);
    expect(rowY()).toEqual([0, 0, 0]);
    expect(rectOf(indicators.id).height).toBe(24);
    expect(
      ids.map((id) => root.canvasInputs.get(id)?.props._carouselPage),
    ).toEqual([1, 2, 3]);
    expect(
      ids
        .slice(1)
        .map((id) => catalogCanvasNodeData(root, id).box?.strokeWidth),
    ).toEqual([2, 2]);

    const projectedRowsChanged = vi.fn();
    const stop = h.workspace.subscribeRows(projectedRowsChanged);
    try {
      h.declare(ownerId, { slidesPerPage: 2, defaultPage: 2 });
      await act(async () => {
        measureCarouselPages(root, root.canvasInputs.get(indicators.parentId)!);
      });
      expect(idOfPages()).toEqual(ids.slice(0, 2));
      expect(
        idOfPages().map(
          (id) => root.canvasInputs.get(id)?.props._carouselCurrent,
        ),
      ).toEqual([false, true]);
      expect(projectedRowsChanged).toHaveBeenCalledTimes(1);
    } finally {
      stop();
    }
  } finally {
    h.view.unmount();
    h.workspace.dispose();
  }
});

it("lays as many slides side by side as slidesPerPage says, in the Canvas and the DOM", async () => {
  const h = await openAdr280Preview(["Carousel"]);
  try {
    const ownerId = h.ids[0]!;
    const { root } = h.workspace;
    const slides = () =>
      [...root.canvasInputs.values()].filter(
        (record) => record.bindingId === "carouselslide" && !record.hidden,
      );
    const widths = () =>
      slides().map(
        (slide) => root.getGeometry([slide.id]).get(slide.id)!.width,
      );
    const [whole] = widths();
    h.declare(ownerId, { slidesPerPage: 2 });
    expect(widths()).toEqual([whole! / 2, whole! / 2, whole! / 2]);
    expect(
      [
        ...h.view.container.querySelectorAll<HTMLElement>(
          ".react-aria-CarouselSlide",
        ),
      ].map((slide) => slide.style.width),
    ).toEqual(["50%", "50%", "50%"]);
    // (A width written on a slide is that slide's.)
    await act(async () => {
      h.workspace.execute(
        setFields({
          targets: [h.workspace.itemOfRecord(slides()[0]!.id)!.target],
          visual: { width: { kind: "set", value: "80%" } },
        }),
      );
    });
    expect(widths()[0]).toBeCloseTo(whole! * 0.8, 1);
    expect(widths()[1]).toBe(whole! / 2);
  } finally {
    h.view.unmount();
    h.workspace.dispose();
  }
});
