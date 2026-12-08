/**
 * ADR-335 Phase 1 — Stepper · StepList · Step · StepPanel as RAC-shaped components (설치본 RAC `Tabs`
 * 의 모양 — breakdown §3 · §5): each part a public `Props` type, a `<Name>Context` read with
 * `useContextProps`, and `useRenderProps` for the default class · render props. The StepList holds
 * the state (`useStepListState` — the one rule `stepListState.ts`, v3 `useStepListState`'s), the
 * behavior hook `useStepList` writes the list's name and its keys, `useStep` a step's RAC Link props.
 *
 * DOM: RAC `Group` (the list's name — ADR-321 user answer 2026-11-27) `> ol > li > RAC Link`, each step's
 * visual · track its own `span`s (owner-drawn, ADR Decision 6) placed and painted from the pure model
 * (`catalogStepChromeDom`) the Canvas reads too. The state word after a step's label is text only a
 * screen reader meets (react-aria `VisuallyHidden`).
 *
 * D1 exception (ADR-335 user answer 7(c), `ssot-d1-exceptions.md` 「StepList 키 이동 예외」): RAC has no
 * step list, so `useStepList` alone moves focus among the steps' Links as RAC Tabs' list does — one
 * Tab stop (Tab · Shift+Tab leave the list from its last · first step; a keyboard entry lands on the
 * current step) and the arrow keys on the list's axis · Home · End (the installed `useToolbar`'s
 * technique — `react-aria/dist/private/toolbar/useToolbar.mjs`). The keys move focus only: a press
 * (Enter — RAC Link's) moves the step.
 *
 * The catalog runtime gives a placed list its runtime values as controlled props and its steps' keys
 * as keyed Fragments (`delegatedDom.runtime.ts`), and each step's place in it (the record's derived
 * values — `StepChromeContext`) so the steps sit as the Canvas draws them.
 */
import {
  Children,
  createContext,
  createElement,
  Fragment,
  isValidElement,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type FocusEvent,
  type ReactNode,
  type Ref,
} from "react";
import { Group } from "react-aria-components/Group";
import { useLocale } from "react-aria-components/I18nProvider";
import { Link } from "react-aria-components/Link";
import {
  useContextProps,
  type ContextValue,
  type SlotProps,
} from "react-aria-components/slots";
import {
  useRenderProps,
  type RenderProps,
} from "react-aria-components/useRenderProps";
import { VisuallyHidden } from "react-aria/VisuallyHidden";
import { useControlledState } from "react-stately/useControlledState";
import {
  catalogStepChromeDom,
  catalogStepDerived,
  catalogStepDomStyle,
} from "../catalog/runtime/stepList";
import {
  catalogStepListPress,
  catalogStepListStates,
  type StepListStateInput,
  type StepListStepKind,
  type StepListStepState,
} from "../catalog/runtime/stepListState";
import { Text } from "./Content";
import { catalogLocalized } from "../catalog/runtime/localizedStrings";
import { racDomElement, type RacDomAttributes } from "./racDomElement";

// (ADR-335 Decision 8 — the Code view imports the parts a StepList · Stepper origin places from this
//  file, S2 `exports/<Component>.ts` style: the steps' Text too — `codeViewFileExports`.)
export { Text };

type Key = string;
type StepSize = "S" | "M" | "L" | "XL";
export type StepListOrientation = "horizontal" | "vertical";

// ── Stepper ──

export interface StepperRenderProps {
  /** The current step of its StepList (`null` before the list has one). */
  selectedKey: Key | null;
}
export interface StepperProps
  extends
    RenderProps<StepperRenderProps, "div">,
    SlotProps,
    RacDomAttributes<HTMLDivElement, "id" | "onChange"> {
  id?: string;
  ref?: Ref<HTMLDivElement>;
  [data: `data-${string}`]: string | undefined;
}

// ── StepList ──

