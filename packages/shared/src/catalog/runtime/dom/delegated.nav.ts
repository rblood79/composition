// ADR-353 Phase 2 — delegated DOM bindings of the `nav` family (sidenavpanel · sidenav · pagination · nav).
// Moved out of `delegatedDom.runtime.ts` unchanged: a document installs only the families its types use
// (`domFamilies.ts`), Builder · Preview install all of them (`domFullInstall.ts`).
import { catalogLandmarkOf } from "../landmarks";
import { Nav } from "../../../components/Nav";
import {
  Pagination,
  type PaginationStep,
} from "../../../components/Pagination";
import { catalogItemLinkProps } from "../../document/itemLinks";
import {
  type CatalogSideNavEntry,
  type CatalogSideNavItemEntry,
} from "../sideNav.components";
import { catalogSideNavLazy } from "../sideNav.lazy";
import {
  catalogSideNavCollapsed,
  catalogSideNavItemExpanded,
} from "../sideNav";
import { createElement } from "react";
import { CatalogNavigationMenu } from "../navigationMenu.components";
import { catalogNavigationMenuInitialItem } from "../navigationMenuLayout";
import { resolveStaticItemKey } from "../../slotRoles";
import {
  type CatalogCompositionRoot,
  type CatalogConsumerNode,
} from "../compositionRoot";
import {
  catalogTypeName,
  children,
  childrenOf,
  type DelegatedDomInput,
  marker,
  renderAll,
  str,
} from "../delegatedDom.base";
import {
  chrome,
  chromeData,
  disabledKeysProp,
  opt,
  runtimeState,
  treeKeys,
  type DelegatedDomBinding,
} from "../delegatedDom.runtime";

/** Every SideNavItem · SideNavSection record a SideNav draws (nested ones included). */
function sideNavPartIds(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
): string[] {
  return childrenOf(root, node).flatMap((child) => {
    const type = catalogTypeName(root, child);
    return type === "SideNavItem" || type === "SideNavSection"
      ? [child.id, ...sideNavPartIds(root, child)]
      : [];
  });
}

/** ADR-300 — the RAC tree of a SideNav's item · section records (`sideNav.components.tsx` draws it). */
function sideNavEntries(
  input: DelegatedDomInput,
  list: readonly CatalogConsumerNode[],
): CatalogSideNavEntry[] {
  return list.flatMap((record): CatalogSideNavEntry[] => {
    const type = catalogTypeName(input.root, record);
    if (type === "SideNavItem") return [sideNavItemEntry(input, record)];
    if (type !== "SideNavSection") return [];
    const kids = childrenOf(input.root, record);
    return [
      {
        kind: "section",
        id: record.id,
        attributes: { "data-catalog-id": record.id },
        style: input.styleOf?.(record.id),
        label: opt(record.props["aria-label"]),
        header: kids
          .filter((kid) => catalogTypeName(input.root, kid) === "SideNavHeader")
          .map((kid) => input.renderChild(kid.id)),
        items: kids
          .filter((kid) => catalogTypeName(input.root, kid) === "SideNavItem")
          .map((kid) => sideNavItemEntry(input, kid)),
      },
    ];
  });
}

function sideNavItemEntry(
  input: DelegatedDomInput,
  item: CatalogConsumerNode,
): CatalogSideNavItemEntry {
  const kids = childrenOf(input.root, item);
  const childItems = kids.filter(
    (kid) => catalogTypeName(input.root, kid) === "SideNavItem",
  );
  const rule = input.root.runtime.graph.library.rules.get("SideNavItem");
  return {
    kind: "item",
    id: item.id,
    itemKey: resolveStaticItemKey(
      item.props as Record<string, unknown>,
      item.id,
    ),
    attributes: {
      "data-catalog-id": item.id,
      "data-size": str(item.props.size ?? rule?.defaultSize ?? "M"),
      "data-variant": str(
        item.props.variant ?? rule?.defaultVariant ?? "default",
      ),
    },
    style: input.styleOf?.(item.id),
    textValue: str(item.props.textValue),
    isDisabled: item.props.isDisabled === true,
    hasChildItems: childItems.length > 0 || item.props.hasChildItems === true,
    link: catalogItemLinkProps(item.props),
    handlers: input.handlersOf?.(item.id),
    content: kids
      .filter((kid) => catalogTypeName(input.root, kid) !== "SideNavItem")
      .map((kid) => input.renderChild(kid.id)),
    childItems: childItems.map((kid) => sideNavItemEntry(input, kid)),
  };
}

