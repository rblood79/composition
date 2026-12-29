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
  Children,
  cloneElement,
  createContext,
  createElement,
  Fragment,
  isValidElement,
  useContext,
  useMemo,
  type CSSProperties,
  type ReactNode,
  type Ref,
} from "react";
import { ChunkBoundary } from "../chunk/ChunkBoundary";
import { chunkLazy } from "../chunk/chunkLazy";
import { useLocale } from "react-aria-components/I18nProvider";
import {
  catalogTimelineDateText,
  catalogTimelineDateTime,
} from "../catalog/runtime/timelineDate";
import { Text } from "./Content";
import { racDomElement, type RacDomAttributes } from "./racDomElement";
import {
  useContextProps,
  type ContextValue,
  type SlotProps,
} from "react-aria-components/slots";
import {
  useRenderProps,
  type RenderProps,
  type StyleRenderProps,
} from "react-aria-components/useRenderProps";

// (ADR-335 Decision 8 — the Code view imports the parts a Timeline origin places from this file,
//  S2 `exports/<Component>.ts` style: the items' Text too — `codeViewFileExports`.)
export { Text } from "./Content";
// (Its empty state's parts — the IllustratedMessage origin's, ADR-335 Phase 1.)
export { Heading } from "./Content";
export { Illustration } from "./Illustration";

export type TimelineOrientation = "vertical" | "horizontal";
export type TimelinePosition = "start" | "end" | "alternate";
export type TimelineItemStatus = "completed" | "current" | "upcoming";

export interface TimelineRenderProps {
  /** The list's direction (`data-orientation`). */
  orientation: TimelineOrientation;
  /** Whether it has no items (`data-empty` — RAC's collection render value). */
  isEmpty: boolean;
}

/**
 * A Timeline's props — RAC's collection shape (`ListBoxProps`: `CollectionProps` · `StyleRenderProps`):
 * items as children, or `items` with a render function per item.
 */
export interface TimelineProps<T = object>
  extends
    StyleRenderProps<TimelineRenderProps, "ol">,
    SlotProps,
    RacDomAttributes<HTMLElement> {
  /** The items (a data list's rows) — drawn by the `children` function, one item each. */
  items?: Iterable<T>;
  /** The items, or with `items` the function that draws one. */
  children?: ReactNode | ((item: T) => ReactNode);
  /** Values that, when they change, read `items` again (RAC `CollectionProps.dependencies`). */
  dependencies?: ReadonlyArray<unknown>;
  /** The list's direction. @default "vertical" */
  orientation?: TimelineOrientation;
  /** Where the items' texts sit against the line. @default "end" */
  position?: TimelinePosition;
  /** The items' size. */
  size?: string;
  /**
   * What it shows while it has no items (RAC's collection prop — S2's IllustratedMessage). The list
   * is then a `div` with it inside: an `ol` holds `li`s only, and no empty list is announced
   * (user decision 2026-12-07).
   */
  renderEmptyState?: () => ReactNode;
  ref?: Ref<HTMLOListElement>;
  [data: `data-${string}`]: string | undefined;
}

export interface TimelineItemRenderProps {
  /** The item's status (`data-status`) — the runtime's in a placed Timeline, else the prop. */
  status: TimelineItemStatus | undefined;
}

