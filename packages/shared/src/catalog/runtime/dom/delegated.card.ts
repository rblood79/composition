// ADR-353 Phase 2 — delegated DOM bindings of the `card` family (gridlist · avatargroup · card · cardpreview · content · footer · cardview).
// Moved out of `delegatedDom.runtime.ts` unchanged: a document installs only the families its types use
// (`domFamilies.ts`), Builder · Preview install all of them (`domFullInstall.ts`).
import { CATALOG_COMPONENT_SLOT_CONTEXTS } from "../../../components/catalogSlotContexts";
import { CatalogImageCoordinator } from "../imageCoordinator.components";
import { CatalogWaterfallGrid } from "../waterfall.components";
import {
  CatalogSkeletonFill,
  CatalogSkeletonItem,
} from "../skeletonCollection.components";
import { catalogWaterfallLayout } from "../waterfall";
import { createElement, type ElementType } from "react";
import { DEFAULT_SLOT, TextContext } from "react-aria-components";
import {
  GridList as AriaGridList,
  GridListItem as AriaGridListItem,
  GridListLoadMoreItem,
} from "react-aria-components/GridList";
import { Card } from "../../../components/Card";
import { GridList } from "../../../components/GridList";
import { resolveStaticItemKey } from "../../slotRoles";
import { catalogGroupDisabledKeys } from "../groupSelection";
import { type CatalogConsumerNode } from "../compositionRoot";
import { catalogSelectionValue, SELECTED_KEYS } from "../runtimeStateProps";
import { catalogCardViewOf } from "../presence";
import {
  bool,
  catalogEmptyState,
  catalogTypeName,
  children,
  type DelegatedDomInput,
  marker,
  renderAll,
  str,
} from "../delegatedDom.base";
import {
  catalogLoadMoreItem,
  catalogRenderRuns,
  chrome,
  container,
  controlled,
  disabledKeysProp,
  hiddenRacProps,
  isEmptyStateChild,
  opt,
  runtimeState,
  selectionKey,
  stateKey,
  type DelegatedDomBinding,
} from "../delegatedDom.runtime";
import { catalogWithActionBar } from "./delegated.shared.catalogWithActionBar";
import type { Forwarded } from "../forwarded";

/**
 * S2 Card's `TextContext` (`@react-spectrum/s2/src/Card.tsx`): the default slot and the `title` ·
 * `description` slots its Content's Text nodes take (ADR-256 Phase 10 — `racSlot.ts`
 * `S2_SLOT_PROVIDERS.Card` predicts the same table).
 */
const CARD_TEXT_SLOTS = {
  slots: { [DEFAULT_SLOT]: {}, title: {}, description: {} },
};

/** A Card's title text — its `Text[slot=title]` node's, at any depth (the S2 Card's name in a CardView). */
function cardTitleText(input: DelegatedDomInput): string {
  const stack = [...children(input)];
  while (stack.length) {
    const node = stack.shift()!;
    if (
      catalogTypeName(input.root, node) === "Text" &&
      node.props.slot === "title"
    )
      return String(node.props.children ?? "");
    stack.unshift(
      ...node.children
        .map((id) => input.root.domInputs.get(id))
        .filter((child): child is CatalogConsumerNode => !!child),
    );
  }
  return "";
}

