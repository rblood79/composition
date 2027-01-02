/**
 * ADR-142 family ②(fields) — Form leaf RAC primitive 의 `PrimitiveBinding`.
 *
 * inventory(§2-1) RAC-controller-backed primitive. RAC `<Form>` 은 자식 field(TextField 등)를
 * 담는 **컨테이너**(SHELL_ONLY) — `<form>` element + validation 흐름(D1). leaf binding.
 *
 * D2: isEmphasized(S2 Form context)/size + labelPosition/labelAlign/necessityIndicator(자식 field
 *     상속 hint, data-* 라우팅) + validationBehavior.
 * D3: container 배경(variant)은 theme/tokens data-* rules. Skia 는 `_hasChildren` shell —
 *     자식 field 가 canonical children 트리. skiaPrimitive 불필요(보편 box frame).
 */

import { S2_HIDDEN_AUTO_COMPLETE_ACCEPTS } from "./s2RacProps";
import type { PrimitiveBinding } from "../types";

export const formBinding: PrimitiveBinding = {
  source: {
    kind: "rac",
    package: "react-aria-components",
    importPath: "react-aria-components",
    component: "Form",
  },
  rac: {
    primitive: "Form",
    parts: ["form"],
    slots: [],
    states: [],
    renderProps: [],
    dataAttributes: [],
  },
  props: {
    accepts: {
      // S2 체크리스트 §9 숨김 (2026-11-24) — 받기만, RAC 로 (`s2RacProps.ts`).
      ...S2_HIDDEN_AUTO_COMPLETE_ACCEPTS,

      // A keyed binding (`useListData.getItem`) — the Form's fields start from one item's
      // (`value="{name}"`): an edit Form (composition's data layer, `dataBinding`).
      dataBinding: { kind: "binding", label: "Data", section: "content" },
      // S2 1.8.0 `isEmphasized` (2026-10-10): Form context — isEmphasized 를 받는 자식 field
      //   (Checkbox · Switch · 그룹 · Slider · TagGroup) 중 자기 값을 안 적은 것에 채워진다
      //   (`CATALOG_FORM_CONTEXT_KEYS`). 옛 variant (default · outlined) 는 S2 에 없어 로드 시
      //   1회 전환이 지운다 (outlined 테두리는 Styles 로 작성).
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
      necessityIndicator: {
        kind: "enum",
        label: "Necessity Indicator",
        section: "validation",
        // RSP/RAC 기본 표시는 icon (`*`) — seg 가 선택 없이 시작하지 않도록 (2026-09-16 사용자 결정)
        default: "icon",
        options: [
          // field 가족 13 타입과 같은 라벨 — 같은 키·값은 같은 컨트롤 (seg 2)
          { value: "icon", label: "Icon" },
          { value: "label", label: "Label" },
        ],
      },
      // S2 1.8.0 Form `isRequired` · `isDisabled` (2026-10-09): the Form context — every field
      //   inside that sets none takes it (`formContext.ts`, the resolver). The form itself draws none.
      isRequired: { kind: "boolean", label: "Required", section: "validation" },
      isDisabled: { kind: "boolean", label: "Disabled", section: "state" },
      validationBehavior: {
        kind: "enum",
        label: "Validation behavior",
        section: "validation",
        default: "native",
        options: [
          { value: "native", label: "Native" },
          { value: "aria", label: "ARIA" },
        ],
      },
      // form HTML attributes — live consumer: delegatedDom `form`
      // (2026-11-11 사용자 결정 「숨김」: developer HTML · ARIA attributes — accepted, not offered in the panel.)
      action: {
        kind: "string",
        label: "Action",
        section: "state",
        editorHidden: true,
      },
      // S2 1.8.0 (`@react-types/shared` DOMProps `method`): get · post · dialog — dialog 는 안
      //   `<dialog>` 를 닫는 HTML form method.
      method: {
        editorHidden: true,
        kind: "enum",
        label: "Method",
        section: "state",
        default: "get",
        options: [
          { value: "get", label: "GET" },
          { value: "post", label: "POST" },
          { value: "dialog", label: "Dialog" },
        ],
      },
      encType: {
        editorHidden: true,
        kind: "enum",
        label: "Enc type",
        section: "state",
        options: [
          {
            value: "application/x-www-form-urlencoded",
            label: "URL encoded",
          },
          { value: "multipart/form-data", label: "Multipart" },
          { value: "text/plain", label: "Plain text" },
        ],
      },
      target: {
        editorHidden: true,
        kind: "enum",
        label: "Target",
        // (A named window is a target too.)
        allowsOtherValues: true,
        section: "state",
        options: [
          // Link 와 같은 라벨
          { value: "_self", label: "Same Window" },
          { value: "_blank", label: "New Window" },
          { value: "_parent", label: "Parent Frame" },
          { value: "_top", label: "Top Frame" },
        ],
      },
      // autoFocus/restoreFocus 는 2026-09-10 제거 — RAC FormProps 에 없고 RSP 미규정 custom.
      //   canonical Preview 는 raw RAC.Form 이라 패널에서 켜도 아무 일도 없었다.
    },
    toRacProps: "default",
  },
};
