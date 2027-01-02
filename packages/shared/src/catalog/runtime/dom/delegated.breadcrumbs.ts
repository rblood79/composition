// ADR-353 Phase 2 — delegated DOM bindings of the `breadcrumbs` family (breadcrumbs · breadcrumb).
// Moved out of `delegatedDom.runtime.ts` unchanged: a document installs only the families its types use
// (`domFamilies.ts`), Builder · Preview install all of them (`domFullInstall.ts`).
import { createElement, type ElementType } from "react";
import {
  Breadcrumb as AriaBreadcrumb,
  Breadcrumbs as AriaBreadcrumbs,
} from "react-aria-components/Breadcrumbs";
import { Link as AriaLink } from "react-aria-components/Link";
import { resolveStaticItemKey } from "../../slotRoles";
import { catalogStateChildren } from "../stateFrames";
import { BreadcrumbsRun } from "../delegatedDom.components";
import {
  catalogTypeName,
  children,
  marker,
  renderAll,
} from "../delegatedDom.base";
import { type DelegatedDomBinding } from "../delegatedDom.runtime";
import type { Forwarded } from "../forwarded";

export const DELEGATED_BREADCRUMBS: Record<string, DelegatedDomBinding> = {
  breadcrumbs: {
    ownsChild: (child, _parent, root) =>
      catalogTypeName(root, child) !== "Breadcrumb",
    // S2 `CollapsingCollection` — the crumbs that do not fit go to a folder menu (`BreadcrumbsRun`).
    render: (input) => createElement(BreadcrumbsRun, { input }),
  },
  // A Breadcrumb is S2's (`Breadcrumbs.tsx` `Breadcrumb`, 2026-11-13 — before, ADR-256 Phase 5a's RAC
  // reference `Breadcrumb > Link + ChevronRight` node tree): RAC `Breadcrumb` around its content (the
  // label Text) in a RAC `Link` with the crumb's `href` while not current, in a `div` when current
  // (S2 `currentStyles` — no link), then the separator Icon (the node where S2 draws its chevron —
  // composition keeps it editable; `showWhen` !isCurrent). Its render props (`isCurrent` ·
  // `isDisabled`) are the state frame of the nodes inside. A crumb whose content holds an authored
  // Link draws its children as they are (that Link takes RAC's `LinkContext` — no link in a link).
  // Outside a Breadcrumbs (a Components page sample) RAC needs its collection: a host with no box,
  // and a hidden next crumb that keeps a non-current sample a link.
  breadcrumb: {
    render: (input) => {
      const props = input.node.props;
      const list = children(input);
      const separators = list.filter(
        (child) => child.props.slot === "separator",
      );
      const content = list.filter((child) => child.props.slot !== "separator");
      const authoredLink = content.some(
        (child) => catalogTypeName(input.root, child) === "Link",
      );
      const href =
        typeof props.href === "string" && props.href ? props.href : undefined;
      const element = createElement(AriaBreadcrumb as ElementType, {
        ...marker(input),
        id: resolveStaticItemKey(
          props as Record<string, unknown>,
          input.node.id,
        ),
        style: input.style,
        className: "react-aria-Breadcrumb",
        children: authoredLink
          ? catalogStateChildren(input.node.id, () => renderAll(input))
          : (values) =>
              catalogStateChildren(input.node.id, () => [
                values.isCurrent
                  ? createElement(
                      "div",
                      { key: "current", className: "breadcrumb-current" },
                      ...renderAll(input, content),
                    )
                  : createElement(
                      AriaLink as ElementType,
                      {
                        key: "link",
                        className: "breadcrumb-link",
                        href,
                      } satisfies Forwarded<"Link">,
                      ...renderAll(input, content),
                    ),
                ...renderAll(input, separators),
              ])(values),
      } satisfies Forwarded<"Breadcrumb">);
      const parent = input.root.domInputs.get(input.node.parentId);
      if (parent && catalogTypeName(input.root, parent) === "Breadcrumbs")
        return element;
      return createElement(
        AriaBreadcrumbs as ElementType,
        {
          key: `host:${input.node.id}`,
          "aria-label": "Breadcrumb sample",
          style: { display: "contents" },
        } satisfies Forwarded<"Breadcrumbs">,
        element,
        ...(input.node.displayState !== "current"
          ? [
              createElement(AriaBreadcrumb as ElementType, {
                key: "__orphan-next",
                id: "__orphan-next",
                style: { display: "none" },
              } satisfies Forwarded<"Breadcrumb">),
            ]
          : []),
      );
    },
  },
};
