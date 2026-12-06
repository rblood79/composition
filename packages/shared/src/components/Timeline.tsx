/**
 * ADR-335 Phase 0 — Timeline · TimelineItem as a RAC-shaped component (설치본 RAC `Tabs` · S2
 * `StatusLight` 의 모양 — breakdown §3): each part a component with a public `Props` type, a
 * `<Name>Context` read with `useContextProps`, and `useRenderProps` for the default class · render
 * props. A Timeline has no state and no interaction (ADR-323 Phase 2 — an ordered list, no D1
 * exception), so there is no state hook and no behavior hook (breakdown §5).
 *
 * DOM: `ol.react-aria-Timeline > li.react-aria-TimelineItem` with the item's status word (screen
 * reader text — a lazy chunk) and its marker · connector `span`s (owner-drawn decoration, ADR
 * Decision 6). The marker · connector place and paint come from the pure model (`timeline.ts`
 * `catalogTimelineChromeDom`) the Canvas reads too: the catalog runtime gives the list a lookup
 * (`TimelineItemChromeContext` — the item's derived values, the same record the Canvas draws) that
 * each item calls with its own props, so the component does not read catalog records and the item
 * stays the element the runtime returns (rule handlers · HTML id reach it — `withRuntime`).
 */
import {
  createContext,
  createElement,
  Fragment,
  lazy,
  Suspense,
  useContext,
  type CSSProperties,
  type HTMLAttributes,
  type ReactNode,
  type Ref,
} from "react";
import { racDomElement } from "./racDomElement";
import {
  useContextProps,
  type ContextValue,
  type SlotProps,
} from "react-aria-components/slots";
import {
  useRenderProps,
  type RenderProps,
} from "react-aria-components/useRenderProps";

// (ADR-335 Decision 8 — the Code view imports the parts a Timeline origin places from this file,
//  S2 `exports/<Component>.ts` style: the items' Text too — `codeViewFileExports`.)
export { Text } from "./Content";

export type TimelineOrientation = "vertical" | "horizontal";
export type TimelinePosition = "start" | "end" | "alternate";
export type TimelineItemStatus = "completed" | "current" | "upcoming";

type DomAttributes = Omit<
  HTMLAttributes<HTMLElement>,
  "className" | "style" | "children" | "slot"
>;

export interface TimelineRenderProps {
  /** The list's direction (`data-orientation`). */
  orientation: TimelineOrientation;
}

export interface TimelineProps
  extends RenderProps<TimelineRenderProps, "ol">, SlotProps, DomAttributes {
  /** The list's direction. @default "vertical" */
  orientation?: TimelineOrientation;
  /** Where the items' texts sit against the line. @default "end" */
  position?: TimelinePosition;
  /** The items' size. */
  size?: string;
  ref?: Ref<HTMLOListElement>;
  [data: `data-${string}`]: string | undefined;
}

export interface TimelineItemRenderProps {
  /** The item's status (`data-status`) — the runtime's in a placed Timeline, else the prop. */
  status: TimelineItemStatus | undefined;
}

export interface TimelineItemProps
  extends RenderProps<TimelineItemRenderProps, "li">, SlotProps, DomAttributes {
  /** The item's status. */
  status?: TimelineItemStatus;
  ref?: Ref<HTMLLIElement>;
  [data: `data-${string}`]: string | undefined;
}

export const TimelineContext =
  createContext<ContextValue<TimelineProps, HTMLOListElement>>(null);
export const TimelineItemContext =
  createContext<ContextValue<TimelineItemProps, HTMLLIElement>>(null);

/**
 * An item's marker · connector as the catalog runtime places them (`catalogTimelineChromeDom` —
 * undefined outside a placed Timeline: the item draws no marker · connector, and its status is its
 * own `status` prop — the catalog runtime gives none, so an item outside a list writes none). The
 * context holds the lookup the list gives its items (called with the item's props).
 */
export type TimelineItemChrome = {
  status: TimelineItemStatus;
  marker: CSSProperties;
  connector?: CSSProperties;
};
export const TimelineItemChromeContext = createContext<
  ((item: TimelineItemProps) => TimelineItemChrome | undefined) | undefined
>(undefined);

// (The status word — react-aria `VisuallyHidden` · localized strings — stays the lazy chunk it was
//  before the move, ADR HC4: the `ol` · `li` draw synchronously.)
const TimelineStatusWord = lazy(() =>
  import("../catalog/runtime/timeline.components").then((module) => ({
    default: module.CatalogTimelineStatus,
  })),
);

export function Timeline(input: TimelineProps): ReactNode {
  const [props, ref] = useContextProps(
    input,
    input.ref ?? null,
    TimelineContext,
  );
  const {
    orientation = "vertical",
    position: _position,
    size: _size,
    className,
    style,
    children,
    render,
    ref: _ref,
    ...rest
  } = props;
  const renderProps = useRenderProps({
    className,
    style,
    children,
    defaultClassName: "react-aria-Timeline",
    values: { orientation },
    render,
  });
  return racDomElement(
    "ol",
    {
      ...rest,
      className: renderProps.className,
      "data-orientation": orientation,
      style: renderProps.style,
      "data-rac": "",
      ref,
      children: renderProps.children,
    },
    renderProps.render,
  );
}

export function TimelineItem(input: TimelineItemProps): ReactNode {
  const [props, ref] = useContextProps(
    input,
    input.ref ?? null,
    TimelineItemContext,
  );
  const chrome = useContext(TimelineItemChromeContext)?.(props);
  const status = chrome?.status ?? props.status;
  const {
    status: _status,
    className,
    style,
    children,
    render,
    ref: _ref,
    ...rest
  } = props;
  const renderProps = useRenderProps({
    className,
    style,
    children,
    defaultClassName: "react-aria-TimelineItem",
    values: { status },
    render,
  });
  return racDomElement(
    "li",
    {
      ...rest,
      className: renderProps.className,
      ...(status ? { "data-status": status } : {}),
      style: renderProps.style,
      "data-rac": "",
      ref,
      // (One Fragment, not an array — the parts keep variadic-child semantics, no list keys.)
      children: createElement(
        Fragment,
        null,
        renderProps.children,
        // (The status a screen reader reads after the texts — the marker says it with color.)
        status
          ? createElement(
              Suspense,
              { key: "timeline-status", fallback: null },
              createElement(TimelineStatusWord, { status }),
            )
          : null,
        chrome
          ? createElement("span", {
              key: "timeline-marker",
              className: "timeline-marker",
              style: chrome.marker,
            })
          : null,
        chrome?.connector
          ? createElement("span", {
              key: "timeline-connector",
              className: "timeline-connector",
              style: chrome.connector,
            })
          : null,
      ),
    },
    renderProps.render,
  );
}