export const DELEGATED_NAV: Record<string, DelegatedDomBinding> = {
  // ADR-300 Phase 2 — S2 `SideNavPanel`: its collapse is the record's runtime value in a running
  // Preview (RAC/S2 `onCollapsedChange`); the panel draws its children (the SideNav · the collapse
  // Button) in its context.
  sidenavpanel: {
    render: (input) => {
      const { key, ...marked } = marker(input);
      const attributes = { ...marked, ...chrome(input, "SideNavPanel") };
      // (Lazy — Decision 7: its own box, empty, until the chunk is there.)
      return catalogSideNavLazy(
        key,
        createElement("div", { ...attributes, style: input.style }),
        ({ CatalogSideNavPanel }) =>
          createElement(CatalogSideNavPanel, {
            attributes,
            style: input.style,
            label: opt(input.node.props["aria-label"]),
            landmark: input.root
              ? catalogLandmarkOf(input.root, input.node)
              : undefined,
            isCollapsed: runtimeState(input, "isCollapsed") === true,
            ...(input.setRuntimeProps
              ? {
                  setCollapsed: (next: boolean) =>
                    input.setRuntimeProps!(input.node.id, {
                      isCollapsed: next,
                    }),
                }
              : {}),
            children: renderAll(input),
          }),
      );
    },
  },
  // ADR-300 Phase 2 — S2 `SideNav` = RAC `NavigationTree`: its items · sections are drawn here (RAC
  // collection elements), their own nodes (the row content · the header) by the DOM pass. A closed
  // item's child items are not rendered (RAC), nor in a collapsed panel (Decision 4).
  sidenav: {
    watchesChildren: (node, root) => sideNavPartIds(root, node),
    ownsDescendant: (node, _ancestor, root) => {
      const parent = root.domInputs.get(node.parentId);
      const get = (id: string) => root.domInputs.get(id);
      const typeOf = (entry: CatalogConsumerNode) =>
        catalogTypeName(root, entry);
      return (
        !!parent &&
        typeOf(node) === "SideNavItem" &&
        typeOf(parent) === "SideNavItem" &&
        !catalogSideNavItemExpanded(parent, get, typeOf)
      );
    },
    render: (input) => {
      const props = input.node.props;
      const { key, ...marked } = marker(input);
      const attributes = { ...marked, ...chrome(input, "SideNav") };
      const get = (id: string) => input.root.domInputs.get(id);
      const typeOf = (entry: CatalogConsumerNode) =>
        catalogTypeName(input.root, entry);
      return catalogSideNavLazy(
        key,
        createElement("div", { ...attributes, style: input.style }),
        ({ CatalogSideNav }) =>
          createElement(CatalogSideNav, {
            attributes,
            style: input.style,
            label: str(props["aria-label"] || "Navigation"),
            selectedRoute: opt(props.selectedRoute),
            // (S2 `disabledKeys` — RAC NavigationTree's, 2026-11-18.)
            ...disabledKeysProp(props),
            expandedKeys: treeKeys(runtimeState(input, "expandedKeys")),
            ...(input.setRuntimeProps
              ? {
                  setExpandedKeys: (keys: string[]) =>
                    input.setRuntimeProps!(input.node.id, {
                      expandedKeys: keys,
                    }),
                }
              : {}),
            collapsedByDocument: catalogSideNavCollapsed(
              input.node,
              get,
              typeOf,
            ),
            entries: sideNavEntries(input, children(input)),
          }),
      );
    },
  },
  pagination: {
    // ADR-335 Phase 1 — the public Pagination (`components/Pagination.tsx`): its page is the
    // record's (`_page` · `_pageCount` — the resolver reads the list's pages, a running Preview's),
    // the steps it allows the session's (a list read by cursor knows its next), and its buttons
    // take their press · disabled by `slot` from its `ButtonContext` (`paginate` — the session's
    // `goToPage`). Not connected · the Builder: no page — the buttons stay as they are.
    render: (input) => {
      const { key, ...markerProps } = marker(input);
      const dataProps = chromeData(input, "Pagination");
      const props = input.node.props;
      const page = typeof props._page === "number" ? props._page : undefined;
      const known =
        page !== undefined ? input.paginationPage?.(input.node.id) : undefined;
      return createElement(
        Pagination,
        {
          key,
          ...markerProps,
          ...dataProps,
          page,
          pageCount:
            typeof props._pageCount === "number" ? props._pageCount : undefined,
          pageRange:
            typeof props.pageRange === "number" ? props.pageRange : undefined,
          canPrevious: known?.canPrevious,
          canNext: known?.canNext,
          onPageChange: input.paginate
            ? (step: PaginationStep) => input.paginate!(input.node.id, step)
            : undefined,
          style: input.style,
        },
        ...renderAll(input),
      );
    },
  },
  nav: {
    watchesChildren: (node) =>
      node.props.catalogNavigationMenu === true ? node.children : [],
    render: (input) => {
      const { key, ...markerProps } = marker(input);
      const props = input.node.props;
      const navProps = {
        key,
        ...markerProps,
        ...chromeData(input, "Nav"),
        "aria-label": props["aria-label"]
          ? str(props["aria-label"])
          : undefined,
        selectedRoute:
          typeof props.selectedRoute === "string" ? props.selectedRoute : null,
        style: input.style,
      };
      if (props.catalogNavigationMenu !== true) {
        return createElement(Nav, navProps, ...renderAll(input));
      }
      const initialItem = catalogNavigationMenuInitialItem(
        input.node,
        (id) => input.root.domInputs.get(id),
        (record) => catalogTypeName(input.root, record),
      );
      return createElement(
        CatalogNavigationMenu,
        {
          ...navProps,
          initialItem: initialItem ?? null,
          itemIds: children(input)
            .filter(
              (item) =>
                catalogTypeName(input.root, item) === "Disclosure" &&
                item.props.isDisabled !== true,
            )
            .map((item) => item.id),
          orientation:
            props.orientation === "vertical" ? "vertical" : "horizontal",
          openOnHover: props.openOnHover !== false,
          closeOnSelect: props.closeOnSelect !== false,
          delay:
            typeof props.delay === "number" ? Math.max(0, props.delay) : 150,
          closeDelay:
            typeof props.closeDelay === "number"
              ? Math.max(0, props.closeDelay)
              : 150,
          panelAlign:
            props.panelAlign === "start" ||
            props.panelAlign === "center" ||
            props.panelAlign === "end"
              ? props.panelAlign
              : undefined,
          panelAlignOffset:
            typeof props.panelAlignOffset === "number"
              ? props.panelAlignOffset
              : undefined,
          collisionPadding:
            typeof props.collisionPadding === "number"
              ? props.collisionPadding
              : undefined,
          onItemChange: input.setRuntimeProps
            ? (previous: string | null, next: string | null) => {
                if (
                  previous &&
                  input.runtimeProps?.(previous)?.isExpanded !== false
                )
                  input.setRuntimeProps!(previous, { isExpanded: false });
                if (next && input.runtimeProps?.(next)?.isExpanded !== true)
                  input.setRuntimeProps!(next, { isExpanded: true });
              }
            : undefined,
        },
        ...renderAll(input),
      );
    },
  },
};
