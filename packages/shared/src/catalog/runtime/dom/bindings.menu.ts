// ADR-353 Phase 2 — DOM bindings of the `menu` family (submenutrigger · unavailablemenuitemtrigger · autocomplete).
// Moved out of `domBinding.runtime.ts` unchanged: a document installs only the families its types use
// (`domFamilies.ts`), Builder · Preview install all of them (`domFullInstall.ts`).
import {
  catalogCommandKeywords,
  catalogCommandOwner,
} from "../commandMenu.components";
import { catalogControlledProps, INPUT_VALUE } from "../runtimeStateProps";
import { createElement, type ElementType, Fragment } from "react";
import * as RAC from "react-aria-components";
import { CatalogAutocomplete } from "../domBinding.components";
import { type DomBinding } from "../domBinding.runtime";
import type { Forwarded } from "../forwarded";

export const BINDINGS_MENU: Readonly<Record<string, DomBinding>> = {
  // ADR-256 Phase 5g: RAC `SubmenuTrigger` — no element of its own; it reads its item (the first
  // child — RAC gives it `aria-haspopup`) and the Popover holding the submenu (the second).
  submenutrigger: (node, _style, children) =>
    children.length < 2
      ? createElement(Fragment, { key: node.id }, ...children)
      : createElement(
          RAC.SubmenuTrigger as ElementType,
          { key: node.id } satisfies Forwarded<"SubmenuTrigger">,
          ...children,
        ),
  // S2 체크리스트 §9.3: S2 `UnavailableMenuItemTrigger` (`Menu.tsx:1074-1091`) — unavailable, RAC's
  // `SubmenuTrigger` around the item and its help Popover (named by its title Heading — the Popover's
  // own `aria-labelledby`, below); available, the item alone. No element of its own.
  unavailablemenuitemtrigger: (node, _style, children) =>
    node.props.isUnavailable !== true || children.length < 2
      ? createElement(Fragment, { key: node.id }, children[0])
      : createElement(
          RAC.SubmenuTrigger as ElementType,
          { key: node.id } satisfies Forwarded<"SubmenuTrigger">,
          ...children,
        ),
  autocomplete: (node, _style, children, context, root) => {
    // (Its list filtered on the server — `inputValue={list.filterText}
    // onInputChange={list.setFilterText}`, no client filter.)
    const runtime = context?.runtime;
    const serverCollection = runtime?.serverFilterOf?.(node.id);
    const command = root && catalogCommandOwner(root, node);
    const authoredQuery = command?.props.commandDefaultQuery;
    const initialQuery =
      typeof authoredQuery === "string"
        ? authoredQuery
        : node.props.defaultInputValue;
    const text =
      runtime?.setRuntimeProps &&
      catalogControlledProps(
        node.id,
        (id, patch) => runtime.setRuntimeProps!(id, patch),
        INPUT_VALUE,
        String(runtime.overrideOf(node.id)?.inputValue ?? initialQuery ?? ""),
      );
    return createElement(
      CatalogAutocomplete as ElementType,
      {
        key: node.id,
        // (A running Preview: its text controlled from the record's runtime value — ADR-280.)
        ...(text
          ? serverCollection && runtime?.setFilterText
            ? {
                ...text,
                onInputChange: (value: string) => {
                  (text.onInputChange as (next: string) => void)(value);
                  runtime.setFilterText!(serverCollection, value);
                },
                serverFiltered: true,
              }
            : text
          : typeof initialQuery === "string"
            ? { defaultInputValue: initialQuery }
            : {}),
        disableAutoFocusFirst:
          command?.props.commandAutoHighlight === false ||
          node.props.disableAutoFocusFirst === true,
        disableVirtualFocus: node.props.disableVirtualFocus === true,
        ...(root && command
          ? {
              commandFilter: command.props.commandFilter ?? "contains",
              commandKeywords: catalogCommandKeywords(root, node),
            }
          : {}),
      },
      ...children,
    );
  },
};
