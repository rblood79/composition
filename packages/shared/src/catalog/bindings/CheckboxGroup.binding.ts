/**
 * ADR-142 family ③(selection) — CheckboxGroup leaf RAC primitive 의 `PrimitiveBinding`.
 *
 * inventory(§2-1) RAC-controller-backed primitive. RAC `<CheckboxGroup>` 가 자식 Checkbox +
 * Label slot 을 담는 **컨테이너**(SHELL_ONLY). leaf binding.
 *
 * D3: container(배경/레이아웃)는 theme/tokens. 자식 Checkbox/Label 은 canonical children 트리 →
 *     Skia `_hasChildren` 빈 box shell. skiaPrimitive 불필요.
 */

import type { PrimitiveBinding } from "../types";
import { ITEM_DATA_BINDING_PROP } from "./loadingStateProps";
import { VALIDATE_PROP } from "./validateProp";

export const checkboxGroupBinding: PrimitiveBinding = {
  source: {
    kind: "rac",
    package: "react-aria-components",
    importPath: "react-aria-components",
    component: "CheckboxGroup",
  },
  rac: {
    primitive: "CheckboxGroup",
    parts: ["group", "label", "description"],
    slots: ["description", "errorMessage"],
    states: ["isDisabled", "isInvalid", "isRequired"],
    renderProps: ["isDisabled", "isInvalid", "isRequired"],
    dataAttributes: ["data-disabled", "data-invalid", "data-required"],
  },
  props: {
    accepts: {
      // ADR-310 Phase 5: the group's options from data — its item marked `repeat` per row (S2
      //   `items`-less groups: the Code view writes `rows.map(item => <Radio …>)`).
      dataBinding: ITEM_DATA_BINDING_PROP,
      // ADR-308 Phase 1: the group's value (S2 · RAC) — accepted; the panel offers it in Phase 2.
      // ADR-308 Phase 2: the group's value — its Checkboxes as a check list (사용자 결정 3).
      value: {
        kind: "string-array",
        label: "Value",
        section: "selection",
      },
      defaultValue: {
        editorHidden: true,
        kind: "string-array",
        label: "Value",
        section: "value",
      },
      label: { kind: "string", label: "Label", section: "content" },
      description: {
        kind: "string",
        label: "Description",
        section: "content",
      },
      // S2 1.8.0 `isEmphasized` (2026-10-10): 그룹 안 모든 Checkbox 의 선택 표시가 accent 가
      //   된다 — S2 CheckboxContext 처럼 그룹 값이 자식의 것을 이긴다 (resolver
      //   `applyOwnerEmphasis`). 옛 variant (default · accent) 는 로드 시 1회 전환.
      isEmphasized: {
        kind: "boolean",
        label: "Emphasized",
        section: "appearance",
      },
      size: {
        kind: "size",
        label: "Size",
        section: "appearance",
        default: "M",
      },
      orientation: {
        kind: "enum",
        label: "Orientation",
        section: "appearance",
        default: "vertical",
        options: [
          { value: "vertical", label: "Vertical" },
          { value: "horizontal", label: "Horizontal" },
        ],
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
      // S2 1.8.0 labelAlign (start · end — S2 `Alignment`) — the side label column's text alignment,
      //   as the fields take it: DOM `data-label-align` → the rule's `label-align` block
      //   (`--form-label-align`), the Canvas reads the same block (`rulePartRules.ts` `LABEL_ALIGN_AXIS`).
      labelAlign: {
        kind: "enum",
        label: "Label align",
        section: "appearance",
        default: "start",
        options: [
          { value: "start", label: "Start" },
          { value: "end", label: "End" },
        ],
        visibleWhen: { key: "labelPosition", equals: "side" },
      },
      // form binding props
      name: { kind: "string", label: "Name", section: "forms" },
      isRequired: { kind: "boolean", label: "Required", section: "validation" },
      isDisabled: { kind: "boolean", label: "Disabled", section: "state" },
      isInvalid: { kind: "boolean", label: "Invalid", section: "validation" },
      // S2 `validate` as condition rules (부록 D.3 2단계).
      validate: VALIDATE_PROP,
      // RAC/RSP 프로퍼티 패널 정합 감사 (2026-07-15): isReadOnly 는 CATALOG_DELEGATED_DOM.checkboxgroup
      //   이 RAC CheckboxGroup 에 넘긴다. necessityIndicator 는 Label 노드의 필수 표시, errorMessage 는
      //   FieldError 노드가 그린다 (presence.ts).
      isReadOnly: { kind: "boolean", label: "Read Only", section: "state" },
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
      errorMessage: {
        kind: "string",
        label: "Error Message",
        section: "validation",
      },
    },
    toRacProps: "default",
  },
};
