// ADR-353 Phase 2 — DOM bindings of the `picker` family (selectvalue).
// Moved out of `domBinding.runtime.ts` unchanged: a document installs only the families its types use
// (`domFamilies.ts`), Builder · Preview install all of them (`domFullInstall.ts`).
import { CascaderValue } from "../../../components/Cascader";
import { CatalogPickerValueContent } from "../pickerSelection.components";
import {
  PICKER_INVALID_ICON,
  pickerInvalidGlyph,
} from "../../document/pickerTrigger";
import {
  createElement,
  Fragment,
  type CSSProperties,
  type ReactNode,
} from "react";
import * as RAC from "react-aria-components";
import { Icon } from "../../../components/Icon";
import { CatalogSelectValueShape } from "../selectValueTemplate.components";
import { type DomBinding } from "../domBinding.runtime";
import type { Forwarded } from "../forwarded";

export const BINDINGS_PICKER: Readonly<Record<string, DomBinding>> = {
  // RAC `SelectValue` inside a Select's trigger Button (ADR-253): RAC writes the selected item's
  // text, or the Select's placeholder.
  selectvalue: (node, style, children) => {
    const invalid = node.derivedProps?._pickerInvalid === true;
    const glyph = pickerInvalidGlyph(node.props.size);
    const invalidGlyph = invalid
      ? createElement(Icon, {
          "aria-hidden": true,
          "data-picker-invalid": "",
          iconName: PICKER_INVALID_ICON,
          style: {
            position: "absolute",
            right: 0,
            top: "50%",
            transform: "translateY(-50%)",
            width: glyph.size,
            height: glyph.size,
            fontSize: glyph.size,
            color:
              node.derivedProps?.isDisabled === true
                ? "var(--fg-picker-disabled)"
                : "var(--negative)",
          },
        })
      : null;
    const valueStyle: CSSProperties = {
      ...style,
      ...(node.derivedProps?.color !== undefined ? { color: "inherit" } : {}),
      ...(invalid ? { position: "relative" } : {}),
    };
    // ADR-322 Phase 1: a Cascader's value — no RAC Select state; the start value's path, or the
    //  placeholder (`presence.ts` writes the path as the record's derived text).
    if (node.derivedProps?._cascaderValue === true) {
      const derived = node.derivedProps?.children;
      return createElement(
        CascaderValue,
        {
          key: node.id,
          "data-catalog-id": node.id,
          style: valueStyle,
          placeholder: typeof derived !== "string",
          text:
            typeof derived === "string"
              ? derived
              : String(node.props.children ?? ""),
        },
        invalidGlyph,
      );
    }
    return createElement(RAC.SelectValue, {
      key: node.id,
      "data-catalog-id": node.id,
      style: valueStyle,
      children: ({
        defaultChildren,
        selectedItems,
        state,
      }: {
        defaultChildren: ReactNode;
        selectedItems: unknown[];
        state?: {
          selectionManager?: { selectedKeys?: Iterable<unknown> };
        };
      }) =>
        createElement(
          Fragment,
          null,
          // S2 체크리스트 §9.3 (S2 `renderValue`): its nodes are the value's shape while something is
          // selected — the copies of the selected items (RAC's running keys); else S2's default.
          children.length > 0 && selectedItems.length > 0
            ? createElement(
                CatalogSelectValueShape,
                {
                  keys: new Set(
                    [...(state?.selectionManager?.selectedKeys ?? [])].map(
                      String,
                    ),
                  ),
                },
                ...children,
              )
            : createElement(
                CatalogPickerValueContent,
                { count: selectedItems.length },
                defaultChildren,
              ),
          invalidGlyph,
        ),
    } satisfies Forwarded<"SelectValue"> as Parameters<
      typeof RAC.SelectValue
    >[0]);
  },
};
