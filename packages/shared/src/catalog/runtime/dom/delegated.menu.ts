// ADR-353 Phase 2 — delegated DOM bindings of the `menu` family (menu).
// Moved out of `delegatedDom.runtime.ts` unchanged: a document installs only the families its types use
// (`domFamilies.ts`), Builder · Preview install all of them (`domFullInstall.ts`).
import { createElement, type ElementType } from "react";
import { Menu as AriaMenu, MenuLoadMoreItem } from "react-aria-components/Menu";
import {
  CatalogCommandMenu,
  catalogCommandOwner,
} from "../commandMenu.components";
import { catalogSelectionValue, SELECTED_KEYS } from "../runtimeStateProps";
import { RAC_COLLECTION_CHILD_TYPES } from "../../nesting/nestingRules";
import {
  catalogDomPartParent,
  catalogEmptyState,
  catalogTypeName,
  children,
} from "../delegatedDom.base";
import {
  catalogLoadMoreItem,
  catalogRenderRuns,
  controlled,
  disabledKeysProp,
  hiddenRacProps,
  isEmptyStateChild,
  runtimeState,
  selectionKey,
  type DelegatedDomBinding,
} from "../delegatedDom.runtime";

/** A Menu's RAC collection children (ADR-256 Phase 5g: + SubmenuTrigger). */
/** The triggers whose Popover holds a Menu (RAC `MenuTrigger` · `SubmenuTrigger`). */
const MENU_TRIGGER_TYPES: ReadonlySet<string> = new Set([
  "MenuTrigger",
  "SubmenuTrigger",
]);

const MENU_CHILD_TYPES: ReadonlySet<string> = new Set(
  RAC_COLLECTION_CHILD_TYPES.Menu,
);

export const DELEGATED_MENU: Record<string, DelegatedDomBinding> = {
  menu: {
    // ADR-256 후속 4: a Menu node is RAC's `Menu` — the list — wherever it stands: in a
    // MenuTrigger's or a SubmenuTrigger's Popover (the trigger names it and opens it — RAC's
    // `MenuContext` · `PopoverContext`, Phase 5g), or open in an Autocomplete (its filter — RAC's
    // `SelectableCollectionContext`, G0 example 4).
    ownsChild: (child, _parent, root) => !isEmptyStateChild(child, root),
    render: (input) => {
      const props = input.node.props;
      const command =
        props.catalogCloseDialogOnAction === true
          ? catalogCommandOwner(input.root, input.node)
          : undefined;
      const popover = input.root.domInputs.get(input.node.parentId);
      const trigger = popover && input.root.domInputs.get(popover.parentId);
      const triggered =
        !!popover &&
        !!trigger &&
        catalogTypeName(input.root, popover) === "Popover" &&
        MENU_TRIGGER_TYPES.has(catalogTypeName(input.root, trigger));
      // (In an Autocomplete RAC names the list — its collection props, "Suggestions" localized —
      // and a given name wins over them: no fallback there, G5 example 4.)
      const owner = catalogDomPartParent(input.root, input.node);
      const autocompleted =
        !!owner && catalogTypeName(input.root, owner) === "Autocomplete";
      const selected = runtimeState(input, "selectedKeys") as string[];
      return createElement(
        (props.catalogCloseDialogOnAction === true
          ? CatalogCommandMenu
          : AriaMenu) as ElementType,
        {
          ...hiddenRacProps(input),
          key: input.setRuntimeProps
            ? input.node.id
            : selectionKey(input.node.id, selected),
          "data-catalog-id": input.node.id,
          className: "react-aria-Menu",
          "data-size": props.size || "M",
          style: input.style,
          // (RAC needs a name: in a trigger the trigger's, in an Autocomplete RAC's; open, the
          // author's or "Menu".)
          ...(typeof props["aria-label"] === "string"
            ? { "aria-label": props["aria-label"] }
            : triggered || autocompleted
              ? {}
              : { "aria-label": "Menu" }),
          ...catalogEmptyState(input),
          ...(command && {
            closeOnAction: command.props.commandCloseOnAction !== false,
            shouldFocusWrap: command.props.commandLoop !== false,
          }),
          // (S2 `disabledKeys` · `disallowEmptySelection`, 2026-11-18.)
          ...disabledKeysProp(props),
          ...(props.disallowEmptySelection === true
            ? { disallowEmptySelection: true }
            : {}),
          ...(props.selectionMode && props.selectionMode !== "none"
            ? {
                selectionMode: props.selectionMode,
                // (Its MenuItems set Selected — 2026-10-13; a running Preview controls it.)
                ...controlled(
                  input,
                  SELECTED_KEYS,
                  selected,
                  catalogSelectionValue,
                ),
              }
            : {}),
        },
        ...catalogRenderRuns(
          input,
          children(input).filter((child) =>
            MENU_CHILD_TYPES.has(catalogTypeName(input.root, child)),
          ),
          MenuLoadMoreItem,
          "menu",
        ),
        ...catalogLoadMoreItem(
          input.root,
          input.node,
          input.loadMore,
          MenuLoadMoreItem,
          "menu",
          (id) => input.pages?.(id) ?? false,
          (id, ownerId) => input.moreLoaded?.(id, ownerId) ?? false,
        ),
      );
    },
  },
};
