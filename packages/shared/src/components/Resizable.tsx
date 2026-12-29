/**
 * ADR-335 — the Resizable split view as RAC-shaped components (ADR-318 — reui `ResizablePanelGroup` ·
 * `ResizablePanel` · `ResizableHandle`; RAC · S2 have no split view). The Code view imports them
 * from this file (`@composition/components/Resizable`).
 *
 * Each part has its `<Name>Context` (`useContextProps`) and render props (`useRenderProps`, default
 * class `react-aria-<Name>`). The Group's Panels are plain `div`s (no role); the Handle is a line
 * that, once its Group has state, loads its separator — the D1 exception (ADR-318 breakdown §4,
 * `.claude/rules/ssot-d1-exceptions.md` 「Resizable 손잡이 예외」) lives in `useResizableHandle`
 * (`useResizableHandle.tsx`, a lazy chunk — the line stands until it loads, ADR HC4).
 *
 * State: `useResizablePanelsState` keeps each Panel's expanded share (`size`) and its collapse, its
 * layout from the pure model (`resizablePanels.ts` — the Canvas's same formula). Used on its own the
 * Group reads its Panels from its children; the catalog runtime gives each running Handle the
 * Group's state from its records (`ResizablePanelsStateContext` · `ResizableIndexContext` —
 * `delegatedDom.runtime.ts`) and draws each Panel's layout itself.
 */
import {
  Children,
  cloneElement,
  createContext,
  createElement,
  Fragment,
  isValidElement,
  useContext,
  useId,
  useMemo,
  useState,
  type CSSProperties,
  type ReactElement,
  type ReactNode,
  type Ref,
} from "react";
import { ChunkBoundary } from "../chunk/ChunkBoundary";
import { chunkLazy } from "../chunk/chunkLazy";
import {
  useContextProps,
  type ContextValue,
  type SlotProps,
} from "react-aria-components/slots";
import {
  useRenderProps,
  type RenderProps,
} from "react-aria-components/useRenderProps";
import {
  DEFAULT_RESIZABLE_HANDLE_VARIANT,
  catalogRegisterResizablePanelEvents,
  catalogResizableCollapsedSize,
  catalogResizableDisplay,
  catalogResizableLayout,
  catalogResizablePanelDerived,
  catalogResizablePanelShares,
  catalogResizableStartCollapsed,
  type ResizableOrientation,
} from "../catalog/runtime/resizablePanels";
import {
  catalogStoreResizablePanels,
  catalogStoredResizablePanels,
} from "../catalog/runtime/resizableStorage";
import { racDomElement, type RacDomAttributes } from "./racDomElement";

type HandleVariant = "line" | "pill";

// ── ResizablePanelGroup ──

export interface ResizablePanelGroupRenderProps {
  orientation: ResizableOrientation;
  isDisabled: boolean;
}
export interface ResizablePanelGroupProps
  extends
    RenderProps<ResizablePanelGroupRenderProps, "div">,
    SlotProps,
    RacDomAttributes<HTMLDivElement, "id" | "onChange"> {
  id?: string;
  /** Panels side by side (`horizontal`) or stacked. @default "horizontal" */
  orientation?: ResizableOrientation;
  /** None of its Handles moves. */
  isDisabled?: boolean;
  /** Its Handles' look — a line, or a line with a pill. @default "pill" */
  handleVariant?: HandleVariant;
  /**
   * Its Panels' sizes · collapses are kept in this browser (`localStorage`) and given back on the
   * next visit — under the Group's `id`, so a Group without one keeps nothing (react-resizable-panels'
   * `autoSaveId`; a catalog page keeps them in its Publish session instead).
   */
  rememberSizes?: boolean;
  ref?: Ref<HTMLDivElement>;
  [data: `data-${string}`]: string | undefined;
}

// ── ResizablePanel ──

