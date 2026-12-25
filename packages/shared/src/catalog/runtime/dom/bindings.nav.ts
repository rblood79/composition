// ADR-353 Phase 2 — DOM bindings of the `nav` family (sidenavitemcontent · sidenavitemlink · sidenavheader).
// Moved out of `domBinding.runtime.ts` unchanged: a document installs only the families its types use
// (`domFamilies.ts`), Builder · Preview install all of them (`domFullInstall.ts`).
import { catalogSideNavPart } from "../sideNav.lazy";
import { type DomBinding } from "../domBinding.runtime";

export const BINDINGS_NAV: Readonly<Record<string, DomBinding>> = {
  // ADR-300 Phase 2: the SideNav row's parts — RAC `NavigationTreeItemContent` (no element), RAC
  // `Link` in the row's `LinkContext`, RAC `NavigationTreeHeader` (`sideNav.components.tsx`).
  //   (In the lazy chunk its SideNav loaded — `sideNav.lazy.ts`.)
  sidenavitemcontent: (node, _style, children) =>
    catalogSideNavPart((parts) =>
      parts.catalogSideNavItemContent(node.id, children),
    ),
  sidenavitemlink: (node, style, children) =>
    catalogSideNavPart((parts) =>
      parts.catalogSideNavItemLink(node.id, style, children),
    ),
  sidenavheader: (node, style, children) =>
    catalogSideNavPart((parts) =>
      parts.catalogSideNavHeader(node.id, style, children),
    ),
};