export interface StepListRenderProps {
  orientation: StepListOrientation;
  /** The current step (`null` = a list without steps). */
  selectedKey: Key | null;
  isDisabled: boolean;
  isReadOnly: boolean;
}
export interface StepListProps
  extends
    RenderProps<StepListRenderProps, "div">,
    SlotProps,
    RacDomAttributes<HTMLDivElement, "id" | "onChange"> {
  id?: string;
  /** The current step (controlled). */
  selectedKey?: Key | null;
  /** The current step to start with (uncontrolled) — else the first unfinished step. */
  defaultSelectedKey?: Key;
  /** A press moved the current step. */
  onSelectionChange?: (key: Key) => void;
  /** The last completed step (controlled). */
  lastCompletedStep?: Key | null;
  /** The last completed step to start with (uncontrolled). */
  defaultLastCompletedStep?: Key;
  /** A press completed the steps before the one it went to. */
  onLastCompletedStepChange?: (key: Key | null) => void;
  /** Steps that cannot be gone to (a Step's `isDisabled` too). */
  disabledKeys?: Iterable<Key>;
  isDisabled?: boolean;
  /** The steps show the state but take no press. */
  isReadOnly?: boolean;
  /** Any step that is not disabled can be gone to (ADR-321 user decision 3 — not in v3). */
  allowsFreeNavigation?: boolean;
  /** The current step's visual in the accent color. */
  isEmphasized?: boolean;
  /** @default "horizontal" */
  orientation?: StepListOrientation;
  /** The steps' size (`data-size`). @default "M" */
  size?: StepSize;
  ref?: Ref<HTMLDivElement>;
  [data: `data-${string}`]: string | undefined;
}

// ── Step ──

export interface StepRenderProps {
  state: StepListStepKind | undefined;
  isDisabled: boolean;
}
export interface StepProps
  extends
    RenderProps<StepRenderProps, "li">,
    SlotProps,
    RacDomAttributes<HTMLLIElement, "id" | "onChange"> {
  /** The step's key in its list. */
  id?: Key;
  /** The step cannot be gone to. */
  isDisabled?: boolean;
  /** The step's label — its Text, when it has no children (the Step origin's `{label}`). */
  label?: string;
  /** The text under the label — a `description` Text, only while it has text (ADR-321 결정 4). */
  description?: string;
  ref?: Ref<HTMLLIElement>;
  [data: `data-${string}`]: string | undefined;
}

// ── StepPanel ──

export interface StepPanelRenderProps {
  /** Its step is the current one. */
  isCurrent: boolean;
}
export interface StepPanelProps
  extends
    RenderProps<StepPanelRenderProps, "div">,
    SlotProps,
    RacDomAttributes<HTMLDivElement, "id" | "onChange"> {
  id?: string;
  /** Its Step's key — drawn while that step is its Stepper's current one. */
  itemId?: Key;
  ref?: Ref<HTMLDivElement>;
  [data: `data-${string}`]: string | undefined;
}

export const StepperContext =
  createContext<ContextValue<StepperProps, HTMLDivElement>>(null);
export const StepListContext =
  createContext<ContextValue<StepListProps, HTMLDivElement>>(null);
export const StepContext =
  createContext<ContextValue<StepProps, HTMLLIElement>>(null);
export const StepPanelContext =
  createContext<ContextValue<StepPanelProps, HTMLDivElement>>(null);

/** The StepList's state as its Steps read it. */
export interface StepListState {
  readonly selectedKey: Key | null;
  readonly lastCompletedStep: Key | null;
  readonly steps: ReadonlyMap<Key, StepListStepState>;
  readonly count: number;
  readonly orientation: StepListOrientation;
  readonly size: StepSize;
  readonly isEmphasized: boolean;
  /** A press of a step: goes there when the rule lets it (and completes the steps before it). */
  press(key: Key): void;
}
export const StepListStateContext = createContext<StepListState | null>(null);

/**
 * A step's place in a placed list as the catalog runtime gives it — the step record's derived values
 * (the Canvas's) and the catalog's check glyph, looked up with the step's props. Absent outside the
 * catalog: a Step finds its place from its list's state and draws its own check.
 */
export type StepChrome = {
  derived: Readonly<Record<string, unknown>> | undefined;
  check: (size: number) => ReactNode;
};
export const StepChromeContext = createContext<
  ((step: StepProps) => StepChrome | undefined) | undefined
