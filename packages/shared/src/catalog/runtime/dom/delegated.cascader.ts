// ADR-353 Phase 2 — delegated DOM bindings of the `cascader` family (cascader · cascaderitem · cascaderlist).
// Moved out of `delegatedDom.runtime.ts` unchanged: a document installs only the families its types use
// (`domFamilies.ts`), Builder · Preview install all of them (`domFullInstall.ts`).
import { catalogOwnedPartSource } from "../../document/originFork";
import { catalogSelectionCountText } from "../../document/selectionCountValue";
import { CascaderItem, CascaderList } from "../../../components/Cascader";
import { CatalogCascader } from "../cascader.components";
import {
  CASCADER_COUNT_SLOT,
  CASCADER_ITEM_TYPE,
  cascaderMode,
  cascaderMultiple,
  cascaderStartKeys,
  cascaderTableMemo,
  cascaderValueKeys,
  catalogCascaderItems,
  catalogCascaderList,
} from "../cascader";
import {
  createElement,
  type CSSProperties,
  type ReactElement,
  type ReactNode,
} from "react";
import { type CatalogConsumerNode } from "../compositionRoot";
import { catalogStateChildren } from "../stateFrames";
import { catalogTypeName, marker, renderAll, str } from "../delegatedDom.base";
import {
  domLookup,
  fieldBase,
  openState,
  type DelegatedDomBinding,
} from "../delegatedDom.runtime";

