// ADR-353 Phase 2 — the `range` DOM family: Slider · RangeSlider · ProgressBar · Meter · Rating.
// What a document that uses one of these types installs (`domFamilies.ts` names the keys); Builder ·
// Preview install every family (`domFullInstall.ts`). Add a key here and in `CATALOG_DOM_FAMILY_KEYS`.
import { type CatalogDomFamily } from "../domInstall";
import { catalogProviderRow } from "../providerContexts";
import { BINDINGS_RANGE } from "./bindings.range";
import { DELEGATED_RANGE } from "./delegated.range";
import { MeterContext } from "react-aria-components";
import { ProgressBarContext } from "react-aria-components/ProgressBar";
import { Slider, SliderContext } from "react-aria-components/Slider";

export const DOM_FAMILY: CatalogDomFamily = {
  name: "range",
  delegated: DELEGATED_RANGE,
  bindings: BINDINGS_RANGE,
  rac: {
    Slider,
  },
  slotContexts: {
    Slider: SliderContext,
    ProgressBar: ProgressBarContext,
    Meter: MeterContext,
  },
  providerRows: [catalogProviderRow("Slider", SliderContext, ["isDisabled"])],
};
