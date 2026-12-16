import { useState, useLayoutEffect, type ReactNode } from "react";
import { ListLayout, Virtualizer } from "react-aria-components/Virtualizer";
import { LAYER_TREE_LAYOUT_OPTIONS } from "../tree/LayerTree/virtualization";

export function NavigatorTreeVirtualizer({
  getTail,
  selectedId,
  children,
}: {
  getTail?: (id: string) => string | undefined;
  selectedId: string | undefined;
  children: ReactNode;
}) {
  const [layout] = useState(() => new ListLayout());
  useLayoutEffect(() => {
    if (!selectedId) return;
    // Ancestor expansion updates the collection in a layout effect. Read its committed
    // row bounds even when the selected row is too far away to have a DOM element.
    const frame = requestAnimationFrame(() => {
      const virtualizer = layout.virtualizer;
      if (!virtualizer?.collection.getItem(selectedId)) return;
      const row = layout.getLayoutInfo(selectedId)?.rect;
      const view = virtualizer.visibleRect;
      if (!row || !view.height) return;
      const tailId = getTail?.(selectedId);
      const tail = tailId ? layout.getLayoutInfo(tailId)?.rect : undefined;
      // Keep the whole expanded group in view, or start at its parent if it cannot fit.
      const bottom = tail?.maxY ?? row.maxY;
      const y = Math.min(row.y, Math.max(view.y, bottom - view.height));
      if (y === view.y) return;
      const next = view.copy();
      next.y = y;
      virtualizer.delegate.setVisibleRect(next);
    });
    return () => cancelAnimationFrame(frame);
  }, [layout, selectedId, getTail]);

  return (
    <Virtualizer layout={layout} layoutOptions={LAYER_TREE_LAYOUT_OPTIONS}>
      {children}
    </Virtualizer>
  );
}
