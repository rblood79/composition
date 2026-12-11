import { useEffect, type ComponentProps } from "react";
import { SheetTrigger } from "react-aria-components";

/**
 * ADR-340 R4 — a Sheet whose trigger is not shown at this width (an App header's phone menu on a wider
 * screen) is closed: nothing on screen opened it, so nothing on screen would say why it is there.
 */
export function CatalogSheetTrigger({
  triggerHidden,
  isOpen,
  onOpenChange,
  ...props
}: ComponentProps<typeof SheetTrigger> & { triggerHidden?: boolean }) {
  useEffect(() => {
    if (triggerHidden && isOpen) onOpenChange?.(false);
  }, [triggerHidden, isOpen, onOpenChange]);
  return (
    <SheetTrigger
      {...props}
      isOpen={triggerHidden ? false : isOpen}
      onOpenChange={onOpenChange}
    />
  );
}
