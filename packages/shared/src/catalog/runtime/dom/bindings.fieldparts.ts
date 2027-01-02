// ADR-353 Phase 2 — DOM bindings of the `fieldparts` family (label · description · fielderror).
// Moved out of `domBinding.runtime.ts` unchanged: a document installs only the families its types use
// (`domFamilies.ts`), Builder · Preview install all of them (`domFullInstall.ts`).
import {
  createElement,
  isValidElement,
  type ReactElement,
  useContext,
} from "react";
import * as RAC from "react-aria-components";
import { Label, Text } from "react-aria-components";
import { racSlotProps } from "../racSlot";
import { RacSlotScope } from "../racSlotScope";
import { catalogRacOwnsText } from "../valueBindings";
import {
  CatalogDomNode,
  type CatalogDomNodeProps,
  type DomBinding,
} from "../domBinding.runtime";
import type { Forwarded } from "../forwarded";

const NECESSITY_PARTS: ReadonlySet<string> = new Set([
  "necessity-space",
  "necessity-icon",
  "necessity-label",
]);

/**
 * S2 `FieldLabel` (`Field.tsx`): the NBSP and the necessity mark (asterisk · "(required)") sit in
 * one `span` (`whiteSpace: nowrap`) after the label text — drawn only when a part shows. The parts
 * stay the Label's nodes (the Canvas lays them out as the Label's inline children; the span has no
 * box, so the geometry is the same).
 */
function necessityGrouped(children: ReactElement[]): ReactElement[] {
  const record = (child: ReactElement) => {
    if (!isValidElement(child) || child.type !== CatalogDomNode) return;
    const { root, id } = child.props as CatalogDomNodeProps;
    return root.domInputs.get(id);
  };
  const parts = children.filter((child) =>
    NECESSITY_PARTS.has(String(record(child)?.props.slot ?? "")),
  );
  if (!parts.length) return children;
  const rest = children.filter((child) => !parts.includes(child));
  return parts.some((child) => !record(child)?.hidden)
    ? [
        ...rest,
        createElement(
          "span",
          { key: "necessity", style: { whiteSpace: "nowrap" } },
          ...parts,
        ),
      ]
    : rest;
}

// S2 HelpText shows description only while valid, including RAC client validation.
function CatalogFieldDescription(props: Parameters<typeof Text>[0]) {
  const validation = useContext(RAC.FieldErrorContext);
  return validation?.isInvalid ? null : createElement(Text, props);
}

export const BINDINGS_FIELDPARTS: Readonly<Record<string, DomBinding>> = {
  // (`children`: what its field appends to the Label — the necessity indicator, ADR-253.)
  label: (node, style, children) =>
    createElement(
      Label,
      {
        key: node.id,
        "data-catalog-id": node.id,
        // (S2 LabeledValue: a `span` — `_labelElement`.)
        elementType: node.derivedProps?._labelElement,
        style,
        // (Unchecked: a derived value, `string | number | boolean`.)
      } satisfies Forwarded<"Label", "elementType"> as Parameters<
        typeof Label
      >[0],
      // (A ColorSlider's Label without its own text shows the channel's name — RAC's, ADR-258.)
      ...(catalogRacOwnsText(node) || node.derivedProps?._fieldComposed === true
        ? []
        : [String(node.props.children ?? "")]),
      ...necessityGrouped(children),
    ),
  description: (node, style) =>
    createElement(RacSlotScope, {
      key: node.id,
      context: "Text",
      authored: node.props.slot ?? "description",
      render: (resolution) =>
        createElement(
          CatalogFieldDescription,
          {
            "data-catalog-id": node.id,
            "data-disabled": node.derivedProps?.isDisabled || undefined,
            className: "react-aria-Description",
            "data-variant": "default",
            ...racSlotProps(resolution),
            style,
          } as Parameters<typeof Text>[0],
          // (A derived text — ADR-322 Phase 4: a Cascader's repeated-key notice — wins.)
          String(
            (typeof node.derivedProps?.children === "string"
              ? node.derivedProps.children
              : undefined) ??
              node.props.children ??
              "",
          ),
        ),
    }),
  fielderror: (node, style) =>
    createElement(
      "span",
      {
        key: node.id,
        "data-catalog-id": node.id,
        className: "react-aria-FieldError",
        role: "alert",
        style,
      },
      String(node.props.children ?? ""),
    ),
};
