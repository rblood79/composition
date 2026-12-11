import {
  S2_HIDDEN_FOCUS_WRAP_ACCEPTS,
  S2_PANEL_FORM_VALUE_ACCEPTS,
} from "./s2RacProps";
import { OVERLAY_OPEN_PROPS } from "./overlayOpenProps";
/**
 * ADR-142 family ④(collections) — ComboBox primitive 의 `PrimitiveBinding`.
 *
 * Preview 는 노드 트리 — RAC ComboBox 안에서 자식 (Label · Group > Input + Button · Description ·
 * FieldError · Popover > ListBox) 을 순서대로 그린다 (`delegatedDom` `combobox`, ADR-256 Phase 6d —
 * 옛 공용 `ComboBox.tsx` 는 삭제). Skia generic 전환(skiaLegacy 제거, ADR-912 단계 4).
 */

import type { PrimitiveBinding } from "../types";
import { LOADING_STATE_PROP } from "./loadingStateProps";
import { DISABLED_KEYS_PROP } from "./disabledKeysProp";
import { VALIDATE_PROP } from "./validateProp";

export const comboBoxBinding: PrimitiveBinding = {
  source: {
    kind: "internal",
    renderer: "combobox",
  },
  props: {
    accepts: {
      // S2 체크리스트 §9 패널 (2026-11-24) — RAC 로 (`s2RacProps.ts`).
      ...S2_PANEL_FORM_VALUE_ACCEPTS,

      // S2 체크리스트 §9 숨김 (2026-11-24) — 받기만, RAC 로 (`s2RacProps.ts`).
      ...S2_HIDDEN_FOCUS_WRAP_ACCEPTS,

      // ADR-308 Phase 1: the group's selection (S2 ComboBox) — accepted; the panel offers it in Phase 2.
      selectedKey: {
        editorHidden: true,
        kind: "string",
        label: "Selected item",
        section: "value",
      },
      // ADR-308 Phase 2: the group's selection — its options as a dropdown (사용자 결정 3).
      defaultSelectedKey: {
        kind: "enum",
        label: "Selected item",
        section: "selection",
      },
      // S2 `disabledKeys` (부록 D.3 2단계, 2026-11-23) — its options' keys, a check list; a bound one
      //   also by a data field (the binding's `fieldMap.disabled`).
      disabledKeys: DISABLED_KEYS_PROP,
      ...OVERLAY_OPEN_PROPS,
      dataBinding: {
        kind: "binding",
        label: "Data source",
        section: "collection",
      },
      // S2 ComboBox `loadingState` — the bound collection's load (derived; the field's spinner, the end loads more).
      loadingState: LOADING_STATE_PROP,
      // 항목은 slot (자식 노드 — RAC 정적 collection) 또는 dataBinding (collection 행 + 항목 노드
      //   template — RAC 동적 collection) 이다. 옛 items-manager (`props.items` 인라인 배열) 는
      //   2026-10-09 삭제 — ADR-256 노드 트리 전환 뒤 어느 renderer 도 읽지 않았다 (contract 32).
      label: { kind: "string", label: "Label", section: "content" },
      description: {
        kind: "string",
        label: "Description",
        section: "content",
      },
      placeholder: {
        kind: "string",
        label: "Placeholder",
        section: "content",
      },
      iconName: { kind: "icon", label: "Icon", section: "content" },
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
      // RSP labelAlign (2026-08-21, design-data 감사 §1-2 축①) — side 라벨 컬럼 안에서의
      //   라벨 텍스트 정렬. DOM 은 `data-label-align` → catalog nested rule 의
      //   `text-align: var(--form-label-align)`, Canvas 는 rulePartRules.ts 가 같은 `label-align`
      //   블록을 Label part rule 의 textAlign 으로 컴파일해 읽는다. Form 조상 값은 조상 walk 로
      //   상속하고 자신이 지정하면 자신이 우선 (nearest-wins).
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
      isDisabled: { kind: "boolean", label: "Disabled", section: "state" },
      // RAC/RSP 프로퍼티 패널 정합 감사 (2026-07-15): CATALOG_DELEGATED_DOM.combobox 가 소비 —
      //   RAC/RSP ComboBox 공식 prop. menuTrigger 는 popover 열림 시점 제어.
      isRequired: { kind: "boolean", label: "Required", section: "validation" },
      isReadOnly: { kind: "boolean", label: "Read Only", section: "state" },
      isInvalid: { kind: "boolean", label: "Invalid", section: "validation" },
      // S2 `validate` as condition rules (부록 D.3 2단계).
      validate: VALIDATE_PROP,
      isQuiet: { kind: "boolean", label: "Quiet", section: "appearance" },
      // S2 1.8.0 Picker · ComboBox — where the menu opens: `direction` + `align` are its Popover's
      //   placement (`domBinding.tsx` `catalogS2OverlayPlacement`; a placement chosen on the Popover
      //   node wins), `menuWidth` its width in px (the trigger width when unset).
      direction: {
        kind: "enum",
        label: "Direction",
        section: "overlay",
        default: "bottom",
        options: [
          { value: "bottom", label: "Bottom" },
          { value: "top", label: "Top" },
        ],
      },
      align: {
        kind: "enum",
        label: "Align",
        section: "overlay",
        default: "start",
        options: [
          { value: "start", label: "Start" },
          { value: "end", label: "End" },
        ],
      },
      menuWidth: { kind: "number", label: "Menu width", section: "overlay" },
      allowsCustomValue: {
        kind: "boolean",
        label: "Allow Custom Value",
        section: "state",
      },
      // RAC ComboBox `defaultFilter` as data (S2 체크리스트 부록 D.3 2단계, 2026-11-23 — S2 omits it and
      //   always uses RAC's default, a language-aware 「contains」): which items the typed text keeps —
      //   `contains` (RAC's · S2's) or `startsWith`, both `useFilter({sensitivity: "base"})`.
      defaultFilter: {
        kind: "enum",
        label: "Filter mode",
        section: "state",
        default: "contains",
        options: [
          { value: "contains", label: "Contains" },
          { value: "startsWith", label: "Starts with" },
        ],
      },
      menuTrigger: {
        kind: "enum",
        label: "Menu Trigger",
        section: "overlay",
        default: "input",
        options: [
          { value: "input", label: "Input" },
          { value: "focus", label: "Focus" },
          { value: "manual", label: "Manual" },
        ],
      },
      name: { kind: "string", label: "Name", section: "forms" },
      errorMessage: {
        kind: "string",
        label: "Error Message",
        section: "validation",
      },
      autoFocus: { kind: "boolean", label: "Auto Focus", section: "state" },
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
    },
    toRacProps: "default",
    // size 는 노드 트리 root 의 `data-size` (`nodeTreeField`) — 부품에는 Group 을 건너 전파된다
    //   (ADR-256 Phase 6b · 6d).
    propPassthrough: ["size"],
  },
};
