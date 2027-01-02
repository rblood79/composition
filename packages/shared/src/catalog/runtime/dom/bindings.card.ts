// ADR-353 Phase 2 — DOM bindings of the `card` family (selectionindicator · imagecoordinator).
// Moved out of `domBinding.runtime.ts` unchanged: a document installs only the families its types use
// (`domFamilies.ts`), Builder · Preview install all of them (`domFullInstall.ts`).
import {
  createElement,
  type CSSProperties,
  type ReactNode,
  useContext,
} from "react";
import * as RAC from "react-aria-components";
import { CatalogImageCoordinator } from "../imageCoordinator.components";
import { type DomBinding } from "../domBinding.runtime";
import type { Forwarded } from "../forwarded";

/**
 * ADR-259 Phase 1 — S2's link-out glyph (`ui-icons/LinkOut`, here the Lucide `external-link`): a
 * decorative svg in the item's end padding, its own right padding outside it, centred on the box
 * (a card's in its bottom padding — `catalogLinkOutCardEndInset`) and in the item's text color
 * (`currentColor`).
 */
/**
 * S2 Card `SelectionIndicator` (2026-11-18): a plain `div` over the card while it is selected — its
 * RAC item's selection in a CardView (RAC `SelectionIndicatorContext`, live in the Preview), else
 * the standalone Card's (`isSelected`). Presses go through to what it covers (S2 `pointerEvents:
 * 'none'`). Not RAC's `SelectionIndicator` — that one needs a `SharedElementTransition`.
 */
function CatalogCardSelectionIndicator({
  id,
  isSelected,
  style,
}: {
  id: string;
  isSelected?: boolean;
  style?: CSSProperties;
}): ReactNode {
  const item = useContext(RAC.SelectionIndicatorContext) as
    { isSelected?: boolean } | null | undefined;
  if (!(isSelected ?? item?.isSelected)) return null;
  return createElement("div", {
    "data-catalog-id": id,
    className: "react-aria-SelectionIndicator",
    "data-variant": "default",
    style: { pointerEvents: "none", ...style },
  });
}

export const BINDINGS_CARD: Readonly<Record<string, DomBinding>> = {
  // ADR-256 Phase 5e: RAC `SelectionIndicator` in its item's context (there while the item is
  // selected); its box is the item sheet's (`.react-aria-Tab .react-aria-SelectionIndicator`).
  // (A Card's is S2's own `SelectionIndicator` div — `CatalogCardSelectionIndicator`.)
  selectionindicator: (node, style) =>
    node.derivedProps?._cardIndicator === true
      ? createElement(CatalogCardSelectionIndicator, {
          key: node.id,
          id: node.id,
          isSelected:
            typeof node.derivedProps._isSelected === "boolean"
              ? node.derivedProps._isSelected
              : undefined,
          style,
        })
      : createElement(RAC.SelectionIndicator, {
          key: node.id,
          "data-catalog-id": node.id,
          "data-variant": "default",
          "data-disabled": node.derivedProps?.isDisabled === true || undefined,
          style,
        } satisfies Forwarded<"SelectionIndicator"> as Parameters<
          typeof RAC.SelectionIndicator
        >[0]),
  // S2 체크리스트 부록 D.2 (2026-11-24): S2 `ImageCoordinator` — no element; the Images in it are
  //   revealed together (`imageCoordinator.components.tsx`).
  imagecoordinator: (node, _style, children) =>
    createElement(
      CatalogImageCoordinator,
      {
        key: node.id,
        timeout:
          typeof node.props.timeout === "number"
            ? node.props.timeout
            : undefined,
        group:
          typeof node.props.group === "string" ? node.props.group : undefined,
      },
      ...children,
    ),
};
