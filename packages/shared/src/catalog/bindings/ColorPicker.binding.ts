import type { PrimitiveBinding } from "../types";

export const colorPickerBinding: PrimitiveBinding = {
  source: {
    kind: "internal",
    renderer: "colorpicker",
  },
  props: {
    accepts: {
      sharesColor: {
        kind: "boolean",
        label: "Share color",
        section: "value",
      },
      defaultValue: {
        kind: "rac-color",
        label: "Initial color",
        section: "value",
      },
      size: {
        kind: "size",
        label: "Size",
        section: "appearance",
        default: "M",
      },
    },
    toRacProps: "default",
  },
};
