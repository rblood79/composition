// ADR-353 Phase 2 — DOM bindings of the `button` family (actionbutton · linkbutton · button).
// Moved out of `domBinding.runtime.ts` unchanged: a document installs only the families its types use
// (`domFamilies.ts`), Builder · Preview install all of them (`domFullInstall.ts`).
// (a carousel's page · autoplay button and a password field's toggle are their families' — a document
//  with a Button and neither receives neither: ADR-353)
import { catalogDomPart, catalogDomPartIfInstalled } from "../domParts";
import { PASSWORD_VISIBILITY_SLOT } from "../passwordVisibilitySlot";
import { catalogEffectiveStaticColor } from "../staticBackdrop";
import { LinkButton } from "../../../components/LinkButton";
import { createElement, type CSSProperties, type ReactElement } from "react";
import { Button as RacButton } from "react-aria-components/Button";
import { ActionButton } from "../../../components/ActionButton";
import { Button } from "../../../components/Button";
import { type CatalogConsumerNode } from "../compositionRoot";
import { racSlotProps, type RacSlotResolution } from "../racSlot";
import { RacSlotScope } from "../racSlotScope";
import { BUTTON_FORM_FOCUS_ACCEPTS } from "../../bindings/Button.binding";
import {
  buttonDisabled,
  catalogRecordSlot,
  quietState,
  quietStyle,
  type DomBinding,
} from "../domBinding.runtime";
import type { Forwarded } from "../forwarded";

/** A Button node's element (its RAC slot resolved in the parent's Button context). */
/** S2 form · focus props of a Button · ActionButton (binding — editorHidden): the authored ones. */
function buttonFormFocusProps(
  node: CatalogConsumerNode,
): Record<string, unknown> {
  const props: Record<string, unknown> = {};
  for (const key of Object.keys(BUTTON_FORM_FOCUS_ACCEPTS))
    if (node.props[key] !== undefined) props[key] = node.props[key];
  return props;
}

function buttonElement(
  node: CatalogConsumerNode,
  style: CSSProperties,
  children: ReactElement[],
  resolution: RacSlotResolution,
): ReactElement {
  // A TreeItem's expand button (RAC's `chevron` slot — ADR-256 Phase 5h): the reference's plain
  // RAC Button, which `Tree.css` styles (`.react-aria-Button[slot=chevron] { all: unset }`) — the
  // filled `.button-base` paint of a later layer stays off.
  // A Disclosure's trigger (RAC's `trigger` slot — ADR-256 Phase 8c) is the reference's plain RAC
  // Button too: the Disclosure sheet styles it (`.react-aria-Button[slot='trigger']`).
  // A calendar's previous · next Buttons (RAC's `previous` · `next` slots — ADR-256 Phase 9) are the
  // reference starter's plain RAC Buttons too: the calendar sheets style them
  // (`.react-aria-Calendar header > .react-aria-Button`). Only in a calendar (`_calendarNav` — the
  // Canvas' `catalogCalendarNavButton`): an EventCalendar's `previous` · `next` are full Buttons,
  // as the Canvas draws them.
  if (
    resolution.kind === "named" &&
    (resolution.slot === "chevron" ||
      resolution.slot === "trigger" ||
      ((resolution.slot === "previous" || resolution.slot === "next") &&
        node.derivedProps?._calendarNav === true))
  )
    return createElement(
      RacButton,
      {
        "data-catalog-id": node.id,
        slot: resolution.slot,
        // (What the document says, as below — Phase 8 판독 M2.)
        ...(buttonDisabled(node) ? { isDisabled: true } : {}),
        ...(node.props.autoFocus === true ? { autoFocus: true } : {}),
        style,
      } satisfies Forwarded<"Button"> as Parameters<typeof RacButton>[0],
      ...children,
      ...(node.props.children === undefined || node.props.children === ""
        ? []
        : [String(node.props.children)]),
    );
  return createElement(
    Button,
    {
      "data-catalog-id": node.id,
      variant: node.props.variant,
      size: node.props.size,
      fillStyle: node.props.fillStyle,
      staticColor: catalogEffectiveStaticColor(node),
      type: node.props.type,
      // Only what the document says (ADR-253 Decision 5): RAC puts an explicit prop over its
      // parent's context, so a default `false` would undo a field's disabled stepper.
      ...(buttonDisabled(node) ? { isDisabled: true } : {}),
      // (S2 `isPending` — the shared Button hides its content and shows the pending circle,
      //  `buttonPending.ts`; RAC marks the element and blocks the press.)
      ...(node.props.isPending === true ? { isPending: true } : {}),
      ...(node.props.autoFocus === true ? { autoFocus: true } : {}),
      ...buttonFormFocusProps(node),
      // RAC's named slot of the parent this Button belongs to (a NumberField's steppers) —
      // ADR-256 Decision 4: the slot the context resolves to (`null` = detached).
      ...racSlotProps(resolution),
      // (A quiet Select's trigger: the field sheet draws the quiet box — `data-quiet` keeps the
      // filled Button paint off, and a rest paint the document wrote stays out while quiet, as
      // on a quiet field's Input.)
      ...quietState(node),
      // (A field's own button keeps its size's corner — the Button rule's `field-button` blocks;
      //  a Button elsewhere is S2's pill.)
      ...(typeof node.derivedProps?.fieldButton === "string"
        ? {
            "data-field-button": node.derivedProps.fieldButton,
            // (It opens its field's overlay — not a NumberField's stepper.)
            isFieldTrigger: node.derivedProps._overlayOpen !== undefined,
          }
        : {}),
      ...(node.derivedProps?._searchFieldPart === true
        ? { "data-search-field-part": "true" }
        : {}),
      ...(node.derivedProps?._pickerTrigger === true
        ? {
            "data-picker": "true",
            "data-invalid": node.derivedProps._pickerInvalid || undefined,
          }
        : {}),
      style: quietStyle(node, style),
    } as unknown as Parameters<typeof Button>[0],
    ...children,
    ...(node.props.children === undefined || node.props.children === ""
      ? []
      : [String(node.props.children)]),
  );
}

