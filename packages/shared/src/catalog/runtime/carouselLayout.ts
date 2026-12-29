import { carouselControlOfTemplate } from "../document/carouselOrigins";
import {
  CAROUSEL_INDICATOR_GAP,
  carouselIndicatorMinHeight,
  carouselIndicatorPixels,
  carouselIndicatorWidth,
  carouselScrollProgress,
} from "./carouselIndicatorLayout";
import { catalogPartSource } from "../document/originFork";
import type {
  CatalogCompositionRoot,
  CatalogConsumerNode,
} from "./compositionRoot";

export function catalogCarouselControlOf(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
) {
  const graph = root.runtime.graph;
  const source = node.sourceId.startsWith("lib:")
    ? undefined
    : graph.getEntry(node.sourceId);
  return carouselControlOfTemplate(
    source?.kind === "node" && source.fixedPartOf
      ? source.fixedPartOf
      : catalogPartSource(graph.library, node.sourceId),
  );
}

export function carouselOptions(props: Readonly<Record<string, unknown>>) {
  const page = Number(props.defaultPage);
  const count = Number(props.slidesPerPage);
  const interval = Number(props.interval);
  return {
    orientation:
      props.orientation === "vertical"
        ? ("vertical" as const)
        : ("horizontal" as const),
    align:
      props.align === "center" || props.align === "end"
        ? props.align
        : ("start" as const),
    defaultPage: Number.isInteger(page) && page > 0 ? page : 1,
    slidesPerPage: Number.isInteger(count) && count > 0 ? count : 1,
    autoSlidesPerPage: props.autoSlidesPerPage === true,
    showIndicators: props.showIndicators === true,
    showProgress: props.showProgress === true,
    interval: Number.isFinite(interval) && interval >= 1000 ? interval : 5000,
    loop: props.loop === true,
    drag: props.drag !== false,
    dragFree: props.dragFree === true,
    skipSnaps: props.skipSnaps === true,
    defaultPlaying: props.defaultPlaying === true,
    disabled: props.isDisabled === true,
  };
}

type Lookup = (id: string) => CatalogConsumerNode | undefined;

/** The authored starting page supplies the ProgressBar's value before DOM scrolling. */
export function catalogCarouselProgress(
  composition: CatalogCompositionRoot,
  node: CatalogConsumerNode,
  get: Lookup,
): CatalogConsumerNode {
  if (node.bindingId !== "progressbar") return node;
  const owner = get(node.parentId);
  if (
    owner?.bindingId !== "carousel" ||
    catalogCarouselControlOf(composition, node) !== "progress"
  )
    return node;
  const options = carouselOptions(owner.props);
  let pages = composition.carouselPageCount(owner.id);
  if (pages === undefined) {
    const track = owner.children
      .map(get)
      .find((part) => part?.bindingId === "carouseltrack" && !part.hidden);
    const slideCount =
      track?.children.filter((id) => {
        const slide = get(id);
        return slide?.bindingId === "carouselslide" && !slide.hidden;
      }).length ?? 0;
    pages = Math.ceil(slideCount / options.slidesPerPage);
  }
  const anchors = composition.carouselPageAnchors(owner.id);
  const index = Math.min(options.defaultPage, pages) - 1;
  const value =
    pages > 1
      ? (anchors?.[index] !== undefined
          ? carouselScrollProgress(anchors, anchors[index])
          : index / (pages - 1)) * 100
      : 0;
  return {
    ...node,
    props: { ...node.props, minValue: 0, maxValue: 100, value },
  };
}

export function catalogCarouselLayout(
  composition: CatalogCompositionRoot,
  node: CatalogConsumerNode,
  get: Lookup,
  authoredVisual: (
    node: CatalogConsumerNode,
  ) => Readonly<Record<string, unknown>>,
): Record<string, string> | undefined {
  if (
    node.bindingId === "button" &&
    typeof node.props._carouselPage === "number"
  ) {
    const authored = authoredVisual(node);
    const size = node.props.size;
    return {
      ...(authored.width === undefined && node.sizing.width === undefined
        ? {
            width: `${carouselIndicatorWidth(node.props._carouselPage, size)}px`,
          }
        : {}),
      ...(authored.height === undefined && node.sizing.height === undefined
        ? { height: `${carouselIndicatorMinHeight(size)}px` }
        : {}),
    };
  }
  if (
    node.bindingId === "group" &&
    get(node.parentId)?.bindingId === "carousel" &&
    catalogCarouselControlOf(composition, node) === "indicators"
  ) {
    if (node.visual.gap === undefined && node.layout.gap === undefined) {
      const gap = `${carouselIndicatorPixels(CAROUSEL_INDICATOR_GAP)}px`;
      return {
        ...(node.layout.rowGap === undefined ? { rowGap: gap } : {}),
        ...(node.layout.columnGap === undefined ? { columnGap: gap } : {}),
      };
    }
    return;
  }
  const slide = node.bindingId === "carouselslide";
  if (node.bindingId !== "carouseltrack" && !slide) return;
  const track = slide ? get(node.parentId) : node;
  if (track?.bindingId !== "carouseltrack") return;
  const root = get(track.parentId);
  if (root?.bindingId !== "carousel") return;
  const options = carouselOptions(root.props);
  const vertical = options.orientation === "vertical";

  if (!slide) {
    return {
      flexDirection: vertical ? "column" : "row",
      ...(vertical && !options.disabled && track.visual.height == null
        ? { height: "160px" }
        : {}),
      ...(options.disabled ? { flexWrap: "wrap", overflow: "visible" } : {}),
    };
  }
  if (options.disabled || options.autoSlidesPerPage) return;
  if (vertical)
    return { height: `${100 / options.slidesPerPage}%`, minHeight: "0px" };
  // (The slide rule's own `width: 100%` is one slide per page: only a width written on the slide is kept.)
  if (
    options.slidesPerPage !== 1 &&
    authoredVisual(node).width === undefined &&
    node.sizing.width === undefined
  )
    return { width: `${100 / options.slidesPerPage}%` };
}

export function catalogCarouselLayoutParts(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
  get: Lookup,
): CatalogConsumerNode[] {
  if (node.bindingId !== "carousel") return [];
  return node.children.flatMap((id) => {
    const track = get(id);
    if (track && catalogCarouselControlOf(root, track) !== undefined)
      return [track];
    if (track?.bindingId !== "carouseltrack") return [];
    return [
      track,
      ...track.children.flatMap((id) => {
        const slide = get(id);
        return slide?.bindingId === "carouselslide" ? [slide] : [];
      }),
    ];
  });
}
