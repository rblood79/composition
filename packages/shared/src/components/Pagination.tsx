/**
 * ADR-335 Phase 1 — Pagination as a RAC-shaped component (breakdown §5 행 Pagination — RAC
 * `Breadcrumbs` · S2 `ActionBar` 의 모양): a public `Props` type, `PaginationContext` read with
 * `useContextProps`, `useRenderProps` for the default class · render props, a state hook
 * (`usePaginationState` — the page, its window and the steps it allows) and a behavior hook
 * (`usePagination` — the landmark's name and the `ButtonContext` slots its buttons take).
 *
 * DOM: `nav.react-aria-Pagination` — its buttons are RAC Buttons that take their press · disabled
 * from the Pagination's `ButtonContext` by `slot` (S2 `ActionBar`'s `clear`, ADR-334 Gantt's
 * toolbar): `previous` · `next` (the step buttons), `page-<n>` (a number in the page window),
 * `page-first` · `page-last`. Every name is in the table from the first render (RAC throws on a
 * slot its provider lacks) and the default slot keeps a slot-less Button as it is. A Pagination
 * that pages nothing (no `page`) gives its slots no value — its buttons stay as they are.
 *
 * The page window is `catalogPageWindow` — the same function and values as the number buttons the
 * catalog repeats per page (`paginationRows`).
 */
import {
  createContext,
  createElement,
  useMemo,
  type HTMLAttributes,
  type ReactNode,
  type Ref,
} from "react";
import { ButtonContext } from "react-aria-components/Button";
import { DEFAULT_SLOT } from "react-aria-components";
import {
  useContextProps,
  type ContextValue,
  type SlotProps,
} from "react-aria-components/slots";
import {
  useRenderProps,
  type RenderProps,
} from "react-aria-components/useRenderProps";
import type { ComponentSize } from "../types";
import { catalogPageWindow } from "../catalog/document/pageWindow";
import { useCatalogLocalized } from "../catalog/runtime/localizedStrings";
import { racDomElement } from "./racDomElement";

// (ADR-335 Decision 8 — the Code view imports the parts a Pagination origin places from this file,
//  nested origins' too (its 「Rows per page」 Select's), S2 `exports/<Component>.ts` style —
//  `codeViewFileExports`. The catalog draws Select · SelectValue as RAC's.)
export { ActionButton } from "./ActionButton";
export { ActionButtonGroup } from "./ActionButtonGroup";
export { Avatar } from "./Avatar";
export { Badge } from "./Badge";
export { Button } from "./Button";
export { Heading } from "./Content";
export { Description, FieldError, Label, Text } from "./Field";
export { FieldLabel } from "./FieldLabel";
export { Icon } from "./Icon";
export { Illustration } from "./Illustration";
export { ListBox, ListBoxItem } from "./ListBox";
export { Popover } from "./Popover";
export { Collection } from "react-aria-components/Collection";
export { Select, SelectValue } from "react-aria-components/Select";

type DomAttributes = Omit<
  HTMLAttributes<HTMLElement>,
  "className" | "style" | "children" | "slot"
>;

/** A step a Pagination's button asks for: a page, or back · forward one. */
export type PaginationStep = number | "previous" | "next";

export interface PaginationRenderProps {
  /** The page shown (1-based) — `null`: the Pagination pages nothing. */
  page: number | null;
  /** The page count — `null`: unknown (or paging nothing). */
  pageCount: number | null;
}

export interface PaginationProps
  extends RenderProps<PaginationRenderProps, "nav">, SlotProps, DomAttributes {
  /** The page shown (1-based). Unset: the Pagination pages nothing — its buttons stay as they are. */
  page?: number;
  /** The page count. Unset: unknown — a list read by cursor steps forward while it has more. */
  pageCount?: number;
  /** The number buttons shown around the page at once (its window). */
  pageRange?: number;
  /** Whether a step back is allowed — unset: after the first page. */
  canPrevious?: boolean;
  /** Whether a step forward is allowed — unset: before the last page (unknown count: allowed). */
  canNext?: boolean;
  /** A button's press: the step it asks for. */
  onPageChange?: (step: PaginationStep) => void;
  /** The Pagination's size (`data-size`). */
  size?: ComponentSize;
  ref?: Ref<HTMLElement>;
  [data: `data-${string}`]: string | undefined;
}

