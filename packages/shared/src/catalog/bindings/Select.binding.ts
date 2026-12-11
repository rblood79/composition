import {
  S2_HIDDEN_AUTO_COMPLETE_ACCEPTS,
  S2_PANEL_CLOSE_ON_SELECT_ACCEPTS,
} from "./s2RacProps";
import { OVERLAY_OPEN_PROPS } from "./overlayOpenProps";
/**
 * ADR-142 family ④(collections) — Select primitive 의 `PrimitiveBinding`.
 *
 * DOM 은 `delegatedDom.tsx` `select` 가 RAC Select 안에 노드 트리 (`Label + Button(SelectValue + Icon) +
 * Text[description] + FieldError + Popover > ListBox`) 를 그린다 (ADR-256 Phase 6c). Canvas 시각은
 * catalog rule (`COMPONENT_RULES_TABLE.Select`).
 */

import type { PrimitiveBinding } from "../types";
import { LOADING_STATE_PROP } from "./loadingStateProps";
import { DISABLED_KEYS_PROP } from "./disabledKeysProp";
import { VALIDATE_PROP } from "./validateProp";

export const selectBinding: PrimitiveBinding = {
  source: {
    kind: "internal",
    renderer: "select",
  },
  props: {
    accepts: {
      // S2 체크리스트 §9 패널 (2026-11-24) — RAC 로 (`s2RacProps.ts`).
      ...S2_PANEL_CLOSE_ON_SELECT_ACCEPTS,

      // S2 체크리스트 §9 숨김 (2026-11-24) — 받기만, RAC 로 (`s2RacProps.ts`).
      ...S2_HIDDEN_AUTO_COMPLETE_ACCEPTS,

      // ADR-308 Phase 1: the group's selection (S2 Picker `value`) — accepted; the panel offers it in Phase 2.
      // ADR-308 Phase 2: the group's selection — a dropdown, a check list while it selects
      //   several (사용자 결정 3).
      value: {
        kind: "selection-value",
        label: "Value",
        section: "selection",
      },
      defaultValue: {
        editorHidden: true,
        kind: "selection-value",
        label: "Value",
        section: "value",
      },
      ...OVERLAY_OPEN_PROPS,
      dataBinding: {
        kind: "binding",
        label: "Data source",
        section: "collection",
      },
      // S2 Picker `loadingState` — the bound collection's load (derived; the field's spinner, the end loads more).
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
      //   `text-align: var(--form-label-align)`, Canvas 는 같은 블록을 Label part rule 로 읽는다
      //   (`rulePartRules.ts` `LABEL_ALIGN_AXIS`). DOM 은 자신 값이 없으면 Form 조상 값을 쓴다
      //   (`delegatedDom.tsx` `inheritedForm`).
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
      // S2 `disabledKeys` (부록 D.3 2단계, 2026-11-23) — its items' keys, a check list; a bound one
      //   also by a data field (the binding's `fieldMap.disabled`).
      disabledKeys: DISABLED_KEYS_PROP,
      selectionMode: {
        kind: "enum",
        label: "Selection Mode",
        section: "selection",
        default: "single",
        options: [
          { value: "single", label: "Single" },
          { value: "multiple", label: "Multiple" },
        ],
      },
      isDisabled: { kind: "boolean", label: "Disabled", section: "state" },
      // RAC/RSP 프로퍼티 패널 정합 감사 (2026-07-15): RAC Select / RSP Picker 공식 prop —
      //   `delegatedDom.tsx` `select` (`fieldBase`) 가 RAC Select 로 전달.
      isRequired: { kind: "boolean", label: "Required", section: "validation" },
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
    },
    toRacProps: "default",
    // size 를 data-attr 가 아니라 prop 그대로 통과 (DateField.binding 과 동일 근거, 2026-07-14
    //   전수 확장). 지금 Select DOM 은 `delegatedDom.tsx` `select` 가 `data-size` 를 직접 쓴다.
    propPassthrough: ["size"],
  },
};
