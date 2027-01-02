import { createElement, useContext, type ComponentProps } from "react";
import { OverlayTriggerStateContext } from "react-aria-components/Dialog";
import { Menu } from "react-aria-components/Menu";
import type {
  CatalogCompositionRoot,
  CatalogConsumerNode,
} from "./compositionRoot";
import { resolveStaticItemKey } from "../slotRoles";
import type { Forwarded } from "./forwarded";

export function catalogCommandOwner(
  root: CatalogCompositionRoot,
  record: CatalogConsumerNode,
) {
  for (
    let owner = root.domInputs.get(record.parentId);
    owner;
    owner = root.domInputs.get(owner.parentId)
  ) {
    if (owner.bindingId === "dialogtrigger")
      return owner.props.catalogCommand === true ? owner : undefined;
  }
}

export function catalogCommandKeywords(
  root: CatalogCompositionRoot,
  autocomplete: CatalogConsumerNode,
) {
  const keywords = new Map<string, readonly string[]>();
  const pending = [...autocomplete.children];
  while (pending.length) {
    const node = root.domInputs.get(pending.pop()!);
    if (!node || node.bindingId === "dialogtrigger") continue;
    if (
      (node.bindingId === "menuitem" || node.bindingId === "listboxitem") &&
      Array.isArray(node.props.commandKeywords)
    ) {
      keywords.set(
        resolveStaticItemKey(node.props, node.id),
        node.props.commandKeywords.filter(
          (value): value is string => typeof value === "string",
        ),
      );
    }
    pending.push(...node.children);
  }
  return keywords;
}

/** RAC runs the item action, then asks its Menu to close the dialog. */
export function CatalogCommandMenu({
  onClose,
  closeOnAction = true,
  ...props
}: ComponentProps<typeof Menu> & { closeOnAction?: boolean }) {
  const trigger = useContext(OverlayTriggerStateContext);
  return createElement(Menu, {
    ...props,
    shouldCloseOnSelect: props.shouldCloseOnSelect ?? closeOnAction,
    onClose: trigger
      ? () => {
          onClose?.();
          trigger.close();
        }
      : onClose,
  } satisfies Forwarded<"Menu">);
}
