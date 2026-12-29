import {
  CAROUSEL_ROOT_TEMPLATE,
  carouselControlOfTemplate,
} from "./carouselOrigins";
import { catalogPartSource } from "./originFork";
import type { CatalogLibrary } from "./types";

/**
 * Slot children an origin keeps when an instance owns the slot's contents: they follow the instance's
 * props (`{key}`), so an owned copy would hold the value it had. They stand after the owned ones.
 */
const KEPT_CHILDREN: Readonly<Record<string, ReadonlySet<string>>> = {
  // (S2 AvatarGroup `label` — after the avatars.)
  "lib:template:component-avatargroup": new Set([
    "lib:template:component-avatargroup__label",
  ]),
};

/**
 * Whether the origin keeps template child `childId` of slot `slotId` — the commands copy the others
 * (`materialize.ts`), the resolver and the positions put the kept ones after the slot's fill. A
 * Carousel keeps its playback · paging controls.
 */
export function catalogOriginKeepsChild(
  library: CatalogLibrary,
  slotId: string,
  childId: string,
): boolean {
  const slot = catalogPartSource(library, slotId);
  if (slot === CAROUSEL_ROOT_TEMPLATE)
    return (
      carouselControlOfTemplate(catalogPartSource(library, childId)) !==
      undefined
    );
  const kept = KEPT_CHILDREN[slot];
  return !!kept && kept.has(catalogPartSource(library, childId));
}
