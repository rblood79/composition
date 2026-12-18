import { resolveToken, type TokenRef } from "@composition/rendering";
import { activeComponentRulesTable } from "../designSystem/active";
import { catalogLengthPx } from "./lengthPx";
import type { carouselOptions } from "./carouselLayout";
import type { CatalogConsumerNode } from "./compositionRoot";
import type { LayoutResult } from "./engineTypes";

/** Indicator buttons use the catalog's regular small Button size in both consumers. */
export const CAROUSEL_INDICATOR_SIZE = "S";
export const CAROUSEL_INDICATOR_GAP = "{spacing.xs}";

export interface CarouselPageMeasurement {
  readonly count: number;
  readonly anchors?: readonly number[];
}

/** Progress follows logical scroll coordinates between the first and last snap anchors. */
export function carouselScrollProgress(
  positions: readonly number[],
  current: number,
): number {
  const first = positions[0];
  const last = positions.at(-1);
  if (first === undefined || last === undefined || last <= first) return 0;
  return Math.max(0, Math.min(1, (current - first) / (last - first)));
}

export function carouselIndicatorPixels(value: unknown): number {
  return catalogLengthPx(
    typeof value === "string" && value.startsWith("{")
      ? resolveToken(value as TokenRef)
      : value,
  );
}

function carouselIndicatorSize(size: unknown) {
  const sizes = activeComponentRulesTable().Button.sizes;
  return (
    sizes[typeof size === "string" ? size : CAROUSEL_INDICATOR_SIZE] ??
    sizes[CAROUSEL_INDICATOR_SIZE]
  );
}

export function carouselIndicatorMinHeight(size?: unknown): number {
  return carouselIndicatorPixels(carouselIndicatorSize(size)?.minHeight);
}

export function carouselIndicatorWidth(page: number, size?: unknown): number {
  const fontSize = carouselIndicatorPixels(
    carouselIndicatorSize(size)?.fontSize,
  );
  // Reserve the control's two edge paddings and a tabular number's advance.
  return (
    carouselIndicatorMinHeight(size) +
    Math.ceil(String(page).length * fontSize * 0.6)
  );
}

/** A Canvas sample uses the same page grouping as the live scrollport. */
export function carouselMeasuredPages(
  owner: CatalogConsumerNode,
  options: ReturnType<typeof carouselOptions>,
  get: (id: string) => CatalogConsumerNode | undefined,
  geometry: (ids: readonly string[]) => ReadonlyMap<string, LayoutResult>,
): CarouselPageMeasurement {
  const track = owner.children
    .map(get)
    .find((node) => node?.bindingId === "carouseltrack" && !node.hidden);
  if (!track) return { count: 0 };
  const slideIds = track.children.filter((id) => {
    const slide = get(id);
    return slide?.bindingId === "carouselslide" && !slide.hidden;
  });
  if (slideIds.length < 2) return { count: slideIds.length };
  const rects = geometry([track.id, ...slideIds]);
  const vertical = options.orientation === "vertical";
  const length = vertical ? "height" : "width";
  const axis = vertical ? "y" : "x";
  const viewport = rects.get(track.id)?.[length] ?? 0;
  const slides = slideIds.flatMap((id) => {
    const rect = rects.get(id);
    return rect ? [rect] : [];
  });
  if (viewport <= 0 || slides.length !== slideIds.length)
    return { count: Math.ceil(slideIds.length / options.slidesPerPage) };
  const reversed = slides[1]![axis] < slides[0]![axis];
  const startOf = (slide: LayoutResult) =>
    reversed ? -slide[axis] - slide[length] : slide[axis];
  const origin = startOf(slides[0]!);
  const pages = slides.map((slide) => ({
    start: startOf(slide) - origin,
    length: slide[length],
  }));
  const terminal = pages.at(-1)!;
  const { positions } = carouselPagePositions(
    pages,
    viewport,
    terminal.start + terminal.length - viewport,
    options,
  );
  return { count: positions.length, anchors: positions };
}

/** Page anchors in logical scroll coordinates. The consumers supply their measured slide boxes. */
export function carouselPagePositions(
  slides: readonly { start: number; length: number }[],
  viewport: number,
  scrollRange: number,
  options: Pick<
    ReturnType<typeof carouselOptions>,
    "align" | "autoSlidesPerPage" | "slidesPerPage"
  >,
) {
  const positions: number[] = [];
  const pageStarts = new Set<number>();
  for (let index = 0; index < slides.length;) {
    const start = slides[index]!.start;
    let end = Math.min(index + options.slidesPerPage, slides.length);
    if (options.autoSlidesPerPage) {
      end = index + 1;
      while (
        end < slides.length &&
        slides[end]!.start + slides[end]!.length - start <= viewport + 1
      )
        end += 1;
    }
    pageStarts.add(index);
    const last = slides[end - 1]!;
    const space = viewport - (last.start + last.length - start);
    const adjustment =
      options.align === "center"
        ? space / 2
        : options.align === "end"
          ? space
          : 0;
    const position = Math.min(scrollRange, Math.max(0, start - adjustment));
    if (
      scrollRange >= 1 &&
      (!positions.length || position - positions.at(-1)! >= 1)
    )
      positions.push(position);
    index = end;
  }
  return { positions, pageStarts };
}
