import { cloneElement, type ReactElement } from "react";

/** 원본 요소의 ref와 key를 유지하면서 실행 중인 부품의 props를 덧붙인다. */
export function patchCatalogElement(
  element: ReactElement,
  props: Record<string, unknown>,
) {
  return cloneElement(element as ReactElement<Record<string, unknown>>, props);
}

/** A dialog's actions ButtonGroup keeps its group role only when the author named it. */
export function catalogDialogActions(
  part: { readonly ariaLabel?: string },
  element: ReactElement,
) {
  return part.ariaLabel
    ? element
    : patchCatalogElement(element, { role: undefined });
}

/** Overlay props for a part opened by its trigger: the trigger owns open state and focus. */
export const CATALOG_TRIGGER_OWNED_OVERLAY = {
  restoreFocus: false,
  autoFocus: false,
  isOpen: undefined,
  defaultOpen: undefined,
  onOpenChange: undefined,
} as const;
