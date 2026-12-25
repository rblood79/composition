// ADR-353 Phase 2 — delegated DOM bindings of the `resizable` family (resizablepanelgroup · resizablepanel · resizablehandle).
// Moved out of `delegatedDom.runtime.ts` unchanged: a document installs only the families its types use
// (`domFamilies.ts`), Builder · Preview install all of them (`domFullInstall.ts`).
import {
  catalogResizableDisplay,
  catalogResizableHandleStateProps,
  catalogResizableOrientation,
  catalogResizablePanelDomId,
  RESIZABLE_PANEL_TYPE,
} from "../resizablePanels";
import {
  ResizableHandle,
  ResizableIndexContext,
  ResizablePanel,
  ResizablePanelGroupOfRecords,
  type ResizablePanelsState,
  ResizablePanelsStateContext,
} from "../../../components/Resizable";
import { createElement, type ReactElement } from "react";
import { type CatalogConsumerNode } from "../compositionRoot";
import { catalogRuntimeStateOf } from "../runtimeStateProps";
import {
  catalogTypeName,
  type DelegatedDomInput,
  marker,
  renderAll,
} from "../delegatedDom.base";
import { chrome, type DelegatedDomBinding } from "../delegatedDom.runtime";

/**
 * ADR-318 — a Group's Panels as a running Preview draws them: each one's expanded share (its runtime
 * `size`, else its derived share), its collapse (its runtime `isCollapsed`, else the start —
 * `catalogRuntimeStateOf`, the dispatcher's same reading; only a collapsible Panel), and the drawn
 * flex values (`catalogResizableDisplay` — the Canvas's formula over the authored values).
 */
function resizableRuntimePanels(
  input: DelegatedDomInput,
  group: CatalogConsumerNode,
): {
  readonly record: CatalogConsumerNode;
  readonly share: number;
  readonly collapsed: boolean;
  readonly collapsedSize: string | undefined;
  readonly display: { grow: number; basis?: string };
}[] {
  const records = group.children.flatMap((id) => {
    const child = input.root.domInputs.get(id);
    return child && catalogTypeName(input.root, child) === RESIZABLE_PANEL_TYPE
      ? [child]
      : [];
  });
  const shares = records.map((panel) => {
    const size = input.runtimeProps?.(panel.id)?.size;
    return typeof size === "number"
      ? size
      : Number(
          panel.derivedProps?._panelShare ??
            panel.derivedProps?._panelGrow ??
            0,
        );
  });
  const collapsedSizes = records.map((panel) =>
    typeof panel.derivedProps?._panelCollapsedSize === "string"
      ? panel.derivedProps._panelCollapsedSize
      : undefined,
  );
  const collapsed = records.map(
    (panel, i) =>
      collapsedSizes[i] !== undefined &&
      catalogRuntimeStateOf(
        input.root,
        panel,
        input.runtimeProps?.(panel.id),
        "isCollapsed",
        input.runtimeProps,
      ) === true,
  );
  const display = catalogResizableDisplay(shares, collapsed, collapsedSizes);
  return records.map((record, i) => ({
    record,
    share: shares[i]!,
    collapsed: collapsed[i]!,
    collapsedSize: collapsedSizes[i],
    display: display[i]!,
  }));
}

/**
 * ADR-318 → ADR-335 — a Resizable Panel (`components/Resizable.tsx`). In a running Preview its drawn
 * flex values come from its Group's runtime state (a drag's · a key's `size`, a collapse) — a
 * collapsed Panel's min gives way; a static render keeps the derived values (`authoredStyle`). Its
 * DOM id is its Handles' `aria-controls`; its rules' 「Resize」 · 「Collapse change」 handlers
 * (`withRuntime` puts them on its props) are what its Handles call.
 */
function resizablePanel(input: DelegatedDomInput): ReactElement {
  const group = input.root.domInputs.get(input.node.parentId);
  const state =
    input.setRuntimeProps && group
      ? resizableRuntimePanels(input, group).find(
          (panel) => panel.record.id === input.node.id,
        )
      : undefined;
  const row = input.node.derivedProps?._panelAxis !== "column";
  return createElement(
    ResizablePanel,
    {
      ...marker(input),
      ...chrome(input, "ResizablePanel"),
      id: catalogResizablePanelDomId(input.node),
      ...(state?.collapsed ? { "data-collapsed": "" } : {}),
      style: state
        ? {
            ...input.style,
            flexGrow: state.display.grow,
            flexBasis: state.display.basis ?? "0px",
            ...(state.collapsed
              ? { [row ? "minWidth" : "minHeight"]: "0px" }
              : {}),
          }
        : input.style,
    },
    ...renderAll(input),
  );
}

