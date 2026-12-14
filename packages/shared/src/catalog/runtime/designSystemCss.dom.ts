/**
 * ADR-345 Phase 2 (2c) — the components bundle the page shows follows the theme's design system set.
 * The bundle is one ordered unit (`styles/index.css` — generated and manual sheets share
 * `@layer components`, so import order is the priority): another set's bundle replaces the static
 * sheet, never appends to it (a default declaration the set leaves out would leak through). The
 * static sheet is found by the layer order statement only `index.css` declares — the same in dev
 * (one `<style>`) and production (one `<link>`).
 */
import { designSystemBundleCss } from "../designSystem/bundleCss";
import { SPECTRUM2_DESIGN_SYSTEM } from "../designSystem/spectrum2";
import type { ActiveDesignSystem } from "../designSystem/types";

export const DESIGN_SYSTEM_BUNDLE_ID = "catalog-design-system-components";
/** `styles/index.css`'s first statement — the only layer order the Preview · Publish declare. */
const BUNDLE_LAYER_ORDER = [
  "preview-system",
  "shared-tokens",
  "builder-system",
  "components",
  "utilities",
];

function isBundleLayerOrder(rule: CSSRule | undefined): boolean {
  const names = (rule as { nameList?: ArrayLike<string> } | undefined)
    ?.nameList;
  return (
    !!names &&
    names.length === BUNDLE_LAYER_ORDER.length &&
    BUNDLE_LAYER_ORDER.every((name, index) => names[index] === name)
  );
}

/** The static components bundle sheet (enabled or disabled), or `undefined`. */
export function staticComponentsBundleSheet(
  doc: Document,
): CSSStyleSheet | undefined {
  for (const sheet of Array.from(doc.styleSheets)) {
    if ((sheet.ownerNode as Element | null)?.id === DESIGN_SYSTEM_BUNDLE_ID)
      continue;
    let first: CSSRule | undefined;
    try {
      first = sheet.cssRules[0];
    } catch {
      continue; // (a cross-origin sheet)
    }
    if (isBundleLayerOrder(first)) return sheet;
  }
  return undefined;
}

/**
 * Show `set`'s components bundle: the default set (or a set whose bundle this document does not
 * hold) is the static sheet; another set's bundle takes the static sheet's place in the cascade.
 */
export function applyDesignSystemCss(
  set: ActiveDesignSystem | undefined,
  doc: Document = document,
): void {
  const other = set && set !== SPECTRUM2_DESIGN_SYSTEM ? set : undefined;
  const css = other ? designSystemBundleCss(other) : undefined;
  if (other && css === undefined)
    console.warn(
      `[designSystem] ${other.id}@${other.revision}: no components bundle in this document — the default one stays`,
    );
  const runtime = doc.getElementById(
    DESIGN_SYSTEM_BUNDLE_ID,
  ) as HTMLStyleElement | null;
  const statics = staticComponentsBundleSheet(doc);
  if (css === undefined) {
    runtime?.remove();
    if (statics) statics.disabled = false;
    return;
  }
  let style = runtime;
  if (!style) {
    style = doc.createElement("style");
    style.id = DESIGN_SYSTEM_BUNDLE_ID;
    // (In the static sheet's place: the sheets after it keep their order relative to the bundle.)
    const anchor = statics?.ownerNode as ChildNode | null | undefined;
    if (anchor?.parentNode) anchor.after(style);
    else doc.head.appendChild(style);
  }
  if (style.textContent !== css) style.textContent = css;
  if (statics) statics.disabled = true;
}
