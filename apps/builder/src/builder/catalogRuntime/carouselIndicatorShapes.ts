import { carouselMeasuredPages } from "../../../../../packages/shared/src/catalog/runtime/carouselIndicatorLayout";
import { carouselOptions } from "../../../../../packages/shared/src/catalog/runtime/carouselLayout";
import type {
  CatalogCompositionRoot,
  CatalogConsumerNode,
} from "./compositionRoot";

/** Canvas supplies its laid-out track dimensions to the same row projection as Preview. */
export function measureCarouselPages(
  root: CatalogCompositionRoot,
  owner: CatalogConsumerNode,
): void {
  const options = carouselOptions(owner.props);
  if ((!options.showIndicators && !options.showProgress) || owner.hidden)
    return;
  const { count, anchors } = options.disabled
    ? { count: 0 }
    : carouselMeasuredPages(
        owner,
        options,
        (id) => root.canvasInputs.get(id),
        (ids) => root.getGeometry(ids),
      );
  root.setCarouselPageCount(
    owner.id,
    count,
    "canvas",
    options.showProgress ? anchors : undefined,
  );
}

/** Changes to a track or a slide can regroup the pages without resizing the Carousel. */
export function carouselOwnerOfLayoutChange(
  node: CatalogConsumerNode,
  get: (id: string) => CatalogConsumerNode | undefined,
): CatalogConsumerNode | undefined {
  const track =
    node.bindingId === "carouseltrack"
      ? node
      : node.bindingId === "carouselslide"
        ? get(node.parentId)
        : undefined;
  const owner =
    node.bindingId === "carousel" ? node : track && get(track.parentId);
  return owner?.bindingId === "carousel" ? owner : undefined;
}
