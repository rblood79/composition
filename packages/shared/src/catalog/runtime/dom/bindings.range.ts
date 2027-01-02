// ADR-353 Phase 2 — DOM bindings of the `range` family (progressbarvalue · progressbartrack · progressbarfill · metervalue · metertrack · meterfill · slideroutput · slidertrack · sliderlabelcontainer · sliderfieldinput · slidertrackbar · sliderfill · sliderthumb).
// Moved out of `domBinding.runtime.ts` unchanged: a document installs only the families its types use
// (`domFamilies.ts`), Builder · Preview install all of them (`domFullInstall.ts`).
import { catalogCarouselControlOf } from "../carouselLayout";
import {
  SliderFieldInput as CatalogSliderFieldInput,
  SliderLabelContainer as CatalogSliderLabelContainer,
  SliderThumb as CatalogSliderThumb,
  SliderTrackBar as CatalogSliderTrackBar,
} from "../../../components/RangeSlider";
import {
  createElement,
  type CSSProperties,
  type ElementType,
  type ReactElement,
} from "react";
import * as RAC from "react-aria-components";
import { MeterValue } from "../../../components/MeterValue";
import { ProgressBarValue } from "../../../components/ProgressBarValue";
import { CATALOG_COLOR_CHECKER_CSS } from "@composition/rendering";
import { type CatalogConsumerNode } from "../compositionRoot";
import { catalogDeviceScaledCss } from "../deviceTypography";
import {
  CATALOG_SLIDER_THICK_TRACK,
  catalogProgressFillOwner,
} from "../presence";
import { catalogStateChildren } from "../stateFrames";
import { catalogRacOwnsText } from "../valueBindings";
import {
  COLOR_FACE_OUTLINE,
  type DomBinding,
  withoutRacPlacement,
} from "../domBinding.runtime";
import type { Forwarded } from "../forwarded";

/**
 * S2 `trackStyle: thick` on a Slider's bar · fill (the derived `trackStyle`): the S2 sm corner, and
 * the bar's 16 height (ADR-295 후속: an S2 `size()` number — the device formula of the desktop px).
 */
function sliderThickTrack(
  node: CatalogConsumerNode,
  style: CSSProperties,
  bar: boolean,
): { style: CSSProperties; "data-track-style"?: "thick" } {
  if (node.derivedProps?.trackStyle !== "thick") return { style };
  return {
    "data-track-style": "thick",
    style: {
      ...style,
      ...(bar
        ? { height: catalogDeviceScaledCss(CATALOG_SLIDER_THICK_TRACK.height) }
        : {}),
      borderRadius: CATALOG_SLIDER_THICK_TRACK.radius,
    },
  };
}

/**
 * S2 1.8.2 Slider value text (`Slider.tsx` — the presence's `_valueChars` · `_valueAlign`): `${n}ch`
 * wide and at least as wide (an authored width wins), tabular digits, its text at its row's side.
 * The SliderOutput rule's box is a flex box, where `text-align` does not move the text (its
 * anonymous item is only as wide as the text) — `justify-content` does, as S2's `textAlign` on its
 * blockified `<output>`. The Canvas reads the same (`sliderValueWidth`, `sliderValueText`).
 */
function sliderValueStyle(
  node: CatalogConsumerNode,
  style: CSSProperties,
): CSSProperties {
  const chars = node.derivedProps?._valueChars;
  if (typeof chars !== "number") return style;
  const align = node.derivedProps?._valueAlign;
  return {
    width: `${chars}ch`,
    minWidth: `${chars}ch`,
    ...style,
    fontVariantNumeric: "tabular-nums",
    justifyContent: align === "end" ? "flex-end" : "flex-start",
  };
}

/** A progress part's element (a ProgressBar's · Meter's value text, track and fill). */
function progressPart(
  node: CatalogConsumerNode,
  style: CSSProperties,
  className: string,
  children: ReactElement[] = [],
): ReactElement {
  return createElement(
    "div",
    { key: node.id, "data-catalog-id": node.id, className, style },
    ...children,
  );
}