export interface ResizablePanelRenderProps {
  isCollapsed: boolean;
}
export interface ResizablePanelProps
  extends
    RenderProps<ResizablePanelRenderProps, "div">,
    SlotProps,
    RacDomAttributes<HTMLDivElement, "id" | "onChange"> {
  /** Its element's id (its Handles' `aria-controls`). */
  id?: string;
  /** Its start share of the Group, in % — absent = an equal part of what the others leave. */
  defaultSize?: number;
  /** Its smallest size — a % (`20` · `"20%"`) or px (`"200px"`). */
  minSize?: string;
  /** Its largest size — a % or px. */
  maxSize?: string;
  /** A Handle collapses it (Enter · double click · a drag past the middle). */
  collapsible?: boolean;
  /** Its collapsed size — a % or px. @default "0%" */
  collapsedSize?: string;
  /** Collapsed (controlled). */
  isCollapsed?: boolean;
  /** Collapsed at the start (uncontrolled). */
  defaultCollapsed?: boolean;
  /** Its Handles do not move it. */
  isDisabled?: boolean;
  /** A Handle moved it (its new share %, at the drag's end · a key's step). */
  onSizeChange?: (size: number) => void;
  /** A Handle collapsed · expanded it. */
  onCollapsedChange?: (isCollapsed: boolean) => void;
  ref?: Ref<HTMLDivElement>;
  [data: `data-${string}`]: string | undefined;
}

// ── ResizableHandle ──

export interface ResizableHandleRenderProps {
  orientation: ResizableOrientation;
  isDisabled: boolean;
}
export interface ResizableHandleProps
  extends
    RenderProps<ResizableHandleRenderProps, "div">,
    SlotProps,
    RacDomAttributes<HTMLDivElement, "id" | "onChange"> {
  id?: string;
  /** Its look — else its Group's `handleVariant`. */
  variant?: HandleVariant;
  /** A grip bar on the line's middle. */
  withHandle?: boolean;
  /** It does not move. */
  isDisabled?: boolean;
  /** Its name — absent = the language's 「Resize panels」. */
  "aria-label"?: string;
  ref?: Ref<HTMLDivElement>;
  [data: `data-${string}`]: string | undefined;
}

export const ResizablePanelGroupContext =
  createContext<ContextValue<ResizablePanelGroupProps, HTMLDivElement>>(null);
export const ResizablePanelContext =
  createContext<ContextValue<ResizablePanelProps, HTMLDivElement>>(null);
export const ResizableHandleContext =
  createContext<ContextValue<ResizableHandleProps, HTMLDivElement>>(null);

// ── State ──

/** A Panel as its Handles read it. */
export interface ResizablePanelState {
  /** Its element's id (`aria-controls` · where its Handles find its handlers). */
  readonly domId: string;
  /** Its derived limits (`_panelMin` · `_panelMax` — `catalogResizablePanelDerived`). */
  readonly derived: Readonly<Record<string, unknown>> | undefined;
  /** Its expanded share (%). */
  readonly share: number;
  readonly collapsed: boolean;
  /** Its collapsed size as CSS when it collapses (`collapsible`), else none. */
  readonly collapsedSize: string | undefined;
  /** Its drawn flex values (`catalogResizableDisplay`). */
  readonly display: { readonly grow: number; readonly basis?: string };
  readonly isDisabled: boolean;
}
export interface ResizablePanelsState {
  readonly orientation: ResizableOrientation;
  readonly isDisabled: boolean;
  readonly handleVariant: HandleVariant;
  readonly panels: readonly ResizablePanelState[];
  /** A Handle's write: a Panel's new expanded share and · or collapse. */
  write(
    index: number,
    patch: { readonly size?: number; readonly isCollapsed?: boolean },
  ): void;
}
export const ResizablePanelsStateContext =
  createContext<ResizablePanelsState | null>(null);
/**
 * A part's place in its Group: a Panel's index among the Panels, a Handle's front Panel (the one
 * before it — `-1` when none). The Group gives it to its own children; the catalog runtime to a
 * running Handle.
 */
export const ResizableIndexContext = createContext<number | null>(null);

interface PanelInput {
  readonly key: string;
  readonly props: ResizablePanelProps;
}

/**
 * The Group's state (react-stately's shape): each Panel's expanded share (its kept `size`, else its
 * `defaultSize` share — `catalogResizablePanelShares`) and collapse (`isCollapsed`, else its kept one,
 * else `defaultCollapsed` — a `collapsible` Panel only), and the layout the model draws from them.
 */
