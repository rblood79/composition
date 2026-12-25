// ADR-353 Phase 2 — delegated DOM bindings of the `carousel` family (carousel · carouseltrack · carouselslide).
// Moved out of `delegatedDom.runtime.ts` unchanged: a document installs only the families its types use
// (`domFamilies.ts`), Builder · Preview install all of them (`domFullInstall.ts`).
import { catalogPartSource } from "../../document/originFork";
import { createElement } from "react";
import { catalogTypeName, children, marker } from "../delegatedDom.base";
import { CatalogCarousel } from "../carousel.components";
import { carouselOptions, catalogCarouselControlOf } from "../carouselLayout";
import { CAROUSEL_ROOT_TEMPLATE } from "../../document/carouselOrigins";
import {
  chrome,
  container,
  type DelegatedDomBinding,
} from "../delegatedDom.runtime";

export const DELEGATED_CAROUSEL: Record<string, DelegatedDomBinding> = {
  carousel: {
    render: (input) => {
      const host = marker(input);
      const parts = children(input);
      const library = input.root.runtime.graph.library;
      const hasTemplate = input.node.collapsedSourceIds?.some(
        (id) => catalogPartSource(library, id) === CAROUSEL_ROOT_TEMPLATE,
      );
      return createElement(CatalogCarousel, {
        ...host,
        slot: host.slot ?? undefined,
        ...chrome(input, "Carousel"),
        "aria-label": input.node.ariaLabel,
        options: carouselOptions(input.node.props),
        root: input.root,
        ownerId: input.node.id,
        style: input.style,
        authoredControls: {
          autoplay:
            hasTemplate ||
            parts.some((child) => child.props.slot === "carousel-autoplay"),
          indicators:
            hasTemplate ||
            parts.some(
              (child) =>
                catalogCarouselControlOf(input.root, child) === "indicators",
            ),
        },
        parts: parts.map((child) => ({
          id: child.id,
          isTrack: catalogTypeName(input.root, child) === "CarouselTrack",
          element: input.renderChild(child.id),
        })),
      });
    },
  },
  carouseltrack: {
    render: container("div", (input) => chrome(input, "CarouselTrack")),
  },
  carouselslide: {
    render: container("div", (input) => chrome(input, "CarouselSlide")),
  },
};
