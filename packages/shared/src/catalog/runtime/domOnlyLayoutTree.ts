import type { PersistentLayoutTree } from "./persistentLayoutTree";

/** What a composition root asks of its layout tree. */
export type CatalogLayoutTree = Pick<
  PersistentLayoutTree,
  | "generation"
  | "getAppliedStyle"
  | "getAppliedStyleObject"
  | "guardGeometryReads"
  | "buildFull"
  | "updateNodeStyle"
  | "updateChildren"
  | "addNode"
  | "removeNode"
  | "computeLayout"
  | "setViewport"
  | "getLayoutsForIds"
  | "getStickyConstraints"
  | "reset"
>;

const NO_STYLE: Readonly<Record<string, unknown>> = Object.freeze({});

/**
 * The layout tree of a root the browser lays out (the Preview's · Publish's — `NullLayoutEngine`): it holds
 * no style and has no box, as `PersistentLayoutTree` on that engine had none.
 */
export class DomOnlyLayoutTree implements CatalogLayoutTree {
  readonly generation = 0;
  getAppliedStyle() {
    return undefined;
  }
  getAppliedStyleObject() {
    return NO_STYLE;
  }
  guardGeometryReads() {
    return { release() {}, wasRead: () => false };
  }
  buildFull() {
    return [];
  }
  updateNodeStyle() {
    return false;
  }
  updateChildren() {
    return false;
  }
  addNode() {
    return 0;
  }
  removeNode() {}
  computeLayout() {}
  setViewport() {}
  getLayoutsForIds() {
    return new Map();
  }
  getStickyConstraints() {
    return new Map();
  }
  reset() {}
}
