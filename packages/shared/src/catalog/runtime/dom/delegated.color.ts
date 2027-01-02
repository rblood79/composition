// ADR-353 Phase 2 — delegated DOM bindings of the `color` family (colorfield · colorpicker · colorswatchpicker · colorswatchpickeritem).
// Moved out of `delegatedDom.runtime.ts` unchanged: a document installs only the families its types use
// (`domFamilies.ts`), Builder · Preview install all of them (`domFullInstall.ts`).
import {
  CATALOG_COLOR_SWATCH_SELECTION,
  type TokenRef,
  tokenToCSSVar,
} from "@composition/rendering";
import { createElement, type ElementType, type ReactElement } from "react";
import { ColorField as AriaColorField } from "react-aria-components/ColorField";
import { parseColor, type Color } from "react-aria-components/ColorPicker";
import {
  catalogColorFieldChannel,
  catalogColorFieldValue,
} from "../../document/colorValue";
import { catalogRacColor } from "../colorControlParts";
import { catalogPickerInitialColor } from "../sharedPicker";
import {
  CatalogSharedColorSwatchPicker,
  CatalogSharedPicker,
} from "../sharedPicker.components";
import { ColorSwatchPickerItem as AriaColorSwatchPickerItem } from "react-aria-components/ColorSwatchPicker";
import { ColorSwatchPicker } from "../../../components/ColorSwatchPicker";
import { VALUE } from "../runtimeStateProps";
import {
  bool,
  catalogTypeName,
  children,
  marker,
  renderAll,
  str,
} from "../delegatedDom.base";
import {
  controlled,
  opt,
  sharedPickerColor,
  type DelegatedDomBinding,
} from "../delegatedDom.runtime";
import { nodeTreeField } from "./delegated.shared.withI18n";
import type { Forwarded } from "../forwarded";

/**
 * `onInputChange={list.setFilterText}` beside a record's controlled text when its collection is
 * filtered on the server; the collection then shows what the server gave (`defaultFilter` keeps
 * every item — the reference passes `items`, which RAC does not filter).
 */
/** S2 `ColorSwatchPicker`'s selection `div` (`colorHandle.ts`). */
function swatchSelectionRing(): ReactElement {
  const { border, outline } = CATALOG_COLOR_SWATCH_SELECTION;
  return createElement("div", {
    key: "__selection",
    "aria-hidden": true,
    className: "color-swatch-selection",
    style: {
      position: "absolute",
      pointerEvents: "none",
      inset: 0,
      boxSizing: "border-box",
      border: `${border.width}px solid ${tokenToCSSVar(border.token as TokenRef)}`,
      outline: `${outline.width}px solid ${tokenToCSSVar(outline.token as TokenRef)}`,
      outlineOffset: outline.offset,
      forcedColorAdjust: "none",
      borderRadius: "inherit",
    },
  });
}

export const DELEGATED_COLOR: Record<string, DelegatedDomBinding> = {
  colorfield: nodeTreeField(
    AriaColorField,
    "ColorField",
    (props, input) => {
      // (A running Preview's `value` — a rule's write, the user's edit — over the authored one.)
      const value = props.value ?? props.defaultValue;
      return {
        defaultValue: opt(value),
        ...catalogColorFieldChannel(
          props,
          (input && sharedPickerColor(input)) ?? value,
        ),
        isWheelDisabled: bool(props.isWheelDisabled),
      } satisfies Forwarded<"ColorField">;
    },
    undefined,
    "start",
    (next, props) => (next ? catalogColorFieldValue(props, next as Color) : ""),
  ),
  colorpicker: {
    render: (input) =>
      createElement(
        "div",
        {
          ...marker(input),
          className: "react-aria-ColorPicker ",
          "data-size": str(input.node.props.size ?? "M"),
          "data-variant": opt(input.node.props.variant),
          style: input.style,
        },
        createElement(
          CatalogSharedPicker,
          { color: catalogPickerInitialColor(input.node.props) },
          ...renderAll(input),
        ),
      ),
  },
  // ADR-256 Phase 5b: a ColorSwatchPicker is RAC `ColorSwatchPicker` — its items in order (each
  // a RAC `ColorSwatchPickerItem` node holding its ColorSwatch).
  colorswatchpicker: {
    render: (input) => {
      const props = input.node.props;
      const sharedColor = sharedPickerColor(input);
      return createElement(
        sharedColor
          ? CatalogSharedColorSwatchPicker
          : (ColorSwatchPicker as ElementType),
        {
          ...marker(input),
          // (S2 `density` — the sheet's `[data-density]` gap; §9.1, 2026-11-24.)
          "data-density": str(props.density) || undefined,
          style: input.style,
          // (ADR-280 — a running Preview controls it from the record's runtime `value`.)
          ...(sharedColor
            ? {}
            : input.setRuntimeProps
              ? controlled(
                  input,
                  VALUE,
                  catalogRacColor(props.value ?? props.defaultValue) ?? null,
                  (next) =>
                    next &&
                    typeof (next as { toString?: unknown }).toString ===
                      "function"
                      ? (next as { toString(format: string): string }).toString(
                          "hex",
                        )
                      : null,
                )
              : { defaultValue: catalogRacColor(props.defaultValue) }),
          ...(props.layout === "grid" || props.layout === "stack"
            ? { layout: props.layout }
            : {}),
        },
        ...renderAll(
          input,
          children(input).filter(
            (child) =>
              catalogTypeName(input.root, child) === "ColorSwatchPickerItem",
          ),
        ),
      );
    },
  },
  // ADR-256 Phase 5b: the picker's item — RAC `ColorSwatchPickerItem` (its `color` is the picker's
  // value for it and the ColorSwatch inside shows it through RAC's context), its children in order.
  colorswatchpickeritem: {
    render: (input) => {
      const props = input.node.props;
      const picker = input.root.domInputs.get(input.node.parentId);
      let color;
      try {
        color = parseColor(String(props.color || "#3b82f6"));
      } catch {
        color = parseColor("#3b82f6");
      }
      const element = createElement(AriaColorSwatchPickerItem as ElementType, {
        ...marker(input),
        // (RAC's item id is its color and may not change — a new color is a new item.)
        key: `${input.node.id}:${color.toString("hexa")}`,
        style: input.style,
        className: "react-aria-ColorSwatchPickerItem",
        color,
        isDisabled: bool(props.isDisabled) || picker?.props.isDisabled === true,
        // S2 `ColorSwatchPicker`: the selected item's selection `div` after its swatch
        // (`colorHandle.ts` — the Canvas `color_swatch` reads the same values).
        children: ({ isSelected }: { isSelected: boolean }) => [
          ...renderAll(input),
          isSelected ? swatchSelectionRing() : null,
        ],
      } satisfies Forwarded<"ColorSwatchPickerItem">);
      // (Outside a picker RAC needs its collection: a host with no box.)
      return picker &&
        catalogTypeName(input.root, picker) === "ColorSwatchPicker"
        ? element
        : createElement(
            ColorSwatchPicker as ElementType,
            {
              key: `host:${input.node.id}`,
              "aria-label": "Color swatch sample",
              style: { display: "contents" },
            },
            element,
          );
    },
  },
};