export function useResizablePanelsState(props: {
  readonly orientation?: ResizableOrientation;
  readonly isDisabled?: boolean;
  readonly handleVariant?: HandleVariant;
  readonly panels: readonly PanelInput[];
  /** Where the kept sizes live in this browser (`rememberSizes` — the Group's `id`), else none. */
  readonly storageKey?: string;
}): ResizablePanelsState {
  const orientation: ResizableOrientation =
    props.orientation === "vertical" ? "vertical" : "horizontal";
  const base = useId();
  const storage =
    props.storageKey !== undefined && typeof localStorage !== "undefined"
      ? localStorage
      : undefined;
  const storageKey = props.storageKey;
  type Kept = Readonly<
    Record<string, { size?: number; isCollapsed?: boolean }>
  >;
  const load = (key: string | undefined): Kept =>
    storage && key !== undefined
      ? (catalogStoredResizablePanels(storage, key) as Kept)
      : {};
  // (The kept sizes are the storage key's: another key — the Group's `id` changed, or remembering
  //  turned on · off — starts from what that key holds, not from the last Group's.)
  const [store, setStore] = useState<{
    readonly key: string | undefined;
    readonly kept: Kept;
  }>(() => ({ key: storageKey, kept: load(storageKey) }));
  let kept = store.kept;
  if (store.key !== storageKey) {
    kept = load(storageKey);
    setStore({ key: storageKey, kept });
  }
  const inputs = props.panels;
  const panels = useMemo(() => {
    const values = inputs.map(
      ({ props: panel }) => panel as Readonly<Record<string, unknown>>,
    );
    const start = catalogResizablePanelShares(values);
    const shares = inputs.map(({ key }, i) => kept[key]?.size ?? start[i] ?? 0);
    const collapsedSizes = values.map(catalogResizableCollapsedSize);
    const collapsed = inputs.map(
      ({ key, props: panel }, i) =>
        collapsedSizes[i] !== undefined &&
        (panel.isCollapsed ??
          kept[key]?.isCollapsed ??
          catalogResizableStartCollapsed(values[i]!)) === true,
    );
    const display = catalogResizableDisplay(shares, collapsed, collapsedSizes);
    return inputs.map(({ key, props: panel }, i): ResizablePanelState => ({
      domId: panel.id ?? `${base}-${key}`,
      derived: catalogResizablePanelDerived(
        values[i]!,
        shares[i]!,
        orientation,
        display[i],
        collapsed[i],
      ) as unknown as Readonly<Record<string, unknown>>,
      share: shares[i]!,
      collapsed: collapsed[i]!,
      collapsedSize: collapsedSizes[i],
      display: display[i]!,
      isDisabled: panel.isDisabled === true,
    }));
  }, [inputs, kept, orientation, base]);
  const isDisabled = props.isDisabled === true;
  const handleVariant: HandleVariant =
    props.handleVariant ?? DEFAULT_RESIZABLE_HANDLE_VARIANT;
  // (One value while what it reads stays — the Panels and Handles under the context do not draw
  //  again.)
  return useMemo<ResizablePanelsState>(
    () => ({
      orientation,
      isDisabled,
      handleVariant,
      panels,
      write: (index, patch) => {
        const key = inputs[index]?.key;
        if (key === undefined) return;
        setStore((current) => {
          const base = current.key === storageKey ? current.kept : {};
          const next = { ...base, [key]: { ...base[key], ...patch } };
          if (storage && storageKey !== undefined)
            catalogStoreResizablePanels(storage, storageKey, next);
          return { key: storageKey, kept: next };
        });
      },
    }),
    [
      orientation,
      isDisabled,
      handleVariant,
      panels,
      inputs,
      storage,
      storageKey,
    ],
  );
}

/**
 * The Group's own Panels and Handles among its children (through Fragments): each takes its place
 * (`ResizableIndexContext`) and the Panels' props are the state's input. A child that is neither
 * (the catalog's records) is left as it is.
 */
function placeParts(children: ReactNode): {
  panels: PanelInput[];
  nodes: ReactNode;
} {
  const panels: PanelInput[] = [];
  const walk = (nodes: ReactNode): ReactNode =>
    Children.map(nodes, (child) => {
      if (!isValidElement(child)) return child;
      if (child.type === Fragment)
        return cloneElement(
          child as ReactElement<{ children?: ReactNode }>,
          undefined,
          walk((child.props as { children?: ReactNode }).children),
        );
      if (child.type === ResizablePanel) {
        const props = child.props as ResizablePanelProps;
        const index = panels.length;
        panels.push({ key: props.id ?? String(index), props });
        return createElement(
          ResizableIndexContext.Provider,
          { value: index },
          child,
        );
      }
      if (child.type === ResizableHandle)
        return createElement(
          ResizableIndexContext.Provider,
          { value: panels.length - 1 },
          child,
        );
      return child;
    });
  const nodes = walk(children);
  return { panels, nodes };
}

