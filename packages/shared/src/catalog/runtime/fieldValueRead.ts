// field 값에서 읽는 것 (Slider 범위 · 라벨의 필수 표시 글자) — presence.ts 와 valueBindings.ts 가 같이 읽는다.
// presence.ts 에 두면 두 파일이 서로를 import 한다.
import { NumberFormatter } from "@internationalized/number";
import {
  catalogColorFieldChannel,
  catalogColorFieldColor,
} from "../document/colorValue";
import { necessityLabel } from "./necessityLabels";
import { catalogInheritedFlag } from "./inheritedProps";
import type { CatalogConsumerNode } from "./compositionRoot";
import {
  type CatalogRecordLookup,
  type CatalogTypeOf,
  catalogPartParent,
} from "./partTree";

/** RAC's `roundToStepPrecision` (react-stately `utils/number`): the step's decimal places. */
export function roundToStepPrecision(value: number, step: number): number {
  const text = step.toString();
  const exponent = text.toLowerCase().indexOf("e-");
  const point = text.indexOf(".");
  const precision =
    exponent > 0
      ? Math.abs(Math.floor(Math.log10(Math.abs(step)))) + exponent
      : point >= 0
        ? text.length - point
        : 0;
  if (precision <= 0) return value;
  const pow = Math.pow(10, precision);
  return Math.round(value * pow) / pow;
}

/**
 * RAC's `snapValueToStep` (react-stately `utils/number`, which `useSliderState` and
 * `useNumberFieldState` apply to the value): the nearest step from the minimum (half up — from 0
 * without one), inside the range — past the maximum, the last step that fits. An unset bound is
 * `NaN` (RAC `Number(undefined)`).
 */
export function snapValueToStep(
  value: number,
  min: number,
  max: number,
  step: number,
): number {
  const remainder = (value - (Number.isNaN(min) ? 0 : min)) % step;
  let snapped = roundToStepPrecision(
    Math.abs(remainder) * 2 >= step
      ? value + Math.sign(remainder) * (step - Math.abs(remainder))
      : value - remainder,
    step,
  );
  if (!Number.isNaN(min)) {
    if (snapped < min) snapped = min;
    else if (!Number.isNaN(max) && snapped > max)
      snapped =
        min + Math.floor(roundToStepPrecision((max - min) / step, step)) * step;
  } else if (!Number.isNaN(max) && snapped > max)
    snapped = Math.floor(roundToStepPrecision(max / step, step)) * step;
  return roundToStepPrecision(snapped, step);
}

/**
 * The text a ColorField's input rests on (`catalogColorFieldChannel`): the channel's value as RAC's
 * number state shows it (`useColorChannelFieldState` — snapped to the channel's step), else the
 * color's hex. Empty without a color.
 */
export function catalogColorFieldText(
  props: Readonly<Record<string, unknown>>,
  value: unknown,
  locale: string,
): string {
  const color = catalogColorFieldColor(value);
  if (!color) return "";
  const at = catalogColorFieldChannel(props, value);
  if (!at) return color.toString("hex");
  const shown = color.toFormat(at.colorSpace);
  const { minValue, maxValue, step } = shown.getChannelRange(at.channel);
  const format = shown.getChannelFormatOptions(at.channel);
  const scale = format.style === "percent" && maxValue === 100 ? 100 : 1;
  return new NumberFormatter(locale, format).format(
    snapValueToStep(
      shown.getChannelValue(at.channel) / scale,
      minValue / scale,
      maxValue / scale,
      step / scale,
    ),
  );
}

/**
 * A Slider's value and range as RAC reads them (`value` · `defaultValue`, else the middle),
 * snapped to its `step` as RAC's slider state does (ADR-256 후속 12).
 */
export function catalogSliderRange(slider: CatalogConsumerNode): {
  min: number;
  max: number;
  value: number;
} {
  const number = (value: unknown, fallback: number) =>
    typeof value === "number" && Number.isFinite(value) ? value : fallback;
  const min = number(slider.props.minValue, 0);
  const max = number(slider.props.maxValue, 100);
  const step = number(slider.props.step, 1);
  const raw = number(
    slider.props.value ?? slider.props.defaultValue,
    (min + max) / 2,
  );
  const value = step > 0 ? snapValueToStep(raw, min, max, step) : raw;
  return { min, max, value };
}

/**
 * A composed field Label's necessity text (S2 `FieldLabel` — "(required)" · "(optional)" in the
 * field's locale), read from the field's inherited `isRequired`; `undefined` for any other node.
 * The Label's `_necessityText` and its `{necessityLabel}` part's value both read it here — the
 * value pass runs before the derived pass (`compositionRoot.ts`), so reading the Label's
 * `derivedProps` gave "" on a fresh build and the last value incrementally (2026-11-09).
 */
export function catalogLabelNecessityText(
  node: CatalogConsumerNode,
  get: CatalogRecordLookup,
  typeOf: CatalogTypeOf,
  locale?: string,
): string | undefined {
  const field = catalogComposedFieldLabel(node, get, typeOf)
    ? catalogPartParent(node, get, typeOf)
    : undefined;
  if (!field) return undefined;
  return necessityLabel(
    catalogInheritedFlag(field, "isRequired", get, typeOf),
    typeof field.props.locale === "string" ? field.props.locale : locale,
  );
}

/**
 * Fields whose DOM Label is their Label node (ADR-253): the node's binding draws it inside the
 * field's RAC context, with what the field appends to its Label. `necessity` = the field shows the
 * necessity indicator of its `isRequired` (RSP `necessityIndicator`: its own value, else the
 * nearest Form's, else the icon — every field alike, ADR-253 follow-up 2026-10-07) · `none` = it
 * appends nothing. Keyed by binding id; the Canvas label suffix and the DOM read this one map.
 */
export const CATALOG_LABEL_NODE_FIELDS: Readonly<
  Record<string, "necessity" | "none">
> = {
  textfield: "necessity",
  otpinput: "none",
  textarea: "necessity",
  numberfield: "necessity",
  searchfield: "necessity",
  colorfield: "necessity",
  datefield: "necessity",
  timefield: "necessity",
  datepicker: "necessity",
  daterangepicker: "necessity",
  checkboxgroup: "necessity",
  radiogroup: "necessity",
  select: "necessity",
  // (ADR-322: S2 Picker's label row — Select's.)
  cascader: "necessity",
  combobox: "necessity",
  // (S2 체크리스트 §4.1 TokenField Phase 4 — S2 TextArea's FieldLabel)
  tokenfield: "necessity",
  meter: "none",
  progressbar: "none",
  slider: "none",
  taggroup: "none",
};

/** 실제 작성된 필드 Label 자식. slot은 편집 가능한 부품의 역할을 지정한다. */
export function catalogComposedFieldLabel(
  node: CatalogConsumerNode,
  get: CatalogRecordLookup,
  typeOf: CatalogTypeOf,
): boolean {
  if (node.bindingId !== "label") return false;
  const owner = catalogPartParent(node, get, typeOf);
  return (
    !!owner && CATALOG_LABEL_NODE_FIELDS[owner.bindingId ?? ""] === "necessity"
  );
}
