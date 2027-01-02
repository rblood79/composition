// ADR-353 Phase 2 — delegated DOM bindings of the `range` family (slider · rangeslider · progressbar · meter · rating).
// Moved out of `delegatedDom.runtime.ts` unchanged: a document installs only the families its types use
// (`domFamilies.ts`), Builder · Preview install all of them (`domFullInstall.ts`).
import { catalogEffectiveStaticColor } from "../staticBackdrop";
import { RangeSlider as CatalogRangeSlider } from "../../../components/RangeSlider";
import { catalogRangeValue } from "../rangeSliderValue";
import { catalogRatingSize, catalogRatingValue } from "../rating";
import { Rating } from "../../../components/Rating";
import { createElement, type ElementType } from "react";
import { Meter as AriaMeter } from "react-aria-components/Meter";
import { ProgressBar as AriaProgressBar } from "react-aria-components/ProgressBar";
import { Slider as AriaSlider } from "react-aria-components/Slider";
import { catalogNumberFormatOptions } from "../../document/numberFormatValue";
import { VALUE } from "../runtimeStateProps";
import { catalogSliderRange } from "../presence";
import { racSlotProps } from "../racSlot";
import { RacSlotScope } from "../racSlotScope";
import { catalogStateChildren } from "../stateFrames";
import { bool, marker, renderAll, str } from "../delegatedDom.base";
import { CatalogCarouselProgress } from "../carousel.components";
import { catalogCarouselControlOf } from "../carouselLayout";
import {
  chrome,
  controlled,
  num,
  opt,
  runtimeState,
  stateKey,
  type DelegatedDomBinding,
} from "../delegatedDom.runtime";
import { withI18n } from "./delegated.shared.withI18n";
import type { Forwarded } from "../forwarded";

