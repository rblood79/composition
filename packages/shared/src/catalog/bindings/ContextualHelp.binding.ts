import { S2_PANEL_HELP_POPOVER_ACCEPTS } from "./s2RacProps";
import type { PrimitiveBinding } from "../types";

/**
 * ADR-259 Phase 3 — S2 `ContextualHelp`: a quiet icon-only ActionButton that opens a Popover of help
 * (`ContextualHelp > ActionButton > Icon + Popover > frame > Heading[slot=title] + Content + Footer`
 * — S2 `ContextualHelpPopover`'s padded box, 2026-11-18). The DOM is
 * RAC `DialogTrigger` (no element — S2 `ContextualHelp.tsx:195-216`); the Canvas lays it out as
 * `display: contents` and leaves its closed Popover out (`TRIGGER_OVERLAY_CHILDREN`).
 *
 * D2 (S2 1.8.0): `variant` names the help (`help` · `info` — the Button's glyph and accessible name),
 * `size` is the ActionButton's (XS · S — inside a field's label row the field's size gives it, S2
 * `Field.tsx:182`), `isOpen` · `defaultOpen` are the DialogTrigger's. The Popover's place
 * (`placement` · `offset` · …) is the origin's, bound to its Popover node.
 */
export const contextualHelpBinding: PrimitiveBinding = {
  source: { kind: "internal", renderer: "contextualhelp" },
  props: {
    accepts: {
      // S2 체크리스트 §9 패널 (2026-11-24) — RAC 로 (`s2RacProps.ts`).
      ...S2_PANEL_HELP_POPOVER_ACCEPTS,

      variant: {
        kind: "enum",
        label: "Variant",
        section: "appearance",
        default: "help",
        options: [
          { value: "help", label: "Help" },
          { value: "info", label: "Info" },
        ],
      },
      size: {
        kind: "enum",
        label: "Size",
        section: "appearance",
        default: "XS",
        options: [
          { value: "XS", label: "XS" },
          { value: "S", label: "S" },
        ],
      },
      isOpen: { kind: "boolean", label: "Open", section: "overlay" },
      defaultOpen: {
        editorHidden: true,
        kind: "boolean",
        label: "Initially open",
        section: "value",
      },
    },
    toRacProps: "default",
  },
};
