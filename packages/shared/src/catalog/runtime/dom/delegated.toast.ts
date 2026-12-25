// ADR-353 Phase 2 — delegated DOM bindings of the `toast` family (toast).
// Moved out of `delegatedDom.runtime.ts` unchanged: a document installs only the families its types use
// (`domFamilies.ts`), Builder · Preview install all of them (`domFullInstall.ts`).
import { Toast } from "../../../components/Toast";
import { createElement, type ElementType, type ReactNode } from "react";
import { children, marker, renderAll, str } from "../delegatedDom.base";
import { type DelegatedDomBinding } from "../delegatedDom.runtime";

export const DELEGATED_TOAST: Record<string, DelegatedDomBinding> = {
  toast: {
    render: (input) => {
      const props = input.node.props;
      const list = children(input);
      const rule = input.root.runtime.graph.library.rules.get("Toast");
      // (295 후속 C9 — S2 Toast draws its variant icon and its CloseButton itself, in the rule's
      //  padding — `toastChrome.ts`; closing a placed Toast hides it in a running Preview — the
      //  common `hide`'s `style.display`.)
      const hide = input.setRuntimeProps
        ? () =>
            input.setRuntimeProps!(input.node.id, {
              style: {
                ...((props.style as Record<string, unknown>) ?? {}),
                display: "none",
              },
            })
        : undefined;
      return createElement(
        Toast as ElementType,
        {
          ...marker(input),
          // (The rule's class · variant: the generated `.react-aria-Toast` sheet sizes and paints it
          //  as the Canvas does.)
          className: "react-aria-Toast",
          variant: str(props.variant ?? rule?.defaultVariant ?? "info"),
          size: str(props.size ?? rule?.defaultSize ?? "M"),
          style: input.style,
          onClose: hide,
        },
        ...(list.length
          ? renderAll(input, list)
          : [(props.children as ReactNode) || "Toast"]),
      );
    },
  },
};
