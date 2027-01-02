// ADR-353 Phase 2 — delegated DOM bindings of the `tree` family (tree · treeitem).
// Moved out of `delegatedDom.runtime.ts` unchanged: a document installs only the families its types use
// (`domFamilies.ts`), Builder · Preview install all of them (`domFullInstall.ts`).
import { TreeIssue } from "../treeIssue.components";
import { getPrimitiveBinding } from "../../bindings";
import { catalogS2RacProps } from "../../bindings/s2RacProps";
import { resolveTextSourceText } from "@composition/rendering";
import { catalogItemLinkProps } from "../../document/itemLinks";
import { catalogDeviceValueCss } from "../deviceTypography";
import {
  createElement,
  type CSSProperties,
  type ElementType,
  type ReactElement,
} from "react";
import {
  TreeItem as AriaTreeItem,
  TreeItemContent as AriaTreeItemContent,
  TreeLoadMoreItem,
} from "react-aria-components/Tree";
import { Tree, TreeItem } from "../../../components/Tree";
import { resolveStaticItemKey } from "../../slotRoles";
import {
  type CatalogCompositionRoot,
  type CatalogConsumerNode,
} from "../compositionRoot";
import {
  catalogSelectionValue,
  EXPANDED_KEYS,
  SELECTED_KEYS,
} from "../runtimeStateProps";
import { catalogTreeItemExpanded } from "../presence";
import {
  bool,
  catalogEmptyState,
  catalogTypeName,
  children,
  childrenOf,
  type DelegatedDomInput,
  marker,
  str,
} from "../delegatedDom.base";
import { CATALOG_TREE_ISSUE_PROP } from "../tableTreeCell";
import {
  catalogLoadMoreItem,
  controlled,
  disabledKeysProp,
  hiddenRacProps,
  runLoadMoreItem,
  runtimeState,
  selectionKey,
  stateKey,
  treeKeys,
  type DelegatedDomBinding,
} from "../delegatedDom.runtime";
import { catalogWithActionBar } from "./delegated.shared.catalogWithActionBar";
import type { Forwarded } from "../forwarded";

/** Every TreeItem record a Tree draws (nested items included). */
function treeItemIds(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
): string[] {
  return childrenOf(root, node).flatMap((child) =>
    catalogTypeName(root, child) === "TreeItem"
      ? [child.id, ...treeItemIds(root, child)]
      : [],
  );
}

/**
 * ADR-295 후속 — a Tree row's S2 minimum (`manualBoxRules` TreeItem `scaledLengthRef(40)`, rem × `--s2-scale`):
 * the `Tree.css` row states the desktop 40, the row inline its device formula (the touch set × 1.25 — a manual
 * sheet reads no `--catalog-token-*`).
 */
function treeRowDeviceStyle(
  item: CatalogConsumerNode,
): { style: CSSProperties } | Record<string, never> {
  const minHeight = catalogDeviceValueCss(item.visual, "minHeight");
  return minHeight ? { style: { minHeight } } : {};
}

/**
 * A Tree's row (RAC TreeItem — the `div[role=row]`): its S2 row minimum, then what the author wrote
 * on the item inline (2026-11-14 감사 — the written padding reached neither consumer; the Canvas
 * gives it to the item's `TreeItemContent`, the row box it draws).
 */
function treeRowStyle(
  input: DelegatedDomInput,
  item: CatalogConsumerNode,
): { style: CSSProperties } | Record<string, never> {
  if (item.id === input.node.id) return { style: input.style };
  const style = {
    ...treeRowDeviceStyle(item).style,
    ...input.writtenStyleOf?.(item.id),
  };
  return Object.keys(style).length ? { style } : {};
}

