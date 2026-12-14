/**
 * ADR-345 Phase 2 (2c) — each prepared set's components bundle CSS in this document (the Builder
 * generates it — `apps/builder/.../designSystem.ts`; the Preview receives it). The default set has
 * none here: its bundle is the static sheet the page loads.
 *
 * Preview · Publish may import this module.
 */
import type { ActiveDesignSystem } from "./types";

const bundles = new WeakMap<ActiveDesignSystem, string>();

export function setDesignSystemBundleCss(
  set: ActiveDesignSystem,
  css: string,
): void {
  bundles.set(set, css);
}

/** The set's components bundle, or `undefined` (the default set · a set not received yet). */
export function designSystemBundleCss(
  set: ActiveDesignSystem,
): string | undefined {
  return bundles.get(set);
}
