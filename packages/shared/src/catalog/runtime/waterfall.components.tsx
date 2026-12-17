import {
  useLayoutEffect,
  useRef,
  type ElementType,
  type ReactElement,
} from "react";
import { catalogWaterfallPlace } from "./waterfall";

/**
 * The renderer's grid element (`as` — RAC `GridList` or the shared GridList, which hands `ref` to
 * its RAC GridList) laid out as a waterfall after every render and when it or an item resizes (a
 * card's image loading).
 */
export function CatalogWaterfallGrid({
  as: Grid,
  ...props
}: { readonly as: ElementType } & Record<string, unknown>): ReactElement {
  const ref = useRef<HTMLElement | null>(null);
  const update = useRef<(() => void) | null>(null);
  useLayoutEffect(() => {
    const grid = ref.current;
    if (!grid) return;
    const view = grid.ownerDocument.defaultView;
    catalogWaterfallPlace(grid);
    if (!view?.ResizeObserver) {
      let initial = true;
      update.current = () => {
        if (initial) initial = false;
        else catalogWaterfallPlace(grid);
      };
      return () => {
        update.current = null;
      };
    }
    let frame = 0;
    const schedule = () => {
      if (frame) return;
      frame = view.requestAnimationFrame(() => {
        frame = 0;
        catalogWaterfallPlace(grid);
      });
    };
    const observer = new view.ResizeObserver(schedule);
    const children = new Set<Element>();
    const sync = () => {
      const current = new Set(grid.children);
      for (const child of children) {
        if (!current.has(child)) {
          observer.unobserve(child);
          children.delete(child);
        }
      }
      for (const child of current) {
        if (!children.has(child)) {
          observer.observe(child);
          children.add(child);
        }
      }
    };
    observer.observe(grid);
    sync();
    let initial = true;
    update.current = () => {
      if (initial) {
        initial = false;
        return;
      }
      sync();
      schedule();
    };
    const mutations = new view.MutationObserver(() => {
      sync();
      schedule();
    });
    mutations.observe(grid, {
      childList: true,
      subtree: true,
      characterData: true,
    });
    return () => {
      update.current = null;
      view.cancelAnimationFrame(frame);
      observer.disconnect();
      mutations.disconnect();
    };
  }, [Grid]);
  useLayoutEffect(() => {
    update.current?.();
  });
  return <Grid {...props} ref={ref} />;
}