function treeItemElements(
  input: DelegatedDomInput,
  list: readonly CatalogConsumerNode[],
): ReactElement[] {
  // (ADR-310 Decision 11 · S2 `TreeViewLoadMoreItem` — a run over an item's own data ends in its own
  //  load-more item, at the run's level: the root's or inside the parent item's children, as S2
  //  places it. 2026-11-24 S2 대조 — the Tree drew its rows without `catalogRenderRuns`, so a run
  //  stopped at its first 100 rows.)
  return list.flatMap((item, index) => {
    const element = treeItemElement(input, item);
    const end =
      item.rowIndex !== undefined &&
      list[index + 1]?.sourceId !== item.sourceId;
    const sentinel =
      end && runLoadMoreItem(input, item, TreeLoadMoreItem, "tree");
    return sentinel ? [element, sentinel] : [element];
  });
}

function treeItemElement(
  input: DelegatedDomInput,
  item: CatalogConsumerNode,
): ReactElement {
  {
    // (ADR-342 Decision 9 — the stand-in child of a row whose children are not asked yet: an empty
    //  item, never drawn while its parent is closed.)
    if (item.props._treeStandIn === true)
      return createElement(
        AriaTreeItem as ElementType,
        {
          key: item.id,
          id: item.id,
          textValue: "",
          isDisabled: true,
          style: { display: "none" },
        } satisfies Forwarded<"TreeItem">,
        createElement(AriaTreeItemContent as ElementType, null, ""),
      );
    const kids = childrenOf(input.root, item);
    const childItems = kids.filter(
      (kid) => catalogTypeName(input.root, kid) === "TreeItem",
    );
    const others = kids.filter(
      (kid) => catalogTypeName(input.root, kid) !== "TreeItem",
    );
    const id = resolveStaticItemKey(
      item.props as Record<string, unknown>,
      item.id,
    );
    // ADR-256 Phase 5h — an item whose row is its `TreeItemContent` is the reference's RAC
    // `TreeItem`: the content node (RAC `TreeItemContent` — its chevron `Button`, text …) then the
    // child items.
    const content = others.find(
      (kid) => catalogTypeName(input.root, kid) === "TreeItemContent",
    );
    if (content) {
      const text = childrenOf(input.root, content).find(
        (kid) => catalogTypeName(input.root, kid) === "Text",
      );
      return createElement(
        AriaTreeItem as ElementType,
        {
          key: id === item.id ? item.id : `${item.id}#${id}`,
          "data-catalog-id": item.id,
          ...treeRowStyle(input, item),
          id,
          textValue: text
            ? resolveTextSourceText(
                "Text",
                text.props as Record<string, unknown>,
              )
            : "",
          isDisabled: item.props.isDisabled === true,
          // ADR-259 Phase 1: RAC's item link (`data-href` · `data-target` · `data-rel`).
          ...catalogItemLinkProps(item.props),
          ...catalogS2RacProps(
            getPrimitiveBinding("TreeItem")?.props.accepts,
            item.props,
          ),
          // (The item's own rules — its `onAction` · press · hover.)
          ...input.handlersOf?.(item.id),
        } satisfies Forwarded<"TreeItem">,
        ...others.map((kid) => input.renderChild(kid.id)),
        ...treeItemElements(input, childItems),
      );
    }
    const title = others.length
      ? ""
      : resolveTextSourceText(
          "TreeItem",
          item.props as Record<string, unknown>,
        );
    const label = others.find(
      (kid) => catalogTypeName(input.root, kid) === "Text",
    );
    const children = others.map((kid) => input.renderChild(kid.id));
    const treeIssue = item.props[CATALOG_TREE_ISSUE_PROP];
    if (treeIssue)
      children.push(
        createElement(TreeIssue, { key: "issue", issue: treeIssue }),
      );
    return createElement(TreeItem as ElementType, {
      key: id === item.id ? item.id : `${item.id}#${id}`,
      "data-catalog-id": item.id,
      // (A standalone item is the node itself: its authored inline style.)
      ...treeRowStyle(input, item),
      id,
      title,
      textValue: label
        ? resolveTextSourceText("Text", label.props as Record<string, unknown>)
        : title,
      hasChildren: childItems.length > 0,
      showInfoButton: false,
      isDisabled: item.props.isDisabled === true,
      ...catalogItemLinkProps(item.props),
      ...input.handlersOf?.(item.id),
      children,
      childItems: childItems.length
        ? treeItemElements(input, childItems)
        : undefined,
    });
  }
}

