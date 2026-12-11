import type { PrimitiveBinding } from "../types";

/** Hover · focus · long press로 여는 RAC preview와 작성한 Popover의 연결. */
export const previewTriggerBinding: PrimitiveBinding = {
  source: {
    kind: "rac",
    package: "react-aria-components",
    importPath: "react-aria-components/PreviewTrigger",
    component: "PreviewTrigger",
  },
  props: {
    accepts: {
      isOpen: { kind: "boolean", label: "Open", section: "overlay" },
      defaultOpen: {
        editorHidden: true,
        kind: "boolean",
        label: "Initially open",
        section: "value",
      },
      isDisabled: { kind: "boolean", label: "Disabled", section: "state" },
      delay: { kind: "number", label: "Delay", section: "overlay", default: 600 },
      closeDelay: {
        kind: "number",
        label: "Close delay",
        section: "overlay",
        default: 200,
      },
    },
    toRacProps: "default",
  },
};