>(undefined);

/** The current step of a Stepper — its StepList writes it, its StepPanels read it. */
const StepperSelectionContext = createContext<{
  selectedKey: Key | null;
  setSelectedKey: (key: Key | null) => void;
} | null>(null);

/**
 * The steps' keys in order from a list's children: a Step's `id` (and its `isDisabled`), or a keyed
 * Fragment's key (the catalog runtime's — its steps are records drawn inside), through Providers.
 */
function stepKeysOf(children: ReactNode): {
  keys: Key[];
  disabled: Key[];
} {
  const keys: Key[] = [];
  const disabled: Key[] = [];
  const visit = (node: ReactNode) =>
    Children.forEach(node, (child) => {
      if (!isValidElement(child)) return;
      const props = child.props as Record<string, unknown>;
      if (child.type === Step) {
        if (typeof props.id !== "string") return;
        keys.push(props.id);
        if (props.isDisabled === true) disabled.push(props.id);
      } else if (child.type === Fragment && child.key != null)
        keys.push(String(child.key));
      // (A Provider · an unkeyed Fragment around the steps.)
      else if (typeof child.type !== "string")
        visit(props.children as ReactNode);
    });
  visit(children);
  return { keys, disabled };
}

/**
 * The StepList's state — its current · last completed step, controlled (`selectedKey` ·
 * `lastCompletedStep`) or its own from the start values, read through the one rule
 * (`catalogStepListStates` · `catalogStepListPress`).
 */
export function useStepListState(
  props: Pick<
    StepListProps,
    | "selectedKey"
    | "defaultSelectedKey"
    | "onSelectionChange"
    | "lastCompletedStep"
    | "defaultLastCompletedStep"
    | "onLastCompletedStepChange"
    | "disabledKeys"
    | "isDisabled"
    | "isReadOnly"
    | "allowsFreeNavigation"
    | "isEmphasized"
    | "orientation"
    | "size"
    | "children"
  > & { keys?: readonly Key[] },
): StepListState {
  const [selectedKey, setSelectedKey] = useControlledState<Key | null>(
    props.selectedKey as Key | null,
    props.defaultSelectedKey ?? null,
    props.onSelectionChange as ((key: Key | null) => void) | undefined,
  );
  const [lastCompletedStep, setLastCompletedStep] =
    useControlledState<Key | null>(
      props.lastCompletedStep as Key | null,
      props.defaultLastCompletedStep ?? null,
      props.onLastCompletedStepChange,
    );
  // 함수형 children도 현재 controlled/uncontrolled 값으로 평가해 단계 목록을 만든다.
  const resolvedChildren =
    typeof props.children === "function"
      ? props.children({
          selectedKey,
          orientation: props.orientation ?? "horizontal",
          isDisabled: props.isDisabled === true,
          isReadOnly: props.isReadOnly === true,
          defaultChildren: undefined,
        })
      : props.children;
  const childrenSteps = stepKeysOf(resolvedChildren);
  const keys = props.keys ?? childrenSteps.keys;
  const input: StepListStateInput = {
    keys,
    selectedKey,
    lastCompletedStep,
    disabledKeys: [...(props.disabledKeys ?? []), ...childrenSteps.disabled],
    isDisabled: props.isDisabled === true,
    isReadOnly: props.isReadOnly === true,
    allowsFreeNavigation: props.allowsFreeNavigation === true,
  };
  const states = catalogStepListStates(input);
  return {
    selectedKey: states.selectedKey,
    lastCompletedStep: states.lastCompletedStep,
    steps: new Map(states.steps.map((step) => [step.key, step])),
    count: keys.length,
    orientation: props.orientation === "vertical" ? "vertical" : "horizontal",
    size: props.size ?? "M",
    isEmphasized: props.isEmphasized === true,
    press: (key) => {
      const outcome = catalogStepListPress(input, key);
      if (!outcome.ok) return;
      const { patch } = outcome;
      // (v3's order — `setSelectedKey` completes the passed steps, then selects.)
      if ("lastCompletedStep" in patch)
        setLastCompletedStep(patch.lastCompletedStep ?? null);
      if (patch.selectedKey !== undefined) setSelectedKey(patch.selectedKey);
    },
  };
}

