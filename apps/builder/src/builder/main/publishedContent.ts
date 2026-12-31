/**
 * What a published site is made of — the publish button and the delivered folder (ADR-356 결정 4) send the
 * same content: the document without the Components tab's pages (ADR-282 Phase 3) and the design sample rows of
 * the collections an API fills, the active theme's design system set, the fonts the site names and the icons
 * it draws.
 */
import type { ProjectContentV2 } from "@composition/shared/assets";
import {
  type FontRegistryV2,
  publishedFontRegistry,
} from "@composition/shared";
import { withoutApiSampleRows } from "../../../../../packages/shared/src/catalog/document/apiSampleRows";
import { withoutComponentPages } from "../../../../../packages/shared/src/catalog/document/componentPages";
import type { CatalogDocument } from "../../../../../packages/shared/src/catalog/document/types";
import { catalogUnsetTargetRuleCount } from "../catalogRuntime/targetRef";
import type { CatalogWorkspace } from "../catalogRuntime/workspace";

export interface PublishedContent {
  content: ProjectContentV2;
  /** Families left out: their file is at another address (a published page asks no other host for a font). */
  outsideFonts: string[];
  /** Places that name a family the product no longer has. */
  removedFonts: number;
  /** Rules left without a target (ADR-283 R7). */
  unsetRules: number;
}

/** An exported project file keeps everything; this is for what a visitor opens. */
export async function publishedContent(
  collected: ProjectContentV2,
  workspace: CatalogWorkspace | undefined,
): Promise<PublishedContent> {
  const document = withoutApiSampleRows(
    withoutComponentPages(collected.document as CatalogDocument),
  );
  // ADR-345 Phase 4 — the site draws with the active theme's set: it ships with the site (the
  //   Publish app has no generator). The default set ships nothing.
  const { publishedDesignSystemFor } =
    await import("../catalogRuntime/designSystem");
  const designSystem = workspace
    ? await publishedDesignSystemFor(workspace.runtime.graph)
    : undefined;
  const fonts = publishedFontRegistry(
    collected.fontRegistry as FontRegistryV2,
    { document, designSystem },
  );
  const content: ProjectContentV2 = {
    ...collected,
    document,
    ...(designSystem ? { designSystem } : {}),
    fontRegistry: {
      ...fonts.registry,
      // (the uploaded file's own name on the author's computer is not for a visitor)
      faces: fonts.registry.faces.map(
        ({ source: { originalFileName: _, ...source }, ...face }) => ({
          ...face,
          source,
        }),
      ),
    },
  };
  // The Publish app carries no full icon set (gzip 98 kB): the path data of the icons this site
  //   names ships with it — any string of the content that is an icon's name. A name that only
  //   shows up while the site runs (an API's value) is fetched there, then drawn.
  const { catalogProjectIcons } =
    await import("../../../../../packages/shared/src/catalog/runtime/projectIcons");
  const icons = catalogProjectIcons(content);
  return {
    content: icons ? { ...content, icons } : content,
    outsideFonts: fonts.outside,
    removedFonts: fonts.removed,
    unsetRules: catalogUnsetTargetRuleCount(document),
  };
}
