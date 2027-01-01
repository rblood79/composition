import type { PrimitiveBinding } from "../types";
import { ACTION_GROUP_PROPS, toolbarBinding } from "./Toolbar.binding";

export const actionButtonGroupBinding: PrimitiveBinding = {
  ...toolbarBinding,
  source: { kind: "internal", renderer: "actionbuttongroup" },
  props: {
    ...toolbarBinding.props,
    accepts: {
      ...ACTION_GROUP_PROPS,
      "aria-label": {
        kind: "string",
        label: "Aria Label",
        section: "content",
        editorHidden: true,
        default: "Actions",
      },
    },
  },
};
