/**
 * ADR-142 family ⑤(Tree·Table) — Tree primitive 의 `PrimitiveBinding`.
 *
 * inventory(§2-1) RAC-controller-backed primitive. composition wrapper(`Tree.tsx`)가
 * useCollectionData(dataBinding → tree nodes, ADR-132)로 채우고 RAC Tree + TreeItem 재귀 합성
 * (internal source). 재귀 2D collection 렌더는 RAC 담당.
 *
 * **Skia generic 발효 (skiaLegacy 제거, 2026-06-01 G2(a))**: DOM/Inspector·Skia 모두 catalog
 * generic. Tree render.shapes 는 shell-only(자식 TreeItem 이 독립 Skia 노드로 행 렌더).
 */

import {
  S2_HIDDEN_COLLECTION_ACCEPTS,
  S2_HIDDEN_KEYBOARD_NAVIGATION_ACCEPTS,
} from "./s2RacProps";
import type { PrimitiveBinding } from "../types";
import { LOADING_STATE_PROP } from "./loadingStateProps";
import { DISABLED_KEYS_PROP } from "./disabledKeysProp";

export const treeBinding: PrimitiveBinding = {
  source: {
    kind: "internal",
    renderer: "tree",
  },
  props: {
    accepts: {
      // S2 체크리스트 §9 숨김 (2026-11-24) — 받기만, RAC 로 (`s2RacProps.ts`).
      ...S2_HIDDEN_COLLECTION_ACCEPTS,
      ...S2_HIDDEN_KEYBOARD_NAVIGATION_ACCEPTS,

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
      // ADR-308 Phase 1: the group's expansion (S2 · RAC) — accepted; the panel offers it in Phase 2.
      // ADR-308 Phase 2: the group's expansion — its items as a check list (사용자 결정 3).
      expandedKeys: {
        kind: "string-array",
        label: "Expanded items",
        section: "value",
      },
      defaultExpandedKeys: {
        editorHidden: true,
        kind: "string-array",
        label: "Expanded items",
        section: "value",
      },
      // S2 TreeView `loadingState` — the bound collection's load (derived; the end loads more).
      loadingState: LOADING_STATE_PROP,
      dataBinding: {
        kind: "binding",
        label: "Data source",
        section: "collection",
      },
      // S2 강조 축 (2026-10-10 — design-data Tree view `isEmphasized`, S2 TreeView 에는 없는
      //   축): 선택 줄 강조. rule 의 emphasized 변형 (옛 accent) 은 resolver 가 파생하는 내부
      //   `variant` 운반 값 — 옛 variant prop 은 로드 시 1회 전환.
      isEmphasized: {
        kind: "boolean",
        label: "Emphasized",
        section: "appearance",
      },
      variant: {
        kind: "variant",
        label: "Variant",
        section: "appearance",
        default: "default",
        editorHidden: true,
      },
      size: {
        kind: "size",
        label: "Size",
        section: "appearance",
        default: "M",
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
          { value: "none", label: "None" },
          { value: "single", label: "Single" },
          { value: "multiple", label: "Multiple" },
        ],
      },
      // 컬렉션 전체 isDisabled 는 2026-09-10 제거 — RAC/RSP 컬렉션은 `disabledKeys`·항목별
      //   isDisabled 만 두고(D2), 이 값은 DOM(wrapper 미소비)·Skia(항목 투영에 부모 상태 없음)
      //   어느 쪽도 읽지 않던 dead surface 였다. 항목별 Disabled 는 항목 노드 자신의 isDisabled 다.
      // RSP TreeView `selectionStyle` (design-data 감사 §1-2 축②, 2026-08-21). 기본 = S2
      //   `checkbox` (2026-11-18 사용자 §7-5 「전부 S2 로」 — 그전 `highlight` 는 옛 문서 보존용).
      selectionStyle: {
        kind: "enum",
        label: "Selection Style",
        section: "selection",
        default: "checkbox",
        options: [
          { value: "checkbox", label: "Checkbox" },
          { value: "highlight", label: "Highlight" },
        ],
      },
      // RAC 공식 prop — delegatedDom `tree` 가 shared Tree 에 넘긴다.
      disallowEmptySelection: {
        kind: "boolean",
        label: "Disallow Empty Selection",
        section: "selection",
      },
    },
    toRacProps: "default",
  },
};
