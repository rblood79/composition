/**
 * ADR-142 family ②(fields) — ColorField leaf RAC primitive 의 `PrimitiveBinding`.
 *
 * inventory(§2-1) RAC-controller-backed primitive. RAC `<ColorField>` 가 Label/Input slot
 * 합성(D1). leaf binding — TextField 와 동형(색상 hex/rgb 입력).
 *
 * D2: label/description/placeholder + size/labelPosition/labelAlign/isQuiet + state. channel/colorSpace =
 *     RAC 의 채널 편집 (읽기 · 쓰기 해석은 `document/colorValue.ts` `catalogColorFieldChannel`).
 * D3: 자식 Input 이 배경, 부모는 빈 box shell(`_hasChildren`). swatch 시각은 자식 Element 가
 *     담당 — 부모 binding 은 skiaPrimitive 불필요(보편 box+text frame 흡수).
 */

import type { PrimitiveBinding } from "../types";
import { VALIDATE_PROP } from "./validateProp";

export const colorFieldBinding: PrimitiveBinding = {
  source: {
    kind: "rac",
    package: "react-aria-components",
    importPath: "react-aria-components",
    component: "ColorField",
  },
  rac: {
    primitive: "ColorField",
    parts: ["label", "input", "description", "fieldError"],
    slots: ["description", "errorMessage"],
    states: ["isDisabled", "isInvalid", "isReadOnly", "isRequired"],
    renderProps: ["isDisabled", "isInvalid", "isReadOnly", "isRequired"],
    dataAttributes: [
      "data-disabled",
      "data-invalid",
      "data-readonly",
      "data-required",
    ],
  },
  props: {
    accepts: {
      label: { kind: "string", label: "Label", section: "content" },
      value: { kind: "color", label: "Value", section: "value" },
      description: {
        kind: "string",
        label: "Description",
        section: "content",
      },
      // S2 ColorField `placeholder` (`Pick<InputProps, 'placeholder'>`, no default) — the origin binds
      //   it to its Input (`{placeholder}`), as TextField · NumberField (2026-10-10).
      placeholder: {
        kind: "string",
        label: "Placeholder",
        section: "content",
      },
      size: {
        kind: "size",
        label: "Size",
        section: "appearance",
        default: "M",
      },
      labelPosition: {
        kind: "enum",
        label: "Label Position",
        section: "appearance",
        default: "top",
        options: [
          { value: "top", label: "Top" },
          { value: "side", label: "Side" },
        ],
      },
      labelAlign: {
        kind: "enum",
        label: "Label align",
        section: "appearance",
        default: "start",
        options: [
          { value: "start", label: "Start" },
          { value: "end", label: "End" },
        ],
        // RSP: labelAlign 은 labelPosition="side" 에서만 의미 (2026-09-15)
        visibleWhen: { key: "labelPosition", equals: "side" },
      },
      isQuiet: { kind: "boolean", label: "Quiet", section: "appearance" },
      isRequired: { kind: "boolean", label: "Required", section: "validation" },
      isDisabled: { kind: "boolean", label: "Disabled", section: "state" },
      isReadOnly: { kind: "boolean", label: "Read Only", section: "state" },
      isInvalid: { kind: "boolean", label: "Invalid", section: "validation" },
      // S2 `validate` as condition rules (부록 D.3 2단계).
      validate: VALIDATE_PROP,
      // RAC/RSP 프로퍼티 패널 정합 감사 (2026-07-15): CATALOG_DELEGATED_DOM.colorfield 가 소비 —
      //   RAC ColorField 공식 prop (channel/colorSpace 는 hex 외 채널 편집 모드).
      errorMessage: {
        kind: "string",
        label: "Error Message",
        section: "validation",
      },
      name: { kind: "string", label: "Name", section: "forms" },
      autoFocus: { kind: "boolean", label: "Auto Focus", section: "state" },
      channel: {
        kind: "enum",
        label: "Channel",
        section: "value",
        options: [
          { value: "hue", label: "Hue" },
          { value: "saturation", label: "Saturation" },
          { value: "brightness", label: "Brightness" },
          { value: "lightness", label: "Lightness" },
          { value: "red", label: "Red" },
          { value: "green", label: "Green" },
          { value: "blue", label: "Blue" },
          { value: "alpha", label: "Alpha" },
        ],
      },
      colorSpace: {
        kind: "enum",
        label: "Color Space",
        section: "value",
        options: [
          { value: "rgb", label: "RGB" },
          { value: "hsl", label: "HSL" },
          { value: "hsb", label: "HSB" },
        ],
      },
      validationBehavior: {
        kind: "enum",
        label: "Validation",
        section: "validation",
        options: [
          { value: "native", label: "Native" },
          { value: "aria", label: "ARIA" },
        ],
        // RAC Form 이 FormContext 로 자식 field 에 전파 — Form 하나만 편집 (2026-09-15)
        editorHidden: true,
      },
      necessityIndicator: {
        kind: "enum",
        label: "Necessity Indicator",
        section: "validation",
        // RSP/RAC 기본 표시는 icon (`*`) — seg 가 선택 없이 시작하지 않도록 (2026-09-16 사용자 결정)
        default: "icon",
        options: [
          { value: "icon", label: "Icon" },
          { value: "label", label: "Label" },
        ],
      },
      // RAC 공식 — 스크롤 휠 값 변경 차단 (CATALOG_DELEGATED_DOM.colorfield 가 RAC 에 넘긴다)
      isWheelDisabled: {
        kind: "boolean",
        label: "Wheel Disabled",
        section: "state",
      },
    },
    toRacProps: "default",
  },
};
