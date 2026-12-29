/**
 * ADR-335 Phase 2 — Cascader · CascaderList · CascaderItem as RAC-shaped components (breakdown §3 ·
 * §5, ADR-322 the field · ADR-326 its open content): a public `Props` type each, a `<Name>Context`
 * read with `useContextProps`, the state hook `useCascaderState` (the value — a key, or a key list
 * while `multiple` — the open state, the form's validation state and the levels loaded one by one:
 * `cascaderLevels`, the model the session's loader runs), the behavior hook `useCascader` (react-aria
 * `useField` · `useMenuTrigger` · `useOverlayTrigger` — the ids and names RAC Select gives its parts —
 * and the form value input, ADR-322's closed D1 exception), `useRenderProps` for the default class ·
 * render props.
 *
 * DOM: the field is a `div`; its parts are the author's RAC Label · Button (+ the value text, RAC
 * `SelectValue`'s `span`) · Text · FieldError · Popover, filled through their contexts — RAC
 * `MenuTrigger`'s (`columns`) · `DialogTrigger`'s (`tree` · `drill`) for the Popover. The open
 * content (the search scope, the level lists) is the catalog's lazy chunk
 * (`catalog/runtime/cascaderMenu.components.tsx`) that reads the field's state
 * (`CascaderStateContext`) — it takes the field's values as props: a lazy chunk importing a value of
 * a first-screen module makes rollup split that module into chunks of its own.
 *
 * Contexts: `CascaderContext` (props) and `CascaderStateContext` (the field's state; the open list's
 * view, a row's draw, the trail's crumb texts and a level's own label are given further in with
 * `CascaderStateProvider` — one context, its parts filled where they are known).
 */