const ownsAll = () => true;

export const DELEGATED_TREE: Record<string, DelegatedDomBinding> = {
  tree: {
    // TreeItem children become RAC TreeItems (title/childItems); their other children render.
    // Nested items of a collapsed parent are not rendered (ADR-239 `expandedKeys`).
    // (The Tree draws its items: a rule added on one renders the Tree again — its handlers.)
    watchesChildren: (node, root) => treeItemIds(root, node),
    ownsDescendant: (node, _ancestor, root) => {
      const parent = root.domInputs.get(node.parentId);
      const get = (id: string) => root.domInputs.get(id);
      const typeOf = (entry: CatalogConsumerNode) =>
        catalogTypeName(root, entry);
      return (
        !!parent &&
        typeOf(node) === "TreeItem" &&
        typeOf(parent) === "TreeItem" &&
        !catalogTreeItemExpanded(parent, get, typeOf)
      );
    },
    render: (input) => {
      const props = input.node.props;
      const items = (list: CatalogConsumerNode[]) =>
        treeItemElements(input, list);
      const treeSelected = runtimeState(input, "selectedKeys") as
        string[] | "all";
      // (S2 TreeView `renderActionBar` — its ActionBar child, in S2's wrapper.)
      return catalogWithActionBar(
        input,
        Tree as ElementType,
        {
          ...marker(input),
          ...hiddenRacProps(input),
          key: stateKey(input, selectionKey(marker(input).key, treeSelected)),
          style: input.style,
          "aria-label": str(props["aria-label"] || props.label || "Tree"),
          selectionMode: props.selectionMode ?? "single",
          disallowEmptySelection: bool(props.disallowEmptySelection),
          ...disabledKeysProp(props),
          // RSP `selectionStyle` (checkbox → RAC `toggle`, highlight → `replace`): the shared Tree
          // converts it (`resolveSelectionBehavior`, S2's checkbox when unset).
          selectionStyle: props.selectionStyle,
          // In the Preview the user's expansion is a runtime prop of the record (ADR-250); the
          // declared keys stay in the document. Controlled from the first render (ADR-280).
          ...(input.setRuntimeProps
            ? controlled(
                input,
                EXPANDED_KEYS,
                treeKeys(runtimeState(input, "expandedKeys")) ?? [],
                catalogSelectionValue,
              )
            : {
                expandedKeys: treeKeys(props.expandedKeys),
                defaultExpandedKeys: Array.isArray(props.defaultExpandedKeys)
                  ? props.defaultExpandedKeys
                  : [],
              }),
          // The selection starts from the items set Selected (2026-10-13); a pressed row ·
          // selection checkbox selects it (ADR-256 Phase 5h-2) — the record's runtime value in a
          // running Preview (ADR-280).
          ...controlled(
            input,
            SELECTED_KEYS,
            treeSelected,
            catalogSelectionValue,
          ),
          ...catalogEmptyState(input),
        },
        ...items(
          children(input).filter(
            (child) => catalogTypeName(input.root, child) === "TreeItem",
          ),
        ),
        ...catalogLoadMoreItem(
          input.root,
          input.node,
          input.loadMore,
          TreeLoadMoreItem,
          "tree",
          (id) => input.pages?.(id) ?? false,
          (id, ownerId) => input.moreLoaded?.(id, ownerId) ?? false,
        ),
      );
    },
  },
  treeitem: {
    // A TreeItem outside a Tree (Preview orphan host): one row of a contents-only shared Tree, so
    // the `Tree.css` row (`[data-composition-tree]`) and its chevron apply (4e-11).
    ownsChild: ownsAll,
    render: (input) =>
      createElement(
        Tree as ElementType,
        {
          key: `host:${input.node.id}`,
          "aria-label": "TreeItem sample",
          style: { display: "contents" },
          selectionMode: "none",
        },
        ...treeItemElements(input, [input.node]),
      ),
  },
};
