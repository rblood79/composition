import { S2_HIDDEN_FLIP_ACCEPTS } from "./s2RacProps";
import type { PrimitiveBinding } from "../types";

/**
 * ADR-256 후속 4 — RAC MenuTrigger: its Button opens its Popover's Menu (D1 — RAC owns the open
 * state, the keyboard, the focus). The props are RAC's (RSP MenuTrigger's); the shared component
 * wraps the children in a layout box as DialogTrigger · TooltipTrigger do.
 */
export const menuTriggerBinding: PrimitiveBinding = {
  source: { kind: "internal", renderer: "menutrigger" },
  props: {
    accepts: {
      // S2 체크리스트 §9 숨김 (2026-11-24) — 받기만, RAC 로 (`s2RacProps.ts`).
      ...S2_HIDDEN_FLIP_ACCEPTS,

      isOpen: { kind: "boolean", label: "Open", section: "overlay" },
      defaultOpen: {
        editorHidden: true,
        kind: "boolean",
        label: "Initially open",
        section: "value",
      },
      trigger: {
        kind: "enum",
        label: "Trigger",
        section: "state",
        default: "press",
        options: [
          { value: "press", label: "Press" },
          { value: "longPress", label: "Long press" },
          // S2 · RAC — right click · touch long press · OS keys open the menu at the pointer (its
          //   Popover offset 0 — `catalogOverlayPopoverOffset`).
          { value: "contextMenu", label: "Context menu" },
        ],
      },
      // S2 1.8.0 MenuTrigger — where the menu opens: `direction` + `align` are its Popover's
      //   placement (`domBinding.tsx` `catalogS2OverlayPlacement` — a sideways direction takes top
      //   for start, bottom for end; a placement chosen on the Popover node wins).
      direction: {
        kind: "enum",
        label: "Direction",
        section: "overlay",
        default: "bottom",
        options: [
          { value: "bottom", label: "Bottom" },
          { value: "top", label: "Top" },
          { value: "left", label: "Left" },
          { value: "right", label: "Right" },
          { value: "start", label: "Start" },
          { value: "end", label: "End" },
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
    },
    toRacProps: "default",
  },
};
