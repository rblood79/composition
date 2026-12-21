import baseStyles from "./styles/publish-base.css?inline";

export const PUBLISH_BASE_STYLES_ID = "composition-publish-base-styles";

/**
 * Publish's own reset · base styles, as a sheet of their own after the components bundle — not in the
 * bundle's sheet, which a theme's design system replaces as a whole (`publish-base.css`).
 */
export function injectPublishBaseStyles(doc: Document = document): void {
  if (doc.getElementById(PUBLISH_BASE_STYLES_ID)) return;
  const style = doc.createElement("style");
  style.id = PUBLISH_BASE_STYLES_ID;
  style.textContent = baseStyles;
  doc.head.appendChild(style);
}
