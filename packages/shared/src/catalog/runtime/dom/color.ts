// ADR-353 Phase 2 — the `color` DOM family: Color 조작기 (ColorField · ColorArea · ColorSlider · ColorWheel · ColorSwatch · ColorPicker).
// What a document that uses one of these types installs (`domFamilies.ts` names the keys); Builder ·
// Preview install every family (`domFullInstall.ts`). Add a key here and in `CATALOG_DOM_FAMILY_KEYS`.
import { type CatalogDomFamily } from "../domInstall";
import { INHERITED_ALL, catalogProviderRow } from "../providerContexts";
import {
  CatalogSharedColorArea,
  CatalogSharedColorSlider,
} from "../sharedPicker.components";
import { BINDINGS_COLOR } from "./bindings.color";
import { DELEGATED_COLOR } from "./delegated.color";
import { ColorArea, ColorAreaContext } from "react-aria-components/ColorArea";
import {
  ColorField,
  ColorFieldContext,
} from "react-aria-components/ColorField";
import {
  ColorSlider,
  ColorSliderContext,
} from "react-aria-components/ColorSlider";
import {
  ColorSwatch,
  ColorSwatchContext,
} from "react-aria-components/ColorSwatch";
import { ColorSwatchPickerContext } from "react-aria-components/ColorSwatchPicker";
import {
  ColorWheel,
  ColorWheelContext,
} from "react-aria-components/ColorWheel";

export const DOM_FAMILY: CatalogDomFamily = {
  name: "color",
  delegated: DELEGATED_COLOR,
  bindings: BINDINGS_COLOR,
  rac: {
    ColorArea,
    ColorField,
    ColorSlider,
    ColorSwatch,
    ColorWheel,
  },
  slotContexts: {
    ColorField: ColorFieldContext,
    ColorArea: ColorAreaContext,
    ColorSlider: ColorSliderContext,
    ColorWheel: ColorWheelContext,
    ColorSwatch: ColorSwatchContext,
    ColorSwatchPicker: ColorSwatchPickerContext,
  },
  providerRows: [
    catalogProviderRow("ColorField", ColorFieldContext, INHERITED_ALL),
    catalogProviderRow("ColorArea", ColorAreaContext, ["isDisabled"]),
    catalogProviderRow("ColorSlider", ColorSliderContext, ["isDisabled"]),
    catalogProviderRow("ColorWheel", ColorWheelContext, ["isDisabled"]),
  ],
  parts: {
    CatalogSharedColorArea,
    CatalogSharedColorSlider,
  },
};