/** A Group's children and, for its own Panels, the state they share. */
interface GroupParts {
  readonly nodes: ReactNode;
  readonly state?: ResizablePanelsState;
}

/** The public Group's parts: its own Panels and Handles placed, their state shared. */
function useOwnParts(
  children: ReactNode,
  group: Pick<
    ResizablePanelGroupProps,
    "orientation" | "isDisabled" | "handleVariant"
  > & { readonly storageKey?: string },
): GroupParts {
  // (Placed once per children — the Panels' props are the state's input, kept while they stay.)
  const placed = useMemo(() => placeParts(children), [children]);
  const state = useResizablePanelsState({ ...group, panels: placed.panels });
  return placed.panels.length > 0
    ? {
        nodes: createElement(
          ResizablePanelsStateContext.Provider,
          { value: state },
          placed.nodes,
        ),
        state,
      }
    : { nodes: placed.nodes };
}

/** The catalog's Group: its children are records — the runtime gives their state and places. */
const recordParts = (children: ReactNode): GroupParts => ({ nodes: children });

function useGroupElement(
  input: ResizablePanelGroupProps,
  useParts: (
    children: ReactNode,
    group: Parameters<typeof useOwnParts>[1],
  ) => GroupParts,
): ReactNode {
  const [props, ref] = useContextProps(
    input,
    input.ref ?? null,
    ResizablePanelGroupContext,
  );
  const {
    orientation: authoredOrientation,
    isDisabled,
    handleVariant,
    rememberSizes,
    className,
    style,
    children,
    render,
    ref: _ref,
    ...rest
  } = props;
  const orientation: ResizableOrientation =
    authoredOrientation === "vertical" ? "vertical" : "horizontal";
  // (Its children resolved first — a function of the render values — then its parts found in them.)
  const renderProps = useRenderProps({
    className,
    style,
    children,
    defaultClassName: "react-aria-ResizablePanelGroup",
    values: { orientation, isDisabled: isDisabled === true },
    render,
  });
  const parts = useParts(renderProps.children, {
    orientation,
    isDisabled,
    handleVariant,
    ...(rememberSizes && rest.id ? { storageKey: rest.id } : {}),
  });
  return racDomElement(
    "div",
    {
      ...rest,
      className: renderProps.className,
      // (Its own Panels: the split's flex box inline — a `className` of its own replaces the default
      //  class, and with it the sheet's `display: flex` · stretch; the Code view writes one.)
      style: parts.state
        ? {
            display: "flex",
            alignItems: "stretch",
            flexDirection: orientation === "vertical" ? "column" : "row",
            ...(renderProps.style as CSSProperties),
          }
        : renderProps.style,
      "data-orientation": orientation,
      "data-rac": "",
      ref,
      children: parts.nodes,
    },
    renderProps.render,
  );
}

export function ResizablePanelGroup(
  input: ResizablePanelGroupProps,
): ReactNode {
  return useGroupElement(input, useOwnParts);
}

/**
 * The Group as the catalog runtime draws it — its children are records, whose state and places the
 * runtime gives (`ResizablePanelsStateContext` · `ResizableIndexContext`): no own-Panel state, no
 * kept sizes (that code stays out of the runtime's chunk — ADR-335 Phase 1 bundle).
 */
export function ResizablePanelGroupOfRecords(
  input: ResizablePanelGroupProps,
): ReactNode {
  return useGroupElement(input, recordParts);
}