export interface TimelineItemProps
  extends
    RenderProps<TimelineItemRenderProps, "li">,
    SlotProps,
    RacDomAttributes<HTMLElement> {
  /**
   * The item's status. A row's status field is any text: read case-blind, a value outside the
   * three is `completed` (the resolver's rule — `catalogTimelineStatus`, history data's default).
   */
  status?: TimelineItemStatus | (string & {});
  /**
   * The item's title, date and description — the TimelineItem origin's props (the Code view writes
   * them on the item). Each draws its Text before the children (a date in the site's language, a
   * `time` when it is an ISO day); the catalog runtime gives none — its Texts are nodes.
   */
  label?: string;
  date?: string;
  description?: string;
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
const TimelineStatusWord = chunkLazy(() =>
  import("../catalog/runtime/timeline.components").then((module) => ({
    default: module.CatalogTimelineStatus,
  })),
);

/** Whether children hold an item (an element, a Fragment's · an array's). */
function hasItems(children: ReactNode): boolean {
  return Children.toArray(children).some((child) =>
    isValidElement(child) && child.type === Fragment
      ? hasItems((child.props as { children?: ReactNode }).children)
      : child !== "" && child !== null,
  );
}

/** An item's key: its `id` · `key` (RAC's collection rule), else its place. */
function itemKey(item: unknown, index: number): string | number {
  const value = item as { id?: unknown; key?: unknown } | null;
  const key =
    value && typeof value === "object" ? (value.id ?? value.key) : undefined;
  return typeof key === "string" || typeof key === "number" ? key : index;
}

export function Timeline<T extends object>(input: TimelineProps<T>): ReactNode {
  const [props, ref] = useContextProps(
    input,
    input.ref ?? null,
    TimelineContext as never,
  ) as [TimelineProps<T>, Ref<HTMLOListElement>];
  const {
    items: rows,
    dependencies = [],
    orientation = "vertical",
    position: _position,
    size: _size,
    renderEmptyState,
    className,
    style,
    children,
    render,
    ref: _ref,
    ...rest
  } = props;
  // (`items` read once per list · dependencies — RAC `useCachedChildren`: a one-time iterable is read
  //  once, and its count and its drawn items are the same array.)
  const list = useMemo(
    () => (rows === undefined ? undefined : Array.from(rows)),
    // eslint-disable-next-line react-hooks/use-memo, react-hooks/exhaustive-deps -- RAC `useCachedChildren` spreads `dependencies` the same way
    [rows, ...dependencies],
  );
  // (The drawn items and the empty check, once per list · render function — as RAC
  //  `useCachedChildren` keeps them.)
  const items = useMemo<ReactNode>(
    () =>
      list === undefined
        ? (children as ReactNode)
        : typeof children === "function"
          ? list.map((item, index) => {
              const element = (children as (item: T) => ReactNode)(item);
              return isValidElement(element) && element.key == null
                ? cloneElement(element, { key: itemKey(item, index) })
                : element;
            })
          : null,
    [list, children],
  );
  const isEmpty = useMemo(() => !hasItems(items), [items]);
  const renderProps = useRenderProps({
    className,
    style,
    children: items,
    defaultClassName: "react-aria-Timeline",
    values: { orientation, isEmpty },
    render,
  });
  const empty = isEmpty && renderEmptyState ? renderEmptyState() : undefined;
  return racDomElement(
    // (A `render` is the list's — given the `div`'s props while it shows its empty state.)
    (empty === undefined ? "ol" : "div") as "ol",
    {
      ...rest,
      className: renderProps.className,
      "data-orientation": orientation,
      ...(isEmpty ? { "data-empty": true } : {}),
      style: renderProps.style,
      "data-rac": "",
      ref,
      children: empty === undefined ? renderProps.children : empty,
    },
    renderProps.render,
  );
}

const STATUSES: readonly string[] = ["completed", "current", "upcoming"];
function itemStatus(value: unknown): TimelineItemStatus | undefined {
  if (value === undefined || value === null) return undefined;
  const text = String(value).trim().toLowerCase();
  return (STATUSES.includes(text) ? text : "completed") as TimelineItemStatus;
}

export function TimelineItem(input: TimelineItemProps): ReactNode {
  const [props, ref] = useContextProps(
    input,
    input.ref ?? null,
    TimelineItemContext,
  );
  const chrome = useContext(TimelineItemChromeContext)?.(props);
  const status = chrome?.status ?? itemStatus(props.status);
  const { locale } = useLocale();
  const {
    status: _status,
    label,
    date,
    description,
    className,
    style,
    children,
    render,
    ref: _ref,
    ...rest
  } = props;
  // (RAC `Collection` hands each rendered item its row as `value` — no attribute of the `li`.)
  delete (rest as Record<string, unknown>).value;
  const dateTime = catalogTimelineDateTime(date);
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
        // (The origin's Texts — title, date, description — when given as props: an empty one is
        //  not drawn, as the origin's `presentWhen`.)
        label ? createElement(Text, { key: "timeline-label" }, label) : null,
        date
          ? createElement(
              Text,
              {
                key: "timeline-date",
                slot: "date",
                ...(dateTime ? { elementType: "time", dateTime } : {}),
              } as never,
              dateTime ? catalogTimelineDateText(dateTime, locale) : date,
            )
          : null,
        description
          ? createElement(
              Text,
              { key: "timeline-description", slot: "description" },
              description,
            )
          : null,
        renderProps.children,
        // (The status a screen reader reads after the texts — the marker says it with color.)
        status
          ? createElement(
              ChunkBoundary,
              { key: "timeline-status", fallback: null, failed: "fallback" },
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
