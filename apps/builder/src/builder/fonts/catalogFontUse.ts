import type { CatalogConsumerNode } from "../../../../../packages/shared/src/catalog/runtime/compositionRoot";
import {
  ownedChildren,
  type CatalogGraph,
} from "../../../../../packages/shared/src/catalog/document/graph";
import { OTP_CELL } from "../../../../../packages/shared/src/catalog/rule/otpInput";
import { installedBaseFontFamily } from "../../../../../packages/shared/src/catalog/runtime/themeMaps";
import { catalogTextString } from "../catalogRuntime/boxModel";
import { DEFAULT_BASE_TYPOGRAPHY } from "./customFonts";

/**
 * Reads the font families every shown record draws (CANVAS_PERF_SCALING_2026-11 B4) — the font-family values
 * as written; the Canvas loads the code font only when one of them draws it. A record is an immutable
 * value, so what one record uses is kept per record object and read again only for a new object — an
 * edit reads the records it replaced, not the whole document. The installed base font is part of the key.
 */
export function createCatalogFontUseReader(): (
  records: Iterable<CatalogConsumerNode>,
) => ReadonlySet<string> {
  let cache = new WeakMap<CatalogConsumerNode, readonly string[]>();
  let cacheBase: string | undefined;
  return (records) => {
    const base = installedBaseFontFamily();
    if (cacheBase !== base) {
      cache = new WeakMap();
      cacheBase = base;
    }
    const families = new Set<string>();
    for (const node of records) {
      if (node.hidden) continue;
      let use = cache.get(node);
      if (!use) cache.set(node, (use = readRecordFamilies(node, base)));
      for (const family of use) families.add(family);
    }
    return families;
  };
}

function readRecordFamilies(
  node: CatalogConsumerNode,
  baseFamily: string | undefined,
): readonly string[] {
  const family =
    catalogTextString(node, "fontFamily") ??
    baseFamily ??
    DEFAULT_BASE_TYPOGRAPHY.fontFamily;
  // A rule shape's own font, which no record carries: the digits of an OTP input's cells
  //   (`catalogOtpInputShapes` — the DOM's cells take the same family from the rule's sheet).
  return node.derivedProps?._otpCode ? [family, OTP_CELL.fontFamily] : [family];
}

/**
 * ADR-307: the font families the pages' nodes write (in any breakpoint layer), read from the document — a
 * staged root's records hold only the pages filled so far, and a face that arrives later replaces the
 * root once more. A font a rule gives (no node writes it) is met when its page fills.
 */
export function catalogAuthoredFontFamilies(
  graph: Pick<CatalogGraph, "getEntry" | "projectId">,
): ReadonlySet<string> {
  const families = new Set<string>();
  const read = (visual: Readonly<Record<string, unknown>> | undefined) => {
    const written = visual?.fontFamily;
    const family =
      written && typeof written === "object" && "kind" in written
        ? (written as { kind: string; value?: unknown }).kind === "set"
          ? (written as { value?: unknown }).value
          : undefined
        : written;
    if (typeof family === "string" && family) families.add(family);
  };
  const project = graph.getEntry(graph.projectId);
  const stack: string[] = [];
  if (project?.kind === "project")
    for (const pageId of project.pageIds) {
      const page = graph.getEntry(pageId);
      if (page?.kind === "page") stack.push(...ownedChildren(page));
    }
  const seen = new Set<string>();
  while (stack.length) {
    const id = stack.pop()!;
    if (seen.has(id)) continue;
    seen.add(id);
    const node = graph.getEntry(id);
    if (node?.kind !== "node") continue;
    read(node.visual);
    for (const layer of Object.values(node.responsive ?? {}))
      read(layer?.visual);
    stack.push(...ownedChildren(node));
  }
  return families;
}