export const BINDINGS_BUTTON: Readonly<Record<string, DomBinding>> = {
  actionbutton: (node, style, children) =>
    createElement(RacSlotScope, {
      key: node.id,
      context: "Button",
      authored: catalogRecordSlot(node),
      render: (resolution: RacSlotResolution) =>
        createElement(
          ActionButton,
          {
            "data-catalog-id": node.id,
            "data-icon-only": node.derivedProps?._actionIconOnly || undefined,
            size: node.props.size,
            staticColor: catalogEffectiveStaticColor(node),
            isQuiet: node.props.isQuiet,
            type: node.props.type,
            isPending: node.props.isPending,
            autoFocus: node.props.autoFocus,
            // (A Pagination's shown page · an icon-only step button's word — 2026-11-19.)
            "aria-current": node.props["aria-current"],
            "aria-label": node.props["aria-label"],
            isDisabled: buttonDisabled(node) || node.props.isDisabled,
            ...buttonFormFocusProps(node),
            ...racSlotProps(resolution),
            style,
          } as Parameters<typeof ActionButton>[0],
          ...children,
          typeof node.props.children === "string" ? node.props.children : null,
        ),
    }),
  linkbutton: (node, style, children) =>
    createElement(RacSlotScope, {
      key: node.id,
      context: "Link",
      authored: node.props.slot,
      render: (resolution) =>
        createElement(
          LinkButton,
          {
            key: node.id,
            "data-catalog-id": node.id,
            variant: node.props.variant,
            size: node.props.size,
            fillStyle: node.props.fillStyle,
            staticColor: catalogEffectiveStaticColor(node),
            "data-size": node.props.size,
            "data-variant": node.props.variant,
            "data-fill-style": node.props.fillStyle,
            "data-static-color": catalogEffectiveStaticColor(node),
            href: node.props.href as string | undefined,
            target: node.props.target as string | undefined,
            rel: node.props.rel as string | undefined,
            download: node.props.download,
            hrefLang: node.props.hrefLang,
            ping: node.props.ping,
            referrerPolicy: node.props.referrerPolicy,
            "aria-current": node.props["aria-current"],
            "aria-label": node.props["aria-label"],
            "aria-labelledby": node.props["aria-labelledby"],
            "aria-describedby": node.props["aria-describedby"],
            "aria-details": node.props["aria-details"],
            ...(node.props.isDisabled === true ? { isDisabled: true } : {}),
            autoFocus: node.props.autoFocus,
            ...racSlotProps(resolution),
            style,
          } as Parameters<typeof LinkButton>[0],
          ...children,
          typeof node.props.children === "string" ? node.props.children : null,
        ),
    }),
  button: (node, style, children) =>
    createElement(RacSlotScope, {
      key: node.id,
      context: "Button",
      authored: node.props.slot,
      render: (resolution) => {
        const element = buttonElement(node, style, children, resolution);
        // (`_carouselPage` is the Carousel's projection — its family is the document's)
        if (typeof node.props._carouselPage === "number")
          return createElement(catalogDomPart("CatalogCarouselPageButton"), {
            page: node.props._carouselPage,
            element,
            defaultVariant: node.props._carouselDefaultVariant === true,
            defaultFillStyle: node.props._carouselDefaultFillStyle === true,
          });
        // (a slot name an author can write anywhere: without the family there is no Carousel ·
        //  password field around the Button, and the wrapper would change nothing)
        const Autoplay =
          node.props.slot === "carousel-autoplay"
            ? catalogDomPartIfInstalled("CatalogCarouselAutoplayButton")
            : undefined;
        if (Autoplay) return createElement(Autoplay, { element });
        const Visibility =
          node.props.slot === PASSWORD_VISIBILITY_SLOT
            ? catalogDomPartIfInstalled("PasswordVisibilityButton")
            : undefined;
        return Visibility ? createElement(Visibility, { element }) : element;
      },
    }),
};
