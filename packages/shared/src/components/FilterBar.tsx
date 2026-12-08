/**
 * ADR-335 Phase 2 — FilterBar · FilterChip as RAC-shaped components (설치본 RAC `Toolbar` · `Group` 위 —
 * breakdown §3 · §5, ADR-320 the bar): a public `Props` type each, a `<Name>Context` read with
 * `useContextProps`, the state hook `useFilterBarState` (disabled · read-only · variant), the
 * behavior hooks `useFilterBar` (the bar's name in the site's language — RAC `Toolbar` `aria-label`)
 * · `useFilterChip` (the chip's name 「field comparison value」), and `useRenderProps` for the default
 * class · render props.
 *
 * DOM: a bar = RAC `Toolbar` (arrow keys between its buttons); a disabled bar's buttons are RAC's
 * disabled ones (`ButtonContext`). A chip = RAC `Group`. What the parts do in a running Preview (the
 * scope's write, the field · comparison · condition menus, the value dialog, the builder) is the
 * catalog's lazy chunk (`catalog/runtime/filterBar.components.tsx` — ADR HC4) that draws these.
 */
import { createContext, type ReactNode, type Ref } from "react";
import { ButtonContext } from "react-aria-components/Button";
import { Group } from "react-aria-components/Group";
import { useLocale } from "react-aria-components/I18nProvider";
import {
  useContextProps,
  type ContextValue,
  type SlotProps,
} from "react-aria-components/slots";
import { Toolbar } from "react-aria-components/Toolbar";
import {
  useRenderProps,
  type RenderProps,
} from "react-aria-components/useRenderProps";
import { catalogFilterWords } from "../catalog/runtime/filterWording";
import type { RacDomAttributes } from "./racDomElement";

// (ADR-335 Decision 8 — the Code view imports the parts a FilterBar origin places from this file,
//  S2 `exports/<Component>.ts` style — `codeViewFileExports`: the chips' texts · buttons · avatar ·
//  badge, the field · comparison · condition menus, the value dialog, the builder's Tree, the field
//  search.)
export { ActionButton } from "./ActionButton";
export { Avatar } from "./Avatar";
export { Badge } from "./Badge";
export { Heading } from "./Content";
export { Dialog } from "./Dialog";
export { Input, Text } from "./Field";
export { Icon } from "./Icon";
export { MenuItem } from "./Menu";
export { Popover } from "./Popover";
export { Tree, TreeItem, TreeItemContent } from "./Tree";
export { Autocomplete } from "react-aria-components/Autocomplete";
export { Collection } from "react-aria-components/Collection";
export { Menu, SubmenuTrigger } from "react-aria-components/Menu";
export { SearchField } from "react-aria-components/SearchField";

// ── FilterBar ──────────────────────────────────────────────────────────

export interface FilterBarRenderProps {
  isDisabled: boolean;
  isReadOnly: boolean;
  /** 「Chips」 · 「Builder」 (the builder in the chips' place). */
  variant: "chips" | "builder";
}

export interface FilterBarProps
  extends
    RenderProps<FilterBarRenderProps, "div">,
    SlotProps,
    RacDomAttributes<HTMLDivElement, "role"> {
  /** Its buttons disabled (RAC's disabled buttons). */
  isDisabled?: boolean;
  /** Shown, not changed. */
  isReadOnly?: boolean;
  /** @default "chips" */
  variant?: "chips" | "builder";
  ref?: Ref<HTMLDivElement>;
}

export const FilterBarContext =
  createContext<ContextValue<FilterBarProps, HTMLDivElement>>(null);

export interface FilterBarState {
  readonly isDisabled: boolean;
  readonly isReadOnly: boolean;
  readonly variant: "chips" | "builder";
}

export function useFilterBarState(props: FilterBarProps): FilterBarState {
  return {
    isDisabled: props.isDisabled === true,
    isReadOnly: props.isReadOnly === true,
    variant: props.variant === "builder" ? "builder" : "chips",
  };
}

/** The bar's name: the author's, else 「Filters」 in the site's language. */
export function useFilterBar(props: FilterBarProps): {
  toolbarProps: { "aria-label": string };
} {
  const { locale } = useLocale();
  return {
    toolbarProps: {
      "aria-label": props["aria-label"] ?? catalogFilterWords(locale).name,
    },
  };
}

export function FilterBar(input: FilterBarProps): ReactNode {
  const [props, ref] = useContextProps(
    input,
    input.ref ?? null,
    FilterBarContext,
  );
  const state = useFilterBarState(props);
  const { toolbarProps } = useFilterBar(props);
  const {
    isDisabled: _isDisabled,
    isReadOnly: _isReadOnly,
    variant: _variant,
    className,
    style,
    children,
    render,
    slot,
    ref: _ref,
    ...rest
  } = props;
  const renderProps = useRenderProps({
    className,
    style,
    children,
    defaultClassName: "react-aria-FilterBar",
    values: state,
    render,
  });
  return (
    <Toolbar
      {...rest}
      {...toolbarProps}
      ref={ref}
      slot={slot}
      className={renderProps.className}
      style={renderProps.style}
      render={render ? (domProps) => render(domProps, state) : undefined}
    >
      {state.isDisabled ? (
        <ButtonContext.Provider value={{ isDisabled: true }}>
          {renderProps.children}
        </ButtonContext.Provider>
      ) : (
        renderProps.children
      )}
    </Toolbar>
  );
}

// ── FilterChip ─────────────────────────────────────────────────────────

export interface FilterChipRenderProps {
  isDisabled: boolean;
}

export interface FilterChipProps
  extends
    RenderProps<FilterChipRenderProps, "div">,
    SlotProps,
    RacDomAttributes<HTMLDivElement, "role"> {
  /** The condition said in words (「Name contains Bo」) — the chip's name. */
  label?: string;
  isDisabled?: boolean;
  ref?: Ref<HTMLDivElement>;
}

export const FilterChipContext =
  createContext<ContextValue<FilterChipProps, HTMLDivElement>>(null);

/** The chip's name: the author's, else its condition in words. */
export function useFilterChip(props: FilterChipProps): {
  groupProps: { "aria-label": string };
} {
  return {
    groupProps: { "aria-label": props["aria-label"] ?? props.label ?? "" },
  };
}

export function FilterChip(input: FilterChipProps): ReactNode {
  const [props, ref] = useContextProps(
    input,
    input.ref ?? null,
    FilterChipContext,
  );
  const { groupProps } = useFilterChip(props);
  const {
    label: _label,
    isDisabled,
    className,
    style,
    children,
    render,
    slot,
    ref: _ref,
    ...rest
  } = props;
  const renderProps = useRenderProps({
    className,
    style,
    children,
    defaultClassName: "react-aria-FilterChip",
    values: { isDisabled: isDisabled === true },
    render,
  });
  return (
    <Group
      {...rest}
      {...groupProps}
      ref={ref}
      slot={slot}
      isDisabled={isDisabled === true}
      className={renderProps.className}
      style={renderProps.style}
      render={renderProps.render}
    >
      {renderProps.children}
    </Group>
  );
}
