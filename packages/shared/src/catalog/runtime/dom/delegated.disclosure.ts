// ADR-353 Phase 2 — delegated DOM bindings of the `disclosure` family (disclosure · accordion).
// Moved out of `delegatedDom.runtime.ts` unchanged: a document installs only the families its types use
// (`domFamilies.ts`), Builder · Preview install all of them (`domFullInstall.ts`).
import { createElement, type ElementType, type ReactElement } from "react";
import { Disclosure as RacDisclosure } from "react-aria-components/Disclosure";
import { DisclosureGroup as RacDisclosureGroup } from "react-aria-components/DisclosureGroup";
import { CatalogNavigationDisclosure } from "../navigationMenu.components";
import { allowsMultipleExpanded } from "../../../utils/accordionExpansion";
import { catalogItemKey } from "../groupSelection";
import {
  type CatalogCompositionRoot,
  type CatalogConsumerNode,
} from "../compositionRoot";
import {
  catalogAccordionOf,
  catalogDisclosureExpanded,
  catalogGroupDisclosures,
} from "../presence";
import { catalogStateFrame } from "../stateFrames";
import {
  bool,
  catalogTypeName,
  children,
  groupTypeOf,
  marker,
  renderAll,
  str,
} from "../delegatedDom.base";
import {
  opt,
  runtimeState,
  type DelegatedDomBinding,
} from "../delegatedDom.runtime";
import type { Forwarded } from "../forwarded";

/** An Accordion's Disclosures (any depth — RAC context) over the DOM inputs. */
const groupDisclosures = (
  group: CatalogConsumerNode,
  root: CatalogCompositionRoot,
) =>
  catalogGroupDisclosures(
    group,
    (id) => root.domInputs.get(id),
    (record) => catalogTypeName(root, record),
  );

export const DELEGATED_DISCLOSURE: Record<string, DelegatedDomBinding> = {
  // ADR-256 Phase 8c: RAC Disclosure draws its node tree in order — the reference
  // `Heading > Button[slot=trigger] > (chevron + title)` + `DisclosurePanel` (the starter's; RAC's
  // contexts link the trigger and the panel). Its expansion: the declared state, the Preview's runtime
  // value (ADR-250), or its Accordion's.
  disclosure: {
    render: (input) => {
      const props = input.node.props;
      const parent = input.node.parentId
        ? input.root.domInputs.get(input.node.parentId)
        : undefined;
      if (
        parent?.props.catalogNavigationMenu === true &&
        catalogTypeName(input.root, parent) === "Nav"
      ) {
        const requested = input.runtimeProps?.(input.node.id)?.isExpanded;
        return createElement(CatalogNavigationDisclosure, {
          key: input.node.id,
          item: input.node.id,
          requestedExpanded:
            typeof requested === "boolean" ? requested : undefined,
          render: (expanded, onExpandedChange) =>
            catalogStateFrame(
              input.node.id,
              input.node.id,
              { isExpanded: expanded, isDisabled: bool(props.isDisabled) },
              createElement(
                RacDisclosure as ElementType,
                {
                  ...marker(input),
                  id: input.node.id,
                  "data-catalog-navigation-item": input.node.id,
                  style: input.style,
                  "data-size": str(props.size || "M"),
                  "data-density": opt(props.density),
                  "data-quiet": bool(props.isQuiet) || undefined,
                  isDisabled: bool(props.isDisabled),
                  isExpanded: expanded,
                  onExpandedChange,
                } satisfies Forwarded<"Disclosure">,
                ...renderAll(input, children(input)),
              ),
            ),
        });
      }
      // (RAC's group context reaches it through any element — Phase 8 판독 H1.)
      const inGroup = !!catalogAccordionOf(
        input.node,
        (id) => input.root.domInputs.get(id),
        (record) => catalogTypeName(input.root, record),
      );
      const expanded = Boolean(props.isExpanded ?? true);
      // In the Preview the user's expansion is a runtime prop of the record (ADR-250); a static
      // render shows the declared state.
      const runtime = !inGroup ? input.setRuntimeProps : undefined;
      // (Its state for the `showWhen` nodes inside — ADR-256 Decision 7: the expansion is its prop,
      // the Preview's runtime value, else the group's.)
      const frame = (element: ReactElement) =>
        catalogStateFrame(
          input.node.id,
          input.node.id,
          {
            isExpanded: inGroup
              ? catalogDisclosureExpanded(
                  input.node,
                  (id) => input.root.domInputs.get(id),
                  (record) => catalogTypeName(input.root, record),
                )
              : expanded,
            isDisabled: bool(props.isDisabled),
          },
          element,
        );
      return frame(
        createElement(
          RacDisclosure as ElementType,
          {
            ...marker(input),
            key:
              inGroup || runtime
                ? input.node.id
                : `${input.node.id}:${expanded}`,
            // (ADR-308 R9 — in an Accordion its RAC key is the group's expansion key.)
            id: inGroup
              ? catalogItemKey(input.node, groupTypeOf(input.root))
              : input.node.id,
            style: input.style,
            "data-size": str(props.size || "M"),
            // S2 density · quiet · `isInGroup` (the sheet's trigger height, borders — 2026-10-10).
            "data-density": opt(props.density),
            "data-quiet": bool(props.isQuiet) || undefined,
            "data-in-group": inGroup || undefined,
            isDisabled: bool(props.isDisabled),
            ...(inGroup
              ? {}
              : runtime
                ? {
                    isExpanded: expanded,
                    onExpandedChange: (next: boolean) =>
                      runtime(input.node.id, { isExpanded: next }),
                  }
                : { defaultExpanded: expanded }),
          } satisfies Forwarded<"Disclosure">,
          ...renderAll(input, children(input)),
        ),
      );
    },
  },
  accordion: {
    // Its Disclosures — every one its RAC context reaches, at any depth (Phase 8 판독 H1); its
    // expansion is its own `expandedKeys` (ADR-308).
    watchesChildren: (node, root) => {
      const { disclosures, containers } = groupDisclosures(node, root);
      return [node, ...containers, ...disclosures].map((record) => record.id);
    },
    render: (input) => {
      const props = input.node.props;
      const list = children(input);
      // ADR-308 — the expansion is the Accordion's (`expandedKeys` · `defaultExpandedKeys`, or the
      // Preview's runtime `expandedKeys` — a rule's `expand` · `collapse` and the user's clicks
      // write it). No Disclosure's `isExpanded` is read or written for it.
      const keys = (runtimeState(input, "expandedKeys") as string[]).map(
        String,
      );
      const setRuntime = input.setRuntimeProps;
      const multiple = allowsMultipleExpanded(props as Record<string, unknown>);
      // S2 Accordion과 동일하게 RAC DisclosureGroup이 자식의 펼침 상태를 관리한다.
      return createElement(
        RacDisclosureGroup as ElementType,
        {
          ...marker(input),
          key: setRuntime
            ? `${input.node.id}:${multiple}`
            : `${input.node.id}:${multiple}:${keys.join(",")}`,
          className: "react-aria-Accordion",
          style: input.style,
          "data-variant": str(props.variant || "default"),
          "data-size": str(props.size || "M"),
          allowsMultipleExpanded: multiple,
          isDisabled: bool(props.isDisabled),
          ...(setRuntime
            ? {
                expandedKeys: keys,
                onExpandedChange: (next: Set<unknown>) =>
                  setRuntime(input.node.id, {
                    expandedKeys: [...next].map(String),
                  }),
              }
            : { defaultExpandedKeys: keys }),
        } satisfies Forwarded<"DisclosureGroup">,
        ...renderAll(input, list),
      );
    },
  },
};
