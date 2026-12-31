/**
 * ADR-356 §3 · §8 — the entry HTML of a delivered folder: the bundle mark (before the inline script, which
 * reads it) and what a browser shows before the app runs — title · language · description · favicon. The app
 * writes the same `<head>` once it runs (`documentHead.ts`): `data-catalog-head` marks these as its own.
 */
import type { CatalogSiteSettings } from "../../../../../packages/shared/src/catalog/document/types";
import { hashFromRef } from "@composition/shared/assets";

export interface BundleEntryHead {
  title: string;
  site?: CatalogSiteSettings;
  /** The bundle's path of an asset (its hash). */
  assetPath: (hash: string) => string | undefined;
}

const escapeHtml = (text: string) =>
  text.replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ]!,
  );

function replaceOnce(html: string, pattern: RegExp, next: string): string {
  if (!pattern.test(html)) throw new Error(`BUNDLE_ENTRY:${pattern.source}`);
  // (a function: `$` in a title is a letter)
  return html.replace(pattern, () => next);
}

export function bundleEntryHtml(html: string, head: BundleEntryHead): string {
  const { site } = head;
  const lang = site?.lang && /^[A-Za-z0-9-]+$/.test(site.lang) ? site.lang : "";
  const icon = (ref: string | undefined, media: string) => {
    const path = ref && head.assetPath(hashFromRef(ref) ?? "");
    return path
      ? `<link rel="icon" href="${escapeHtml(path)}"${media && ` media="(prefers-color-scheme: ${media})"`} data-catalog-head="">`
      : "";
  };
  const { light, dark } = site?.favicon ?? {};
  const icons =
    light && dark
      ? [icon(light, "light"), icon(dark, "dark")]
      : [icon(light ?? dark, "")];
  const tags = [
    site?.description
      ? `<meta name="description" content="${escapeHtml(site.description)}" data-catalog-head="">`
      : "",
    // (no favicon: a browser would ask for `/favicon.ico`, outside the folder)
    ...(icons.some(Boolean) ? icons : ['<link rel="icon" href="data:,">']),
  ].filter(Boolean);
  let out = replaceOnce(
    html,
    /<head>/,
    '<head>\n    <meta name="composition-bundle" content="1">',
  );
  out = replaceOnce(
    out,
    /<title>[^<]*<\/title>/,
    `<title>${escapeHtml(head.title)}</title>`,
  );
  if (lang)
    out = replaceOnce(out, /<html lang="[^"]*">/, `<html lang="${lang}">`);
  return replaceOnce(
    out,
    /<\/head>/,
    `${tags.map((tag) => `  ${tag}\n  `).join("")}</head>`,
  );
}
