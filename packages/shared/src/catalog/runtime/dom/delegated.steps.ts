// ADR-353 Phase 2 — delegated DOM bindings of the `steps` family (steplist · step · stepper · steppanel).
// Moved out of `delegatedDom.runtime.ts` unchanged: a document installs only the families its types use
// (`domFamilies.ts`), Builder · Preview install all of them (`domFullInstall.ts`).
import { catalogLucideGlyph } from "../lucideGlyph";
import { STEP_CHECK_ICON, STEP_CHECK_STROKE } from "../../rule/stepList";
import {
  Step,
  type StepChrome,
  StepChromeContext,
  StepList,
  type StepListState,
  StepListStateContext,
  StepPanel,
  Stepper,
  type StepProps,
} from "../../../components/StepList";
import {
  catalogStepListPress,
  type StepListPatch,
  type StepListStateInput,
} from "../stepListState";
import { createElement, Fragment, type ReactNode, useContext } from "react";
import { resolveStaticItemKey } from "../../slotRoles";
import { catalogItemKey } from "../groupSelection";
import { catalogRuntimeStateOf } from "../runtimeStateProps";
import {
  catalogStepListInput,
  catalogStepPanelWaiting,
  catalogStepperModel,
  catalogStepperOf,
} from "../presence";
import {
  bool,
  catalogTypeName,
  children,
  domGet,
  groupTypeOf,
  marker,
  renderAll,
} from "../delegatedDom.base";
import {
  chrome,
  opt,
  partDerived,
  runtimeState,
  type DelegatedDomBinding,
} from "../delegatedDom.runtime";

/**
 * ADR-335 — a placed StepList's press in a running Preview: the pair the state rule gives is written
 * at once (`catalogStepListPress` — the runtime values), then the list's own press tells its rules
 * (its `onLastCompletedStepChange` · `onSelectionChange` carry only the rules' handlers here) — as
 * before the move, a rule sees both keys written and its Do is not overwritten. A static render
 * (no write) presses nothing.
 */
function CatalogStepListPress(props: {
  list: StepListStateInput;
  chromeOf: (step: StepProps) => StepChrome;
  write?: (patch: StepListPatch) => void;
  children?: ReactNode;
}): ReactNode {
  const state = useContext(StepListStateContext);
  const { list, write } = props;
  const value: StepListState | null = state && {
    ...state,
    press: (key) => {
      const outcome = catalogStepListPress(list, key);
      if (!write || !outcome.ok) return;
      if (!Object.keys(outcome.patch).length) return;
      write(outcome.patch);
      state.press(key);
    },
  };
  return createElement(
    StepChromeContext.Provider,
    { value: props.chromeOf },
    createElement(StepListStateContext.Provider, { value }, props.children),
  );
}