/** ADR-335 — a Meter's · ProgressBar's value text: its static leaf (`span.value`). */
function progressValue(
  component: typeof MeterValue | typeof ProgressBarValue,
  node: CatalogConsumerNode,
  style: CSSProperties,
): ReactElement {
  return createElement(
    component,
    {
      key: node.id,
      "data-catalog-id": node.id,
      // (Its own class: an authored class follows it — `withHtmlId` — as on the `span` before.)
      className: "value",
      style:
        node.visual.whiteSpace !== undefined
          ? {
              ...style,
              whiteSpace: node.visual.whiteSpace as CSSProperties["whiteSpace"],
            }
          : style,
    },
    String(node.props.children ?? ""),
  );
}

export const BINDINGS_RANGE: Readonly<Record<string, DomBinding>> = {
  // (A Select · ComboBox draws its node tree — `delegatedDom` `select` · `combobox`, ADR-256 Phase
  // 6c · 6d.)
  // ADR-256 Phase 7a: a ProgressBar's parts in its RAC children — the reference's value text and
  // `div.track > div.fill`, with the classes the ProgressBar sheet styles (`.value` · `.bar` ·
  // `.fill`). Their bound text · width are the owner's render props (`valueBindings.ts`).
  progressbarvalue: (node, style) =>
    progressValue(ProgressBarValue, node, style),
  progressbartrack: (node, style, children) =>
    progressPart(node, style, "bar", children),
  progressbarfill: (node, style, _children, _context, root) => {
    const owner =
      root &&
      catalogProgressFillOwner(
        node,
        (id) => root.domInputs.get(id),
        root.typeOf,
      );
    const fillStyle =
      root && owner && catalogCarouselControlOf(root, owner) === "progress"
        ? {
            ...style,
            width: "calc(var(--carousel-progress, 0) * 100%)",
            // The native scroll already animates this width on every frame.
            transitionProperty: "none",
          }
        : style;
    return progressPart(node, fillStyle, "fill");
  },
  // ADR-256 Phase 7b: a Meter's parts — the same elements (the Meter sheet's `.value` · `.bar` · `.fill`).
  metervalue: (node, style) => progressValue(MeterValue, node, style),
  metertrack: (node, style, children) =>
    progressPart(node, style, "bar", children),
  meterfill: (node, style) => progressPart(node, style, "fill"),
  // ADR-256 Phase 7c: a Slider's parts are RAC's, in the Slider's context. The output writes RAC's
  // value text unless the node has its own; the fill and the thumbs keep RAC's placement (the
  // node's own style never moves them — `RAC_PLACED_KEYS`).
  slideroutput: (node, style) =>
    createElement(
      RAC.SliderOutput as ElementType,
      // (Its box and line are its own sheet's at the Slider's size; its variant named, so the sheet's
      //  disabled color — `[data-variant][data-disabled]` — reaches it.)
      {
        key: node.id,
        "data-catalog-id": node.id,
        "data-size": String(node.props.size ?? "M"),
        "data-variant": "default",
        style: sliderValueStyle(node, style),
      } satisfies Forwarded<"SliderOutput">,
      ...(catalogRacOwnsText(node) || node.derivedProps?._fieldComposed === true
        ? []
        : [String(node.props.children ?? "")]),
    ),
  slidertrack: (node, style, children) =>
    createElement(RAC.SliderTrack as ElementType, {
      key: node.id,
      "data-catalog-id": node.id,
      "data-size": String(node.props.size ?? "M"),
      style,
      // S2 ColorSlider: the channel gradient over the checkerboard, the face outline (none while
      // disabled) — `colorHandle.ts`, the Canvas `color_slider_track`.
      ...(typeof node.derivedProps?._colorGradient === "string"
        ? {
            style: ({
              defaultStyle,
              isDisabled,
            }: {
              defaultStyle: CSSProperties;
              isDisabled: boolean;
            }) => ({
              ...defaultStyle,
              ...style,
              ...(isDisabled
                ? {}
                : {
                    ...COLOR_FACE_OUTLINE,
                    background: `${defaultStyle.background}, ${CATALOG_COLOR_CHECKER_CSS}`,
                  }),
            }),
          }
        : {}),
      children: catalogStateChildren(node.id, () => children),
    } satisfies Forwarded<"SliderTrack">),
  // S2 `upperTrack` (2026-11-18): the bar in the track row, holding the fill (`SliderTrackBar` — its
  // disabled look is the Slider's RAC state). A thick bar is 16 with the S2 sm corner (the Canvas
  // reads the same values: `CATALOG_SLIDER_THICK_TRACK` in `styleOf`, the rule's `track-style` block).
  // S2 `labelContainer` · field input `div` (2026-11-18): a Slider's two rows — plain `div`s.
  sliderlabelcontainer: (node, style, children) =>
    createElement(
      CatalogSliderLabelContainer as ElementType,
      { key: node.id, "data-catalog-id": node.id, style },
      ...children,
    ),
  sliderfieldinput: (node, style, children) =>
    createElement(
      CatalogSliderFieldInput as ElementType,
      {
        key: node.id,
        "data-catalog-id": node.id,
        size: String(node.props.size ?? "M"),
        style,
      },
      ...children,
    ),
  slidertrackbar: (node, style, children) =>
    createElement(
      CatalogSliderTrackBar as ElementType,
      {
        key: node.id,
        "data-catalog-id": node.id,
        ...sliderThickTrack(node, style, true),
      },
      ...children,
    ),
  sliderfill: (node, style) =>
    createElement(RAC.SliderFill as ElementType, {
      key: node.id,
      "data-catalog-id": node.id,
      // (S2 `isEmphasized` — the SliderFill sheet's variant, derived from the Slider; always named, so
      //  the sheet's disabled branch — `[data-variant][data-disabled]` — reaches the default fill.)
      "data-variant":
        node.derivedProps?.variant === "emphasized" ? "emphasized" : "default",
      ...(node.derivedProps?.trackStyle === "thick"
        ? { "data-track-style": "thick" }
        : {}),
      // (S2 `fillOffset` — RAC's own fill placement starts there; derived from the Slider.)
      ...(typeof node.derivedProps?._fillOffset === "number"
        ? { offset: node.derivedProps._fillOffset }
        : {}),
      style: ({ defaultStyle }: { defaultStyle: CSSProperties }) => ({
        ...withoutRacPlacement(sliderThickTrack(node, style, false).style),
        ...defaultStyle,
      }),
    } satisfies Forwarded<"SliderFill">),
  // (A thumb's `index` is its place among its track's thumbs — `renderNode` gives it.)
  sliderthumb: (node, style) => {
    // S2 `thumbStyle: precise` — a narrow bar (width 6, size + 2 tall; the Canvas layout's values).
    const size = Number(node.visual.height ?? node.visual.width ?? 18);
    const precise = node.derivedProps?.thumbStyle === "precise";
    return createElement(CatalogSliderThumb as ElementType, {
      key: node.id,
      "data-catalog-id": node.id,
      ...(precise ? { "data-thumb-style": "precise" } : {}),
      index: Number(node.props.index ?? node.props._thumbIndex ?? 0),
      name:
        typeof node.derivedProps?.name === "string"
          ? node.derivedProps.name
          : undefined,
      form:
        typeof node.derivedProps?.form === "string"
          ? node.derivedProps.form
          : undefined,
      "aria-label":
        typeof node.derivedProps?.thumbLabel === "string"
          ? node.derivedProps.thumbLabel
          : undefined,
      // (ADR-295 후속: S2 `size()` numbers — the device formula of the desktop px.)
      style: precise
        ? {
            ...withoutRacPlacement(style),
            width: catalogDeviceScaledCss(6),
            height: catalogDeviceScaledCss(size + 2),
          }
        : withoutRacPlacement(style),
    });
  },
};