export const DELEGATED_CASCADER: Record<string, DelegatedDomBinding> = {
  // ADR-322 Phase 1: a Cascader's closed field — its part nodes (Select's origins) inside the
  //  contexts the field gives (`components/Cascader.tsx` — ADR-335); its items are the hierarchy,
  //  drawn by none.
  cascader: {
    // (Its items are its hierarchy: an item's key · name edit re-renders the field — ADR-326 §4.2,
    //  read through `catalogCascaderItems` in the Popover's list box.)
    watchesChildren: (node, root) => {
      const ids: string[] = [];
      const get = (id: string) => root.domInputs.get(id);
      const typeOf = (record: CatalogConsumerNode) =>
        catalogTypeName(root, record);
      const visit = (child: CatalogConsumerNode | undefined) => {
        if (!child || typeOf(child) !== CASCADER_ITEM_TYPE) return;
        ids.push(child.id);
        child.children.forEach((id) => visit(get(id)));
      };
      // (Its Popovers even without a list box — a list box removed and put back by Undo comes in
      //  as a change of the Popover's children: watching only a list box present dropped it.)
      for (const id of node.children) {
        const popover = get(id);
        if (popover && typeOf(popover) === "Popover") ids.push(popover.id);
      }
      const list = catalogCascaderList(node, get, typeOf);
      if (list) ids.push(list.id);
      catalogCascaderItems(node, get, typeOf).forEach(visit);
      return ids;
    },
    render: (input) => {
      const props = input.node.props;
      const { get, typeOf } = domLookup(input);
      // (The run's value: its runtime value once written — `null` · `[]` = cleared — else the start
      //  value; a key, or a key list while `multiple` — 사용자 결정 3.)
      const own = input.runtimeProps?.(input.node.id);
      const keys =
        own && "value" in own
          ? cascaderValueKeys(own.value)
          : cascaderStartKeys(props);
      const multiple = cascaderMultiple(props);
      const mode = cascaderMode(props);
      // (ADR-322 Phase 6 — levels loaded one by one: the branches not opened yet are branches.)
      const levels = input.cascaderLevels?.(input.node.id);
      const open = input.setRuntimeProps
        ? (openState(input) as {
            isOpen?: boolean;
            onOpenChange?: (open: boolean) => void;
          })
        : {};
      const {
        necessityIndicator: _necessity,
        labelPosition,
        labelAlign,
        isQuiet,
        validate: _validate,
        isReadOnly: _readOnly,
        autoFocus: _autoFocus,
        name: _name,
        isDisabled,
        isRequired,
        isInvalid,
        style,
        key,
        ...base
      } = { ...fieldBase(input), key: marker(input).key };
      // (The run's value is controlled — its runtime value once written, else the start value; a
      //  static render starts there and keeps its own.)
      const value = multiple ? keys : (keys[0] ?? null);
      return createElement(
        CatalogCascader,
        {
          ...base,
          key,
          style,
          "data-size": str(props.size) || "M",
          "data-label-position": labelPosition,
          "data-label-align": labelAlign,
          "data-quiet": isQuiet ? "true" : undefined,
          label: str(props.label).trim(),
          placeholder: str(props.placeholder),
          // (ADR-322 Phase 4 — with its repeated-key notice: the record's derived description.)
          description: str(
            input.node.derivedProps?.description ?? props.description,
          ),
          errorMessage: str(props.errorMessage),
          isDisabled,
          isRequired,
          isInvalid,
          // (Phase 6 — the form value: `name`, and the start keys a form reset goes back to.)
          name: str(props.name) || undefined,
          startKeys: cascaderStartKeys(props),
          levels,
          table: cascaderTableMemo(input.node, get, typeOf, levels),
          mode,
          searchScope:
            props.searchScope === "deep" || props.searchScope === "global"
              ? props.searchScope
              : "level",
          displayMode: props.displayMode,
          separator: props.separator,
          selectionMode: multiple ? "multiple" : "single",
          ...(input.setRuntimeProps
            ? {
                value,
                onChange: (next: string | null | string[]) =>
                  input.setRuntimeProps!(input.node.id, { value: next }),
              }
            : { defaultValue: value }),
          countText: (count: number) =>
            catalogSelectionCountText(count, input.root.environmentLocale),
          isOpen: open.isOpen,
          onOpenChange: open.onOpenChange,
        },
        // (ADR-326 — the open content is its Popover node: RAC draws it while open.)
        ...renderAll(input),
      );
    },
  },
  // ADR-326 (§4.3 개정 시제품): an item's row — drawn only where the open list asks for it (the rows
  //  of the levels shown). This element carries what every node's does (its catalog id, what the
  //  document wrote, and what the DOM pass adds — the state marks); the list's chunk makes it the RAC
  //  item of its mode (`CascaderItem` — `components/Cascader.tsx`).
  cascaderitem: {
    render: (input) => {
      const { key, slot: _slot, ...base } = marker(input);
      const { get, typeOf } = domLookup(input);
      // (Its parts in the document's order, but its next level's items; the chevron is named — a
      //  leaf draws none.)
      const parts: ReactElement[] = [];
      const chevron: ReactElement[] = [];
      const branchOnly: ReactElement[] = [];
      let marked = false;
      for (const id of input.node.children) {
        const child = get(id);
        if (!child || typeOf(child) === "CascaderItem") continue;
        const part = input.renderChild(id);
        parts.push(part);
        if (typeOf(child) === "Icon" && child.props.slot === "descriptor") {
          chevron.push(part);
          branchOnly.push(part);
        }
        // (A branch's item count — 사용자 결정 2026-11-29.)
        if (
          typeOf(child) === "Text" &&
          child.props.slot === CASCADER_COUNT_SLOT
        )
          branchOnly.push(part);
        if (child.props.slot === "selection") marked = true;
      }
      return createElement(CascaderItem, {
        key,
        ...base,
        "data-size": input.node.props.size,
        // (Only what the document wrote — the record also carries rule values the sheet draws —
        //  under a running rule's style: a Hide action's `display: none`.)
        style: {
          ...input.writtenStyleOf?.(input.node.id),
          ...(input.runtimeProps?.(input.node.id)?.style as
            CSSProperties | undefined),
        },
        // (ADR-326 Phase 4 — its check mark stands in for the sheet's glyph (`Menu.css`) and reads
        //  the RAC item's `isSelected`: the row passes its render props as the parts' state frame.)
        ...(marked ? { "data-selection-mark": "" } : {}),
        parts,
        chevron,
        branchOnly,
        frame: (children: readonly ReactNode[]) =>
          catalogStateChildren(input.node.id, () => [...children]) as (
            values: object,
          ) => ReactElement,
      });
    },
  },
  // ADR-326 Phase 2 (§4.3): the level list box — while its `columns` Cascader is open, RAC `Menu`
  //  (the node's element) of the field's table (`CascaderStateContext`). A row takes its item record's
  //  DOM input (`row`) and draws the record's own parts (`parts` — the label Text, a branch's chevron
  //  Icon) with the catalog renderer.
  cascaderlist: {
    render: (input) => {
      const { key, slot: _slot, ...base } = marker(input);
      const popover = input.root.domInputs.get(input.node.parentId);
      const statusRows: Partial<
        Record<"loading" | "retry", { id: string; label: string }>
      > = {};
      for (const id of popover?.children ?? []) {
        const row = input.root.domInputs.get(id);
        if (row?.ruleId !== "CascaderItem") continue;
        const source = catalogOwnedPartSource(
          input.root.runtime.graph,
          row.sourceId,
        );
        const kind = source.endsWith("__retry")
          ? "retry"
          : source.endsWith("__loading")
            ? "loading"
            : undefined;
        if (kind)
          statusRows[kind] = {
            id,
            label: String(
              input.root.domInputs.get(row.children[0]!)?.props.children ?? "",
            ),
          };
      }
      return createElement(CascaderList, {
        key,
        ...base,
        statusRows,
        "data-size": input.node.props.size,
        style: input.style,
        // (A shown row = its item record drawn by the catalog renderer — `cascaderitem`.)
        renderRow: input.renderChild,
      });
    },
  },
};
