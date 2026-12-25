// ADR-353 Phase 2 — delegated DOM bindings of the `actions` family (actionbar · toolbar · actionbuttongroup · buttongroup).
// Moved out of `delegatedDom.runtime.ts` unchanged: a document installs only the families its types use
// (`domFamilies.ts`), Builder · Preview install all of them (`domFullInstall.ts`).
import { catalogEffectiveStaticColor } from "../staticBackdrop";
import { ActionBar } from "../../../components/ActionBar";
import {
  catalogSelectionCountFits,
  catalogSelectionCountText,
} from "../../document/selectionCountValue";
import {
  createElement,
  Fragment,
  type ReactElement,
  type ReactNode,
  useContext,
} from "react";
import { catalogActionBarCollectionOf } from "../actionBarContainer";
import { CatalogLinkedActionBar } from "../actionBarHost.components";
import { mergeProps } from "react-aria/mergeProps";
import {
  catalogButtonGroupAlignment,
  catalogButtonGroupGap,
} from "../../document/manualBoxRules";
import { ButtonContext, LinkContext } from "react-aria-components";
import { CatalogMenubar } from "../menubar.components";
import { ActionButtonGroup } from "../../../components/ActionButtonGroup";
import { racSlotProps } from "../racSlot";
import { RacSlotScope } from "../racSlotScope";
import { catalogStateFrame } from "../stateFrames";
import { catalogTypeName, marker, renderAll, str } from "../delegatedDom.base";
import {
  catalogDomSelectionCount,
  domLookup,
  type DelegatedDomBinding,
} from "../delegatedDom.runtime";

/** Common catalog chrome of composition-owned wrappers (`react-aria-{Type}` + data axes). */
/**
 * A ButtonGroup's size · disabled for its Buttons and Links, merged into the context they already
 * read — a Dialog's `ButtonContext` names its `close` slot (S2 Dialog > ButtonGroup > Button
 * slot=close), and a plain provider would drop it: the Close button stopped closing (2026-11-18).
 */
function mergeSlotted<T extends object>(
  outer: unknown,
  own: T,
): Record<PropertyKey, unknown> {
  if (outer && typeof outer === "object" && "slots" in outer) {
    const slots = (outer as { slots: Record<PropertyKey, object> }).slots;
    return {
      ...outer,
      slots: Object.fromEntries(
        Reflect.ownKeys(slots).map((key) => [
          key,
          mergeProps(slots[key as keyof typeof slots], own),
        ]),
      ),
    };
  }
  return mergeProps((outer ?? {}) as object, own) as Record<
    PropertyKey,
    unknown
  >;
}

function ButtonGroupMemberContexts({
  memberProps,
  children,
}: {
  memberProps: { size: unknown; isDisabled: boolean };
  children?: ReactNode;
}): ReactElement {
  const button = useContext(ButtonContext);
  const link = useContext(LinkContext);
  return createElement(
    ButtonContext.Provider,
    { value: mergeSlotted(button, memberProps) as never },
    createElement(
      LinkContext.Provider,
      { value: mergeSlotted(link, memberProps) as never },
      children,
    ),
  );
}