export const DELEGATED_CARD: Record<string, DelegatedDomBinding> = {
  gridlist: {
    ownsChild: (child, _parent, root) =>
      !["GridListItem", "GridListSection"].includes(
        catalogTypeName(root, child),
      ) && !isEmptyStateChild(child, root),
    render: (input) => {
      const props = input.node.props;
      const selected = runtimeState(input, "selectedKeys") as string[] | "all";
      const waterfall = catalogWaterfallLayout(input.node);
      return createElement(
        (waterfall ? CatalogWaterfallGrid : GridList) as ElementType,
        {
          ...(waterfall ? { as: GridList } : {}),
          ...marker(input),
          ...hiddenRacProps(input),
          key: stateKey(input, selectionKey(marker(input).key, selected)),
          style: input.style,
          "aria-label": str(props.label || "Grid List"),
          variant: props.variant || "default",
          isQuiet: bool(props.isQuiet),
          // (RAC GridList lays out `stack` · `grid`; a waterfall is a grid whose rows are placed —
          // `CatalogWaterfallGrid`, RAC's `WaterfallLayout` keeps the grid's keyboard model.)
          layout: waterfall ? "grid" : props.layout || "grid",
          selectionMode: props.selectionMode ?? "none",
          selectionStyle: props.selectionStyle || undefined,
          disallowEmptySelection: bool(props.disallowEmptySelection),
          ...disabledKeysProp(props),
          ...controlled(input, SELECTED_KEYS, selected, catalogSelectionValue),
          ...catalogEmptyState(input),
        },
        ...catalogRenderRuns(
          input,
          children(input).filter((child) =>
            ["GridListItem", "GridListSection"].includes(
              catalogTypeName(input.root, child),
            ),
          ),
          GridListLoadMoreItem,
          "list",
        ),
        ...catalogLoadMoreItem(
          input.root,
          input.node,
          input.loadMore,
          GridListLoadMoreItem,
          "list",
          (id) => input.pages?.(id) ?? false,
          (id, ownerId) => input.moreLoaded?.(id, ownerId) ?? false,
        ),
      );
    },
  },
  // S2 AvatarGroup: a `role="group"` named by its label — the Text node after the avatars
  // (`useLabel`; the label text is the same name).
  avatargroup: {
    render: (input) =>
      createElement(
        "div",
        {
          ...marker(input),
          role: "group",
          "aria-label":
            str(
              children(input).find(
                (child) => catalogTypeName(input.root, child) === "Text",
              )?.props.children,
            ).trim() || undefined,
          style: {
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            ...input.style,
          },
        },
        createElement(
          CATALOG_COMPONENT_SLOT_CONTEXTS.Avatar.Provider,
          { value: { size: input.node.props.size, isOverBackground: true } },
          ...renderAll(input),
        ),
      ),
  },
  // S2 Card (ADR-256 Phase 10): the shared Card box around its child nodes in order — CardPreview ·
  // Content · Footer. Like S2's Card it gives its descendants the `TextContext` slots `title` ·
  // `description` (`@react-spectrum/s2/src/Card.tsx` — the Content's two Text nodes; the Card rule's
  // `[slot]` selectors style them). In a CardView it is the RAC `GridListItem` of the view's RAC
  // GridList (S2 `InternalCardViewContext` — its row; RAC's gridcell is `display: contents`), named
  // by its title text.
  card: {
    render: (input) => {
      const props = input.node.props;
      // (S2 `Card.tsx`: its content inside an `ImageCoordinator` — the preview's pictures show together;
      //  in a CardView the CardView's coordinates them all — S2's nested coordinator passes through.)
      const content = createElement(
        TextContext.Provider,
        { value: CARD_TEXT_SLOTS },
        createElement(CatalogImageCoordinator, null, ...renderAll(input)),
      );
      if (
        catalogCardViewOf(
          input.node,
          (id) => input.root.domInputs.get(id),
          (record) => catalogTypeName(input.root, record),
        )
      )
        return createElement(
          AriaGridListItem as ElementType,
          {
            ...marker(input),
            ...hiddenRacProps(input),
            id: resolveStaticItemKey(
              props as Record<string, unknown>,
              input.node.id,
            ),
            textValue:
              str(props.textValue) || cardTitleText(input) || undefined,
            className: "react-aria-Card",
            style: input.style,
            "data-variant": str(props.variant || "primary"),
            "data-size": str(props.size || "M"),
            "data-density": str(props.density || "regular"),
            href: opt(props.href),
            target: opt(props.target),
          } satisfies Forwarded<"GridListItem">,
          content,
        );
      return createElement(
        Card as ElementType,
        {
          ...marker(input),
          style: input.style,
          variant: props.variant || undefined,
          size: props.size || "M",
          density: props.density || undefined,
          isSelected: bool(props.isSelected),
          isDisabled: bool(props.isDisabled),
          // S2: a standalone Card with an `href` is a RAC Link (`Card.tsx`).
          href: opt(props.href),
          target: opt(props.target),
        },
        content,
      );
    },
  },
  // S2 CardPreview (`@react-spectrum/s2` 1.8.0 mounted — G5 example 13): `div[slot=preview]` around
  // an inner `div` holding the media. The inner box does not lay out (`display: contents`) — the
  // Canvas has one box, the CardPreview node's.
  cardpreview: {
    render: (input) =>
      createElement(
        "div",
        {
          ...marker(input),
          ...chrome(input, "CardPreview"),
          slot: "preview",
          style: input.style,
        },
        createElement(
          "div",
          { style: { display: "contents" } },
          ...renderAll(input),
        ),
      ),
  },
  // ADR-256 Phase 10: S2 Content · Footer — plain sections; their owner arranges them. (Keyed by the
  // type's binding id; their renderer ids are `s2content` · `s2footer`.)
  content: {
    render: container("div", (input) => chrome(input, "Content")),
  },
  // (S2 Footer is a `footer` element — the S2 mount, G5 example 13.)
  footer: {
    render: container("footer", (input) => chrome(input, "Footer")),
  },
  // S2 CardView (ADR-256 Phase 10): a RAC GridList of its Cards (`@react-spectrum/s2/src/CardView.tsx`
  // — its cards are GridListItems). Its selection is RAC's: the Cards' `isSelected` start it while it
  // selects (`selectionMode` — as a TagGroup's Tags), their `isDisabled` disable the item.
  cardview: {
    ownsChild: (child, _parent, root) =>
      catalogTypeName(root, child) !== "Card",
    render: (input) => {
      const props = input.node.props;
      const cards = children(input).filter(
        (child) => catalogTypeName(input.root, child) === "Card",
      );
      const key = (card: CatalogConsumerNode) =>
        resolveStaticItemKey(card.props as Record<string, unknown>, card.id);
      const selectionMode = str(props.selectionMode || "none");
      const selected = runtimeState(input, "selectedKeys") as string[];
      const waterfall = catalogWaterfallLayout(input.node);
      // ADR-314 Phase 4 — S2 `SkeletonCollection`: while the CardView's collection loads (its
      //   `loadingState` — the owner's query or its runs', `resolver.ts` `LOADING_STATE_TYPES`), its
      //   Card template is drawn as `skeleton` items after the cards (S2 order: cards · skeletons ·
      //   sentinel). `loading` and `loadingMore` alike; none otherwise.
      const template = children(input)
        .filter(
          (child) =>
            catalogTypeName(input.root, child) === "SkeletonCollection",
        )
        .flatMap((collection) =>
          collection.children
            .map((id) => input.root.domInputs.get(id))
            .filter(
              (card): card is CatalogConsumerNode =>
                !!card && catalogTypeName(input.root, card) === "Card",
            ),
        )[0];
      const loading =
        props.loadingState === "loading" ||
        props.loadingState === "loadingMore";
      const skeletons = loading && template !== undefined;
      const source = input.root.runtime.graph.getEntry(
        input.node.sourceId as never,
      );
      // (A virtualized grid: RAC's `GridLayout` repeats the one node — a waterfall is not virtualized.)
      const virtual =
        source?.kind === "node" &&
        source.rowDisplay?.mode === "virtual" &&
        !waterfall;
      // (One element for every skeleton item — the template's content is the same in each.)
      const skeletonContent = skeletons
        ? input.renderChild(template!.id)
        : null;
      const grid = (count: number) =>
        // (S2 CardView `renderActionBar` — its ActionBar child, in S2's wrapper.)
        catalogWithActionBar(
          input,
          (waterfall ? CatalogWaterfallGrid : AriaGridList) as ElementType,
          {
            ...(waterfall ? { as: AriaGridList } : {}),
            ...marker(input),
            ...hiddenRacProps(input),
            // (A static render: a changed authored selection remounts RAC's uncontrolled state — as
            // a TagGroup's. A running Preview: controlled — ADR-280.)
            key: stateKey(
              input,
              `${input.node.id}:${selectionMode}:${[...selected].join(",")}`,
            ),
            className: "react-aria-CardView",
            "aria-label": str(props["aria-label"] || "Card view"),
            layout: "grid",
            "data-size": str(props.size || "M"),
            // (S2 `density` — the sheet's gap between the cards, §9.1.)
            "data-density": str(props.density || "regular"),
            "data-variant": str(props.variant || "primary"),
            selectionMode,
            // S2 CardView `selectionStyle` (2026-11-18): highlight = RAC `replace`, checkbox = `toggle`
            //   (each Card's selection Checkbox — `catalogSelectionCheckboxHidden`).
            selectionBehavior:
              props.selectionStyle === "highlight" ? "replace" : "toggle",
            ...controlled(
              input,
              SELECTED_KEYS,
              selected,
              catalogSelectionValue,
            ),
            // (Its Cards' own `isDisabled` and the keys it names — S2 `disabledKeys`.)
            disabledKeys: [
              ...new Set([
                ...cards
                  .filter((card) => card.props.isDisabled === true)
                  .map(key),
                ...catalogGroupDisabledKeys(props),
              ]),
            ],
            // S2 CardView `renderEmptyState` (부록 D.3 2단계, 2026-11-23): its IllustratedMessage
            //   child while it has no cards — not while its skeleton items stand in (S2 wraps it so).
            ...(skeletons ? {} : catalogEmptyState(input)),
            style: {
              display: "flex",
              flexWrap: "wrap",
              ...input.style,
            },
          },
          ...catalogRenderRuns(input, cards, GridListLoadMoreItem, "list"),
          ...Array.from({ length: count }, (_, index) =>
            createElement(CatalogSkeletonItem, {
              key: `__skeleton-${index}`,
              id: `__skeleton-${index}`,
              measure: index === 0 && !virtual,
              children: skeletonContent,
            }),
          ),
          // (ADR-310 「더 보기」: S2 CardView `onLoadMore` — RAC's GridList end sentinel. With skeleton
          //  items its spinner is not shown — S2's layouts give the loader no height then.)
          ...catalogLoadMoreItem(
            input.root,
            input.node,
            input.loadMore,
            GridListLoadMoreItem,
            "list",
            (id) => input.pages?.(id) ?? false,
            (id, ownerId) => input.moreLoaded?.(id, ownerId) ?? false,
            skeletons,
          ),
        );
      // (S2 `CardView.tsx` puts the GridList inside an `ImageCoordinator` — `domBinding.components.tsx`
      //  `draw` wraps the finished element, after the rules' handlers and the HTML id reach it.)
      if (!skeletons) return grid(0);
      if (virtual) return grid(1);
      return createElement(CatalogSkeletonFill, {
        key: `${input.node.id}:skeletons`,
        render: grid,
        existing: cards.length,
        waterfall,
        fixedHeight:
          input.style.height !== undefined && input.style.height !== "auto",
      });
    },
  },
};
