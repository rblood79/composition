// ADR-353 Phase 2 — delegated DOM bindings of the `tabs` family (tabs · tablist · tabpanels · tabpanel).
// Moved out of `delegatedDom.runtime.ts` unchanged: a document installs only the families its types use
// (`domFamilies.ts`), Builder · Preview install all of them (`domFullInstall.ts`).
import { createElement, type ElementType, type ReactElement } from "react";
import { Collection } from "react-aria-components/Collection";
import { TabPanels as AriaTabPanels } from "react-aria-components/Tabs";
import { TabList, TabPanel, Tabs } from "../../../components/Tabs";
import {
  type CatalogCompositionRoot,
  type CatalogConsumerNode,
} from "../compositionRoot";
import { SELECTED_KEY } from "../runtimeStateProps";
import { catalogTabsSelection } from "../presence";
import {
  bool,
  catalogTypeName,
  children,
  marker,
  renderAll,
  str,
} from "../delegatedDom.base";
import {
  controlled,
  disabledKeysProp,
  runtimeState,
  stateKey,
  type DelegatedDomBinding,
} from "../delegatedDom.runtime";
import type { Forwarded } from "../forwarded";

/** The Tabs a part sits in (through the frames and free content around it). */
function tabsAncestor(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
): CatalogConsumerNode | undefined {
  for (
    let cursor = root.domInputs.get(node.parentId);
    cursor;
    cursor = root.domInputs.get(cursor.parentId)
  )
    if (catalogTypeName(root, cursor) === "Tabs") return cursor;
  return undefined;
}

function tabsModel(
  root: CatalogCompositionRoot,
  tabsNode: CatalogConsumerNode,
) {
  return catalogTabsSelection(
    tabsNode,
    (id) => root.domInputs.get(id),
    (node) => catalogTypeName(root, node),
  );
}

export const DELEGATED_TABS: Record<string, DelegatedDomBinding> = {
  // ADR-256 Phase 5e-2: Tabs draws its node tree — the reference `Tabs > (… TabList …) + TabPanels >
  // TabPanel`, with free content anywhere (a frame around the TabList, buttons beside it). Each part
  // renders itself in RAC's Tabs context (`tablist` · `tabpanels` · `tabpanel`).
  tabs: {
    // RAC renders only the selected TabPanel.
    ownsDescendant: (node, ancestor, root) => {
      if (catalogTypeName(root, node) !== "TabPanel") return false;
      const { pairs, selectedKey } = tabsModel(root, ancestor);
      return pairs.some(
        (pair) => pair.panel?.id === node.id && pair.key !== selectedKey,
      );
    },
    render: (input) => {
      const props = input.node.props;
      // The Tabs' key, else its first Selected · enabled Tab, else the first enabled one — RAC's
      // own default (`catalogTabsSelection`, the Canvas reads the same).
      const selectedKey = runtimeState(input, "selectedKey");
      return createElement(
        Tabs as ElementType,
        {
          ...marker(input),
          key: stateKey(input, `${input.node.id}:${str(selectedKey)}`),
          style: input.style,
          ...controlled(input, SELECTED_KEY, selectedKey),
          labelBehavior: props.labelBehavior || "show",
          keyboardActivation: props.keyboardActivation || "automatic",
          ...disabledKeysProp(props),
          "aria-label": input.node.ariaLabel || "Tabs",
          density: props.density || "regular",
          orientation: props.orientation || "horizontal",
          size: props.size || "M",
          isDisabled: bool(props.isDisabled),
        },
        createElement(Collection<CatalogConsumerNode>, {
          items: children(input),
          children: (child) => input.renderChild(child.id) as ReactElement,
        }),
      );
    },
  },
  tablist: {
    render: (input) => {
      // (Its size · density are the Tabs' — the resolver carries them, `CATALOG_SIZE_PROPAGATION`
      // · `CATALOG_DENSITY_PROPAGATION_OWNER`, the value the Canvas draws.)
      const props = input.node.props;
      return createElement(TabList as ElementType, {
        ...marker(input),
        style: input.style,
        // (The list's accessible name — RAC requires one; the author's `aria-label`.)
        "aria-label":
          input.node.ariaLabel ||
          tabsAncestor(input.root, input.node)?.ariaLabel ||
          "Tabs",
        labelBehavior: props.labelBehavior || "show",
        density: props.density || "regular",
        size: props.size || "M",
        // (The selected Tab's bar is its SelectionIndicator node — the sheet's `::before` bar stays
        // off. The old `showIndicator` prop is gone, 2026-10-09.)
        showIndicator: true,
        items: children(input),
        children: (child: CatalogConsumerNode) => input.renderChild(child.id),
      });
    },
  },
  tabpanels: {
    render: (input) =>
      createElement(
        AriaTabPanels as ElementType,
        {
          ...marker(input),
          style: input.style,
        } satisfies Forwarded<"TabPanels">,
        ...renderAll(input),
      ),
  },
  tabpanel: {
    render: (input) => {
      // (Its Tab's key — the pairing `catalogTabsSelection` makes.)
      const tabs = tabsAncestor(input.root, input.node);
      const key = tabs
        ? tabsModel(input.root, tabs).pairs.find(
            (pair) => pair.panel?.id === input.node.id,
          )?.key
        : undefined;
      return createElement(
        TabPanel as ElementType,
        { ...marker(input), style: input.style, id: key ?? input.node.id },
        ...renderAll(input),
      );
    },
  },
};