export function ResizablePanel(input: ResizablePanelProps): ReactNode {
  const [props, ref] = useContextProps(
    input,
    input.ref ?? null,
    ResizablePanelContext,
  );
  const state = useContext(ResizablePanelsStateContext);
  const index = useContext(ResizableIndexContext);
  const own = index !== null ? state?.panels[index] : undefined;
  const {
    defaultSize: _defaultSize,
    minSize: _minSize,
    maxSize: _maxSize,
    collapsible: _collapsible,
    collapsedSize: _collapsedSize,
    isCollapsed: _isCollapsed,
    defaultCollapsed: _defaultCollapsed,
    isDisabled: _isDisabled,
    onSizeChange,
    onCollapsedChange,
    className,
    style,
    children,
    render,
    ref: _ref,
    ...rest
  } = props;
  const collapsed = own ? own.collapsed : rest["data-collapsed"] !== undefined;
  const renderProps = useRenderProps({
    className,
    style,
    children,
    defaultClassName: "react-aria-ResizablePanel",
    values: { isCollapsed: collapsed },
    render,
  });
  // (Its Handles tell its handlers a move · a collapse — they find them by its element.)
  const register = (element: HTMLDivElement | null) => {
    if (element)
      catalogRegisterResizablePanelEvents(element, {
        ...(onSizeChange ? { onSizeChange } : {}),
        ...(onCollapsedChange ? { onCollapsedChange } : {}),
      });
    // (`useContextProps`'s object ref — setting it calls the caller's ref too.)
    ref.current = element;
  };
  return racDomElement(
    "div",
    {
      ...rest,
      ...(own
        ? {
            id: own.domId,
            ...(own.collapsed ? { "data-collapsed": "" } : {}),
          }
        : {}),
      className: renderProps.className,
      style: own
        ? {
            ...catalogResizableLayout(own.derived),
            ...(renderProps.style as CSSProperties),
          }
        : renderProps.style,
      "data-rac": "",
      ref: register,
      // (Its content is not its Group's: a Group inside it gives its own parts their places.)
      children: createElement(
        ResizablePanelsStateContext.Provider,
        { value: null },
        createElement(
          ResizableIndexContext.Provider,
          { value: null },
          renderProps.children,
        ),
      ),
    },
    renderProps.render,
  );
}

/** The running Handle — its separator's behavior (`useResizableHandle`), a lazy chunk. */
const ResizableHandleControl = chunkLazy(() => import("./useResizableHandle"));

/**
 * A Handle's look and DOM props: its `variant` · `withHandle` (else its Group's `handleVariant`, no
 * grip), its axis, and its props for the element — the name is the separator's (`useResizableHandle`),
 * not the static line's.
 */
export function useResizableHandleLook(
  props: ResizableHandleProps,
  state: ResizablePanelsState | null,
): {
  readonly variant: HandleVariant;
  readonly withHandle: boolean;
  readonly label: string | undefined;
  readonly domProps: Record<string, unknown>;
} {
  const {
    variant,
    withHandle,
    isDisabled: _isDisabled,
    "aria-label": label,
    className: _className,
    style: _style,
    children: _children,
    render: _render,
    ref: _ref,
    ...domProps
  } = props;
  return {
    variant: (variant ?? state?.handleVariant) === "pill" ? "pill" : "line",
    withHandle: withHandle === true,
    label,
    domProps,
  };
}

export function ResizableHandle(input: ResizableHandleProps): ReactNode {
  const [props, ref] = useContextProps(
    input,
    input.ref ?? null,
    ResizableHandleContext,
  );
  const state = useContext(ResizablePanelsStateContext);
  const index = useContext(ResizableIndexContext);
  const look = useResizableHandleLook(props, state);
  const orientation = state?.orientation ?? "horizontal";
  const front = index ?? -1;
  // (It cannot move: its own · its Group's disabled, no Panel on a side, or a disabled one.)
  const disabled =
    props.isDisabled === true ||
    state?.isDisabled === true ||
    front < 0 ||
    [state?.panels[front], state?.panels[front + 1]].some(
      (panel) => !panel || panel.isDisabled,
    );
  const renderProps = useRenderProps({
    className: props.className,
    style: props.style,
    defaultClassName: "react-aria-ResizableHandle",
    values: { orientation, isDisabled: disabled },
    render: props.render,
  });
  const grip = look.withHandle
    ? createElement("span", { className: "resizable-grip" })
    : null;
  const domProps: Record<string, unknown> = {
    "data-orientation": orientation,
    ...look.domProps,
    className: renderProps.className,
    style: renderProps.style,
    "data-variant": look.variant,
    "data-resizable-handle": "",
    "data-rac": "",
  };
  const draw = (attrs: Record<string, unknown>): ReactElement =>
    racDomElement("div", attrs, renderProps.render);
  const line = draw({ ...domProps, ref, children: grip });
  if (!state || index === null) return line;
  return createElement(
    ChunkBoundary,
    // (Without its behavior the line still divides the Panels.)
    { fallback: line, failed: "fallback" },
    createElement(ResizableHandleControl, {
      attrs: domProps,
      forwardedRef: ref,
      draw,
      state,
      index: Math.max(0, front),
      disabled,
      label: look.label,
      children: grip,
    }),
  );
}