export const DELEGATED_ACTIONS: Record<string, DelegatedDomBinding> = {
  actionbar: {
    // (A collection's action bar shows its selection — it renders again when that changes.)
    watchesChildren: (node, root) => {
      const parent = root.domInputs.get(node.parentId);
      return parent &&
        catalogActionBarCollectionOf(
          node,
          (id) => root.domInputs.get(id),
          (entry) => catalogTypeName(root, entry),
        )
        ? [parent.id]
        : [];
    },
    render: (input) => {
      const { get, typeOf } = domLookup(input);
      const collection = catalogActionBarCollectionOf(input.node, get, typeOf);
      if (collection) {
        // S2 `renderActionBar`: its count is the collection's selection, its clear button empties it
        //   (the collection's `onSelectionChange` — its rules run).
        const count = catalogDomSelectionCount(input, collection);
        const clear = () => {
          input.setRuntimeProps?.(collection.id, { selectedKeys: [] });
          input.handlersOf?.(collection.id)?.onSelectionChange?.(new Set());
        };
        return catalogStateFrame(
          input.node.id,
          input.node.id,
          {
            selectedCountText: catalogSelectionCountText(
              count,
              input.root.environmentLocale,
            ),
          },
          createElement(
            CatalogLinkedActionBar,
            {
              ...marker(input),
              style: input.style,
              count,
              isEmphasized: input.node.props.isEmphasized === true,
              onClearSelection: clear,
            },
            ...renderAll(input),
          ),
        );
      }
      const rawCount =
        input.runtimeProps?.(input.node.id)?.selectedItemCount ??
        input.node.props.selectedItemCount ??
        0;
      const count = catalogSelectionCountFits(rawCount) ? rawCount : 0;
      if (count === 0) return createElement(Fragment, { key: input.node.id });
      const clear = () => {
        input.handlersOf?.(input.node.id)?.onClearSelection?.();
      };
      return catalogStateFrame(
        input.node.id,
        input.node.id,
        {
          selectedCountText: catalogSelectionCountText(
            count,
            input.root.environmentLocale,
          ),
        },
        createElement(RacSlotScope, {
          context: "ActionBar",
          authored: input.node.props.slot,
          render: (resolution) =>
            createElement(
              ActionBar,
              {
                ...marker(input),
                ...racSlotProps(resolution),
                style: input.style,
                selectedItemCount: count,
                isEmphasized: input.node.props.isEmphasized === true,
                onClearSelection: clear,
              },
              ...renderAll(input),
            ),
        }),
      );
    },
  },
  // (2026-11-14: a Toolbar is the same S2 action group under its own class — its ActionButtons read the
  //  group context, as in an ActionButtonGroup.)
  toolbar: {
    render: (input) =>
      createElement(
        input.node.props.catalogMenubar === true
          ? CatalogMenubar
          : ActionButtonGroup,
        {
          ...marker(input),
          // (RAC Toolbar's name — a Gantt's toolbar is 「Gantt navigation」, resolver.)
          "aria-label":
            input.node.ariaLabel ??
            (typeof input.node.props["aria-label"] === "string"
              ? input.node.props["aria-label"]
              : undefined),
          rootClassName: "react-aria-Toolbar",
          size: input.node.props.size,
          orientation: input.node.props.orientation,
          density: input.node.props.density,
          isQuiet: input.node.props.isQuiet,
          isJustified: input.node.props.isJustified,
          staticColor: catalogEffectiveStaticColor(input.node),
          isDisabled: input.node.props.isDisabled,
          style: input.style,
          ...(input.node.props.catalogMenubar === true && {
            loop: input.node.props.menubarLoop !== false,
          }),
        } as Parameters<typeof ActionButtonGroup>[0],
        ...renderAll(input),
      ),
  },
  actionbuttongroup: {
    render: (input) =>
      createElement(
        ActionButtonGroup,
        {
          ...marker(input),
          "aria-label": input.node.props["aria-label"],
          size: input.node.props.size,
          orientation: input.node.props.orientation,
          density: input.node.props.density,
          isQuiet: input.node.props.isQuiet,
          isJustified: input.node.props.isJustified,
          staticColor: catalogEffectiveStaticColor(input.node),
          isDisabled: input.node.props.isDisabled,
          style: input.style,
        } as Parameters<typeof ActionButtonGroup>[0],
        ...renderAll(input),
      ),
  },
  buttongroup: {
    render: (input) => {
      const props = input.node.props;
      const memberProps = {
        size: props.size,
        isDisabled: props.isDisabled === true,
      };
      const orientation = str(props.orientation || "horizontal");
      // S2 ButtonGroup gap — the rule's, as the Canvas reads it (`manualBoxRules.ts`); an authored gap is in
      //   `input.style` below and wins.
      const gap = catalogButtonGroupGap(str(props.size || "M"));
      return createElement(
        "div",
        {
          ...marker(input),
          role: "group",
          style: {
            display: "flex",
            flexDirection: orientation === "vertical" ? "column" : "row",
            rowGap: gap,
            columnGap: gap,
            ...catalogButtonGroupAlignment(
              orientation,
              str(props.align || "start"),
            ),
            // This group has no generated class; consume the typed catalog root height.
            height:
              typeof input.node.visual.height === "string" ||
              typeof input.node.visual.height === "number"
                ? input.node.visual.height
                : undefined,
            ...input.style,
          },
        },
        createElement(
          ButtonGroupMemberContexts,
          { memberProps },
          ...renderAll(input),
        ),
      );
    },
  },
};