import {
  createContext,
  useContext,
  useEffect,
  useId,
  useRef,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from "react";
import { ChunkBoundary } from "../chunk/ChunkBoundary";
import { chunkFailure } from "../chunk/ChunkFailure";
import { chunkLazy } from "../chunk/chunkLazy";
import { racDomElement } from "./racDomElement";
import { useField } from "react-aria";
import { useMenuTrigger } from "react-aria/useMenu";
import { useOverlayTrigger } from "react-aria/useOverlayTrigger";
import { useFormValidation } from "react-aria/private/form/useFormValidation";
import { useFormReset } from "react-aria/private/utils/useFormReset";
import { Provider } from "react-aria-components";
import { ButtonContext } from "react-aria-components/Button";
import {
  DialogContext,
  OverlayTriggerStateContext,
} from "react-aria-components/Dialog";
import { FieldErrorContext } from "react-aria-components/FieldError";
import { FormContext } from "react-aria-components/Form";
import { LabelContext } from "react-aria-components/Label";
import {
  MenuContext,
  RootMenuTriggerStateContext,
} from "react-aria-components/Menu";
import { PopoverContext } from "react-aria-components/Popover";
import {
  type ContextValue,
  type SlotProps,
  useContextProps,
} from "react-aria-components/slots";
import { TextContext } from "react-aria-components/Text";
import {
  type RenderProps,
  useRenderProps,
} from "react-aria-components/useRenderProps";
import { useControlledState } from "react-stately/useControlledState";
import { useMenuTriggerState } from "react-stately/useMenuTriggerState";
import { useFormValidationState } from "react-stately/private/form/useFormValidationState";
import {
  CASCADER_DEFAULT_SEPARATOR,
  cascaderTrail,
  cascaderValueRefusal,
  cascaderValueText,
  type CascaderModeName,
  type CascaderTable,
} from "../catalog/runtime/cascader";
import type { CatalogCascaderLevels } from "../catalog/runtime/cascaderLevels";
import type { CascaderListBodyProps } from "../catalog/runtime/cascaderMenu.components";
import { useCatalogLocalized } from "../catalog/runtime/localizedStrings";

// (The Code view imports the parts the origin places from this file — the S2 way.)
export { ActionButton } from "./ActionButton";
export { Avatar } from "./Avatar";
export { Badge } from "./Badge";
export { Breadcrumb } from "./Breadcrumb";
export { Breadcrumbs } from "./Breadcrumbs";
export { Button } from "./Button";
export { Description, FieldError, Input, Label, Text } from "./Field";
export { FieldLabel } from "./FieldLabel";
export { Group } from "./Group";
export { Icon } from "./Icon";
export { Popover } from "./Popover";
export { Collection } from "react-aria-components/Collection";
export { SearchField } from "react-aria-components/SearchField";

/** The open content's way (`drill` by default — 사용자 결정 2026-11-29). */
export type CascaderMode = CascaderModeName;
/** What a query searches: the level shown, that level and below, every level. */
export type CascaderSearchScope = "level" | "deep" | "global";

/** The closed button's name with no label and no placeholder (RAC Select's role — its words). */
const CHOOSE: Readonly<Record<string, string>> = {
  en: "Choose an option",
  ko: "옵션 선택",
};

/** The hierarchy with no table given: no item (the Code view's field, outside the catalog). */
const EMPTY_TABLE: CascaderTable = {
  entries: [],
  byPathId: new Map(),
  byParent: new Map(),
  byKey: new Map(),
} as unknown as CascaderTable;

// ── Cascader ───────────────────────────────────────────────────────────

export interface CascaderRenderProps {
  /** Whether the field's list is open. */
  isOpen: boolean;
  isDisabled: boolean;
  isInvalid: boolean;
  isRequired: boolean;
}

export interface CascaderProps
  extends RenderProps<CascaderRenderProps, "div">, SlotProps {
  readonly id?: string;
  readonly label?: string;
  readonly placeholder?: string;
  readonly description?: string;
  readonly errorMessage?: string;
  readonly isDisabled?: boolean;
  readonly isRequired?: boolean;
  readonly isInvalid?: boolean;
  /** The form value's `name` · `form` (ADR-322 Phase 6 — the closed D1 exception). */
  readonly name?: string;
  readonly form?: string;
  /** The hierarchy (`catalog/runtime/cascader.ts` — the catalog builds it from the item nodes). */
  readonly table?: CascaderTable;
  /** ADR-322 Phase 6 (사용자 결정 4) — levels loaded one by one (the session's). */
  readonly levels?: CatalogCascaderLevels;
  readonly mode?: CascaderMode;
  readonly searchScope?: CascaderSearchScope;
  readonly selectionMode?: "single" | "multiple";
  /** The value: a key (single), a key list (multiple); `null` · `[]` = none. */
  readonly value?: string | readonly string[] | null;
  readonly defaultValue?: string | readonly string[] | null;
  readonly onChange?: (value: string | string[] | null) => void;
  /** The keys a form reset goes back to (the start value — else the default value). */
  readonly startKeys?: readonly string[];
  /** How the value reads: `path` (every level's name) · `leaf`, and the path's separator. */
  readonly displayMode?: unknown;
  readonly separator?: unknown;
  /** The text of two or more keys (S2 Picker's count — F6). */
  readonly countText?: (count: number) => string;
  readonly isOpen?: boolean;
  readonly defaultOpen?: boolean;
  readonly onOpenChange?: (isOpen: boolean) => void;
  readonly ref?:
    | RefObject<HTMLDivElement | null>
    | ((node: HTMLDivElement | null) => void)
    | null;
  readonly [attribute: `data-${string}`]: unknown;
}

export const CascaderContext =
  createContext<ContextValue<Partial<CascaderProps>, HTMLDivElement>>(null);

/**
 * ADR-326 §4.3 — what the field gives its open content's list box: the table, the picked keys and a
 * pick, its levels and words, its mode.
 */
export interface CascaderOpenValue {
  readonly mode: CascaderMode;
  /** What a query searches (사용자 결정 2026-11-29 — the reference's `searchScope`). */
  readonly searchScope: CascaderSearchScope;
  readonly table: CascaderTable;
  readonly keys: readonly string[];
  readonly multiple: boolean;
  readonly label: string;
  readonly onPick: (key: string) => void;
  readonly separator: string;
  readonly levels?: CatalogCascaderLevels;
}

/**
 * ADR-326 Phase 3 — a `tree` · `drill` field's view while open (its search scope's state — the lazy
 * chunk gives it; it outlives a search): `drill` — the level shown, whether the user moved since the
 * open (the list then takes focus), a move, and the level's trail (§4.4 — `cascaderTrail`); `tree` —
 * the expanded branches.
 */
export interface CascaderViewValue {
  readonly level: string | null;
  readonly moved: boolean;
  readonly enter: (level: string | null) => void;
  readonly trail: ReturnType<typeof cascaderTrail>;
  readonly expanded: ReadonlySet<string>;
  readonly setExpanded: (expanded: ReadonlySet<string>) => void;
  /** Keeps a collection of its own (the trail's folder Menu) off the search's RAC `Autocomplete`. */
  readonly isolate: (node: ReactNode) => ReactElement;
}

/** One shown row as the catalog renderer drew its item record (`cascaderitem`). */
export interface CascaderRowInput {
  /** The row element's props — the node's own and what the DOM pass added (state marks …). */
  readonly props: Record<string, unknown>;
  /**
   * The record's parts in the document's order; `chevron` names its chevron, `branchOnly` the parts
   * a leaf · a level's own row does not draw (the chevron and the item count).
   */
  readonly parts: readonly ReactNode[];
  readonly chevron: readonly ReactNode[];
  readonly branchOnly: readonly ReactNode[];
  /**
   * The RAC item's `children` function over its parts: the item's render props as their state frame
   * (the check mark's `isSelected` — `catalogStateChildren`).
   */
  readonly frame: <V extends object>(
    children: readonly ReactNode[],
  ) => (values: V) => ReactElement;
}
/** The open list's RAC item for one row (the lazy body gives it around each row it shows). */
export type CascaderRowDraw = (row: CascaderRowInput) => ReactElement;

export interface CascaderState {
  /** The open content's values (the list box reads them). */
  readonly open: CascaderOpenValue;
  /** The value's keys and its write (a pick, a form reset). */
  readonly keys: readonly string[];
  readonly write: (keys: readonly string[]) => void;
  /** The value text: the keys' path, the count of several — `undefined` with none. */
  readonly text: string | undefined;
  readonly placeholder: string;
  /** The value text's id (the Button's name — value, then label). */
  readonly valueId: string;
  readonly isOpen: boolean;
  readonly isDisabled: boolean;
  readonly isRequired: boolean;
  readonly overlay: ReturnType<typeof useMenuTriggerState>;
  readonly validation: ReturnType<typeof useFormValidationState>;
  /** Given further in: the open view, a row's draw, the trail's crumb texts, a level's own label. */
  readonly view?: CascaderViewValue | null;
  readonly row?: CascaderRowDraw;
  readonly crumbTexts?: ReadonlyMap<string, string>;
  readonly ownLabel?: string;
}

export const CascaderStateContext = createContext<CascaderState | null>(null);

/** A part of the field's state given further in (`CascaderState` — `view` · `row` · …). */
export function CascaderStateProvider({
  value,
  children,
}: {
  readonly value: Partial<CascaderState>;
  readonly children?: ReactNode;
}): ReactElement {
  const state = useContext(CascaderStateContext);
  return (
    <CascaderStateContext.Provider
      value={{ ...(state as CascaderState), ...value }}
    >
      {children}
    </CascaderStateContext.Provider>
  );
}

const keysOf = (value: string | readonly string[] | null | undefined) =>
  value === null || value === undefined
    ? []
    : typeof value === "string"
      ? [value]
      : [...value];

/**
 * The field's state: the value (controlled · not), the open state (react-stately
 * `useMenuTriggerState` — RAC `MenuTrigger`'s · `DialogTrigger`'s), the form's validation (a
 * required empty value, the response's field errors by `name`, an authored `isInvalid`), a value
 * the table refuses (said, never matched to the first — ADR-322 Decision 4) and the levels' one
 * correction (`cascaderLevels` — a picked key a loaded level does not hold).
 */
export function useCascaderState(props: CascaderProps): CascaderState {
  const {
    table = EMPTY_TABLE,
    levels,
    mode = "drill",
    searchScope = "level",
    selectionMode = "single",
    label,
    placeholder = "",
    isDisabled = false,
    isRequired = false,
    isInvalid,
    name,
    displayMode,
    separator,
    countText,
  } = props;
  const multiple = selectionMode === "multiple";
  const [value, setValue] = useControlledState<
    string | readonly string[] | null
  >(
    props.value === undefined ? undefined : props.value,
    props.defaultValue ?? null,
    props.onChange as (value: string | readonly string[] | null) => void,
  );
  const keys = keysOf(value);
  const validationBehavior =
    (
      useContext(FormContext) as {
        validationBehavior?: "native" | "aria";
      } | null
    )?.validationBehavior ?? "native";
  const validation = useFormValidationState({
    value: keys.length ? JSON.stringify(keys) : null,
    isRequired,
    isInvalid,
    name,
    validationBehavior,
  });
  const write = (next: readonly string[]) => {
    setValue(multiple ? [...next] : (next[0] ?? null));
    validation.commitValidation();
  };
  const overlay = useMenuTriggerState(props);
  const refusal = cascaderValueRefusal(table, keys);
  useEffect(() => {
    if (refusal) console.warn(`[Cascader] 값 거절 — ${refusal}`);
  }, [refusal]);
  const correction = levels?.correctSelection(keys, table);
  useEffect(() => {
    if (correction) {
      console.warn(correction.warning);
      write(correction.kept);
    }
    // One write per conflicting selection.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [correction?.warning]);
  const display = { displayMode, separator };
  const text =
    keys.length > 1 && countText
      ? countText(keys.length)
      : cascaderValueText(table, display, keys);
  const onPick = (key: string) => {
    if (!multiple) write([key]);
    else if (keys.includes(key)) write(keys.filter((picked) => picked !== key));
    else write([...keys, key]);
  };
  return {
    open: {
      mode,
      searchScope,
      table,
      keys,
      multiple,
      label: label || placeholder,
      onPick,
      separator:
        typeof separator === "string" ? separator : CASCADER_DEFAULT_SEPARATOR,
      levels,
    },
    keys,
    write,
    text,
    placeholder,
    valueId: useId(),
    isOpen: overlay.isOpen,
    isDisabled,
    isRequired,
    overlay,
    validation,
  };
}

/** What `useCascader` gives the field's parts (their RAC contexts) and the form value inputs. */
export interface CascaderAria {
  readonly labelProps: object;
  readonly descriptionProps: object;
  readonly errorMessageProps: object;
  readonly buttonProps: Record<string, unknown>;
  readonly menuProps: Record<string, unknown> | null;
  readonly dialogProps: Record<string, unknown> | null;
  readonly popoverProps: Record<string, unknown>;
  readonly inputs: readonly ReactElement[];
}

/**
 * The field's behavior: react-aria `useField` (the Label · help · error ids), the open Button's
 * trigger — RAC `MenuTrigger`'s (`useMenuTrigger`, `columns`) or `DialogTrigger`'s
 * (`useOverlayTrigger`, `tree` · `drill`: its names and the dialog's id, with `useMenuTrigger`'s
 * press and keys — ↓ · ↑ open it as they open a Select, 사용자 결정 7(c) 2026-12-07) — the names RAC
 * Select gives (the value text, then the label; with no label the placeholder or 「Choose an
 * option」 in the site's language) — and the form value input:
 *
 * - breakdown §3.1 (the closed D1 exception, `ssot-d1-exceptions.md`): the form value input —
 *   RAC `HiddenSelect`'s input — drawn when the field has a `name` (its value) or a native Form
 *   requires it (its check): one per key while it carries the value, one `""` when empty. The
 *   Form's validation way is RAC `FormContext`'s; react-aria `useFormValidation` on the first input:
 *   its `invalid` shows the error (given to the field) and focuses the open Button; a form reset
 *   goes back to the start keys (`useFormReset`).
 */
export function useCascader(
  props: CascaderProps,
  state: CascaderState,
  triggerRef: RefObject<HTMLButtonElement | null>,
): CascaderAria {
  const { label, description, errorMessage, name, form, isInvalid: _ } = props;
  const { overlay, validation, keys, placeholder, valueId, isDisabled } = state;
  const shown = validation.displayValidation;
  const { labelProps, fieldProps, descriptionProps, errorMessageProps } =
    useField({
      label: label || undefined,
      description: description || undefined,
      errorMessage: shown.isInvalid
        ? errorMessage || shown.validationErrors.join(" ") || undefined
        : undefined,
      isInvalid: shown.isInvalid,
      validationBehavior: "aria",
    });
  const { menuTriggerProps, menuProps } = useMenuTrigger(
    { type: "menu", isDisabled },
    overlay,
    triggerRef,
  );
  const dialogTriggerId = useId();
  const { triggerProps: dialogTriggerProps, overlayProps } = useOverlayTrigger(
    { type: "dialog" },
    overlay,
    triggerRef,
  );
  const menuMode = state.open.mode === "columns";
  const own = (from: object, ariaNames: boolean) =>
    Object.fromEntries(
      Object.entries(from).filter(
        ([attribute]) => attribute.startsWith("aria-") === ariaNames,
      ),
    );
  const triggerProps = menuMode
    ? menuTriggerProps
    : {
        ...own(menuTriggerProps, false),
        ...own(dialogTriggerProps, true),
        id: dialogTriggerId,
      };
  const labelledBy = fieldProps["aria-labelledby"];
  const choose = useCatalogLocalized(CHOOSE);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const validationBehavior =
    (
      useContext(FormContext) as {
        validationBehavior?: "native" | "aria";
      } | null
    )?.validationBehavior ?? "native";
  const native = validationBehavior === "native";
  useFormValidation(
    { validationBehavior, focus: () => triggerRef.current?.focus() },
    validation,
    inputRef,
  );
  useFormReset(
    inputRef,
    props.startKeys ?? keysOf(props.defaultValue),
    state.write,
  );
  const values =
    !name && !(native && state.isRequired)
      ? []
      : keys.length === 0
        ? [""]
        : name
          ? keys
          : [keys[0]!];
  const inputs = values.map((value, index) => (
    <input
      key={index}
      ref={index === 0 ? inputRef : undefined}
      name={name || undefined}
      form={form || undefined}
      value={value}
      disabled={isDisabled === true}
      type={native ? "text" : "hidden"}
      style={native ? { display: "none" } : undefined}
      required={native && state.isRequired && index === 0 ? true : undefined}
      onChange={noChange}
    />
  ));
  return {
    labelProps,
    descriptionProps,
    errorMessageProps,
    buttonProps: {
      ...triggerProps,
      ref: triggerRef,
      isPressed: overlay.isOpen,
      isDisabled,
      ...(labelledBy
        ? { "aria-labelledby": `${valueId} ${labelledBy}` }
        : { "aria-label": placeholder || choose }),
      "aria-describedby": fieldProps["aria-describedby"],
    },
    menuProps: menuMode ? { ...menuProps, ref: scrollRef } : null,
    dialogProps: menuMode
      ? null
      : { ...overlayProps, "aria-labelledby": dialogTriggerId },
    popoverProps: {
      trigger: "Cascader",
      triggerRef,
      placement: "bottom start" as const,
      ...(menuMode
        ? { scrollRef, "aria-labelledby": menuProps["aria-labelledby"] }
        : { id: overlayProps.id, "aria-labelledby": dialogTriggerId }),
    },
    inputs,
  };
}

/** A value input's change (React wants one; the field writes the value). */
const noChange = () => {};

export function Cascader(input: CascaderProps): ReactNode {
  const [props, ref] = useContextProps(
    input,
    input.ref ?? null,
    CascaderContext,
  );
  const state = useCascaderState(props);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const {
    labelProps,
    descriptionProps,
    errorMessageProps,
    buttonProps,
    menuProps,
    dialogProps,
    popoverProps,
    inputs,
  } = useCascader(props, state, triggerRef);
  const shown = state.validation.displayValidation;
  const {
    label: _label,
    placeholder: _placeholder,
    description: _description,
    errorMessage: _errorMessage,
    isDisabled: _isDisabled,
    isRequired: _isRequired,
    isInvalid: _isInvalid,
    name: _name,
    form: _form,
    table: _table,
    levels: _levels,
    mode: _mode,
    searchScope: _searchScope,
    selectionMode: _selectionMode,
    value: _value,
    defaultValue: _defaultValue,
    onChange: _onChange,
    startKeys: _startKeys,
    displayMode: _displayMode,
    separator: _separator,
    countText: _countText,
    isOpen: _isOpen,
    defaultOpen: _defaultOpen,
    onOpenChange: _onOpenChange,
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
    defaultClassName: "react-aria-Cascader",
    values: {
      isOpen: state.isOpen,
      isDisabled: state.isDisabled,
      isInvalid: shown.isInvalid,
      isRequired: state.isRequired,
    },
    render,
  });
  return (
    <Provider
      values={[
        [LabelContext, { ...labelProps, elementType: "span" }],
        [
          TextContext,
          {
            slots: {
              description: descriptionProps,
              errorMessage: errorMessageProps,
            },
          },
        ],
        [FieldErrorContext, shown],
        [ButtonContext, buttonProps],
        // (RAC `MenuTrigger`'s (`columns`) · `DialogTrigger`'s (`tree` · `drill`) contexts for the
        //  Popover and its content, given always — the Popover node opens with them.)
        [MenuContext, menuProps],
        [DialogContext, dialogProps],
        [OverlayTriggerStateContext, state.overlay],
        [RootMenuTriggerStateContext, state.overlay],
        [PopoverContext, popoverProps],
        [CascaderStateContext, state],
      ]}
    >
      {racDomElement(
        "div",
        {
          ...rest,
          ref,
          slot: slot ?? undefined,
          className: renderProps.className,
          style: renderProps.style,
          "data-disabled": state.isDisabled ? "true" : undefined,
          "data-invalid": shown.isInvalid ? "true" : undefined,
          "data-required": state.isRequired ? "true" : undefined,
          "data-open": state.isOpen ? "true" : undefined,
          children: (
            <>
              {renderProps.children}
              {inputs}
            </>
          ),
        },
        renderProps.render,
      )}
    </Provider>
  );
}

/**
 * The value text in a Cascader's open Button (RAC `SelectValue`'s element and class — the field's
 * rule styles it as Select's): the value's path (the field's — its running value), else the given
 * text (the start value's path · the placeholder — `data-placeholder`).
 */
export function CascaderValue({
  text = "",
  placeholder = text === "",
  children,
  ...rest
}: {
  readonly text?: string;
  readonly placeholder?: boolean;
  readonly children?: ReactNode;
  readonly [attribute: string]: unknown;
}): ReactElement {
  const field = useContext(CascaderStateContext);
  const own = field ? field.text : placeholder ? undefined : text;
  const shown = own ?? (field ? field.placeholder : text);
  return (
    <span
      {...rest}
      id={field?.valueId}
      className="react-aria-SelectValue"
      data-placeholder={own === undefined ? "true" : undefined}
    >
      {shown}
      {children}
    </span>
  );
}

/**
 * The Code view's value part (`SelectValue` — the origin's node) in a Cascader: this field's value
 * text. RAC's `SelectValue` reads a Select's state and has none here.
 */
export { CascaderValue as SelectValue };

// ── CascaderList ───────────────────────────────────────────────────────

// (The list box body is the search scope's chunk.)
const CascaderListBody = chunkLazy(() =>
  import("../catalog/runtime/cascaderMenu.components").then((module) => ({
    default: module.CascaderListBody,
  })),
);

export interface CascaderListRenderProps {
  /** The open content's way. */
  mode: CascaderMode;
}

export interface CascaderListProps
  extends
    RenderProps<CascaderListRenderProps, "div">,
    SlotProps,
    Pick<CascaderListBodyProps, "statusRows" | "renderRow"> {
  readonly [attribute: `data-${string}`]: unknown;
}

export const CascaderListContext =
  createContext<ContextValue<Partial<CascaderListProps>, HTMLDivElement>>(null);

/**
 * ADR-326 Phase 2 — the level list box while its field is open (RAC `Menu` · `GridList` · `Tree` of
 * the field's table — the lazy body draws it, its element the list's); nothing while closed or
 * outside a field.
 */
export function CascaderList(input: CascaderListProps): ReactNode {
  const [props] = useContextProps(input, null, CascaderListContext);
  const state = useContext(CascaderStateContext);
  const {
    statusRows,
    renderRow,
    className,
    style,
    children: _children,
    render: _render,
    slot: _slot,
    ...rest
  } = props;
  const renderProps = useRenderProps({
    className,
    style,
    defaultClassName: "react-aria-CascaderList",
    values: { mode: state?.open.mode ?? "drill" },
  });
  if (!state || !renderRow) return null;
  return (
    <ChunkBoundary fallback={null} failed={chunkFailure}>
      <CascaderListBody
        statusRows={statusRows}
        base={{
          ...rest,
          className: renderProps.className,
          style: renderProps.style,
        }}
        open={state.open}
        view={state.view ?? null}
        Row={CascaderRowScope}
        renderRow={renderRow}
      />
    </ChunkBoundary>
  );
}

/** The scope a row reads its RAC item from (given to the lazy body as a prop). */
function CascaderRowScope({
  value,
  children,
}: {
  readonly value: CascaderRowDraw;
  readonly children: ReactNode;
}): ReactElement {
  return (
    <CascaderStateProvider value={{ row: value }}>
      {children}
    </CascaderStateProvider>
  );
}

// ── CascaderItem ───────────────────────────────────────────────────────

export interface CascaderItemProps
  extends
    RenderProps<object, "div">,
    SlotProps,
    Omit<CascaderRowInput, "props"> {
  readonly [attribute: string]: unknown;
}

export const CascaderItemContext =
  createContext<ContextValue<Partial<CascaderItemProps>, HTMLDivElement>>(null);

/**
 * ADR-326 — an item: the RAC item the open list makes of it (a `MenuItem` · `GridListItem` ·
 * `TreeItem` — the list's row draw); nothing while closed.
 */
export function CascaderItem(input: CascaderItemProps): ReactNode {
  const [props] = useContextProps(input, null, CascaderItemContext);
  const draw = useContext(CascaderStateContext)?.row;
  const {
    parts,
    chevron,
    branchOnly,
    frame,
    className,
    style,
    children: _children,
    render: _render,
    slot: _slot,
    ...rest
  } = props;
  const renderProps = useRenderProps({
    className: className as CascaderItemProps["className"],
    style: style as CascaderItemProps["style"],
    defaultClassName: "react-aria-CascaderItem",
    values: {},
  });
  return draw
    ? draw({
        props: {
          ...rest,
          className: renderProps.className,
          style: renderProps.style,
        },
        parts,
        chevron,
        branchOnly,
        frame,
      })
    : null;
}