/** The list's name when none is given — in the site's language (S2 intl style). */
const LIST_NAME: Readonly<Record<string, string>> = {
  en: "Steps",
  ko: "단계 목록",
};
/** The state a screen reader reads after a step's label (the visual says it with a number · check). */
const STATE_TEXT: Readonly<Record<string, Record<StepListStepKind, string>>> = {
  en: {
    current: "Current",
    completed: "Completed",
    incomplete: "Not completed",
  },
  ko: { current: "현재", completed: "완료", incomplete: "남음" },
};

/** The steps' Links that take focus, in order (a disabled one — RAC's `span` without `tabindex` — not). */
function focusableSteps(list: HTMLElement): HTMLElement[] {
  return [
    ...list.querySelectorAll<HTMLElement>(":scope > li > .step-link"),
  ].filter((link) => link.tabIndex >= 0);
}
const keyboardFocus = (element: Element) => {
  try {
    return element.matches(":focus-visible");
  } catch {
    return false;
  }
};

/**
 * The StepList's name and its keys (the D1 exception's closed list — `ssot-d1-exceptions.md`): the
 * Group's `aria-label` (its `label` · an authored name, else the site language's default) and, on its
 * `ol`, the arrow keys on its axis (RTL-aware) · Home · End among the steps that take focus (wrapping,
 * as RAC Tabs), Tab · Shift+Tab leaving the list in one stop, a keyboard entry landing on the current
 * step. Focus only — no press, no state write.
 */
export function useStepList(
  props: Pick<StepListProps, "aria-label" | "aria-labelledby">,
  state: Pick<StepListState, "orientation">,
  ref: { readonly current: HTMLOListElement | null },
): {
  groupProps: { "aria-label"?: string };
  listProps: {
    onKeyDownCapture: (event: KeyboardEvent<HTMLOListElement>) => void;
    onFocus: (event: FocusEvent<HTMLOListElement>) => void;
  };
} {
  const { locale, direction } = useLocale();
  const name =
    props["aria-label"] ||
    (props["aria-labelledby"]
      ? undefined
      : catalogLocalized(LIST_NAME, locale));
  const vertical = state.orientation === "vertical";
  const reverse = !vertical && direction === "rtl";
  const onKeyDown = (event: KeyboardEvent<HTMLOListElement>) => {
    const list = ref.current;
    if (!list || event.altKey || event.ctrlKey || event.metaKey) return;
    const steps = focusableSteps(list);
    const at = steps.indexOf(document.activeElement as HTMLElement);
    if (at < 0) return;
    if (event.key === "Tab") {
      // (Leave the list in one stop: from its first · last step the browser's Tab goes on.)
      steps[event.shiftKey ? 0 : steps.length - 1]!.focus();
      return;
    }
    const next = vertical ? "ArrowDown" : reverse ? "ArrowLeft" : "ArrowRight";
    const previous = vertical
      ? "ArrowUp"
      : reverse
        ? "ArrowRight"
        : "ArrowLeft";
    const to =
      event.key === next
        ? (at + 1) % steps.length
        : event.key === previous
          ? (at - 1 + steps.length) % steps.length
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? steps.length - 1
              : -1;
    if (to < 0) return;
    event.preventDefault();
    event.stopPropagation();
    steps[to]!.focus();
  };
  const onFocus = (event: FocusEvent<HTMLOListElement>) => {
    const list = ref.current;
    if (!list || list.contains(event.relatedTarget as Node | null)) return;
    // (A keyboard entry from outside lands on the current step — Tabs' one stop; a pointer goes
    //  where it pressed.)
    if (!keyboardFocus(event.target)) return;
    const current = focusableSteps(list).find(
      (link) => link.getAttribute("aria-current") === "step",
    );
    if (current && current !== event.target) current.focus();
  };
  return {
    groupProps: name ? { "aria-label": name } : {},
    listProps: { onKeyDownCapture: onKeyDown, onFocus },
  };
}