export const DELEGATED_STEPS: Record<string, DelegatedDomBinding> = {
  // ADR-321 · ADR-335 — a StepList (`components/StepList.tsx`): RAC `Group` (the list's name) `> ol >
  //  li > RAC Link`, each step's visual and track its own `span`s, placed and painted inline in the
  //  step's padding (`catalogStepChromeDom` — the anchors · TokenRefs the Canvas draws its shapes
  //  from; each step's place is its record's — `StepChromeContext`). The list's two state keys are
  //  its record's runtime values in a running Preview, given as controlled props
  //  (`catalogRuntimeStateOf` — a press · a rule's Do write them), else what it starts with. A press
  //  writes the pair at once, then the list tells its rules (`CatalogStepListPress` — the handlers
  //  `withRuntime` gives its `onSelectionChange` · `onLastCompletedStepChange`).
  steplist: {
    render: (input) => {
      const { key, ...markerProps } = marker(input);
      const props = {
        ...input.node.props,
        ...input.runtimeProps?.(input.node.id),
      } as Record<string, unknown>;
      const { setRuntimeProps } = input;
      const typeOf = groupTypeOf(input.root);
      const selectedKey = opt(runtimeState(input, "selectedKey")) ?? null;
      const lastCompletedStep =
        opt(runtimeState(input, "lastCompletedStep")) ?? null;
      const list: StepListStateInput = {
        ...catalogStepListInput(input.node, domGet(input.root), typeOf, props),
        selectedKey,
        lastCompletedStep,
      };
      // (Each step's place by its record id — the step calls it with its props as it renders, as a
      //  Timeline's items: a step re-renders alone when only its record changes.)
      const chromeOf = (step: StepProps): StepChrome => ({
        derived: partDerived(input, step),
        check: (size) =>
          catalogLucideGlyph(STEP_CHECK_ICON, {
            strokeWidth: STEP_CHECK_STROKE,
            width: size,
            height: size,
          }),
      });
      return createElement(
        StepList,
        {
          key,
          ...markerProps,
          ...chrome(input, "StepList"),
          orientation:
            props.orientation === "vertical" ? "vertical" : "horizontal",
          style: input.style,
          selectedKey,
          lastCompletedStep,
          disabledKeys: list.disabledKeys,
          isDisabled: list.isDisabled,
          isReadOnly: list.isReadOnly,
          allowsFreeNavigation: list.allowsFreeNavigation,
          isEmphasized: bool(props.isEmphasized),
        },
        createElement(
          CatalogStepListPress,
          {
            list,
            chromeOf,
            ...(setRuntimeProps
              ? {
                  write: (patch: StepListPatch) =>
                    setRuntimeProps(input.node.id, { ...patch }),
                }
              : {}),
          },
          // (The steps' keys reach the list as keyed Fragments — `StepList`'s collection: the steps
          //  the state rule reads (`stepsOf` — a visible Step), any other child unkeyed.)
          ...children(input).map((child) =>
            createElement(
              Fragment,
              !child.hidden && catalogTypeName(input.root, child) === "Step"
                ? { key: catalogItemKey(child, typeOf) }
                : null,
              input.renderChild(child.id),
            ),
          ),
        ),
      );
    },
  },
  step: {
    render: (input) => {
      const { key, ...markerProps } = marker(input);
      return createElement(
        Step,
        {
          key,
          ...markerProps,
          ...chrome(input, "Step"),
          id: resolveStaticItemKey(
            input.node.props as Record<string, unknown>,
            input.node.id,
          ),
          style: input.style,
        },
        ...renderAll(input),
      );
    },
  },
  // ADR-321 Phase 3 (사용자 결정 2): a Stepper is a role-less box around its StepList and the steps'
  //  panels — the panels sit outside the list's named group.
  stepper: {
    render: (input) =>
      createElement(
        Stepper,
        { ...marker(input), ...chrome(input, "Stepper"), style: input.style },
        ...renderAll(input),
      ),
  },
  // A StepPanel is drawn while its step is its Stepper's current one — the list's key as it stands
  //  (a press · a rule's Do in a running Preview write the list's runtime value: the panel renders
  //  again with the list, `watchesChildren`), the pairing the Canvas reads (`catalogStepperModel`).
  steppanel: {
    watchesChildren: (node, root) => {
      const stepper = catalogStepperOf(node, domGet(root), groupTypeOf(root));
      const list =
        stepper &&
        catalogStepperModel(stepper, domGet(root), groupTypeOf(root)).list;
      return list ? [list.id] : [];
    },
    render: (input) => {
      const get = domGet(input.root);
      const typeOf = groupTypeOf(input.root);
      const stepper = catalogStepperOf(input.node, get, typeOf);
      const list = stepper && catalogStepperModel(stepper, get, typeOf).list;
      const listProps = list && {
        ...list.props,
        ...input.runtimeProps?.(list.id),
        selectedKey:
          catalogRuntimeStateOf(
            input.root,
            list,
            input.runtimeProps?.(list.id),
            "selectedKey",
            input.runtimeProps,
          ) ?? null,
        lastCompletedStep:
          catalogRuntimeStateOf(
            input.root,
            list,
            input.runtimeProps?.(list.id),
            "lastCompletedStep",
            input.runtimeProps,
          ) ?? null,
      };
      if (
        catalogStepPanelWaiting(input.node, get, typeOf, listProps || undefined)
      )
        return createElement(Fragment, { key: input.node.id });
      return createElement(
        StepPanel,
        { ...marker(input), ...chrome(input, "StepPanel"), style: input.style },
        ...renderAll(input),
      );
    },
  },
};
