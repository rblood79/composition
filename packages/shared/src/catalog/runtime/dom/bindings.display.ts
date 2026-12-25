// ADR-353 Phase 2 — DOM bindings of the `display` family (labeledvalue).
// Moved out of `domBinding.runtime.ts` unchanged: a document installs only the families its types use
// (`domFamilies.ts`), Builder · Preview install all of them (`domFullInstall.ts`).
import { LabeledValue } from "../../../components/LabeledValue";
import { createElement } from "react";
import { type DomBinding } from "../domBinding.runtime";

export const BINDINGS_DISPLAY: Readonly<Record<string, DomBinding>> = {
  labeledvalue: (node, style, children) =>
    createElement(
      LabeledValue,
      {
        key: node.id,
        "data-catalog-id": node.id,
        size: node.props.size,
        labelPosition: node.props.labelPosition,
        labelAlign: node.props.labelAlign,
        style,
      } as Parameters<typeof LabeledValue>[0],
      ...children,
    ),
};
