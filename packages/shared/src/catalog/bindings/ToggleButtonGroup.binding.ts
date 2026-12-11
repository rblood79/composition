/**
 * ADR-142 family ①(primitives/actions) — ToggleButtonGroup leaf RAC primitive 의 `PrimitiveBinding`.
 *
 * ToggleButtonGroup 은 자식 ToggleButton 을 담는 **컨테이너**(SHELL_ONLY). Skia 는
 * buildCatalogShapes 의 `_hasChildren` 분기로 shell(bg+border)만 그리고, 자식은 canonical
 * children 트리가 담당. children-manager(legacy ItemsManagerField 류)는 별도 PropContract 가
 * 아니라 **canonical children 트리로 흡수**(inventory §6) — accepts 에 두지 않는다.
 *
 * D1: RAC `ToggleButtonGroup` 이 `<div role="group" aria-orientation>`. orientation/selectionMode
 *     /isDisabled RAC props.
 * D2: size/orientation/selectionMode/isEmphasized/density 편집 surface (자식 제외).
 * D3: 시각(container 배경/테두리)은 theme/tokens data-* rules.
 */

import type { PrimitiveBinding } from "../types";
import { ITEM_DATA_BINDING_PROP } from "./loadingStateProps";

export const toggleButtonGroupBinding: PrimitiveBinding = {
  source: {
    kind: "rac",
    package: "react-aria-components",
    importPath: "react-aria-components",
    component: "ToggleButtonGroup",
  },
  rac: {
    primitive: "ToggleButtonGroup",
    parts: ["group"],
    slots: [],
    states: ["isDisabled"],
    renderProps: ["isDisabled", "orientation", "state"],
    dataAttributes: ["data-orientation", "data-disabled"],
  },
  props: {
    accepts: {
      // ADR-310 Phase 5: the group's options from data — its item marked `repeat` per row (S2
      //   `items`-less groups: the Code view writes `rows.map(item => <Radio …>)`).
      dataBinding: ITEM_DATA_BINDING_PROP,
      // ADR-308 Phase 1: the group's selection (S2 · RAC) — accepted; the panel offers it in Phase 2.
      selectedKeys: {
        editorHidden: true,
        kind: "selection-keys",
        label: "Selected items",
        section: "value",
      },
      // ADR-308 Phase 2: the group's selection — its items as a check list (사용자 결정 3).
      defaultSelectedKeys: {
        kind: "selection-keys",
        label: "Selected items",
        section: "selection",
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
        default: "horizontal",
        options: [
          { value: "horizontal", label: "Horizontal" },
          { value: "vertical", label: "Vertical" },
        ],
      },
      isQuiet: {
        kind: "boolean",
        label: "Quiet",
        section: "appearance",
      },
      isEmphasized: {
        kind: "boolean",
        label: "Emphasized",
        section: "appearance",
      },
      // S2 1.8.0 ToggleButtonGroup `isJustified` (2026-10-10): the buttons divide the group's
      //   width equally (S2 ActionButton `flexGrow: 1 · flexBasis: 0` — context). DOM =
      //   `data-justified` 시트 (shared ToggleButtonGroup + ToggleButtonGroup.css), Canvas =
      //   각 버튼의 파생 `_justified` 가 엔진 flex 값으로 (`presence.ts` · `styleOf`).
      isJustified: {
        kind: "boolean",
        label: "Justified",
        section: "appearance",
      },
      // RSP S2 staticColor (2026-08-21 채택) — ActionButtonGroup 은 staticColor 를 자체
      //   시각이 아니라 **자식 상속**으로 정의한다. 그룹 자신의 fill 은 transparent 라
      //   시각 변화가 없고, 채널은 자식 ToggleButton 으로 내려간다:
      //   DOM = `delegatedDom.tsx` `togglebuttongroup` → shared ToggleButtonGroup 의
      //   ToggleButtonGroupStaticColorContext → 자식 data-static-color.
      staticColor: {
        kind: "enum",
        label: "Static Color",
        section: "appearance",
        options: [
          { value: "", label: "None" },
          { value: "auto", label: "Auto" },
          { value: "white", label: "White" },
          { value: "black", label: "Black" },
        ],
      },
      density: {
        kind: "enum",
        label: "Density",
        section: "appearance",
        default: "regular",
        options: [
          { value: "compact", label: "Compact" },
          { value: "regular", label: "Regular" },
        ],
      },
      // RAC ToggleButtonGroup selection / state props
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
      // RAC/RSP 프로퍼티 패널 정합 감사 (2026-07-15): RAC/RSP 공식 prop —
      //   `delegatedDom.tsx` `togglebuttongroup` 가 전달 (세그먼트 컨트롤의 빈 선택 차단).
      disallowEmptySelection: {
        kind: "boolean",
        label: "Disallow Empty Selection",
        section: "selection",
      },
    },
    toRacProps: "default",
  },
};
