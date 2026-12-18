import type { PrimitiveBinding } from "../types";

export const dialogTriggerBinding: PrimitiveBinding = {
  source: { kind: "internal", renderer: "dialogtrigger" },
  props: {
    accepts: {
      catalogCommand: { kind: "boolean", editorHidden: true },
      commandFilter: { kind: "string", editorHidden: true },
      commandDefaultQuery: { kind: "string", editorHidden: true },
      commandAutoHighlight: { kind: "boolean", editorHidden: true },
      commandLoop: { kind: "boolean", editorHidden: true },
      commandCloseOnAction: { kind: "boolean", editorHidden: true },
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