export const PaginationContext =
  createContext<ContextValue<PaginationProps, HTMLElement>>(null);

export interface PaginationState {
  readonly page: number;
  readonly pageCount: number | undefined;
  /** The page numbers its window shows (`catalogPageWindow`). */
  readonly window: readonly number[];
  readonly canPrevious: boolean;
  readonly canNext: boolean;
}

/**
 * The page a Pagination shows and the steps it allows (`null` = it pages nothing). The list knows
 * best (`canPrevious` · `canNext` given — a cursor list's next); else by the page and its count.
 */
export function usePaginationState(
  props: Pick<
    PaginationProps,
    "page" | "pageCount" | "pageRange" | "canPrevious" | "canNext"
  >,
): PaginationState | null {
  const { page, pageCount, pageRange, canPrevious, canNext } = props;
  return useMemo(() => {
    if (page === undefined) return null;
    return {
      page,
      pageCount,
      window: catalogPageWindow(page, pageCount ?? 0, pageRange),
      canPrevious: canPrevious ?? page > 1,
      canNext: canNext ?? (pageCount === undefined || page < pageCount),
    };
  }, [page, pageCount, pageRange, canPrevious, canNext]);
}

/** The landmark's name when none is given — in the site's language (S2 intl style). */
const PAGINATION_NAME: Readonly<Record<string, string>> = {
  en: "Pagination",
  ko: "페이지 탐색",
};

type SlotValue = Readonly<{ isDisabled?: boolean; onPress?: () => void }>;

/**
 * The Pagination's landmark name (its own, else the localized default) and the `ButtonContext`
 * slots its buttons take: a step button is disabled where the page allows no step, and every
 * button's press asks for its step.
 */
export function usePagination(
  props: Pick<
    PaginationProps,
    "aria-label" | "aria-labelledby" | "onPageChange"
  >,
  state: PaginationState | null,
): {
  navProps: { "aria-label"?: string };
  buttonSlots: Readonly<Record<string | symbol, SlotValue>>;
} {
  const fallback = useCatalogLocalized(PAGINATION_NAME);
  const { onPageChange } = props;
  const named = props["aria-label"] || props["aria-labelledby"];
  const buttonSlots = useMemo(() => {
    const go = (step: PaginationStep) => () => onPageChange?.(step);
    const slots: Record<string | symbol, SlotValue> = {
      [DEFAULT_SLOT]: {},
      previous: state
        ? { isDisabled: !state.canPrevious, onPress: go("previous") }
        : {},
      next: state ? { isDisabled: !state.canNext, onPress: go("next") } : {},
    };
    if (!state) return slots;
    for (const page of state.window)
      slots[`page-${page}`] = { onPress: go(page) };
    slots["page-first"] = { onPress: go(1) };
    if (state.pageCount !== undefined)
      slots["page-last"] = { onPress: go(state.pageCount) };
    return slots;
  }, [state, onPageChange]);
  return {
    navProps: named ? {} : { "aria-label": fallback },
    buttonSlots,
  };
}

export function Pagination(input: PaginationProps): ReactNode {
  const [props, ref] = useContextProps(
    input,
    input.ref ?? null,
    PaginationContext,
  );
  const {
    page,
    pageCount,
    pageRange,
    canPrevious,
    canNext,
    onPageChange,
    size,
    className,
    style,
    children,
    render,
    ref: _ref,
    ...rest
  } = props;
  const state = usePaginationState({
    page,
    pageCount,
    pageRange,
    canPrevious,
    canNext,
  });
  const { navProps, buttonSlots } = usePagination(
    { ...rest, onPageChange },
    state,
  );
  const renderProps = useRenderProps({
    className,
    style,
    children,
    defaultClassName: "react-aria-Pagination",
    values: { page: state?.page ?? null, pageCount: state?.pageCount ?? null },
    render,
  });
  return racDomElement(
    "nav",
    {
      ...rest,
      ...navProps,
      ...(size ? { "data-size": size } : {}),
      className: renderProps.className,
      style: renderProps.style,
      "data-rac": "",
      ref,
      children: createElement(
        ButtonContext.Provider,
        { value: { slots: buttonSlots } as never },
        renderProps.children,
      ),
    },
    renderProps.render,
  );
}
