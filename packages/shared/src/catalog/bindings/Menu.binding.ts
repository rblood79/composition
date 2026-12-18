/**
 * ADR-142 family ④(collections) — Menu primitive 의 `PrimitiveBinding`.
 *
 * RAC `Menu` — the list (`delegatedDom` `menu`): in a MenuTrigger's · SubmenuTrigger's Popover, or
 * open in an Autocomplete (ADR-256 후속 4). Its items are its MenuItem nodes.
 */

import {
  S2_HIDDEN_ESCAPE_ACCEPTS,
  S2_PANEL_CLOSE_ON_SELECT_ACCEPTS,
  S2_PANEL_FOCUS_WRAP_ACCEPTS,
} from "./s2RacProps";
import type { PrimitiveBinding } from "../types";
import { LOADING_STATE_PROP } from "./loadingStateProps";
import { HIDE_LINK_OUT_ICON_CONTRACT } from "../document/itemLinks";
import { DISABLED_KEYS_PROP } from "./disabledKeysProp";

export const menuBinding: PrimitiveBinding = {
  source: {
    kind: "internal",
    renderer: "menu",
  },
  props: {
    accepts: {
      catalogCloseDialogOnAction: {
        kind: "boolean",
        label: "Close dialog after action",
        section: "state",
        editorHidden: true,
      },
      // S2 체크리스트 §9 패널 (2026-11-24) — RAC 로 (`s2RacProps.ts`).
      ...S2_PANEL_CLOSE_ON_SELECT_ACCEPTS,
      ...S2_PANEL_FOCUS_WRAP_ACCEPTS,

      // S2 체크리스트 §9 숨김 (2026-11-24) — 받기만, RAC 로 (`s2RacProps.ts`).
      ...S2_HIDDEN_ESCAPE_ACCEPTS,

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
      // S2 Menu `loadingState` — the bound collection's load (derived; the end loads more).
      loadingState: LOADING_STATE_PROP,
      dataBinding: {
        kind: "binding",
        label: "Data source",
        section: "collection",
      },
      // 항목은 slot (자식 노드 — RAC 정적 collection) 또는 dataBinding (collection 행 + 항목 노드
      //   template — RAC 동적 collection) 이다. 옛 items-manager (`props.items` 인라인 배열) 는
      //   2026-10-09 삭제 — ADR-256 노드 트리 전환 뒤 어느 renderer 도 읽지 않았다 (contract 32).
      // ADR-256 후속 4: the trigger (its label · variant) is the MenuTrigger's Button node — a
      //   Menu node is RAC's list.
      size: {
        kind: "size",
        label: "Size",
        section: "appearance",
        default: "M",
      },
      // ADR-259 Phase 1: S2 `hideLinkOutIcon` — its link items opening a new tab draw no link-out
      //   glyph (carried to the items — `CATALOG_LINK_OUT_OWNERS`).
      hideLinkOutIcon: HIDE_LINK_OUT_ICON_CONTRACT,
      // 2026-11-18 S2 `disabledKeys` — the items it names are disabled (RAC; the Canvas paints them
      //   disabled — `catalogItemKeyDisabled`).
      disabledKeys: DISABLED_KEYS_PROP,
      // 2026-11-18 S2 `disallowEmptySelection` — RAC keeps one item selected.
      disallowEmptySelection: {
        kind: "boolean",
        label: "Disallow Empty Selection",
        section: "selection",
      },
      selectionMode: {
        kind: "enum",
        label: "Selection Mode",
        section: "selection",
        default: "none",
        options: [
          { value: "none", label: "None" },
          { value: "single", label: "Single" },
          { value: "multiple", label: "Multiple" },
        ],
      },
    },
    toRacProps: "default",
  },
};