/** A step's RAC Link props: its `aria-current`, whether it takes a press, the press. */
export function useStep(
  key: Key | undefined,
  state: StepListState | null,
): {
  step: StepListStepState | undefined;
  linkProps: {
    "aria-current"?: "step";
    isDisabled: boolean;
    onPress: () => void;
  };
  stateText: string | undefined;
} {
  const { locale } = useLocale();
  const step = key === undefined ? undefined : state?.steps.get(key);
  const words = catalogLocalized(STATE_TEXT, locale);
  return {
    step,
    linkProps: {
      ...(step?.state === "current" ? { "aria-current": "step" as const } : {}),
      isDisabled: !step?.selectable,
      onPress: () => {
        if (key !== undefined) state?.press(key);
      },
    },
    stateText: step ? words[step.state] : undefined,
  };
}

export function Stepper(input: StepperProps): ReactNode {
  const [props, ref] = useContextProps(
    input,
    input.ref ?? null,
    StepperContext,
  );
  const selection = useStepperSelection();
  const { className, style, children, render, ref: _ref, ...rest } = props;
  const renderProps = useRenderProps({
    className,
    style,
    children,
    defaultClassName: "react-aria-Stepper",
    values: { selectedKey: selection.selectedKey },
    render,
  });
  return racDomElement(
    "div",
    {
      ...rest,
      className: renderProps.className,
      style: renderProps.style,
      "data-rac": "",
      ref,
      children: createElement(
        StepperSelectionContext.Provider,
        { value: selection },
        renderProps.children,
      ),
    },
    renderProps.render,
  );
}

function useStepperSelection() {
  const [selectedKey, setSelectedKey] = useState<Key | null>(null);
  return useMemo(
    () => ({ selectedKey, setSelectedKey }),
    [selectedKey, setSelectedKey],
  );
}

export function StepList(input: StepListProps): ReactNode {
  const [props, ref] = useContextProps(
    input,
    input.ref ?? null,
    StepListContext,
  );
  const state = useStepListState(props);
  const listRef = useRef<HTMLOListElement>(null);
  const { groupProps, listProps } = useStepList(props, state, listRef);
  // (Its Stepper's panels follow the current step.)
  const stepper = useContext(StepperSelectionContext);
  const setStepperKey = stepper?.setSelectedKey;
  useLayoutEffect(() => {
    setStepperKey?.(state.selectedKey);
  }, [setStepperKey, state.selectedKey]);
  const {
    selectedKey: _selectedKey,
    defaultSelectedKey: _defaultSelectedKey,
    onSelectionChange: _onSelectionChange,
    lastCompletedStep: _lastCompletedStep,
    defaultLastCompletedStep: _defaultLastCompletedStep,
    onLastCompletedStepChange: _onLastCompletedStepChange,
    disabledKeys: _disabledKeys,
    isDisabled,
    isReadOnly,
    allowsFreeNavigation: _allowsFreeNavigation,
    isEmphasized: _isEmphasized,
    orientation: _orientation,
    size,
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
    defaultClassName: "react-aria-StepList",
    values: {
      orientation: state.orientation,
      selectedKey: state.selectedKey,
      isDisabled: isDisabled === true,
      isReadOnly: isReadOnly === true,
    },
    render,
  });
  const groupDomProps: Record<string, unknown> = {
    ...rest,
    ...(size && rest["data-size"] === undefined ? { "data-size": size } : {}),
    "data-orientation": state.orientation,
    ...groupProps,
    className: renderProps.className,
    style: renderProps.style as CSSProperties,
    ref,
    ...(render
      ? {
          render: (domProps: Record<string, unknown>) =>
            racDomElement("div", domProps, renderProps.render),
        }
      : {}),
  };
  return createElement(
    Group,
    groupDomProps,
    createElement(
      "ol",
      { className: "step-list-items", ref: listRef, ...listProps },
      createElement(
        StepListStateContext.Provider,
        { value: state },
        renderProps.children,
      ),
    ),
  );
}

/** The completed step's check (lucide `check`, the catalog's glyph — sized for the step). */
function stepCheck(size: number): ReactNode {
  return createElement(
    "svg",
    {
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: 3,
      strokeLinecap: "round",
      strokeLinejoin: "round",
      "aria-hidden": "true",
      width: size,
      height: size,
    },
    createElement("path", { d: "M20 6 9 17l-5-5" }),
  );
}