/**
 * ADR-318 → ADR-335 — a Resizable Handle (`components/Resizable.tsx`): a static line (its look and
 * box — the Canvas's and a static render's), and in a running Preview the separator that drags, takes
 * the keys and collapses — its Group's state from the records (`ResizablePanelsStateContext`, the
 * writes the records' runtime `size` · `isCollapsed`) and its front Panel, the Group's Panel before it
 * (`ResizableIndexContext`). The state is the Handle's own: it re-renders with its sibling Panels
 * (`watchesChildren`) — the Group does not.
 */
function resizableHandle(input: DelegatedDomInput): ReactElement {
  const node = input.node;
  // (Its look — `catalogResizableHandleLookOf`, the Canvas's derived value's rule — with the running
  //  values: its own (a rule's Do — a choice, even `line`) and its Group's (`watchesChildren` names
  //  the Group); 2026-12-06.)
  const look = catalogResizableHandleStateProps(
    node,
    (id) => input.root.domInputs.get(id),
    (id) => input.runtimeProps?.(id),
  );
  const handle = createElement(ResizableHandle, {
    ...marker(input),
    ...chrome(input, "ResizableHandle"),
    variant: look.variant,
    withHandle: look.withHandle,
    ...(node.props.isDisabled === true ? { isDisabled: true } : {}),
    ...(typeof node.props["aria-label"] === "string"
      ? { "aria-label": node.props["aria-label"] }
      : {}),
    "data-orientation":
      node.derivedProps?._resizableHandleAxis === "column"
        ? "vertical"
        : "horizontal",
    ...(node.derivedProps?._resizableNested === true
      ? { "data-nested": "" }
      : {}),
    style: input.style,
  });
  const group = input.root.domInputs.get(node.parentId);
  const setRuntimeProps = input.setRuntimeProps;
  if (!setRuntimeProps || !group) return handle;
  const runtimePanels = resizableRuntimePanels(input, group);
  const siblings = group.children;
  const index =
    siblings
      .slice(0, siblings.indexOf(node.id))
      .filter((id) => runtimePanels.some((panel) => panel.record.id === id))
      .length - 1;
  const state: ResizablePanelsState = {
    orientation: catalogResizableOrientation(group.props),
    isDisabled: group.props.isDisabled === true,
    handleVariant: look.variant,
    panels: runtimePanels.map((panel) => ({
      domId: catalogResizablePanelDomId(panel.record),
      derived: panel.record.derivedProps,
      share: panel.share,
      collapsed: panel.collapsed,
      collapsedSize: panel.collapsedSize,
      display: panel.display,
      isDisabled: panel.record.props.isDisabled === true,
    })),
    write: (i, patch) => {
      const record = runtimePanels[i]?.record;
      if (record) setRuntimeProps(record.id, patch);
    },
  };
  return createElement(
    ResizablePanelsStateContext.Provider,
    { key: node.id, value: state },
    createElement(ResizableIndexContext.Provider, { value: index }, handle),
  );
}

export const DELEGATED_RESIZABLE: Record<string, DelegatedDomBinding> = {
  // ADR-318 → ADR-335: Resizable 분할창 — `components/Resizable.tsx` (D1: no role on the Group ·
  //   Panel; the Handle's separator semantics are the closed exception in `useResizableHandle`).
  //   Their flex share and size limits are the inline style (`catalogDomStyle` — `resizablePanels.ts`).
  resizablepanelgroup: {
    render: (input) =>
      createElement(
        ResizablePanelGroupOfRecords,
        {
          ...marker(input),
          ...chrome(input, "ResizablePanelGroup"),
          orientation: catalogResizableOrientation(input.node.props),
          style: input.style,
        },
        ...renderAll(input),
      ),
  },
  // (Phase 2: a running Preview's Panel takes its runtime `size` — the drag's and the keys' writes —
  //  over its derived share; its DOM id is its Handles' `aria-controls` target.)
  resizablepanel: {
    render: resizablePanel,
    // (It re-draws with its sibling Panels — a collapse or a size of one moves the others' shares.)
    watchesChildren: (node, root) =>
      (root.domInputs.get(node.parentId)?.children ?? []).filter(
        (id) => id !== node.id,
      ),
  },
  // (It re-renders with its Group's Panels — their runtime `size`, written by any Handle, is its
  //  `aria-valuenow` · range and the start of its next move.)
  resizablehandle: {
    render: resizableHandle,
    // (Its sibling Panels' sizes, and its Group — a rule's Do on the Group's `handleVariant` ·
    //  `withHandle` redraws it.)
    watchesChildren: (node, root) => [
      node.parentId,
      ...(root.domInputs.get(node.parentId)?.children ?? []).filter(
        (id) => id !== node.id,
      ),
    ],
  },
};