export const DELEGATED_RANGE: Record<string, DelegatedDomBinding> = {
  // ADR-256 Phase 7c: the Slider is RAC's, its children in order — the reference `Label` +
  // `SliderOutput` + `SliderTrack > SliderFill + SliderThumb`, and anything the author put in.
  slider: {
    render: (input) => {
      const props = input.node.props;
      const { min, max } = catalogSliderRange(input.node);
      const value = runtimeState(input, "value");
      return withI18n(
        createElement(RacSlotScope, {
          context: "Slider",
          authored: props.slot,
          render: (resolution) =>
            createElement(AriaSlider as ElementType, {
              ...marker(input),
              ...racSlotProps(resolution),
              // (A static render's value is RAC's run state — `defaultValue`; a document edit of the
              // value starts it again. A running Preview's is controlled — ADR-280.)
              key: stateKey(input, `${input.node.id}:${value}`),
              style: input.style,
              className: "react-aria-Slider",
              "data-size": str(props.size) || "M",
              "data-label-position": str(props.labelPosition) || "top",
              // (S2 start · end — start is the sheet's default, so only end is an attribute.)
              "data-label-align":
                props.labelAlign === "end" ? "end" : undefined,
              "data-emphasized": bool(props.isEmphasized) || undefined,
              ...controlled(input, VALUE, value),
              minValue: min,
              maxValue: max,
              step: num(props.step) ?? 1,
              formatOptions: catalogNumberFormatOptions(props.formatOptions),
              isDisabled: props.isDisabled === true ? true : undefined,
              "aria-labelledby": props["aria-labelledby"],
              "aria-describedby": props["aria-describedby"],
              "aria-details": props["aria-details"],
              // (No visible label: RAC needs a name — the type's own.)
              "aria-label":
                props["aria-label"] ??
                (props["aria-labelledby"] || str(props.label).trim()
                  ? undefined
                  : "Slider"),
              children: catalogStateChildren(input.node.id, () =>
                renderAll(input),
              ),
              // (Unchecked: the document's value — and the running `value` — reach RAC as they are.)
            } satisfies Forwarded<
              "Slider",
              | "value"
              | "defaultValue"
              | "aria-label"
              | "aria-labelledby"
              | "aria-describedby"
              | "aria-details"
            >),
        }),
        props.locale,
      );
    },
  },
  rangeslider: {
    render: (input) => {
      const props = input.node.props;
      const { min, max } = catalogSliderRange(input.node);
      const range = catalogRangeValue(
        runtimeState(input, "value"),
        min,
        max,
        Number(props.step ?? 1),
      );
      const value = range;
      return withI18n(
        createElement(RacSlotScope, {
          context: "Slider",
          authored: props.slot,
          render: (resolution) =>
            createElement(CatalogRangeSlider as ElementType, {
              ...marker(input),
              ...racSlotProps(resolution),
              // (A static render's value is RAC's run state — `defaultValue`; a document edit of the
              // value starts it again. A running Preview's is controlled — ADR-280.)
              key: stateKey(input, `${input.node.id}:${value}`),
              style: input.style,
              className: "react-aria-Slider react-aria-RangeSlider",
              startName: props.startName,
              endName: props.endName,
              form: props.form,
              size: props.size,
              labelPosition: props.labelPosition,
              labelAlign: props.labelAlign,
              trackStyle: props.trackStyle,
              thumbStyle: props.thumbStyle,
              isEmphasized: props.isEmphasized,
              "data-size": str(props.size) || "M",
              "data-label-position": str(props.labelPosition) || "top",
              // (S2 start · end — start is the sheet's default, so only end is an attribute.)
              "data-label-align":
                props.labelAlign === "end" ? "end" : undefined,
              "data-emphasized": bool(props.isEmphasized) || undefined,
              ...controlled(input, VALUE, value),
              minValue: min,
              maxValue: max,
              step: num(props.step) ?? 1,
              formatOptions: catalogNumberFormatOptions(props.formatOptions),
              isDisabled: props.isDisabled === true ? true : undefined,
              "aria-labelledby": props["aria-labelledby"],
              "aria-describedby": props["aria-describedby"],
              "aria-details": props["aria-details"],
              // (No visible label: RAC needs a name — the type's own.)
              "aria-label": props["aria-label"],
              label: str(props.label),
              children: catalogStateChildren(input.node.id, () =>
                renderAll(input),
              ),
            }),
        }),
        props.locale,
      );
    },
  },
  // ADR-256 Phase 7a: the ProgressBar is RAC's, its children in order — the reference `Label` +
  // value text (`{valueText}`) + track > fill (`width: {percentage}%`), and anything the author put
  // in. Its render props are the state frame the bound parts read (Decision 12 — `stateFrames.tsx`).
  progressbar: {
    render: (input) => {
      const props = input.node.props;
      const staticColor = catalogEffectiveStaticColor(input.node);
      const carouselProgress =
        catalogCarouselControlOf(input.root, input.node) === "progress";
      const element = createElement(AriaProgressBar as ElementType, {
        ...marker(input),
        style: input.style,
        className: "react-aria-ProgressBar",
        "data-variant": str(props.variant) || "default",
        "data-size": str(props.size) || "M",
        "data-label-position": str(props.labelPosition) || "top",
        "data-indeterminate": bool(props.isIndeterminate) ? "true" : undefined,
        "data-static-color":
          staticColor === "white" || staticColor === "black"
            ? staticColor
            : undefined,
        value: num(props.value) ?? 0,
        minValue: num(props.minValue) ?? 0,
        maxValue: num(props.maxValue) ?? 100,
        isIndeterminate: bool(props.isIndeterminate),
        valueLabel: opt(props.valueLabel),
        formatOptions: catalogNumberFormatOptions(props.formatOptions),
        // (No visible label: RAC needs a name — the type's own.)
        "aria-label":
          props["aria-label"] ??
          (carouselProgress || str(props.label).trim()
            ? undefined
            : "Progress"),
        children: catalogStateChildren(input.node.id, () => renderAll(input)),
        // (Unchecked: the document's value reaches RAC as it is.)
      } satisfies Forwarded<"ProgressBar", "aria-label">);
      return withI18n(
        carouselProgress
          ? createElement(CatalogCarouselProgress, { element })
          : element,
        props.locale,
      );
    },
  },
  // ADR-256 Phase 7b: the Meter is RAC's, its children in order — `Label` + value text
  // (`{valueText}`) + track > fill (`width: {percentage}%`) and anything the author put in; its
  // render props are the frame the bound parts read (Decision 12).
  meter: {
    render: (input) => {
      const props = input.node.props;
      const staticColor = catalogEffectiveStaticColor(input.node);
      return withI18n(
        createElement(AriaMeter as ElementType, {
          ...marker(input),
          style: input.style,
          className: "react-aria-Meter",
          "data-variant": str(props.variant) || "informative",
          "data-size": str(props.size) || "M",
          "data-label-position": str(props.labelPosition) || "top",
          "data-static-color":
            staticColor === "white" || staticColor === "black"
              ? staticColor
              : undefined,
          value: num(props.value) ?? 0,
          minValue: num(props.minValue) ?? 0,
          maxValue: num(props.maxValue) ?? 100,
          valueLabel: opt(props.valueLabel),
          formatOptions: catalogNumberFormatOptions(props.formatOptions),
          // (No visible label: RAC needs a name — the type's own.)
          "aria-label": str(props.label).trim() ? undefined : "Meter",
          children: catalogStateChildren(input.node.id, () => renderAll(input)),
        } satisfies Forwarded<"Meter">),
        props.locale,
      );
    },
  },
  // ADR-321 Phase 4 · 5 · ADR-335: a Rating (`components/Rating.tsx` — its stars, its RAC Slider ·
  //  Meter): the running value is its controlled state (`catalogRatingValue` — the running value, else
  //  the start), the rules' · named states' handlers reach its `onChange` (`withRuntime`).
  rating: {
    render: (input) => {
      const props = {
        ...input.node.props,
        ...input.node.derivedProps,
      } as Record<string, unknown>;
      const readOnly = props.isReadOnly === true;
      const value = catalogRatingValue(runtimeState(input, "value"), readOnly);
      const { key, ...root } = {
        ...marker(input),
        ...chrome(input, "Rating"),
        style: input.style,
      };
      return createElement(Rating, {
        ...root,
        key: stateKey(input, `${key}:${value}`),
        ...controlled(input, VALUE, value, (next) =>
          catalogRatingValue(next, false),
        ),
        isReadOnly: readOnly,
        isDisabled: props.isDisabled === true,
        isEmphasized: props.isEmphasized === true,
        size: catalogRatingSize(props.size),
        label: str(props.label).trim(),
        name: opt(props.name),
      });
    },
  },
};
