// ADR-353 Phase 2 — DOM bindings of the `gantt` family (gantt).
// Moved out of `domBinding.runtime.ts` unchanged: a document installs only the families its types use
// (`domFamilies.ts`), Builder · Preview install all of them (`domFullInstall.ts`).
import { ganttViewStore } from "../ganttSlots";
import { Gantt, type GanttProps } from "../../../components/Gantt";
import { createElement } from "react";
import { catalogDomSlot } from "../racSlot";
import { authoredStyle, type DomBinding } from "../domBinding.runtime";

export const BINDINGS_GANTT: Readonly<Record<string, DomBinding>> = {
  // ADR-335 Phase 3 — a Gantt: the RAC-shaped `components/Gantt.tsx` (its parts' slots from the view
  //  the controller writes — `ganttViewStore`; empty until it loads, and outside a running Preview).
  gantt: (node, style, children, _context, root) =>
    createElement(
      Gantt,
      {
        key: node.id,
        "data-catalog-id": node.id,
        slot: catalogDomSlot(node),
        // (Its written style only — the rule's box is the generated sheet's `.react-aria-Gantt`, as
        //  for a type drawn by its rule, `ruleDom`.)
        style: root ? authoredStyle(root, node) : style,
        defaultScale: node.props.defaultScale as string | undefined,
        isReadOnly: node.props.isReadOnly === true,
        size: typeof node.props.size === "string" ? node.props.size : undefined,
        handleVariant: node.props.handleVariant === "pill" ? "pill" : "line",
        ...(root ? { viewSource: ganttViewStore(root, node.id) } : {}),
      } as GanttProps,
      ...children,
    ),
};
