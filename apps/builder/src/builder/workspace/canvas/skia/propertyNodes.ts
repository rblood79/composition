/**
 * ADR-269 Phase 1 — property node table: the scroll context of the command stream.
 *
 * A scroll/auto box's position is not baked into its commands or its node data: the recorder
 * (`visitElement` — child boxes, sticky offsets) and the executor (`CHILDREN_BEGIN` translate,
 * `CHILDREN_END` scrollbar) read it here by the owner's element id. A scroll then changes one entry
 * and moves the descendants' maps (`subtreeTranslate.ts` `applyScrollDelta`) — the owner's subtree
 * is not recorded again, and its node data (the picture key) does not change.
 *
 * Keyed like the Skia node registry (`useSkiaNode.ts`): the binding that registers a node writes its
 * entry and removes it with the node.
 */
/** A scrollbar thumb as painted, in its box's coordinates. */
export interface ScrollbarThumb {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** A scroll/auto box's scrollbar thumbs (`catalogScrollbar` derives them). */
export interface ScrollbarGeometry {
  vertical?: ScrollbarThumb;
  horizontal?: ScrollbarThumb;
}

export interface ScrollNode {
  readonly scrollTop: number;
  readonly scrollLeft: number;
  /**
   * The scrollbar the executor draws at `CHILDREN_END` (in the box's coordinates) — derived from
   * the offset and range by the owner of the entry (`canvasBinding.ts` `catalogScrollbar`), never
   * recorded into a command. An overlay scrollbar, as the browser draws the DOM's: absent while
   * the box rests, there from a scroll until its linger ends (`createCatalogScrollbarLinger`).
   */
  readonly bar?: {
    readonly scrollbar: ScrollbarGeometry;
    /** The root's color mode: the thumb is dark on a light scheme and light on a dark one. */
    readonly colorMode: "light" | "dark";
    /** A thumb fading out after its hold (`createCatalogScrollbarLinger`): 0 … 1; absent = whole. */
    readonly opacity?: {
      readonly vertical?: number;
      readonly horizontal?: number;
    };
  };
}

const scrollNodes = new Map<string, ScrollNode>();

export function scrollNodeOf(elementId: string): ScrollNode | undefined {
  return scrollNodes.get(elementId);
}

export function setScrollNode(elementId: string, node: ScrollNode): void {
  scrollNodes.set(elementId, node);
}

export function deleteScrollNode(elementId: string): void {
  scrollNodes.delete(elementId);
}

/** The offset a scroll owner moves its children by (zero when it has no entry). */
export function scrollOffsetOf(elementId: string): {
  scrollTop: number;
  scrollLeft: number;
} {
  const node = scrollNodes.get(elementId);
  return node
    ? { scrollTop: node.scrollTop, scrollLeft: node.scrollLeft }
    : { scrollTop: 0, scrollLeft: 0 };
}

const listeners = new Set<() => void>();

/**
 * Entries change inside a scene update, which the Canvas draws after. One that changes outside it
 * (a scrollbar's linger ending — a timer) tells these listeners: the Canvas syncs its scene, and
 * the binding's next update hands the owner on (`propertyChanged`).
 */
export function subscribePropertyNodes(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function notifyPropertyNodes(): void {
  for (const listener of listeners) listener();
}

/** Tests: start from an empty table. */
export function resetPropertyNodes(): void {
  scrollNodes.clear();
}
