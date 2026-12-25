// ADR-353 Phase 2 — the `carousel` DOM family: Carousel.
// What a document that uses one of these types installs (`domFamilies.ts` names the keys); Builder ·
// Preview install every family (`domFullInstall.ts`). Add a key here and in `CATALOG_DOM_FAMILY_KEYS`.
import {
  CatalogCarouselAutoplayButton,
  CatalogCarouselAutoplayLabel,
  CatalogCarouselIndicators,
  CatalogCarouselPageButton,
} from "../carousel.components";
import { type CatalogDomFamily } from "../domInstall";
import { DELEGATED_CAROUSEL } from "./delegated.carousel";

export const DOM_FAMILY: CatalogDomFamily = {
  name: "carousel",
  delegated: DELEGATED_CAROUSEL,
  parts: {
    CatalogCarouselAutoplayButton,
    CatalogCarouselAutoplayLabel,
    CatalogCarouselIndicators,
    CatalogCarouselPageButton,
  },
};