export function Step(input: StepProps): ReactNode {
  const [props, ref] = useContextProps(input, input.ref ?? null, StepContext);
  const list = useContext(StepListStateContext);
  const chromeOf = useContext(StepChromeContext);
  const { step, linkProps, stateText } = useStep(props.id, list);
  // (The place: the record's in a placed list, else from the list's state.)
  const placed = chromeOf?.(props);
  const derived =
    placed?.derived ??
    (list && step
      ? catalogStepDerived(
          step,
          list.count,
          { orientation: list.orientation, isEmphasized: list.isEmphasized },
          list.size,
        )
      : undefined);
  const drawn =
    list && step
      ? catalogStepChromeDom({
          ...derived,
          _stepState: step.state,
          _stepDisabled: step.disabled,
          _stepEmphasized: list.isEmphasized,
        })
      : undefined;
  const {
    id: _id,
    isDisabled: _isDisabled,
    label,
    description,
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
    // (The Step origin's Texts — its label, its description while it has text.)
    children:
      children ??
      (label !== undefined || description
        ? createElement(
            Fragment,
            null,
            label !== undefined ? createElement(Text, null, label) : null,
            description
              ? createElement(Text, { slot: "description" }, description)
              : null,
          )
        : undefined),
    defaultClassName: "react-aria-Step",
    values: { state: step?.state, isDisabled: step?.disabled === true },
    render,
  });
  // (Outside a StepList — the Step origin's own card — nothing is drawn: a box of its Texts.)
  if (!list || !step || !drawn)
    return racDomElement(
      "li",
      {
        ...rest,
        className: renderProps.className,
        style: renderProps.style,
        "data-rac": "",
        ref,
        children: renderProps.children,
      },
      renderProps.render,
    );
  return racDomElement(
    "li",
    {
      ...rest,
      className: renderProps.className,
      "data-step-state": step.state,
      style: {
        // (The Texts take these — a resting color inline would stay when a press moves the current
        //  step; outside the catalog, the step's share and its room for the visual · track.)
        color: drawn.label,
        "--step-description-color": drawn.description,
        ...(placed ? {} : catalogStepDomStyle(derived)),
        ...renderProps.style,
      } as CSSProperties,
      "data-rac": "",
      ref,
      children: createElement(
        Fragment,
        null,
        createElement(
          Link,
          { className: "step-link", ...linkProps },
          renderProps.children,
          createElement(VisuallyHidden, null, stateText),
          createElement(
            "span",
            { className: "step-visual", style: drawn.visual },
            drawn.glyph === "check"
              ? (placed?.check ?? stepCheck)(drawn.glyphSize)
              : drawn.glyph === "number"
                ? createElement(
                    "span",
                    {
                      className: "step-glyph",
                      style: { fontSize: drawn.glyphSize },
                    },
                    drawn.number,
                  )
                : null,
          ),
        ),
        drawn.track
          ? createElement("span", {
              className: "step-track",
              style: drawn.track,
            })
          : null,
      ),
    },
    renderProps.render,
  );
}

export function StepPanel(input: StepPanelProps): ReactNode {
  const [props, ref] = useContextProps(
    input,
    input.ref ?? null,
    StepPanelContext,
  );
  const stepper = useContext(StepperSelectionContext);
  const {
    itemId,
    className,
    style,
    children,
    render,
    ref: _ref,
    ...rest
  } = props;
  const isCurrent =
    !stepper || stepper.selectedKey === null || itemId === undefined
      ? true
      : stepper.selectedKey === itemId;
  const renderProps = useRenderProps({
    className,
    style,
    children,
    defaultClassName: "react-aria-StepPanel",
    values: { isCurrent },
    render,
  });
  if (!isCurrent) return null;
  return racDomElement(
    "div",
    {
      ...rest,
      className: renderProps.className,
      style: renderProps.style,
      "data-rac": "",
      ref,
      children: renderProps.children,
    },
    renderProps.render,
  );
}
